import React, { useMemo, useRef, useState } from 'react';
import { buildEmbeddedPlayerUrl, type EmbeddedPlayerType } from '@/lib/playerEmbed';

interface VideoPlayerProps {
  url: string;
  title: string;
  onClose: () => void;
  streamType?: 'live' | 'vod' | 'series';
}

const VideoPlayer: React.FC<VideoPlayerProps> = ({ url, title, onClose, streamType = 'live' }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [frameKey, setFrameKey] = useState(0);

  const embeddedType: EmbeddedPlayerType = streamType === 'vod' ? 'vod' : streamType;
  const playerUrl = useMemo(
    () => buildEmbeddedPlayerUrl(url, embeddedType),
    [url, embeddedType, frameKey]
  );

  const toggleFullscreen = async () => {
    if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => {});
      return;
    }

    await containerRef.current?.requestFullscreen?.().catch(() => {});
  };

  return (
    <div className="fixed inset-0 z-50 bg-background/95 backdrop-blur-sm flex items-center justify-center" dir="rtl">
      <div ref={containerRef} className="relative w-full h-full bg-background">
        <div className="absolute top-4 right-4 left-4 z-20 flex items-center justify-between gap-3">
          <button
            onClick={onClose}
            className="h-10 px-4 rounded-full bg-card/90 border border-border text-foreground text-sm hover:bg-muted transition-colors"
          >
            رجوع
          </button>

          <div className="min-w-0 px-4 py-2 rounded-full bg-card/90 border border-border text-center">
            <p className="text-sm font-medium text-foreground truncate">{title}</p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setIsLoading(true);
                setFrameKey((value) => value + 1);
              }}
              className="h-10 px-4 rounded-full bg-card/90 border border-border text-foreground text-sm hover:bg-muted transition-colors"
            >
              إعادة التحميل
            </button>
            <button
              onClick={toggleFullscreen}
              className="h-10 px-4 rounded-full bg-card/90 border border-border text-foreground text-sm hover:bg-muted transition-colors"
            >
              تكبير
            </button>
          </div>
        </div>

        {isLoading && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-background">
            <div className="h-14 w-14 rounded-full border-4 border-primary/20 border-t-primary animate-spin" />
            <p className="mt-4 text-sm text-muted-foreground">جاري تجهيز المشغل...</p>
          </div>
        )}

        <iframe
          key={frameKey}
          src={playerUrl}
          title={title}
          className="h-full w-full border-0 bg-background"
          allow="autoplay; fullscreen; picture-in-picture"
          allowFullScreen
          loading="eager"
          onLoad={() => setIsLoading(false)}
        />
      </div>
    </div>
  );
};

export default VideoPlayer;
