import React, { useEffect, useRef, useState, useCallback } from 'react';

interface VideoPlayerProps {
  url: string;
  title: string;
  onClose: () => void;
  streamType?: 'live' | 'vod' | 'series';
}

const VideoPlayer: React.FC<VideoPlayerProps> = ({ url, title, onClose, streamType = 'live' }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const hideTimeout = useRef<ReturnType<typeof setTimeout>>();
  const progressInterval = useRef<ReturnType<typeof setInterval>>();
  const hlsRef = useRef<any>(null);
  const retryCount = useRef(0);

  const startLoadingAnimation = useCallback(() => {
    setLoadingProgress(0);
    setIsLoading(true);
    let progress = 0;
    progressInterval.current = setInterval(() => {
      progress += Math.random() * 8 + 2;
      if (progress >= 90) progress = 90;
      setLoadingProgress(Math.min(progress, 90));
    }, 200);
  }, []);

  const finishLoading = useCallback(() => {
    if (progressInterval.current) clearInterval(progressInterval.current);
    setLoadingProgress(100);
    setTimeout(() => setIsLoading(false), 300);
  }, []);

  const cleanup = useCallback(() => {
    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }
    if (progressInterval.current) clearInterval(progressInterval.current);
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    cleanup();
    setError(null);
    retryCount.current = 0;
    startLoadingAnimation();

    // Determine if this is HLS (m3u8) or direct video (mp4/ts)
    const isHlsStream = streamType === 'live' || url.includes('.m3u8');
    const isDirectVideo = !isHlsStream; // VOD and Series use mp4

    const handleCanPlay = () => {
      finishLoading();
      video.play().catch(() => {});
    };

    const handleLoadedMetadata = () => {
      finishLoading();
      video.play().catch((e) => {
        console.log('Autoplay prevented by browser:', e);
      });
    };

    const handleError = () => {
      console.error('Video error:', video.error?.code, video.error?.message, url);
      
      // Auto-retry up to 3 times
      if (retryCount.current < 3) {
        retryCount.current++;
        console.log(`Auto-retry ${retryCount.current}/3...`);
        setTimeout(() => {
          video.load();
        }, 1000 * retryCount.current);
        return;
      }
      
      cleanup();
      setIsLoading(false);
      setError('تعذر تشغيل المحتوى');
    };

    video.addEventListener('canplay', handleCanPlay);
    video.addEventListener('loadedmetadata', handleLoadedMetadata);
    video.addEventListener('error', handleError);

    if (isDirectVideo) {
      // VOD / Series → Direct MP4 playback (works on ALL browsers including Safari/iOS)
      console.log('Direct video playback (mp4):', url);
      video.src = url;
      video.load();
    } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
      // Safari/iOS → Native HLS support (no hls.js needed)
      console.log('Native HLS playback (Safari/iOS):', url);
      video.src = url;
      video.load();
    } else {
      // Chrome/Edge/Firefox → Use hls.js for HLS streams
      console.log('hls.js playback:', url);
      import('hls.js').then(({ default: Hls }) => {
        if (Hls.isSupported()) {
          const hls = new Hls({
            maxBufferLength: 30,
            maxMaxBufferLength: 60,
            enableWorker: true,
            xhrSetup: (xhr: XMLHttpRequest) => {
              xhr.withCredentials = false;
            },
          });
          hlsRef.current = hls;
          hls.loadSource(url);
          hls.attachMedia(video);
          hls.on(Hls.Events.MANIFEST_PARSED, () => {
            console.log('HLS manifest parsed');
            finishLoading();
            video.play().catch(() => {});
          });
          hls.on(Hls.Events.ERROR, (_event: any, data: any) => {
            console.error('HLS error:', data.type, data.details, data.fatal);
            if (data.fatal) {
              if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
                if (retryCount.current < 3) {
                  retryCount.current++;
                  console.log(`HLS network error, retry ${retryCount.current}/3...`);
                  hls.startLoad();
                } else {
                  cleanup();
                  setIsLoading(false);
                  setError('تعذر تشغيل القناة - مشكلة في الشبكة');
                }
              } else {
                cleanup();
                setIsLoading(false);
                setError('تعذر تشغيل المحتوى');
              }
            }
          });
        } else {
          // Fallback: try native
          video.src = url;
          video.load();
        }
      });
    }

    return () => {
      video.removeEventListener('canplay', handleCanPlay);
      video.removeEventListener('loadedmetadata', handleLoadedMetadata);
      video.removeEventListener('error', handleError);
      cleanup();
    };
  }, [url, streamType, startLoadingAnimation, finishLoading, cleanup]);

  const resetHideTimer = () => {
    setShowControls(true);
    clearTimeout(hideTimeout.current);
    hideTimeout.current = setTimeout(() => setShowControls(false), 3000);
  };

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      video.play().catch(() => {});
      setIsPlaying(true);
    } else {
      video.pause();
      setIsPlaying(false);
    }
  };

  const toggleFullscreen = () => {
    const video = videoRef.current;
    // iOS Safari doesn't support element fullscreen, use video.webkitEnterFullscreen
    if (document.fullscreenElement) {
      document.exitFullscreen();
    } else if ((video as any)?.webkitEnterFullscreen) {
      // iOS Safari
      (video as any).webkitEnterFullscreen();
    } else {
      containerRef.current?.requestFullscreen();
    }
  };

  const retryPlay = () => {
    setError(null);
    retryCount.current = 0;
    setIsLoading(true);
    setLoadingProgress(0);
    cleanup();
    const video = videoRef.current;
    if (video) {
      video.src = '';
      video.removeAttribute('src');
      // Re-trigger the effect
      setTimeout(() => {
        video.src = url;
        video.load();
      }, 100);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-background animate-fade-in flex items-center justify-center" dir="rtl">
      <div
        ref={containerRef}
        className="relative w-full h-full"
        onMouseMove={resetHideTimer}
        onTouchStart={resetHideTimer}
        onClick={togglePlay}
      >
        <video
          ref={videoRef}
          id="supreme-video-player"
          className="w-full h-full object-contain bg-background"
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          playsInline
          controls={false}
          preload="auto"
          crossOrigin="anonymous"
        />

        {/* Back button - always visible */}
        <button
          onClick={(e) => { e.stopPropagation(); onClose(); }}
          className="absolute top-4 right-4 z-20 w-10 h-10 rounded-full bg-card/80 backdrop-blur-sm flex items-center justify-center text-foreground hover:bg-primary transition-colors"
        >
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M8 4L14 10L8 16" />
          </svg>
        </button>

        {/* Loading Overlay */}
        {isLoading && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-background/95 z-10" onClick={(e) => e.stopPropagation()}>
            <div className="w-16 h-16 rounded-full border-4 border-primary/30 border-t-primary animate-spin mb-6" />
            <p className="font-display text-lg text-foreground mb-4">{title}</p>
            <p className="font-body text-sm text-muted-foreground mb-3">جاري التحميل...</p>
            <div className="w-64 h-2 bg-muted rounded-full overflow-hidden">
              <div
                className="h-full bg-primary rounded-full transition-all duration-300"
                style={{ width: `${loadingProgress}%` }}
              />
            </div>
            <p className="font-body text-xs text-muted-foreground mt-2">{Math.round(loadingProgress)}%</p>
            <button
              onClick={(e) => { e.stopPropagation(); onClose(); }}
              className="mt-6 px-6 py-2 rounded-md bg-card text-foreground font-body text-sm hover:bg-muted transition-colors"
            >
              رجوع
            </button>
          </div>
        )}

        {/* Error Overlay */}
        {error && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-background/95 z-10" onClick={(e) => e.stopPropagation()}>
            <svg width="48" height="48" viewBox="0 0 48 48" className="text-destructive mb-4">
              <circle cx="24" cy="24" r="20" fill="none" stroke="currentColor" strokeWidth="3" />
              <path d="M16 16L32 32M32 16L16 32" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
            </svg>
            <p className="font-display text-lg text-foreground mb-2">{error}</p>
            <p className="font-body text-sm text-muted-foreground mb-6">تحقق من الاتصال بالإنترنت أو جرب محتوى آخر</p>
            <div className="flex gap-3">
              <button
                onClick={(e) => { e.stopPropagation(); onClose(); }}
                className="px-6 py-2 rounded-md bg-card text-foreground font-body text-sm hover:bg-muted transition-colors"
              >
                رجوع
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); retryPlay(); }}
                className="px-6 py-2 rounded-md bg-primary text-primary-foreground font-body text-sm hover:bg-primary/90 transition-colors"
              >
                إعادة المحاولة
              </button>
            </div>
          </div>
        )}

        {/* Overlay Controls */}
        {!isLoading && !error && (
          <div
            className={`absolute inset-0 flex flex-col justify-between transition-opacity duration-300 ${
              showControls ? 'opacity-100' : 'opacity-0 pointer-events-none'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top bar */}
            <div className="flex items-center justify-between p-4 bg-gradient-to-b from-background/80 to-transparent">
              <h2 className="font-display text-lg text-foreground truncate flex-1 mr-12">{title}</h2>
            </div>

            {/* Center play button */}
            <div className="flex items-center justify-center">
              <button
                onClick={togglePlay}
                className="w-20 h-20 rounded-full bg-primary/90 flex items-center justify-center text-primary-foreground hover:bg-primary transition-all"
              >
                {isPlaying ? (
                  <svg width="28" height="28" viewBox="0 0 28 28" fill="currentColor">
                    <rect x="7" y="5" width="5" height="18" rx="1" />
                    <rect x="16" y="5" width="5" height="18" rx="1" />
                  </svg>
                ) : (
                  <svg width="28" height="28" viewBox="0 0 28 28" fill="currentColor">
                    <path d="M8 5L23 14L8 23V5Z" />
                  </svg>
                )}
              </button>
            </div>

            {/* Bottom bar */}
            <div className="flex items-center gap-4 p-4 bg-gradient-to-t from-background/80 to-transparent">
              <button onClick={togglePlay} className="text-foreground hover:text-primary transition-colors">
                {isPlaying ? (
                  <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor"><rect x="5" y="3" width="4" height="14" rx="1" /><rect x="11" y="3" width="4" height="14" rx="1" /></svg>
                ) : (
                  <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor"><path d="M5 3L17 10L5 17V3Z" /></svg>
                )}
              </button>
              <div className="flex-1" />
              <button onClick={toggleFullscreen} className="text-foreground hover:text-primary transition-colors">
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M3 7V3H7M13 3H17V7M17 13V17H13M7 17H3V13" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default VideoPlayer;
