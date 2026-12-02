import { useState } from 'react';
import {
  Check,
  Download,
  Heart,
  Home,
  Lock,
  Pause,
  Play,
  Share2,
  Smartphone,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import type { WallpaperItem } from '../shared/types';
import { exportWallpaperFile, formatCompactCount } from '../utils/wallpaperStudio';
import { WallpaperMedia } from './WallpaperMedia';

interface FullscreenPreviewModalProps {
  item: WallpaperItem;
  isLiked: boolean;
  onClose: () => void;
  onToggleLike: (item: WallpaperItem) => void;
  onDownloadComplete: (item: WallpaperItem) => void;
  onSetWallpaper: (item: WallpaperItem) => void;
  onShare: (item: WallpaperItem) => void;
}

export function FullscreenPreviewModal({
  item,
  isLiked,
  onClose,
  onToggleLike,
  onDownloadComplete,
  onSetWallpaper,
  onShare,
}: FullscreenPreviewModalProps) {
  const [isPlaying, setIsPlaying] = useState(item.isLive);
  const [downloadState, setDownloadState] = useState<'idle' | 'downloading' | 'downloaded'>('idle');
  const [progress, setProgress] = useState(0);

  const handleDownload = async () => {
    if (downloadState === 'downloading') return;
    setDownloadState('downloading');
    setProgress(10);
    let sim = 10;
    const timer = window.setInterval(() => {
      sim = Math.min(88, sim + 14);
      setProgress(sim);
    }, 120);

    try {
      await exportWallpaperFile(item, (pct) => {
        if (pct >= sim) setProgress(pct);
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
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      className="fixed inset-0 z-50 bg-black/95 backdrop-blur-md flex items-center justify-center p-3 sm:p-6"
    >
      <div className="relative w-full max-w-[420px] h-[90vh] max-h-[820px] rounded-3xl overflow-hidden bg-zinc-950 border border-white/10 flex flex-col">
        <WallpaperMedia item={item} isPlaying={isPlaying} highRes className="flex-1" />

        <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/80 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-52 bg-gradient-to-t from-black/95 via-black/75 to-transparent" />

        {/* Top Bar */}
        <div className="absolute top-3 inset-x-3 flex items-center justify-between z-20">
          {item.isLive ? (
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              className="min-h-[44px] px-4 rounded-xl bg-black/60 backdrop-blur-md border border-white/15 text-xs font-semibold text-white flex items-center gap-2"
            >
              {isPlaying ? (
                <>
                  <Pause className="w-4 h-4 text-emerald-400 fill-emerald-400" />
                  <span>Pause Live</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 text-emerald-400 fill-emerald-400" />
                  <span>Play Preview</span>
                </>
              )}
            </button>
          ) : (
            <div />
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="min-w-[44px] min-h-[44px] rounded-xl bg-black/60 backdrop-blur-md border border-white/15 text-white flex items-center justify-center hover:bg-black/80"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* TikTok Right Vertical Rail */}
        <div className="absolute right-3 bottom-36 flex flex-col items-center gap-3 z-20">
          <button
            type="button"
            onClick={() => onToggleLike(item)}
            aria-label="Like wallpaper"
            className="min-w-[48px] min-h-[48px] rounded-2xl bg-black/55 backdrop-blur-md border border-white/15 flex flex-col items-center justify-center text-white active:scale-90 transition-transform"
          >
            <Heart
              className={`w-6 h-6 ${isLiked ? 'text-[#FE2C55] fill-[#FE2C55]' : 'text-white'}`}
            />
            <span className="text-[11px] font-mono tabular-nums mt-0.5">
              {formatCompactCount(item.likes)}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onShare(item)}
            aria-label="Share wallpaper"
            className="min-w-[48px] min-h-[48px] rounded-2xl bg-black/55 backdrop-blur-md border border-white/15 flex flex-col items-center justify-center text-white active:scale-90 transition-transform"
          >
            <Share2 className="w-5 h-5" />
            <span className="text-[10px] mt-0.5">Share</span>
          </button>
        </div>

        {/* Bottom Info & Play Store CTA */}
        <div className="absolute bottom-0 inset-x-0 p-4 z-20 flex flex-col gap-3">
          <div className="pr-16">
            <h2 className="font-display text-lg font-bold text-white truncate">{item.title}</h2>
            <p className="text-xs text-slate-300 mt-0.5 flex items-center gap-1.5">
              <span>{item.category}</span>
              {item.nameOnWallpaper && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Name: {item.nameOnWallpaper}</span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{formatCompactCount(item.downloads)} downloads</span>
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleDownload}
              disabled={downloadState === 'downloading'}
              className={`relative min-h-[48px] rounded-xl overflow-hidden flex items-center justify-center gap-2 text-sm font-semibold ${
                downloadState === 'downloaded'
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : downloadState === 'downloading'
                    ? 'bg-zinc-900 text-white border border-emerald-500/40'
                    : 'bg-[#01875F] hover:bg-[#02996B] text-white'
              }`}
            >
              {downloadState === 'downloading' && (
                <div
                  className="absolute inset-y-0 left-0 bg-[#01875F]/80 transition-[width] duration-150"
                  style={{ width: `${progress}%` }}
                />
              )}
              <span className="relative z-10 flex items-center gap-1.5 whitespace-nowrap">
                {downloadState === 'downloading' ? (
                  <span className="font-mono tabular-nums text-xs">Downloading... {progress}%</span>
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

            <button
              type="button"
              onClick={() => onSetWallpaper(item)}
              className="min-h-[48px] rounded-xl bg-white text-zinc-950 font-semibold text-sm flex items-center justify-center gap-2 hover:bg-slate-200 active:scale-[0.98] transition-transform whitespace-nowrap"
            >
              <Smartphone className="w-4 h-4" />
              <span>Set as Wallpaper</span>
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

interface SetWallpaperModalProps {
  item: WallpaperItem;
  onClose: () => void;
  onApplied: (target: 'Lock Screen' | 'Home Screen' | 'Both Screens') => void;
}

export function SetWallpaperModal({ item, onClose, onApplied }: SetWallpaperModalProps) {
  const [target, setTarget] = useState<'Lock Screen' | 'Home Screen' | 'Both Screens'>('Both Screens');
  const [applied, setApplied] = useState(false);

  const handleApply = () => {
    setApplied(true);
    onApplied(target);
    setTimeout(() => {
      onClose();
    }, 950);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <motion.div
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 40, opacity: 0 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[#13161E] border border-white/10 p-5 flex flex-col gap-4"
      >
        <div className="w-10 h-1.5 bg-zinc-700 rounded-full mx-auto sm:hidden" />

        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-base font-bold text-white">Set as Wallpaper</h2>
            <p className="text-xs text-slate-400 truncate max-w-[260px]">{item.title}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close wallpaper setter"
            className="min-w-[44px] min-h-[44px] rounded-xl bg-white/[0.06] flex items-center justify-center text-slate-300 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Interactive Phone Screen Mockup Preview */}
        <div className="mx-auto w-48 aspect-[9/16] rounded-[28px] border-[3px] border-zinc-700 overflow-hidden relative bg-zinc-950 shadow-2xl">
          <WallpaperMedia item={item} isPlaying={item.isLive} highRes />
          <div className="absolute inset-0 bg-black/20 flex flex-col justify-between p-4 pointer-events-none">
            {target !== 'Home Screen' ? (
              <div className="text-center mt-4">
                <p className="font-display text-3xl font-bold text-white tracking-tight drop-shadow">
                  09:41
                </p>
                <p className="text-[10px] font-medium text-slate-200 mt-0.5 drop-shadow">
                  Tuesday, Dec 1
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-4 gap-2 mt-4">
                {Array.from({ length: 8 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="aspect-square rounded-lg bg-white/20 backdrop-blur-md border border-white/20"
                  />
                ))}
              </div>
            )}

            <div className="flex items-center justify-center gap-3 mb-1">
              <div className="w-7 h-7 rounded-full bg-black/45 backdrop-blur-md flex items-center justify-center border border-white/15">
                <Lock className="w-3.5 h-3.5 text-white" />
              </div>
              <div className="w-7 h-7 rounded-full bg-black/45 backdrop-blur-md flex items-center justify-center border border-white/15">
                <Home className="w-3.5 h-3.5 text-white" />
              </div>
            </div>
          </div>
        </div>

        {/* Target Screen Selector */}
        <div className="grid grid-cols-3 gap-2">
          {(['Lock Screen', 'Home Screen', 'Both Screens'] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setTarget(option)}
              className={`min-h-[44px] px-2 rounded-xl text-xs font-medium transition-colors whitespace-nowrap ${
                target === option
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/50'
                  : 'bg-white/[0.05] text-slate-300 border border-white/[0.08] hover:bg-white/[0.08]'
              }`}
            >
              {option}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={handleApply}
          className="w-full min-h-[48px] rounded-xl bg-[#01875F] hover:bg-[#02996B] text-white font-semibold text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
        >
          {applied ? (
            <>
              <Check className="w-4 h-4" />
              <span>Applied to {target}</span>
            </>
          ) : (
            <>
              <Smartphone className="w-4 h-4" />
              <span>Apply to {target}</span>
            </>
          )}
        </button>
      </motion.div>
    </motion.div>
  );
}
