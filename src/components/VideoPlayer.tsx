import React, { useEffect, useRef, useState } from 'react';

interface VideoPlayerProps {
  url: string;
  title: string;
  onClose: () => void;
}

const VideoPlayer: React.FC<VideoPlayerProps> = ({ url, title, onClose }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const hideTimeout = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const isHls = url.endsWith('.m3u8');
    
    if (isHls) {
      if (video.canPlayType('application/vnd.apple.mpegurl')) {
        video.src = url;
      } else {
        import('hls.js').then(({ default: Hls }) => {
          if (Hls.isSupported()) {
            const hls = new Hls();
            hls.loadSource(url);
            hls.attachMedia(video);
            hls.on(Hls.Events.MANIFEST_PARSED, () => {
              video.play().catch(() => {});
            });
          }
        });
        return;
      }
    } else {
      video.src = url;
    }

    video.play().catch(() => {});
  }, [url]);

  const resetHideTimer = () => {
    setShowControls(true);
    clearTimeout(hideTimeout.current);
    hideTimeout.current = setTimeout(() => setShowControls(false), 3000);
  };

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      video.play();
      setIsPlaying(true);
    } else {
      video.pause();
      setIsPlaying(false);
    }
  };

  const toggleFullscreen = () => {
    if (document.fullscreenElement) {
      document.exitFullscreen();
    } else {
      containerRef.current?.requestFullscreen();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-background animate-fade-in flex items-center justify-center" dir="rtl">
      <div
        ref={containerRef}
        className="relative w-full h-full"
        onMouseMove={resetHideTimer}
        onClick={togglePlay}
      >
        <video
          ref={videoRef}
          className="w-full h-full object-contain bg-background"
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
        />

        {/* Overlay Controls */}
        <div
          className={`absolute inset-0 flex flex-col justify-between transition-opacity duration-300 ${
            showControls ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Top bar */}
          <div className="flex items-center justify-between p-4 bg-gradient-to-b from-background/80 to-transparent">
            <h2 className="font-display text-lg text-foreground truncate">{title}</h2>
            <button
              onClick={onClose}
              className="w-10 h-10 rounded-full bg-card/80 flex items-center justify-center text-foreground hover:bg-primary transition-colors"
            >
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                <path d="M4 4L14 14M14 4L4 14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
          </div>

          {/* Center play button */}
          <div className="flex items-center justify-center">
            <button
              onClick={togglePlay}
              className="w-20 h-20 rounded-full bg-primary/90 flex items-center justify-center text-primary-foreground hover:bg-primary transition-all animate-pulse-glow"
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
      </div>
    </div>
  );
};

export default VideoPlayer;
