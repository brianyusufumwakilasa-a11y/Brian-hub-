import { useEffect, useRef, useState } from 'react';
import { Image as ImageIcon } from 'lucide-react';
import type { WallpaperItem } from '../shared/types';
import { renderWallpaperToCanvas } from '../utils/wallpaperStudio';

interface WallpaperMediaProps {
  item: WallpaperItem;
  isPlaying?: boolean;
  className?: string;
  highRes?: boolean;
}

export function WallpaperMedia({
  item,
  isPlaying = false,
  className = '',
  highRes = false,
}: WallpaperMediaProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const isCanvasArtwork =
    item.mediaType === 'procedural' ||
    item.mediaType === 'procedural-live' ||
    (item.mediaType === 'image' && (!item.url || imgFailed));

  useEffect(() => {
    setImgFailed(false);
  }, [item.id, item.url]);

  useEffect(() => {
    if (!isCanvasArtwork) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    let rafId = 0;
    const start = performance.now();

    if (item.isLive && isPlaying) {
      const renderLoop = (now: number) => {
        const elapsed = (now - start) / 1000;
        renderWallpaperToCanvas(canvas, item, elapsed);
        rafId = requestAnimationFrame(renderLoop);
      };
      rafId = requestAnimationFrame(renderLoop);
      return () => cancelAnimationFrame(rafId);
    }

    renderWallpaperToCanvas(canvas, item, 1.2);
    return undefined;
  }, [isCanvasArtwork, item, isPlaying]);

  useEffect(() => {
    if (item.mediaType !== 'video') return;
    const video = videoRef.current;
    if (!video) return;
    if (isPlaying) {
      video.play().catch(() => {});
    } else {
      video.pause();
    }
  }, [isPlaying, item.mediaType]);

  if (item.mediaType === 'video' && item.url) {
    return (
      <div className={`relative w-full h-full bg-zinc-950 overflow-hidden ${className}`}>
        <video
          ref={videoRef}
          src={item.url}
          muted
          loop
          playsInline
          preload="metadata"
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  if (item.mediaType === 'image' && item.url && !imgFailed) {
    return (
      <div className={`relative w-full h-full bg-zinc-950 overflow-hidden ${className}`}>
        <img
          src={item.url}
          alt={item.title}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
        {item.nameOnWallpaper && (
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none bg-gradient-to-b from-black/10 via-black/40 to-black/15 px-4 text-center">
            <span className="font-display font-extrabold text-3xl sm:text-4xl tracking-tight text-white drop-shadow-[0_4px_20px_rgba(0,0,0,0.85)]">
              {item.nameOnWallpaper}
            </span>
            <span className="mt-2 h-0.5 w-12 bg-emerald-400/90 rounded-full" />
          </div>
        )}
      </div>
    );
  }

  if (isCanvasArtwork) {
    return (
      <canvas
        ref={canvasRef}
        width={highRes ? 720 : 360}
        height={highRes ? 1280 : 640}
        aria-label={item.title}
        className={`w-full h-full object-cover block ${className}`}
      />
    );
  }

  return (
    <div
      className={`w-full h-full flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-zinc-900 to-zinc-950 text-zinc-400 p-4 text-center ${className}`}
    >
      <ImageIcon className="w-8 h-8 text-emerald-400/70" />
      <span className="text-xs font-medium text-zinc-300">{item.title}</span>
    </div>
  );
}
