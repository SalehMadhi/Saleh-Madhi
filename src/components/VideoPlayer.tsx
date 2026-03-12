import React, { useEffect, useRef, useState, useCallback } from 'react';

interface VideoPlayerProps {
  url: string;
  title: string;
  onClose: () => void;
  streamType?: 'live' | 'vod' | 'series';
}

const ERROR_MESSAGES: Record<number, string> = {
  1: 'خطأ في جلب الفيديو - تم إلغاء التحميل (MEDIA_ERR_ABORTED)',
  2: 'خطأ في الاتصال بالخادم - تعذر تحميل الفيديو (MEDIA_ERR_NETWORK)',
  3: 'فشل في فك تشفير الفيديو - الملف تالف أو غير مدعوم (MEDIA_ERR_DECODE)',
  4: 'المتصفح لا يدعم هذه الصيغة (MEDIA_ERR_SRC_NOT_SUPPORTED)',
};

const APP_VERSION = '2.5.0';

/** Redact credentials from Xtream-style URLs: /type/username/password/id → /type/[redacted]/[redacted]/id */
function redactUrl(url: string): string {
  try {
    return url.replace(/(\/(?:live|movie|series)\/)([^/]+)\/([^/]+)\//g, '$1[redacted]/[redacted]/');
  } catch {
    return '[URL redacted]';
  }
}

/** Get the correct VLC URL based on device and content type */
function getVLCUrl(streamUrl: string, type: 'live' | 'movie' | 'series'): string {
  const isAndroid = /android/i.test(navigator.userAgent);
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  try {
    const parsed = new URL(streamUrl);
    if (isAndroid) {
      return 'intent://' + parsed.host + parsed.pathname +
             '#Intent;scheme=http;package=org.videolan.vlc;end';
    }
  } catch {}
  if (isIOS) {
    return 'vlc://' + streamUrl;
  }
  return 'vlc://' + streamUrl;
}

const VideoPlayer: React.FC<VideoPlayerProps> = ({ url, title, onClose, streamType = 'live' }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [errorDetails, setErrorDetails] = useState<string | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  
  const hideTimeout = useRef<ReturnType<typeof setTimeout>>();
  const progressInterval = useRef<ReturnType<typeof setInterval>>();
  const hlsRef = useRef<any>(null);
  const retryCount = useRef(0);

  const startLoadingAnimation = useCallback(() => {
    setLoadingProgress(0);
    setIsLoading(true);
    setError(null);
    setErrorDetails(null);
    setShowDetails(false);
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

  const showError = useCallback((message: string, details?: string) => {
    cleanup();
    if (progressInterval.current) clearInterval(progressInterval.current);
    setIsLoading(false);
    setError(message);
    setErrorDetails(details || null);
  }, [cleanup]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !url) return;

    cleanup();
    setError(null);
    setErrorDetails(null);
    setShowDetails(false);
    retryCount.current = 0;
    startLoadingAnimation();

    // Use original URL directly - no .mp4 to .m3u8 conversion
    const effectiveUrl = url;
    const fallbackUrl: string | null = null;

    const isHLS = streamType === 'live' || effectiveUrl.endsWith('.m3u8');
    const isNativeHLS = video.canPlayType('application/vnd.apple.mpegurl') !== '';

    console.log(`[VideoPlayer] URL: ${effectiveUrl}, type=${streamType}, isHLS=${isHLS}`);

    const handleCanPlay = () => {
      finishLoading();
      video.play().catch(() => {});
    };

    const handleLoadedMetadata = () => {
      finishLoading();
      video.play().catch((e) => {
        console.log('Autoplay prevented:', e.message);
      });
    };

    const handleError = () => {
      const code = video.error?.code || 0;
      const nativeMsg = video.error?.message || '';
      const friendlyMsg = ERROR_MESSAGES[code] || 'تعذر تشغيل المحتوى';
      
      console.error(`[VideoPlayer] Error code=${code}, msg="${nativeMsg}", url=${effectiveUrl}, type=${streamType}`);

      // Auto-retry up to 3 times for network errors
      if (code === 2 && retryCount.current < 3) {
        retryCount.current++;
        console.log(`[VideoPlayer] Auto-retry ${retryCount.current}/3...`);
        setTimeout(() => {
          video.src = effectiveUrl;
          video.load();
        }, 1000 * retryCount.current);
        return;
      }

      const isMixed = effectiveUrl.startsWith('http://') && window.location.protocol === 'https:';
      
      if (isMixed || code === 4) {
        showError(
          'تعذّر تشغيل هذا المحتوى في المتصفح مباشرة',
          `Error Code: ${code}\nStream Type: ${streamType}\nURL: ${effectiveUrl}\nFallback: ${fallbackUrl}\n\n⚠️ قد يكون السبب قيود CORS أو Mixed Content.`
        );
      } else {
        showError(friendlyMsg, `Error Code: ${code}\nMessage: ${nativeMsg}\nStream Type: ${streamType}\nURL: ${effectiveUrl}`);
      }
    };

    video.addEventListener('canplay', handleCanPlay);
    video.addEventListener('loadedmetadata', handleLoadedMetadata);
    video.addEventListener('error', handleError);

    // Load with hls.js for all HLS content
    const loadWithHls = (sourceUrl: string, isFallbackAttempt = false) => {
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
          hls.loadSource(sourceUrl);
          hls.attachMedia(video);
          hls.on(Hls.Events.MANIFEST_PARSED, () => {
            console.log('[VideoPlayer] HLS manifest parsed:', sourceUrl);
            finishLoading();
            video.play().catch(() => {});
          });
          hls.on(Hls.Events.ERROR, (_event: any, data: any) => {
            console.error('[VideoPlayer] HLS error:', data.type, data.details, data.fatal);
            if (data.fatal) {
              // If primary URL failed and we have a fallback, try it
              if (!isFallbackAttempt && fallbackUrl) {
                console.log(`[VideoPlayer] Primary failed, trying fallback: ${fallbackUrl}`);
                hls.destroy();
                hlsRef.current = null;
                loadWithHls(fallbackUrl, true);
                return;
              }
              if (data.type === Hls.ErrorTypes.NETWORK_ERROR && retryCount.current < 3) {
                retryCount.current++;
                console.log(`[VideoPlayer] HLS network retry ${retryCount.current}/3...`);
                hls.startLoad();
              } else if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
                showError('خطأ في الاتصال بالخادم', `HLS Network Error\nDetails: ${data.details}\nURL: ${sourceUrl}`);
              } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
                showError('فشل في فك تشفير الفيديو', `HLS Media Error\nDetails: ${data.details}`);
              } else {
                showError('تعذر تشغيل المحتوى', `HLS Fatal Error\nType: ${data.type}\nDetails: ${data.details}`);
              }
            }
          });
        } else {
          video.src = sourceUrl;
          video.load();
        }
      });
    };

    if (isNativeHLS && isHLS) {
      // Safari/iOS: native HLS
      console.log(`[VideoPlayer] Safari native HLS: ${effectiveUrl}`);
      video.src = effectiveUrl;
      video.load();
    } else if (isHLS) {
      // Chrome/Edge/Firefox → hls.js
      console.log(`[VideoPlayer] hls.js playback: ${effectiveUrl}`);
      loadWithHls(effectiveUrl);
    } else {
      // Plain MP4 direct
      console.log(`[VideoPlayer] Direct MP4: ${effectiveUrl}`);
      video.src = effectiveUrl;
      video.load();
    }

    return () => {
      video.removeEventListener('canplay', handleCanPlay);
      video.removeEventListener('loadedmetadata', handleLoadedMetadata);
      video.removeEventListener('error', handleError);
      cleanup();
    };
  }, [url, streamType, startLoadingAnimation, finishLoading, cleanup, showError]);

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
    if (document.fullscreenElement) {
      document.exitFullscreen();
    } else if ((video as any)?.webkitEnterFullscreen) {
      (video as any).webkitEnterFullscreen();
    } else {
      containerRef.current?.requestFullscreen();
    }
  };

  const retryPlay = () => {
    setError(null);
    setErrorDetails(null);
    setShowDetails(false);
    retryCount.current = 0;
    cleanup();
    const video = videoRef.current;
    if (video) {
      video.pause();
      video.removeAttribute('src');
      video.load();
    }
    // Re-trigger effect by forcing a state update
    startLoadingAnimation();
    setTimeout(() => {
      if (videoRef.current) {
        videoRef.current.src = url;
        videoRef.current.load();
      }
    }, 200);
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
          crossOrigin="anonymous"
          // @ts-ignore webkit-playsinline for older Safari
          webkit-playsinline=""
          controls={false}
          preload="auto"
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
        {isLoading && !error && (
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

        {/* Error Overlay with Arabic messages + Technical Details */}
        {error && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-background/95 z-10 p-6" onClick={(e) => e.stopPropagation()}>
            <svg width="48" height="48" viewBox="0 0 48 48" className="text-destructive mb-4">
              <circle cx="24" cy="24" r="20" fill="none" stroke="currentColor" strokeWidth="3" />
              <path d="M16 16L32 32M32 16L16 32" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
            </svg>
            <p className="font-display text-lg text-foreground mb-2 text-center">{error}</p>
            <p className="font-body text-sm text-muted-foreground mb-4 text-center">
              {error?.includes('تعذّر تشغيل هذا المحتوى')
                ? 'يمكنك تشغيله عبر تطبيق VLC'
                : 'تحقق من الاتصال بالإنترنت أو جرب محتوى آخر'}
            </p>
            
            {/* VLC + Copy buttons - ALWAYS visible on error */}
            <div className="flex flex-col items-center gap-3 mb-4">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  const vlcType = streamType === 'live' ? 'live' : streamType === 'series' ? 'series' : 'movie';
                  window.location.href = getVLCUrl(url, vlcType);
                }}
                className="px-6 py-3 rounded-lg bg-primary text-primary-foreground font-body text-sm hover:bg-primary/90 transition-colors flex items-center gap-2"
              >
                <svg width="18" height="18" viewBox="0 0 18 18" fill="currentColor">
                  <path d="M3 3L15 9L3 15V3Z" />
                </svg>
                تشغيل في VLC
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  navigator.clipboard.writeText(url);
                  alert('تم نسخ الرابط');
                }}
                className="px-6 py-3 rounded-lg bg-card text-foreground font-body text-sm hover:bg-muted transition-colors flex items-center gap-2 border border-border"
              >
                <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                  <rect x="6" y="6" width="10" height="10" rx="2" />
                  <path d="M12 6V4a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2" />
                </svg>
                نسخ الرابط
              </button>
              <p className="font-body text-xs text-muted-foreground text-center">
                يجب أن يكون تطبيق VLC مثبتاً على جهازك
              </p>
            </div>

            {/* Technical Details toggle */}
            {errorDetails && (
              <div className="w-full max-w-md mb-4">
                <button
                  onClick={() => setShowDetails(!showDetails)}
                  className="font-body text-xs text-primary hover:text-primary/80 transition-colors mb-2"
                >
                  {showDetails ? '▲ إخفاء التفاصيل التقنية' : '▼ تفاصيل تقنية'}
                </button>
                {showDetails && (
                  <pre className="bg-card border border-border rounded-lg p-3 text-xs text-muted-foreground font-mono overflow-x-auto whitespace-pre-wrap break-all max-h-40 overflow-y-auto" dir="ltr">
                    {errorDetails}
                    {`\nVersion: ${APP_VERSION}`}
                  </pre>
                )}
              </div>
            )}

            <div className="flex gap-3">
              <button
                onClick={(e) => { e.stopPropagation(); onClose(); }}
                className="px-6 py-2 rounded-md bg-card text-foreground font-body text-sm hover:bg-muted transition-colors"
              >
                رجوع
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); retryPlay(); }}
                className="px-6 py-2 rounded-md bg-muted text-foreground font-body text-sm hover:bg-muted/80 transition-colors"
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
