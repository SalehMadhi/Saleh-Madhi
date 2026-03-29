import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useParams, useLocation, useNavigate } from 'react-router-dom';
import { Loader2, ArrowRight, Maximize, Minimize, Radio, MonitorPlay, Copy, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import Hls from 'hls.js';
import { showBottomToast } from '@/components/ui/BottomToast';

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

const STORAGE_KEY = 'supr4k_player_credentials';
const CHANNELS_KEY = 'supr4k_iptv_channels';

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

/** Build candidate stream URLs: HTTPS direct → HTTP direct → Proxy */
function buildCandidateUrls(creds: XtreamCredentials, streamId: number): string[] {
  const server = creds.server.replace(/\/$/, '');
  const directUrl = `${server}/live/${creds.username}/${creds.password}/${streamId}.m3u8`;
  const candidates: string[] = [];

  if (directUrl.startsWith('http://')) {
    candidates.push(directUrl.replace('http://', 'https://'));
  }
  candidates.push(directUrl);

  const proxyBase = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/video-proxy`;
  const anonKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  candidates.push(`${proxyBase}?apikey=${encodeURIComponent(anonKey)}&url=${encodeURIComponent(directUrl)}`);

  return candidates;
}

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
      {isActive && <div className="w-2 h-2 rounded-full bg-primary animate-pulse shrink-0" />}
    </button>
  );
}

export default function ChannelPage() {
  const { streamId } = useParams<{ streamId: string }>();
  const location = useLocation();
  const navigate = useNavigate();

  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<Hls | null>(null);

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [status, setStatus] = useState<'loading' | 'playing' | 'error'>('loading');
  const [attemptIndex, setAttemptIndex] = useState(0);
  const candidateUrlsRef = useRef<string[]>([]);

  const creds = useMemo(() => loadCreds(), []);
  const allChannels = useMemo(() => loadChannels(), []);

  const channel: Channel | undefined = useMemo(() => {
    const id = parseInt(streamId ?? '0');
    if (location.state?.channel) return location.state.channel as Channel;
    return allChannels.find((c) => c.stream_id === id);
  }, [streamId, location.state, allChannels]);

  const directChannelUrl = useMemo(() => {
    if (!creds || !streamId) return '';
    const server = creds.server.replace(/\/$/, '');
    return `${server}/live/${creds.username}/${creds.password}/${streamId}.m3u8`;
  }, [creds, streamId]);

  useEffect(() => {
    if (!creds || !streamId) return;
    candidateUrlsRef.current = buildCandidateUrls(creds, parseInt(streamId));
    setAttemptIndex(0);
    setStatus('loading');
  }, [creds, streamId]);

  useEffect(() => {
    const candidates = candidateUrlsRef.current;
    if (candidates.length === 0) return;
    const streamUrl = candidates[attemptIndex];
    if (!streamUrl) return;

    const video = videoRef.current;
    if (!video) return;

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }
    video.pause();
    video.removeAttribute('src');

    console.log(`[Channel] Attempt ${attemptIndex + 1}/${candidates.length}: ${streamUrl.substring(0, 80)}...`);
    setStatus('loading');

    const tryNext = () => {
      if (attemptIndex + 1 < candidates.length) {
        setAttemptIndex(prev => prev + 1);
      } else {
        setStatus('error');
      }
    };

    if (Hls.isSupported()) {
      const hls = new Hls({
        maxBufferLength: 30,
        maxMaxBufferLength: 60,
        enableWorker: true,
        xhrSetup: (xhr: XMLHttpRequest, xhrUrl: string) => {
          if (xhrUrl.includes('/functions/v1/video-proxy')) {
            const anonKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
            xhr.setRequestHeader('apikey', anonKey);
          }
        },
      });

      hlsRef.current = hls;
      hls.loadSource(streamUrl);
      hls.attachMedia(video);

      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        setStatus('playing');
        video.play().catch(() => {});
      });

      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (data.fatal) {
          console.warn(`[Channel] HLS fatal error:`, data.type, data.details);
          hls.destroy();
          hlsRef.current = null;
          tryNext();
        }
      });

      const timeout = setTimeout(() => {
        if (hlsRef.current === hls) {
          hls.destroy();
          hlsRef.current = null;
          tryNext();
        }
      }, 10000);

      return () => {
        clearTimeout(timeout);
        hls.destroy();
        hlsRef.current = null;
      };
    } else if (video.canPlayType('application/vnd.apple.mpegurl') !== '') {
      video.src = streamUrl;
      video.addEventListener('canplay', () => setStatus('playing'), { once: true });
      video.addEventListener('error', () => tryNext(), { once: true });
      video.play().catch(() => {});
    }
  }, [attemptIndex]);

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

  const related = useMemo(() => {
    if (!channel || allChannels.length === 0) return [];
    return allChannels
      .filter((c) => c.category_id === channel.category_id && c.stream_id !== channel.stream_id)
      .slice(0, 20);
  }, [channel, allChannels]);

  const goToChannel = useCallback((ch: Channel) => {
    navigate(`/channel/${ch.stream_id}`, { state: { channel: ch }, replace: true });
  }, [navigate]);

  const handleRetry = () => {
    setAttemptIndex(0);
    setStatus('loading');
  };

  const openInVLC = () => {
    if (!directChannelUrl) return;
    const isAndroid = /android/i.test(navigator.userAgent);
    if (isAndroid) {
      window.location.href = `intent:${directChannelUrl}#Intent;package=org.videolan.vlc;end`;
    } else {
      window.location.href = `vlc://${directChannelUrl}`;
    }
  };

  const copyChannelLink = async () => {
    if (!directChannelUrl) return;
    try {
      await navigator.clipboard.writeText(directChannelUrl);
      showBottomToast('تم نسخ رابط القناة');
    } catch {
      showBottomToast('تعذر نسخ الرابط');
    }
  };

  const openStandaloneWindow = () => {
    if (!directChannelUrl) return;
    window.open(directChannelUrl, '_blank', 'noopener,noreferrer');
  };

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
      <header className="sticky top-0 z-40 bg-card/90 backdrop-blur-sm border-b border-border/50 px-4 py-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Button variant="ghost" size="icon" onClick={() => navigate('/player')} className="shrink-0">
              <ArrowRight className="h-5 w-5" />
            </Button>
            <div className="min-w-0">
              <h1 className="font-bold text-sm truncate">{channel?.name ?? 'قناة'}</h1>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                  <div className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" /> بث مباشر
                </span>
              </div>
            </div>
          </div>
          <Button variant="ghost" size="icon" onClick={toggleFullscreen} className="shrink-0">
            {isFullscreen ? <Minimize className="h-5 w-5" /> : <Maximize className="h-5 w-5" />}
          </Button>
        </div>
      </header>

      <div className="px-4 py-4 space-y-4">
        <div className="rounded-2xl border border-border bg-card/60 p-3">
          <div className="flex items-center gap-2 mb-3 text-sm text-muted-foreground">
            <MonitorPlay className="h-4 w-4 text-primary" />
            <span>مشغل مباشر</span>
          </div>

          <div ref={containerRef} className="relative overflow-hidden rounded-xl bg-black aspect-video w-full">
            {status === 'loading' && (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-black/90">
                <Loader2 className="h-10 w-10 animate-spin text-primary mb-3" />
                <p className="text-sm text-white/70">جاري تحميل القناة...</p>
                {candidateUrlsRef.current.length > 1 && (
                  <p className="text-xs text-white/40 mt-1">
                    محاولة {attemptIndex + 1} من {candidateUrlsRef.current.length}
                  </p>
                )}
              </div>
            )}

            {status === 'error' && (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-black/90 px-4 text-center">
                <p className="text-white font-bold mb-2">تعذر تشغيل القناة</p>
                <p className="text-white/60 text-sm mb-4">جرب إعادة المحاولة أو الخيارات البديلة</p>
                <div className="flex flex-wrap justify-center gap-2">
                  <Button size="sm" onClick={handleRetry}>إعادة المحاولة</Button>
                  <Button size="sm" variant="outline" onClick={openInVLC} className="text-white border-white/20">
                    فتح في VLC
                  </Button>
                  <Button size="sm" variant="outline" onClick={copyChannelLink} className="text-white border-white/20">
                    نسخ رابط القناة
                  </Button>
                  <Button size="sm" variant="outline" onClick={openStandaloneWindow} className="text-white border-white/20">
                    فتح بنافذة مستقلة
                  </Button>
                </div>
              </div>
            )}

            <video
              ref={videoRef}
              className="h-full w-full object-contain bg-black"
              playsInline
              controls
              autoPlay
            />
          </div>

          <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
            <Button variant="outline" onClick={copyChannelLink} className="justify-center gap-2">
              <Copy className="h-4 w-4" />
              نسخ رابط القناة
            </Button>
            <Button variant="outline" onClick={openStandaloneWindow} className="justify-center gap-2">
              <ExternalLink className="h-4 w-4" />
              فتح القناة بنافذة مستقلة
            </Button>
          </div>
        </div>

        <div className="px-1">
          <h2 className="font-bold text-base">{channel?.name}</h2>
          <p className="text-xs text-muted-foreground mt-0.5">قناة مباشرة • Stream ID: {streamId}</p>
        </div>

        {related.length > 0 && (
          <div>
            <h3 className="font-bold text-sm mb-3 text-muted-foreground">قنوات مقترحة ({related.length})</h3>
            <div className="space-y-2">
              {channel && <ChannelCard channel={channel} isActive={true} onClick={() => {}} />}
              {related.map((ch) => (
                <ChannelCard key={ch.stream_id} channel={ch} isActive={false} onClick={() => goToChannel(ch)} />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
