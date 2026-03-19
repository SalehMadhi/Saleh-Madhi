import React, { useEffect, useRef, useState, useCallback } from 'react';
import Hls from 'hls.js';

interface VideoPlayerProps {
  url: string;
  title: string;
  onClose: () => void;
  streamType?: 'live' | 'vod' | 'series';
}

/**
 * Attempts to derive multiple candidate URLs for a stream:
 * 1. HTTPS direct (same URL but with https://)
 * 2. Original URL as-is
 * 3. Proxied URL via video-proxy Edge Function
 */
function buildCandidateUrls(originalUrl: string): string[] {
  const candidates: string[] = [];

  // If URL is already a proxy URL, just use it
  if (originalUrl.includes('/functions/v1/video-proxy')) {
    // Extract the inner URL from proxy
    try {
      const u = new URL(originalUrl);
      const innerUrl = u.searchParams.get('url');
      if (innerUrl) {
        // Try HTTPS direct first
        if (innerUrl.startsWith('http://')) {
          candidates.push(innerUrl.replace('http://', 'https://'));
        }
        // Then original direct
        candidates.push(innerUrl);
      }
    } catch { /* ignore */ }
    // Always keep the proxy URL as last resort
    candidates.push(originalUrl);
    return candidates;
  }

  // For non-proxy URLs
  if (originalUrl.startsWith('http://')) {
    candidates.push(originalUrl.replace('http://', 'https://'));
  }
  candidates.push(originalUrl);

  // Add proxy fallback
  const proxyBase = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/video-proxy`;
  const anonKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  candidates.push(`${proxyBase}?apikey=${encodeURIComponent(anonKey)}&url=${encodeURIComponent(originalUrl)}`);

  return candidates;
}

const VideoPlayer: React.FC<VideoPlayerProps> = ({ url, title, onClose, streamType = 'live' }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const [status, setStatus] = useState<'loading' | 'playing' | 'error'>('loading');
  const [errorMsg, setErrorMsg] = useState('');
  const [currentAttempt, setCurrentAttempt] = useState(0);
  const candidateUrls = useRef<string[]>([]);
  const attemptIndexRef = useRef(0);

  const isHLS = streamType === 'live' || streamType === 'series' || url.includes('.m3u8');

  const cleanup = useCallback(() => {
    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.removeAttribute('src');
      videoRef.current.load();
    }
  }, []);

  const tryNextCandidate = useCallback(() => {
    const nextIdx = attemptIndexRef.current + 1;
    if (nextIdx < candidateUrls.current.length) {
      attemptIndexRef.current = nextIdx;
      setCurrentAttempt(nextIdx);
    } else {
      setStatus('error');
      setErrorMsg('تعذر تشغيل المحتوى — جرب الفتح في مشغل خارجي');
    }
  }, []);

  const loadStream = useCallback((streamUrl: string) => {
    cleanup();
    const video = videoRef.current;
    if (!video) return;

    setStatus('loading');

    if (isHLS) {
      if (Hls.isSupported()) {
        const hls = new Hls({
          maxBufferLength: 30,
          maxMaxBufferLength: 60,
          enableWorker: true,
          xhrSetup: (xhr: XMLHttpRequest, xhrUrl: string) => {
            // For proxy URLs, add apikey header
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
            console.warn(`[Player] HLS fatal error on attempt ${attemptIndexRef.current}:`, data.type, data.details);
            hls.destroy();
            hlsRef.current = null;
            tryNextCandidate();
          }
        });

        // Timeout: if no manifest after 10s, try next
        const timeout = setTimeout(() => {
          if (status === 'loading' && hlsRef.current === hls) {
            console.warn('[Player] Timeout, trying next candidate');
            hls.destroy();
            hlsRef.current = null;
            tryNextCandidate();
          }
        }, 10000);

        hls.on(Hls.Events.MANIFEST_PARSED, () => clearTimeout(timeout));

        return () => clearTimeout(timeout);
      } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
        // Safari native HLS
        video.src = streamUrl;
        video.addEventListener('canplay', () => setStatus('playing'), { once: true });
        video.addEventListener('error', () => tryNextCandidate(), { once: true });
        video.play().catch(() => {});
      }
    } else {
      // VOD: mp4/mkv direct playback
      video.src = streamUrl;
      video.addEventListener('canplay', () => setStatus('playing'), { once: true });
      video.addEventListener('error', () => tryNextCandidate(), { once: true });
      video.play().catch(() => {});
    }
  }, [cleanup, isHLS, tryNextCandidate, status]);

  // Initialize candidate URLs and start first attempt
  useEffect(() => {
    candidateUrls.current = buildCandidateUrls(url);
    attemptIndexRef.current = 0;
    setCurrentAttempt(0);
    setStatus('loading');
    setErrorMsg('');
  }, [url]);

  // Load stream whenever currentAttempt changes
  useEffect(() => {
    const candidates = candidateUrls.current;
    if (candidates.length === 0) return;
    const streamUrl = candidates[currentAttempt];
    if (!streamUrl) return;

    console.log(`[Player] Attempt ${currentAttempt + 1}/${candidates.length}: ${streamUrl.substring(0, 80)}...`);
    loadStream(streamUrl);

    return () => cleanup();
  }, [currentAttempt, loadStream, cleanup]);

  const toggleFullscreen = async () => {
    if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => {});
    } else {
      await containerRef.current?.requestFullscreen?.().catch(() => {});
    }
  };

  const handleRetry = () => {
    attemptIndexRef.current = 0;
    setCurrentAttempt(0);
    setStatus('loading');
  };

  // Build VLC link from original URL
  const getDirectUrl = () => {
    const candidates = candidateUrls.current;
    // Use the original (non-proxy) URL for VLC
    return candidates.find(u => !u.includes('/functions/v1/')) || candidates[0] || url;
  };

  const openInVLC = () => {
    const directUrl = getDirectUrl();
    const isAndroid = /android/i.test(navigator.userAgent);
    if (isAndroid) {
      window.location.href = `intent:${directUrl}#Intent;package=org.videolan.vlc;end`;
    } else {
      window.location.href = `vlc://${directUrl}`;
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-background/95 backdrop-blur-sm flex items-center justify-center" dir="rtl">
      <div ref={containerRef} className="relative w-full h-full bg-black">
        {/* Controls overlay */}
        <div className="absolute top-4 right-4 left-4 z-20 flex items-center justify-between gap-3">
          <button
            onClick={onClose}
            className="h-10 px-4 rounded-full bg-black/70 border border-white/20 text-white text-sm hover:bg-black/90 transition-colors"
          >
            رجوع
          </button>

          <div className="min-w-0 px-4 py-2 rounded-full bg-black/70 border border-white/20 text-center">
            <p className="text-sm font-medium text-white truncate">{title}</p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleRetry}
              className="h-10 px-4 rounded-full bg-black/70 border border-white/20 text-white text-sm hover:bg-black/90 transition-colors"
            >
              إعادة
            </button>
            <button
              onClick={toggleFullscreen}
              className="h-10 px-4 rounded-full bg-black/70 border border-white/20 text-white text-sm hover:bg-black/90 transition-colors"
            >
              تكبير
            </button>
          </div>
        </div>

        {/* Loading state */}
        {status === 'loading' && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-black">
            <div className="h-14 w-14 rounded-full border-4 border-primary/20 border-t-primary animate-spin" />
            <p className="mt-4 text-sm text-white/70">
              جاري تجهيز البث...
              {candidateUrls.current.length > 1 && (
                <span className="block text-xs mt-1 text-white/40">
                  محاولة {currentAttempt + 1} من {candidateUrls.current.length}
                </span>
              )}
            </p>
          </div>
        )}

        {/* Error state */}
        {status === 'error' && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-black px-6 text-center">
            <svg width="48" height="48" viewBox="0 0 48 48" className="text-destructive mb-4">
              <circle cx="24" cy="24" r="20" fill="none" stroke="currentColor" strokeWidth="3"/>
              <path d="M16 16L32 32M32 16L16 32" stroke="currentColor" strokeWidth="3" strokeLinecap="round"/>
            </svg>
            <h2 className="text-lg font-bold text-white mb-2">تعذر تشغيل المحتوى</h2>
            <p className="text-sm text-white/60 mb-6">{errorMsg}</p>
            <div className="flex gap-3">
              <button onClick={handleRetry} className="px-6 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-medium">
                إعادة المحاولة
              </button>
              <button onClick={openInVLC} className="px-6 py-2.5 rounded-xl bg-white/10 text-white text-sm font-medium border border-white/20">
                فتح في VLC
              </button>
              <button onClick={onClose} className="px-6 py-2.5 rounded-xl bg-white/10 text-white text-sm font-medium border border-white/20">
                إغلاق
              </button>
            </div>
          </div>
        )}

        {/* Video element */}
        <video
          ref={videoRef}
          className="h-full w-full object-contain bg-black"
          playsInline
          controls
          autoPlay
        />
      </div>
    </div>
  );
};

export default VideoPlayer;
