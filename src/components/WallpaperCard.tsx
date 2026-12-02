import { useRef, useState } from 'react';
import {
  Check,
  Download,
  Heart,
  Pause,
  Play,
  Share2,
  Smartphone,
} from 'lucide-react';
import type { WallpaperItem } from '../shared/types';
import { exportWallpaperFile, formatCompactCount } from '../utils/wallpaperStudio';
import { WallpaperMedia } from './WallpaperMedia';

interface WallpaperCardProps {
  item: WallpaperItem;
  isLiked: boolean;
  onToggleLike: (item: WallpaperItem) => void;
  onDownloadComplete: (item: WallpaperItem) => void;
  onSetWallpaper: (item: WallpaperItem) => void;
  onShare: (item: WallpaperItem) => void;
  onOpenPreview: (item: WallpaperItem) => void;
}

export function WallpaperCard({
  item,
  isLiked,
  onToggleLike,
  onDownloadComplete,
  onSetWallpaper,
  onShare,
  onOpenPreview,
}: WallpaperCardProps) {
  const [downloadState, setDownloadState] = useState<'idle' | 'downloading' | 'downloaded'>('idle');
  const [progress, setProgress] = useState(0);
  const [isPlayingLive, setIsPlayingLive] = useState(false);
  const [showHeartBurst, setShowHeartBurst] = useState(false);
  const lastTapRef = useRef<number>(0);

  const handleMediaTap = () => {
    const now = Date.now();
    if (now - lastTapRef.current < 280) {
      // TikTok double-tap like
      if (!isLiked) {
        onToggleLike(item);
      }
      setShowHeartBurst(true);
      setTimeout(() => setShowHeartBurst(false), 700);
    } else {
      onOpenPreview(item);
    }
    lastTapRef.current = now;
  };

  const handleDownload = async () => {
    if (downloadState === 'downloading') return;
    setDownloadState('downloading');
    setProgress(8);

    // Smooth Play Store progress simulation synced with real file export
    let simulated = 8;
    const timer = window.setInterval(() => {
      simulated = Math.min(88, simulated + 14);
      setProgress(simulated);
    }, 120);

    try {
      await exportWallpaperFile(item, (realPct) => {
        if (realPct >= simulated) {
          setProgress(realPct);
        }
      });
      window.clearInterval(timer);
      setProgress(100);
      setDownloadState('downloaded');
      onDownloadComplete(item);
    } catch {
      window.clearInterval(timer);
      setDownloadState('idle');
      setProgress(0);
    }
  };

  return (
    <article className="group flex flex-col rounded-2xl bg-[#13161E] border border-white/[0.08] overflow-hidden transition-transform duration-200">
      {/* 9:16 Media Canvas */}
      <div
        role="button"
        tabIndex={0}
        onClick={handleMediaTap}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpenPreview(item);
          }
        }}
        className="relative aspect-[9/16] w-full overflow-hidden bg-zinc-950 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
      >
        <WallpaperMedia
          item={item}
          isPlaying={isPlayingLive}
          className="transition-transform duration-300 group-hover:scale-[1.03]"
        />

        {/* Measured top & bottom scrims for WCAG AA legibility */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-black/70 via-black/25 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/85 via-black/45 to-transparent" />

        {/* TikTok Double-Tap Heart Burst */}
        {showHeartBurst && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <Heart className="w-20 h-20 text-[#FE2C55] fill-[#FE2C55] animate-heart-burst drop-shadow-[0_8px_24px_rgba(254,44,85,0.65)]" />
          </div>
        )}

        {/* Top-Right TikTok Like + Share Overlay */}
        <div
          className="absolute top-2.5 right-2.5 flex flex-col items-center gap-2 z-10"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => {
              onToggleLike(item);
              if (!isLiked) {
                setShowHeartBurst(true);
                setTimeout(() => setShowHeartBurst(false), 700);
              }
            }}
            aria-label={isLiked ? `Unlike ${item.title}` : `Like ${item.title}`}
            className="min-w-[44px] min-h-[44px] flex flex-col items-center justify-center rounded-xl bg-black/50 backdrop-blur-md border border-white/10 text-white active:scale-90 transition-transform"
          >
            <Heart
              className={`w-5 h-5 transition-transform duration-200 ${
                isLiked
                  ? 'text-[#FE2C55] fill-[#FE2C55] scale-110'
                  : 'text-white'
              }`}
            />
            <span className="text-[10px] font-mono tabular-nums font-medium mt-0.5 text-slate-100">
              {formatCompactCount(item.likes)}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onShare(item)}
            aria-label={`Share ${item.title}`}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-black/50 backdrop-blur-md border border-white/10 text-white active:scale-90 transition-transform"
          >
            <Share2 className="w-4 h-4" />
          </button>
        </div>

        {/* Live Wallpaper Play Preview Button */}
        {item.isLive && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsPlayingLive((prev) => !prev);
            }}
            aria-label={isPlayingLive ? `Pause preview for ${item.title}` : `Play preview for ${item.title}`}
            className="absolute top-2.5 left-2.5 z-10 min-h-[44px] px-3 flex items-center gap-1.5 rounded-xl bg-black/60 backdrop-blur-md border border-white/15 text-xs font-semibold text-white active:scale-95 transition-transform"
          >
            {isPlayingLive ? (
              <>
                <Pause className="w-3.5 h-3.5 text-emerald-400 fill-emerald-400" />
                <span>Playing</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 text-emerald-400 fill-emerald-400" />
                <span>Play preview</span>
              </>
            )}
          </button>
        )}

        {/* Bottom Title & Unboxed Metadata */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 p-3 z-10">
          <h3 className="font-display text-sm font-semibold text-white truncate">
            {item.title}
          </h3>
          <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-300">
            <span className="truncate">{item.category}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums whitespace-nowrap">
              {formatCompactCount(item.downloads)} downloads
            </span>
          </div>
        </div>
      </div>

      {/* Play Store Action Dock */}
      <div className="p-2.5 flex flex-col gap-2 bg-[#13161E]">
        {/* Play Store Progress Download Button */}
        <button
          type="button"
          onClick={handleDownload}
          disabled={downloadState === 'downloading'}
          className={`relative w-full min-h-[44px] rounded-xl overflow-hidden flex items-center justify-center gap-2 text-xs font-semibold tracking-tight transition-colors active:scale-[0.98] ${
            downloadState === 'downloaded'
              ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/35'
              : downloadState === 'downloading'
                ? 'bg-zinc-900 text-white border border-emerald-500/40'
                : 'bg-[#01875F] hover:bg-[#02996B] text-white'
          }`}
        >
          {downloadState === 'downloading' && (
            <div
              className="absolute inset-y-0 left-0 bg-[#01875F]/75 transition-[width] duration-150"
              style={{ width: `${progress}%` }}
            />
          )}
          <span className="relative z-10 flex items-center gap-1.5 whitespace-nowrap">
            {downloadState === 'downloading' ? (
              <span className="font-mono tabular-nums">Downloading... {progress}%</span>
            ) : downloadState === 'downloaded' ? (
              <>
                <Check className="w-4 h-4 text-emerald-400" />
                <span>Downloaded</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                <span>Download</span>
              </>
            )}
          </span>
        </button>

        {/* Set as Wallpaper */}
        <button
          type="button"
          onClick={() => onSetWallpaper(item)}
          className="w-full min-h-[44px] px-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.08] text-xs font-medium text-slate-100 flex items-center justify-center gap-1.5 active:scale-[0.98] transition-colors whitespace-nowrap"
        >
          <Smartphone className="w-3.5 h-3.5 text-emerald-400" />
          <span>Set as Wallpaper</span>
        </button>
      </div>
    </article>
  );
}
