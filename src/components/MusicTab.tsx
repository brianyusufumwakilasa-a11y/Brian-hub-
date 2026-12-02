import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Download,
  Heart,
  Music,
  Pause,
  Play,
  Search,
  SkipBack,
  SkipForward,
  X,
} from 'lucide-react';
import {
  MUSIC_CATEGORIES,
  type MusicCategoryName,
  type SongItem,
} from '../shared/types';
import { formatAudioTime, getPlayableSongUrl } from '../utils/audioEngine';
import { exportSongFile, renderAlbumCoverToCanvas } from '../utils/mediaStudio';
import { formatCompactCount } from '../utils/wallpaperStudio';

interface SongCoverProps {
  song: SongItem;
  className?: string;
}

function SongCover({ song, className = '' }: SongCoverProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [imgErr, setImgErr] = useState(false);

  useEffect(() => {
    setImgErr(false);
  }, [song.id, song.coverUrl]);

  useEffect(() => {
    if (song.coverUrl && !imgErr) return;
    if (canvasRef.current) {
      renderAlbumCoverToCanvas(canvasRef.current, song);
    }
  }, [song, imgErr]);

  if (song.coverUrl && !imgErr) {
    return (
      <img
        src={song.coverUrl}
        alt={`${song.title} cover`}
        referrerPolicy="no-referrer"
        onError={() => setImgErr(true)}
        className={`w-full h-full object-cover ${className}`}
      />
    );
  }

  return (
    <canvas
      ref={canvasRef}
      width={240}
      height={240}
      aria-label={`${song.title} album art`}
      className={`w-full h-full object-cover block ${className}`}
    />
  );
}

interface MusicTabProps {
  songs: SongItem[];
  likedSongIds: string[];
  onToggleLikeSong: (song: SongItem) => void;
  onSongDownloaded: (song: SongItem) => void;
  onToast: (msg: string) => void;
}

export function MusicTab({
  songs,
  likedSongIds,
  onToggleLikeSong,
  onSongDownloaded,
  onToast,
}: MusicTabProps) {
  const [category, setCategory] = useState<MusicCategoryName>('All');
  const [query, setQuery] = useState('');

  const [currentSongId, setCurrentSongId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [downloadProgress, setDownloadProgress] = useState<Record<string, number>>({});
  const [downloadedIds, setDownloadedIds] = useState<Record<string, boolean>>({});

  const audioRef = useRef<HTMLAudioElement | null>(null);

  const filteredSongs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return songs.filter((s) => {
      if (category !== 'All' && s.category !== category) return false;
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        s.artist.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q)
      );
    });
  }, [songs, category, query]);

  const currentSong = useMemo(
    () => songs.find((s) => s.id === currentSongId) ?? null,
    [songs, currentSongId],
  );

  // Sync audio element when selected song changes
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !currentSong) return;

    const src = getPlayableSongUrl(currentSong);
    if (audio.src !== src) {
      audio.src = src;
      audio.load();
    }
    if (isPlaying) {
      audio.play().catch(() => {});
    } else {
      audio.pause();
    }
  }, [currentSong, isPlaying]);

  const playSong = (song: SongItem) => {
    if (currentSongId === song.id) {
      setIsPlaying((prev) => !prev);
    } else {
      setCurrentSongId(song.id);
      setCurrentTime(0);
      setIsPlaying(true);
    }
  };

  const playRelative = (direction: 1 | -1) => {
    const list = filteredSongs.length > 0 ? filteredSongs : songs;
    if (list.length === 0) return;
    const idx = list.findIndex((s) => s.id === currentSongId);
    const nextIdx =
      idx === -1 ? 0 : (idx + direction + list.length) % list.length;
    setCurrentSongId(list[nextIdx].id);
    setCurrentTime(0);
    setIsPlaying(true);
  };

  const handleDownloadSong = async (song: SongItem) => {
    if (downloadProgress[song.id] !== undefined) return;
    setDownloadProgress((p) => ({ ...p, [song.id]: 12 }));

    let sim = 12;
    const timer = window.setInterval(() => {
      sim = Math.min(88, sim + 15);
      setDownloadProgress((p) => ({ ...p, [song.id]: sim }));
    }, 110);

    try {
      await exportSongFile(song, (pct) => {
        if (pct >= sim) {
          setDownloadProgress((p) => ({ ...p, [song.id]: pct }));
        }
      });
      window.clearInterval(timer);
      setDownloadProgress((p) => {
        const next = { ...p };
        delete next[song.id];
        return next;
      });
      setDownloadedIds((d) => ({ ...d, [song.id]: true }));
      onSongDownloaded(song);
      onToast(`Downloaded "${song.title}"`);
    } catch {
      window.clearInterval(timer);
      setDownloadProgress((p) => {
        const next = { ...p };
        delete next[song.id];
        return next;
      });
      onToast('Could not download track');
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Hidden Real HTML5 Audio Element */}
      <audio
        ref={audioRef}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
        onEnded={() => playRelative(1)}
      />

      {/* Header & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Music</h1>
          <p className="text-xs text-slate-400 font-mono tabular-nums mt-0.5">
            {filteredSongs.length} tracks · Stream & download audio
          </p>
        </div>

        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search music by title or artist..."
            aria-label="Search music by title or artist"
            className="w-full min-h-[44px] pl-10 pr-10 rounded-xl bg-[#13161E] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear music search"
              className="absolute right-2 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Horizontal Music Categories */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {MUSIC_CATEGORIES.map((cat) => {
          const active = category === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`min-h-[44px] px-4 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? 'bg-[#01875F] text-white'
                  : 'bg-[#13161E] text-slate-300 border border-white/[0.08] hover:text-white'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Active Audio Player Card */}
      {currentSong && (
        <section
          aria-label="Now Playing"
          className="rounded-2xl bg-[#13161E] border border-emerald-500/35 p-4 flex flex-col gap-3"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-12 h-12 rounded-xl overflow-hidden shrink-0 border border-white/10">
                <SongCover song={currentSong} />
              </div>
              <div className="min-w-0">
                <p className="font-display text-sm font-bold text-white truncate">
                  {currentSong.title}
                </p>
                <p className="text-xs text-slate-400 truncate">
                  {currentSong.artist} · {currentSong.category}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => playRelative(-1)}
                aria-label="Previous track"
                className="min-w-[44px] min-h-[44px] rounded-xl bg-white/[0.06] hover:bg-white/[0.12] flex items-center justify-center text-white"
              >
                <SkipBack className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                aria-label={isPlaying ? 'Pause track' : 'Play track'}
                className="min-w-[44px] min-h-[44px] rounded-xl bg-[#01875F] hover:bg-[#02996B] flex items-center justify-center text-white"
              >
                {isPlaying ? (
                  <Pause className="w-4 h-4 fill-white" />
                ) : (
                  <Play className="w-4 h-4 fill-white" />
                )}
              </button>
              <button
                type="button"
                onClick={() => playRelative(1)}
                aria-label="Next track"
                className="min-w-[44px] min-h-[44px] rounded-xl bg-white/[0.06] hover:bg-white/[0.12] flex items-center justify-center text-white"
              >
                <SkipForward className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Seekable Progress Bar */}
          <div className="flex items-center gap-3">
            <span className="text-[11px] font-mono tabular-nums text-slate-400 w-9">
              {formatAudioTime(currentTime)}
            </span>
            <input
              type="range"
              min={0}
              max={duration || currentSong.durationSec || 30}
              step={0.1}
              value={currentTime}
              onChange={(e) => {
                const next = Number(e.target.value);
                setCurrentTime(next);
                if (audioRef.current) {
                  audioRef.current.currentTime = next;
                }
              }}
              aria-label="Seek track progress"
              className="flex-1 accent-emerald-400 h-1.5 cursor-pointer"
            />
            <span className="text-[11px] font-mono tabular-nums text-slate-400 w-9 text-right">
              {formatAudioTime(duration || currentSong.durationSec)}
            </span>
          </div>
        </section>
      )}

      {/* Songs Grid */}
      {filteredSongs.length === 0 ? (
        <div className="rounded-2xl bg-[#13161E] border border-white/[0.08] p-10 text-center flex flex-col items-center gap-2">
          <Music className="w-8 h-8 text-slate-500" />
          <p className="text-sm text-slate-300">No songs matched "{query}".</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
          {filteredSongs.map((song) => {
            const isCurrent = currentSongId === song.id;
            const isSongPlaying = isCurrent && isPlaying;
            const isLiked = likedSongIds.includes(song.id);
            const dlPct = downloadProgress[song.id];
            const isDownloaded = downloadedIds[song.id];

            return (
              <article
                key={song.id}
                className={`rounded-2xl bg-[#13161E] border p-3.5 flex flex-col gap-3 transition-colors ${
                  isCurrent ? 'border-emerald-500/45' : 'border-white/[0.08]'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="relative w-16 h-16 rounded-xl overflow-hidden shrink-0 bg-zinc-950 border border-white/10">
                    <SongCover song={song} />
                    <button
                      type="button"
                      onClick={() => playSong(song)}
                      aria-label={isSongPlaying ? `Pause ${song.title}` : `Play ${song.title}`}
                      className="absolute inset-0 bg-black/40 hover:bg-black/55 flex items-center justify-center text-white transition-colors"
                    >
                      {isSongPlaying ? (
                        <Pause className="w-6 h-6 text-emerald-400 fill-emerald-400" />
                      ) : (
                        <Play className="w-6 h-6 text-white fill-white" />
                      )}
                    </button>
                  </div>

                  <div className="min-w-0 flex-1">
                    <h3 className="font-display text-sm font-bold text-white truncate">
                      {song.title}
                    </h3>
                    <p className="text-xs text-slate-300 truncate">{song.artist}</p>
                    <p className="text-[11px] text-slate-400 mt-1 flex items-center gap-1.5">
                      <span>{song.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {formatCompactCount(song.downloads)} downloads
                      </span>
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onToggleLikeSong(song)}
                    aria-label={isLiked ? `Unlike ${song.title}` : `Like ${song.title}`}
                    className="min-w-[44px] min-h-[44px] rounded-xl bg-white/[0.05] hover:bg-white/[0.1] flex flex-col items-center justify-center shrink-0 active:scale-90 transition-transform"
                  >
                    <Heart
                      className={`w-4 h-4 ${
                        isLiked ? 'text-[#FE2C55] fill-[#FE2C55]' : 'text-slate-300'
                      }`}
                    />
                    <span className="text-[10px] font-mono tabular-nums text-slate-300 mt-0.5">
                      {formatCompactCount(song.likes)}
                    </span>
                  </button>
                </div>

                {/* Play + Play Store Download Progress Row */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => playSong(song)}
                    className="min-h-[44px] px-3 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] border border-white/[0.08] text-xs font-semibold text-white flex items-center justify-center gap-1.5 whitespace-nowrap"
                  >
                    {isSongPlaying ? (
                      <>
                        <Pause className="w-3.5 h-3.5 text-emerald-400 fill-emerald-400" />
                        <span>Pause</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5 text-emerald-400 fill-emerald-400" />
                        <span>Play</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDownloadSong(song)}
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
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
