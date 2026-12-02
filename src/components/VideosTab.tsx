import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Download,
  Eye,
  Heart,
  Pause,
  Play,
  Search,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  VIDEO_CATEGORIES,
  type VideoCategoryName,
  type VideoItem,
} from '../shared/types';
import { exportVideoFile, renderVideoSceneToCanvas } from '../utils/mediaStudio';
import { formatCompactCount } from '../utils/wallpaperStudio';

function VideoPoster({ video, isPlaying = false }: { video: VideoItem; isPlaying?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [imgErr, setImgErr] = useState(false);

  useEffect(() => {
    setImgErr(false);
  }, [video.id, video.posterUrl]);

  useEffect(() => {
    if (video.posterUrl && !imgErr && !isPlaying) return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    if (!isPlaying) {
      renderVideoSceneToCanvas(canvas, video, 1.4);
      return undefined;
    }

    let rafId = 0;
    const start = performance.now();
    const tick = (now: number) => {
      renderVideoSceneToCanvas(canvas, video, (now - start) / 1000);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [video, imgErr, isPlaying]);

  if (video.posterUrl && !imgErr && !isPlaying) {
    return (
      <img
        src={video.posterUrl}
        alt={video.title}
        referrerPolicy="no-referrer"
        onError={() => setImgErr(true)}
        className="w-full h-full object-cover"
      />
    );
  }

  return (
    <canvas
      ref={canvasRef}
      width={640}
      height={360}
      aria-label={video.title}
      className="w-full h-full object-cover block"
    />
  );
}

interface VideosTabProps {
  videos: VideoItem[];
  likedVideoIds: string[];
  onToggleLikeVideo: (video: VideoItem) => void;
  onVideoViewed: (video: VideoItem) => void;
  onVideoDownloaded: (video: VideoItem) => void;
  onToast: (msg: string) => void;
}

export function VideosTab({
  videos,
  likedVideoIds,
  onToggleLikeVideo,
  onVideoViewed,
  onVideoDownloaded,
  onToast,
}: VideosTabProps) {
  const [category, setCategory] = useState<VideoCategoryName>('Movies');
  const [query, setQuery] = useState('');
  const [activeVideo, setActiveVideo] = useState<VideoItem | null>(null);
  const [isPlayingModal, setIsPlayingModal] = useState(true);
  const [isMutedModal, setIsMutedModal] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState<Record<string, number>>({});
  const [downloadedIds, setDownloadedIds] = useState<Record<string, boolean>>({});

  const audioCtxRef = useRef<AudioContext | null>(null);
  const gainRef = useRef<GainNode | null>(null);

  const filteredVideos = useMemo(() => {
    const q = query.trim().toLowerCase();
    return videos.filter((v) => {
      if (v.category !== category) return false;
      if (!q) return true;
      return v.title.toLowerCase().includes(q);
    });
  }, [videos, category, query]);

  // Ambient cinema audio for procedural seeded movies & animations
  useEffect(() => {
    const needsSynthSound =
      activeVideo && !activeVideo.videoUrl && isPlayingModal && !isMutedModal;
    if (!needsSynthSound) {
      if (gainRef.current && audioCtxRef.current) {
        gainRef.current.gain.setTargetAtTime(0, audioCtxRef.current.currentTime, 0.06);
      }
      return undefined;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return undefined;

    if (!audioCtxRef.current) {
      const ctx = new AudioCtx();
      const master = ctx.createGain();
      master.gain.value = 0.07;
      master.connect(ctx.destination);

      const osc1 = ctx.createOscillator();
      osc1.type = activeVideo.category === 'Animation' ? 'triangle' : 'sine';
      osc1.frequency.value = activeVideo.category === 'Animation' ? 293.66 : 146.83;

      const osc2 = ctx.createOscillator();
      osc2.type = 'sine';
      osc2.frequency.value = activeVideo.category === 'Animation' ? 440 : 220;

      osc1.connect(master);
      osc2.connect(master);
      osc1.start();
      osc2.start();

      audioCtxRef.current = ctx;
      gainRef.current = master;
    } else {
      if (audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume().catch(() => {});
      }
      if (gainRef.current) {
        gainRef.current.gain.setTargetAtTime(0.07, audioCtxRef.current.currentTime, 0.06);
      }
    }

    return () => {
      if (gainRef.current && audioCtxRef.current) {
        gainRef.current.gain.setTargetAtTime(0, audioCtxRef.current.currentTime, 0.06);
      }
    };
  }, [activeVideo, isPlayingModal, isMutedModal]);

  useEffect(() => {
    return () => {
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, []);

  const handleOpenPlayer = (video: VideoItem) => {
    setActiveVideo(video);
    setIsPlayingModal(true);
    setIsMutedModal(false);
    onVideoViewed(video);
  };

  const handleDownloadVideo = async (video: VideoItem) => {
    if (downloadProgress[video.id] !== undefined) return;
    setDownloadProgress((p) => ({ ...p, [video.id]: 10 }));

    let sim = 10;
    const timer = window.setInterval(() => {
      sim = Math.min(88, sim + 14);
      setDownloadProgress((p) => ({ ...p, [video.id]: sim }));
    }, 120);

    try {
      await exportVideoFile(video, (pct) => {
        if (pct >= sim) {
          setDownloadProgress((p) => ({ ...p, [video.id]: pct }));
        }
      });
      window.clearInterval(timer);
      setDownloadProgress((p) => {
        const next = { ...p };
        delete next[video.id];
        return next;
      });
      setDownloadedIds((d) => ({ ...d, [video.id]: true }));
      onVideoDownloaded(video);
      onToast(`Downloaded "${video.title}"`);
    } catch {
      window.clearInterval(timer);
      setDownloadProgress((p) => {
        const next = { ...p };
        delete next[video.id];
        return next;
      });
      onToast('Could not download video');
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Header & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Videos</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Stream full movies & animated features with sound or save offline
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search ${category.toLowerCase()}...`}
            className="w-full min-h-[44px] pl-10 pr-4 rounded-xl bg-[#13161E] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
          />
        </div>
      </div>

      {/* 2 Main Video Categories: Movies & Animation */}
      <div className="grid grid-cols-2 sm:inline-grid sm:w-auto gap-2 p-1 rounded-2xl bg-[#13161E] border border-white/[0.08]">
        {VIDEO_CATEGORIES.map((cat) => {
          const active = category === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`min-h-[44px] px-6 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#01875F] text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Video Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredVideos.map((video) => {
          const isLiked = likedVideoIds.includes(video.id);
          const dlPct = downloadProgress[video.id];
          const isDownloaded = downloadedIds[video.id];

          return (
            <article
              key={video.id}
              className="rounded-2xl bg-[#13161E] border border-white/[0.08] overflow-hidden flex flex-col"
            >
              {/* Widescreen Poster */}
              <div
                role="button"
                tabIndex={0}
                onClick={() => handleOpenPlayer(video)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleOpenPlayer(video);
                  }
                }}
                className="relative aspect-video bg-zinc-950 cursor-pointer group overflow-hidden"
              >
                <VideoPoster video={video} />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />

                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-12 h-12 rounded-full bg-black/65 backdrop-blur-md border border-white/20 flex items-center justify-center text-white group-hover:scale-110 transition-transform">
                    <Play className="w-5 h-5 fill-white ml-0.5" />
                  </div>
                </div>

                {/* Duration */}
                <span className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded-md bg-black/75 text-[11px] font-mono tabular-nums font-semibold text-white">
                  {video.duration}
                </span>
              </div>

              {/* Metadata & Actions */}
              <div className="p-3.5 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-display text-base font-bold text-white truncate">
                      {video.title}
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5 flex items-center gap-1.5">
                      <span>{video.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                        <Eye className="w-3.5 h-3.5" />
                        {formatCompactCount(video.views)} views
                      </span>
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onToggleLikeVideo(video)}
                    aria-label={isLiked ? `Unlike ${video.title}` : `Like ${video.title}`}
                    className="min-w-[44px] min-h-[44px] rounded-xl bg-white/[0.06] hover:bg-white/[0.1] flex flex-col items-center justify-center shrink-0 active:scale-90 transition-transform"
                  >
                    <Heart
                      className={`w-4 h-4 ${
                        isLiked ? 'text-[#FE2C55] fill-[#FE2C55]' : 'text-slate-200'
                      }`}
                    />
                    <span className="text-[10px] font-mono tabular-nums text-slate-300 mt-0.5">
                      {formatCompactCount(video.likes)}
                    </span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleOpenPlayer(video)}
                    className="min-h-[44px] px-3 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] border border-white/[0.08] text-xs font-semibold text-white flex items-center justify-center gap-1.5 whitespace-nowrap"
                  >
                    <Play className="w-3.5 h-3.5 text-emerald-400 fill-emerald-400" />
                    <span>Play</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDownloadVideo(video)}
                    disabled={dlPct !== undefined}
                    className={`relative min-h-[44px] px-3 rounded-xl overflow-hidden flex items-center justify-center gap-1.5 text-xs font-semibold whitespace-nowrap ${
                      isDownloaded
                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/35'
                        : dlPct !== undefined
                          ? 'bg-zinc-900 text-white border border-emerald-500/40'
                          : 'bg-[#01875F] hover:bg-[#02996B] text-white'
                    }`}
                  >
                    {dlPct !== undefined && (
                      <div
                        className="absolute inset-y-0 left-0 bg-[#01875F]/75 transition-[width] duration-150"
                        style={{ width: `${dlPct}%` }}
                      />
                    )}
                    <span className="relative z-10 flex items-center gap-1.5">
                      {dlPct !== undefined ? (
                        <span className="font-mono tabular-nums">Downloading... {dlPct}%</span>
                      ) : isDownloaded ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Downloaded</span>
                        </>
                      ) : (
                        <>
                          <Download className="w-3.5 h-3.5" />
                          <span>Download</span>
                        </>
                      )}
                    </span>
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Video Player Modal with Sound */}
      {activeVideo && (
        <div className="fixed inset-0 z-50 bg-black/95 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-3xl rounded-3xl bg-[#13161E] border border-white/10 overflow-hidden flex flex-col">
            <div className="px-4 py-3 flex items-center justify-between border-b border-white/[0.08]">
              <div className="min-w-0">
                <h2 className="font-display text-base font-bold text-white truncate">
                  {activeVideo.title}
                </h2>
                <p className="text-xs text-slate-400">
                  {activeVideo.category} · {activeVideo.duration}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveVideo(null)}
                aria-label="Close video player"
                className="min-w-[44px] min-h-[44px] rounded-xl bg-white/[0.06] flex items-center justify-center text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="relative aspect-video bg-black">
              {activeVideo.videoUrl ? (
                <video
                  src={activeVideo.videoUrl}
                  controls
                  autoPlay
                  playsInline
                  className="w-full h-full object-contain"
                />
              ) : (
                <>
                  <VideoPoster video={activeVideo} isPlaying={isPlayingModal} />
                  <div className="absolute bottom-3 inset-x-3 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setIsPlayingModal((p) => !p)}
                      className="min-h-[44px] px-4 rounded-xl bg-black/70 backdrop-blur-md border border-white/15 text-xs font-semibold text-white flex items-center gap-2"
                    >
                      {isPlayingModal ? (
                        <>
                          <Pause className="w-4 h-4 text-emerald-400" />
                          <span>Pause</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-4 h-4 text-emerald-400" />
                          <span>Play</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsMutedModal((m) => !m)}
                      className="min-h-[44px] px-4 rounded-xl bg-black/70 backdrop-blur-md border border-white/15 text-xs font-semibold text-white flex items-center gap-2"
                    >
                      {isMutedModal ? (
                        <>
                          <VolumeX className="w-4 h-4 text-amber-300" />
                          <span>Unmute</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-4 h-4 text-emerald-400" />
                          <span>Sound On</span>
                        </>
                      )}
                    </button>
                  </div>
                </>
              )}
            </div>

            <div className="p-4 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => onToggleLikeVideo(activeVideo)}
                className="min-h-[44px] px-4 rounded-xl bg-white/[0.07] text-xs font-semibold text-white flex items-center gap-2"
              >
                <Heart
                  className={`w-4 h-4 ${
                    likedVideoIds.includes(activeVideo.id)
                      ? 'text-[#FE2C55] fill-[#FE2C55]'
                      : 'text-white'
                  }`}
                />
                <span className="font-mono tabular-nums">
                  {formatCompactCount(
                    videos.find((v) => v.id === activeVideo.id)?.likes ?? activeVideo.likes,
                  )}
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleDownloadVideo(activeVideo)}
                className="min-h-[44px] px-5 rounded-xl bg-[#01875F] hover:bg-[#02996B] text-white text-xs font-semibold flex items-center gap-2"
              >
                <Download className="w-4 h-4" />
                <span>Download Video</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
