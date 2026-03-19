/**
 * Dedicated channel playback page — /channel/:streamId
 * Uses HLS.js → mpegts.js → Native fallback chain for maximum compatibility.
 * Reads credentials & channels from localStorage (saved by PlayerPage).
 */
import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useParams, useLocation, useNavigate } from 'react-router-dom';
import { Loader2, ArrowRight, Maximize, Minimize, RefreshCw, Radio } from 'lucide-react';
import { Button } from '@/components/ui/button';

// ── Types ──
interface XtreamCredentials {
  server: string;
  username: string;
  password: string;
}

interface Channel {
  stream_id: number;
  name: string;
  stream_icon: string;
  category_id: string;
  epg_channel_id?: string;
}

type PlaybackEngine = 'hls' | 'mpegts' | 'native' | 'error';

// ── Constants ──
const STORAGE_KEY = 'supr4k_player_credentials';
const CHANNELS_KEY = 'supr4k_iptv_channels';

// ── Helpers ──
function loadCreds(): XtreamCredentials | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function loadChannels(): Channel[] {
  try {
    const raw = localStorage.getItem(CHANNELS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function buildStreamUrl(creds: XtreamCredentials, streamId: number): string {
  const server = creds.server.replace(/\/$/, '');
  const directUrl = `${server}/live/${creds.username}/${creds.password}/${streamId}.m3u8`;
  // Route through video-proxy to avoid Mixed Content (HTTP→HTTPS) blocking
  const proxyBase = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/video-proxy`;
  return `${proxyBase}?url=${encodeURIComponent(directUrl)}`;
}

function buildTsUrl(creds: XtreamCredentials, streamId: number): string {
  const server = creds.server.replace(/\/$/, '');
  const directUrl = `${server}/live/${creds.username}/${creds.password}/${streamId}.ts`;
  // Route through video-proxy to avoid Mixed Content (HTTP→HTTPS) blocking
  const proxyBase = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/video-proxy`;
  return `${proxyBase}?url=${encodeURIComponent(directUrl)}`;
}

// ── Hook: useVideoPlayer ──
// Manages full playback logic with automatic fallback: HLS.js → mpegts.js → Native → Error
function useVideoPlayer(
  videoRef: React.RefObject<HTMLVideoElement | null>,
  hlsUrl: string,
  tsUrl: string,
) {
  const hlsRef = useRef<any>(null);
  const mpegtsRef = useRef<any>(null);

  const [engine, setEngine] = useState<PlaybackEngine>('hls');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const destroyAll = useCallback(() => {
    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }
    if (mpegtsRef.current) {
      mpegtsRef.current.destroy();
      mpegtsRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.src = '';
      videoRef.current.load();
    }
  }, [videoRef]);

  // Attempt 3: mpegts.js
  const tryMpegts = useCallback(async () => {
    const video = videoRef.current;
    if (!video) return;

    setEngine('mpegts');
    setError(null);

    try {
      const mpegts = await import('mpegts.js');
      if (!mpegts.default.isSupported()) {
        setEngine('error');
        setError('متصفحك لا يدعم تشغيل هذه القناة');
        setLoading(false);
        return;
      }

      const player = mpegts.default.createPlayer(
        { type: 'mse', url: tsUrl, isLive: true },
        {
          enableWorker: true,
          enableStashBuffer: false,
          headers: { 'apikey': import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY },
        }
      );

      mpegtsRef.current = player;
      player.attachMediaElement(video);
      player.load();
      player.on(mpegts.default.Events.ERROR, () => {
        setEngine('error');
        setError('لم يتمكن من تشغيل القناة — قد تكون غير متاحة حالياً');
        setLoading(false);
      });

      video.play().catch(() => {});
      setLoading(false);
    } catch {
      setEngine('error');
      setError('خطأ في تحميل مكتبة التشغيل');
      setLoading(false);
    }
  }, [videoRef, tsUrl]);

  // Attempt 2: Native HLS (Safari)
  const tryNative = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;

    setEngine('native');
    video.src = hlsUrl;
    video.load();
    video.play().catch(() => {});
    setLoading(false);
  }, [videoRef, hlsUrl]);

  // Attempt 1: HLS.js (primary)
  const tryHls = useCallback(async () => {
    const video = videoRef.current;
    if (!video) return;

    setEngine('hls');
    setError(null);
    setLoading(true);

    try {
      const { default: Hls } = await import('hls.js');

      if (!Hls.isSupported()) {
        if (video.canPlayType('application/vnd.apple.mpegurl')) {
          tryNative();
        } else {
          await tryMpegts();
        }
        return;
      }

      if (hlsRef.current) {
        hlsRef.current.destroy();
      }

      const anonKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: true,
        maxBufferLength: 10,
        maxMaxBufferLength: 30,
        manifestLoadingTimeOut: 15000,
        manifestLoadingMaxRetry: 3,
        levelLoadingTimeOut: 15000,
        fragLoadingTimeOut: 30000,
        xhrSetup: (xhr: XMLHttpRequest) => {
          xhr.setRequestHeader('apikey', anonKey);
        },
      });

      hlsRef.current = hls;
      hls.loadSource(hlsUrl);
      hls.attachMedia(video);

      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        setLoading(false);
        video.play().catch(() => {});
      });

      hls.on(Hls.Events.ERROR, async (_e: unknown, data: { fatal: boolean; type: string; details: string }) => {
        if (!data.fatal) return;
        console.warn('HLS.js fatal error:', data.type, data.details);
        hls.destroy();
        hlsRef.current = null;
        await tryMpegts();
      });
    } catch {
      await tryMpegts();
    }
  }, [videoRef, hlsUrl, tryNative, tryMpegts]);

  useEffect(() => {
    if (!hlsUrl || !videoRef.current) return;
    destroyAll();
    tryHls();
    return () => { destroyAll(); };
  }, [hlsUrl, tsUrl]);

  return { engine, loading, error, retry: tryHls };
}

// ── Engine Indicator ──
function EngineIndicator({ engine }: { engine: PlaybackEngine }) {
  const map: Record<PlaybackEngine, { label: string; color: string }> = {
    hls: { label: 'HLS', color: 'bg-green-500/20 text-green-400' },
    mpegts: { label: 'TS', color: 'bg-yellow-500/20 text-yellow-400' },
    native: { label: 'Native', color: 'bg-blue-500/20 text-blue-400' },
    error: { label: 'خطأ', color: 'bg-destructive/20 text-destructive' },
  };
  const info = map[engine];
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium ${info.color}`}>
      ▶ {info.label}
    </span>
  );
}

// ── Channel Card ──
function ChannelCard({ channel, isActive, onClick }: { channel: Channel; isActive: boolean; onClick: () => void }) {
  const [imgErr, setImgErr] = useState(false);
  const proxyIcon = channel.stream_icon && !imgErr
    ? `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/image-proxy?url=${encodeURIComponent(channel.stream_icon)}`
    : null;

  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 p-3 rounded-xl transition-all text-right ${
        isActive
          ? 'bg-primary/15 border border-primary/30'
          : 'bg-card/60 border border-border/30 hover:bg-muted/40'
      }`}
    >
      <div className="w-10 h-10 rounded-lg bg-muted/30 flex items-center justify-center shrink-0 overflow-hidden">
        {proxyIcon ? (
          <img src={proxyIcon} alt={channel.name} className="w-full h-full object-contain" onError={() => setImgErr(true)} />
        ) : (
          <Radio className="h-4 w-4 text-muted-foreground" />
        )}
      </div>
      <div className="flex-1 min-w-0">
        <p className={`text-sm font-medium truncate ${isActive ? 'text-primary' : 'text-foreground'}`}>{channel.name}</p>
        {isActive && <p className="text-[10px] text-primary/70 mt-0.5">يُشاهد الآن</p>}
      </div>
      {isActive && <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse shrink-0" />}
    </button>
  );
}

// ── Main Page ──
export default function ChannelPage() {
  const { streamId } = useParams<{ streamId: string }>();
  const location = useLocation();
  const navigate = useNavigate();

  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const creds = useMemo(() => loadCreds(), []);
  const allChannels = useMemo(() => loadChannels(), []);

  const channel: Channel | undefined = useMemo(() => {
    const id = parseInt(streamId ?? '0');
    if (location.state?.channel) return location.state.channel as Channel;
    return allChannels.find((c) => c.stream_id === id);
  }, [streamId, location.state, allChannels]);

  const hlsUrl = useMemo(() => {
    if (!creds || !streamId) return '';
    return buildStreamUrl(creds, parseInt(streamId));
  }, [creds, streamId]);

  const tsUrl = useMemo(() => {
    if (!creds || !streamId) return '';
    return buildTsUrl(creds, parseInt(streamId));
  }, [creds, streamId]);

  const { engine, loading, error, retry } = useVideoPlayer(videoRef, hlsUrl, tsUrl);

  // Fullscreen
  const [isFullscreen, setIsFullscreen] = useState(false);

  const toggleFullscreen = useCallback(async () => {
    const el = containerRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      await el.requestFullscreen().catch(() => {});
    } else {
      await document.exitFullscreen().catch(() => {});
    }
  }, []);

  useEffect(() => {
    const handler = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', handler);
    return () => document.removeEventListener('fullscreenchange', handler);
  }, []);

  // Related channels
  const related = useMemo(() => {
    if (!channel || allChannels.length === 0) return [];
    return allChannels
      .filter((c) => c.category_id === channel.category_id && c.stream_id !== channel.stream_id)
      .slice(0, 20);
  }, [channel, allChannels]);

  const goToChannel = useCallback((ch: Channel) => {
    navigate(`/channel/${ch.stream_id}`, { state: { channel: ch, credentials: creds }, replace: true });
  }, [navigate, creds]);

  // No credentials
  if (!creds) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4" dir="rtl">
        <div className="text-center space-y-4 max-w-sm">
          <div className="mx-auto w-16 h-16 rounded-2xl bg-destructive/10 flex items-center justify-center">
            <Radio className="h-8 w-8 text-destructive" />
          </div>
          <h2 className="text-xl font-bold text-foreground">بيانات الاشتراك غير موجودة</h2>
          <p className="text-sm text-muted-foreground">يرجى تسجيل الدخول أولاً من صفحة المشغّل</p>
          <Button onClick={() => navigate('/player')} className="rounded-xl">
            تسجيل الدخول
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground" dir="rtl">
      {/* Top bar */}
      <header className="sticky top-0 z-40 bg-card/90 backdrop-blur-sm border-b border-border/50 px-4 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <Button variant="ghost" size="icon" onClick={() => navigate('/player')} className="shrink-0">
              <ArrowRight className="h-5 w-5" />
            </Button>
            <div className="min-w-0">
              <h1 className="font-bold text-sm truncate">{channel?.name ?? 'قناة'}</h1>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                  <div className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" /> بث مباشر
                </span>
                <EngineIndicator engine={engine} />
              </div>
            </div>
          </div>
          <Button variant="ghost" size="icon" onClick={toggleFullscreen} className="shrink-0">
            {isFullscreen ? <Minimize className="h-5 w-5" /> : <Maximize className="h-5 w-5" />}
          </Button>
        </div>
      </header>

      {/* Video Player */}
      <div ref={containerRef} className="relative bg-black aspect-video w-full">
        {/* Channel logo overlay */}
        {channel?.stream_icon && (
          <img
            src={`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/image-proxy?url=${encodeURIComponent(channel.stream_icon)}`}
            alt=""
            className="absolute top-3 left-3 w-10 h-10 rounded-lg bg-black/50 backdrop-blur-sm p-1 object-contain z-10 opacity-60"
            onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
          />
        )}

        <video
          ref={videoRef}
          className="w-full h-full object-contain"
          playsInline
          autoPlay
          controls
        />

        {/* Loading overlay */}
        {loading && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/60 z-20">
            <Loader2 className="h-10 w-10 animate-spin text-primary mb-3" />
            <p className="text-sm text-white/80">جاري تحميل القناة...</p>
          </div>
        )}

        {/* Error overlay */}
        {error && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 z-20 p-4">
            <p className="text-sm text-destructive text-center mb-4">{error}</p>
            <Button variant="outline" size="sm" onClick={retry} className="gap-2">
              <RefreshCw className="h-4 w-4" /> إعادة المحاولة
            </Button>
          </div>
        )}
      </div>

      {/* Channel info */}
      <div className="px-4 py-3 border-b border-border/30">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-bold text-base">{channel?.name}</h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Stream ID: {streamId} • محرك التشغيل: {engine.toUpperCase()}
            </p>
          </div>
        </div>
      </div>

      {/* Related channels */}
      {related.length > 0 && (
        <div className="px-4 py-4">
          <h3 className="font-bold text-sm mb-3 text-muted-foreground">قنوات مشابهة ({related.length})</h3>
          <div className="space-y-2">
            {channel && (
              <ChannelCard channel={channel} isActive={true} onClick={() => {}} />
            )}
            {related.map((ch) => (
              <ChannelCard key={ch.stream_id} channel={ch} isActive={false} onClick={() => goToChannel(ch)} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
