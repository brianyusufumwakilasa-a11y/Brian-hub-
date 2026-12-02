import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Compass,
  Heart,
  Home,
  Music,
  Search,
  Shield,
  SlidersHorizontal,
  Sparkles,
  UserCheck,
  Users,
  Video,
  X,
} from 'lucide-react';
import { AnimatePresence } from 'motion/react';
import { AdminPanel } from './components/AdminPanel';
import { AdsBanner } from './components/AdsBanner';
import { MusicTab } from './components/MusicTab';
import { FullscreenPreviewModal, SetWallpaperModal } from './components/PreviewModals';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { VideosTab } from './components/VideosTab';
import { WallpaperCard } from './components/WallpaperCard';
import {
  WALLPAPER_CATEGORIES,
  type AdItem,
  type AppUser,
  type CategoryName,
  type PublicAppState,
  type SongItem,
  type VideoItem,
  type WallpaperItem,
} from './shared/types';

type MainTab = 'home' | 'wallpapers' | 'music' | 'videos' | 'favorites' | 'admin';

const HERO_IMAGE_URL = '/src/assets/images/hero_brian_hub_1796190717101.jpg';
const USER_ID_KEY = 'brian_hub_user_id';
const FAVORITES_KEY = 'brian_hub_favorites';
const FAVORITE_SONGS_KEY = 'brian_hub_fav_songs';
const FAVORITE_VIDEOS_KEY = 'brian_hub_fav_videos';

function getOrCreateUserId(): string {
  const existing = localStorage.getItem(USER_ID_KEY);
  if (existing && existing.length >= 6) return existing;
  const generated = `usr-${Math.random().toString(36).slice(2, 10)}`;
  localStorage.setItem(USER_ID_KEY, generated);
  return generated;
}

function detectDeviceLabel(): string {
  const ua = navigator.userAgent;
  if (/iPhone/i.test(ua)) return 'iPhone · Mobile Safari';
  if (/Android/i.test(ua)) return 'Android · Mobile Chrome';
  if (/iPad/i.test(ua)) return 'iPad · Tablet';
  return 'Desktop Browser';
}

export default function App() {
  const [activeTab, setActiveTab] = useState<MainTab>('home');
  const [appName, setAppName] = useState('BRIAN HUB');
  const [wallpapers, setWallpapers] = useState<WallpaperItem[]>([]);
  const [songs, setSongs] = useState<SongItem[]>([]);
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [ads, setAds] = useState<AdItem[]>([]);
  const [currentUser, setCurrentUser] = useState<AppUser | null>(null);
  const [totalUsers, setTotalUsers] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  const [selectedCategory, setSelectedCategory] = useState<CategoryName>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [nameSearchQuery, setNameSearchQuery] = useState('');

  const [likedIds, setLikedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(FAVORITES_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [likedSongIds, setLikedSongIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(FAVORITE_SONGS_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [likedVideoIds, setLikedVideoIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(FAVORITE_VIDEOS_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [previewItem, setPreviewItem] = useState<WallpaperItem | null>(null);
  const [setWallpaperItem, setSetWallpaperItem] = useState<WallpaperItem | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return undefined;
    const t = window.setTimeout(() => setToastMessage(null), 2600);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  useEffect(() => {
    document.title = `${appName} - Best Wallpapers`;
  }, [appName]);

  useEffect(() => {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(likedIds));
  }, [likedIds]);

  useEffect(() => {
    localStorage.setItem(FAVORITE_SONGS_KEY, JSON.stringify(likedSongIds));
  }, [likedSongIds]);

  useEffect(() => {
    localStorage.setItem(FAVORITE_VIDEOS_KEY, JSON.stringify(likedVideoIds));
  }, [likedVideoIds]);

  const fetchAppState = useCallback(async () => {
    const userId = getOrCreateUserId();
    const device = detectDeviceLabel();
    try {
      const res = await fetch('/api/state', {
        headers: {
          'x-user-id': userId,
          'x-user-device': device,
        },
      });
      if (!res.ok) return;
      const data = (await res.json()) as PublicAppState;
      setAppName(data.appName || 'BRIAN HUB');
      setWallpapers(data.wallpapers ?? []);
      setSongs(data.songs ?? []);
      setVideos(data.videos ?? []);
      setAds(data.ads ?? []);
      setCurrentUser(data.currentUser ?? null);
      setTotalUsers(data.totalUsers ?? 0);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAppState();
  }, [fetchAppState]);

  const handleToggleLike = async (item: WallpaperItem) => {
    if (currentUser?.blocked) {
      showToast('Account restricted by administrator.');
      return;
    }

    const alreadyLiked = likedIds.includes(item.id);
    const delta = alreadyLiked ? -1 : 1;

    setLikedIds((prev) =>
      alreadyLiked ? prev.filter((id) => id !== item.id) : [item.id, ...prev],
    );
    setWallpapers((prev) =>
      prev.map((w) =>
        w.id === item.id ? { ...w, likes: Math.max(0, w.likes + delta) } : w,
      ),
    );
    if (previewItem?.id === item.id) {
      setPreviewItem((prev) =>
        prev ? { ...prev, likes: Math.max(0, prev.likes + delta) } : null,
      );
    }

    const userId = getOrCreateUserId();
    try {
      const res = await fetch(`/api/wallpapers/${item.id}/like`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ delta, userId }),
      });
      if (res.ok) {
        const data = (await res.json()) as { wallpaper: WallpaperItem };
        setWallpapers((prev) =>
          prev.map((w) => (w.id === item.id ? data.wallpaper : w)),
        );
      } else if (res.status === 403) {
        showToast('Account restricted by administrator.');
      }
    } catch {
      // Keep optimistic state
    }
  };

  const handleDownloadComplete = async (item: WallpaperItem) => {
    setWallpapers((prev) =>
      prev.map((w) =>
        w.id === item.id ? { ...w, downloads: w.downloads + 1 } : w,
      ),
    );
    if (previewItem?.id === item.id) {
      setPreviewItem((prev) =>
        prev ? { ...prev, downloads: prev.downloads + 1 } : null,
      );
    }
    showToast(`Downloaded "${item.title}"`);

    const userId = getOrCreateUserId();
    try {
      const res = await fetch(`/api/wallpapers/${item.id}/download`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId }),
      });
      if (res.ok) {
        const data = (await res.json()) as { wallpaper: WallpaperItem };
        setWallpapers((prev) =>
          prev.map((w) => (w.id === item.id ? data.wallpaper : w)),
        );
      }
    } catch {
      // Ignore
    }
  };

  const handleToggleLikeSong = async (song: SongItem) => {
    if (currentUser?.blocked) {
      showToast('Account restricted by administrator.');
      return;
    }
    const alreadyLiked = likedSongIds.includes(song.id);
    const delta = alreadyLiked ? -1 : 1;

    setLikedSongIds((prev) =>
      alreadyLiked ? prev.filter((id) => id !== song.id) : [song.id, ...prev],
    );
    setSongs((prev) =>
      prev.map((s) =>
        s.id === song.id ? { ...s, likes: Math.max(0, s.likes + delta) } : s,
      ),
    );

    const userId = getOrCreateUserId();
    try {
      const res = await fetch(`/api/songs/${song.id}/like`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ delta, userId }),
      });
      if (res.ok) {
        const data = (await res.json()) as { song: SongItem };
        setSongs((prev) => prev.map((s) => (s.id === song.id ? data.song : s)));
      }
    } catch {
      // Keep optimistic state
    }
  };

  const handleSongDownloaded = async (song: SongItem) => {
    setSongs((prev) =>
      prev.map((s) =>
        s.id === song.id ? { ...s, downloads: s.downloads + 1 } : s,
      ),
    );
    const userId = getOrCreateUserId();
    try {
      const res = await fetch(`/api/songs/${song.id}/download`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId }),
      });
      if (res.ok) {
        const data = (await res.json()) as { song: SongItem };
        setSongs((prev) => prev.map((s) => (s.id === song.id ? data.song : s)));
      }
    } catch {
      // Ignore
    }
  };

  const handleToggleLikeVideo = async (video: VideoItem) => {
    if (currentUser?.blocked) {
      showToast('Account restricted by administrator.');
      return;
    }
    const alreadyLiked = likedVideoIds.includes(video.id);
    const delta = alreadyLiked ? -1 : 1;

    setLikedVideoIds((prev) =>
      alreadyLiked ? prev.filter((id) => id !== video.id) : [video.id, ...prev],
    );
    setVideos((prev) =>
      prev.map((v) =>
        v.id === video.id ? { ...v, likes: Math.max(0, v.likes + delta) } : v,
      ),
    );

    const userId = getOrCreateUserId();
    try {
      const res = await fetch(`/api/videos/${video.id}/like`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ delta, userId }),
      });
      if (res.ok) {
        const data = (await res.json()) as { video: VideoItem };
        setVideos((prev) => prev.map((v) => (v.id === video.id ? data.video : v)));
      }
    } catch {
      // Keep optimistic
    }
  };

  const handleVideoViewed = async (video: VideoItem) => {
    setVideos((prev) =>
      prev.map((v) => (v.id === video.id ? { ...v, views: v.views + 1 } : v)),
    );
    try {
      const res = await fetch(`/api/videos/${video.id}/view`, { method: 'POST' });
      if (res.ok) {
        const data = (await res.json()) as { video: VideoItem };
        setVideos((prev) => prev.map((v) => (v.id === video.id ? data.video : v)));
      }
    } catch {
      // Ignore
    }
  };

  const handleVideoDownloaded = async (video: VideoItem) => {
    setVideos((prev) =>
      prev.map((v) =>
        v.id === video.id ? { ...v, downloads: v.downloads + 1 } : v,
      ),
    );
    const userId = getOrCreateUserId();
    try {
      const res = await fetch(`/api/videos/${video.id}/download`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId }),
      });
      if (res.ok) {
        const data = (await res.json()) as { video: VideoItem };
        setVideos((prev) => prev.map((v) => (v.id === video.id ? data.video : v)));
      }
    } catch {
      // Ignore
    }
  };

  const handleShare = async (item: WallpaperItem) => {
    const shareUrl = `${window.location.origin}/?wallpaper=${encodeURIComponent(item.id)}`;
    const shareText = `Check out "${item.title}" (${item.category}) on ${appName}`;

    if (navigator.share) {
      try {
        await navigator.share({
          title: `${item.title} — ${appName}`,
          text: shareText,
          url: shareUrl,
        });
        showToast('Shared successfully');
        return;
      } catch {
        // Fallback below
      }
    }

    try {
      await navigator.clipboard.writeText(`${shareText} · ${shareUrl}`);
      showToast('Wallpaper link copied to clipboard');
    } catch {
      showToast(`Ready to share "${item.title}"`);
    }
  };

  const trendingWallpapers = useMemo(() => {
    return [...wallpapers].sort((a, b) => b.likes - a.likes).slice(0, 8);
  }, [wallpapers]);

  const topDownloads = useMemo(() => {
    return [...wallpapers].sort((a, b) => b.downloads - a.downloads).slice(0, 8);
  }, [wallpapers]);

  const filteredWallpapers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const nq = nameSearchQuery.trim().toLowerCase();

    return wallpapers.filter((w) => {
      if (selectedCategory === 'Live Wallpapers') {
        if (!w.isLive && w.category !== 'Live Wallpapers') return false;
      } else if (selectedCategory !== 'All' && w.category !== selectedCategory) {
        return false;
      }
      if (q) {
        const matchesMain =
          w.title.toLowerCase().includes(q) ||
          w.category.toLowerCase().includes(q) ||
          (w.nameOnWallpaper?.toLowerCase().includes(q) ?? false);
        if (!matchesMain) return false;
      }
      if (selectedCategory === 'Named Wallpapers' && nq) {
        const nameField = (w.nameOnWallpaper ?? w.title).toLowerCase();
        if (!nameField.includes(nq)) return false;
      }
      return true;
    });
  }, [wallpapers, selectedCategory, searchQuery, nameSearchQuery]);

  const favoriteWallpapers = useMemo(() => {
    return wallpapers.filter((w) => likedIds.includes(w.id));
  }, [wallpapers, likedIds]);

  const availableNames = useMemo(() => {
    const names = wallpapers
      .filter((w) => w.category === 'Named Wallpapers' && w.nameOnWallpaper)
      .map((w) => w.nameOnWallpaper as string);
    return Array.from(new Set(names));
  }, [wallpapers]);

  const handleJumpToWallpaperCategory = (cat: CategoryName) => {
    setSelectedCategory(cat);
    setActiveTab('wallpapers');
  };

  return (
    <div className="min-h-screen bg-[#09090B] text-slate-100 pb-24">
      {/* Compact Sticky Top Bar */}
      <header className="sticky top-0 z-30 h-14 bg-[#09090B]/90 backdrop-blur-md border-b border-white/[0.08]">
        <div className="max-w-7xl mx-auto h-full px-4 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => {
              setActiveTab('home');
              setSelectedCategory('All');
              setSearchQuery('');
            }}
            className="font-display text-lg font-extrabold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            {appName}
          </button>

          {/* Desktop Navigation Links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-400">
            {(
              [
                { id: 'home', label: 'Home' },
                { id: 'wallpapers', label: 'Wallpapers' },
                { id: 'music', label: 'Music' },
                { id: 'videos', label: 'Videos' },
                { id: 'favorites', label: 'Favorites' },
                { id: 'admin', label: 'Admin' },
              ] as const
            ).map((nav) => (
              <button
                key={nav.id}
                type="button"
                onClick={() => setActiveTab(nav.id)}
                className={`whitespace-nowrap shrink-0 transition-colors ${
                  activeTab === nav.id
                    ? 'text-white underline underline-offset-8 decoration-emerald-400 decoration-2'
                    : 'hover:text-white'
                }`}
              >
                {nav.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => setActiveTab('favorites')}
              className="min-h-[40px] px-3.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.08] text-xs font-semibold text-white flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <Heart className="w-4 h-4 text-[#FE2C55] fill-[#FE2C55]" />
              <span className="font-mono tabular-nums">{favoriteWallpapers.length}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Canvas */}
      <main className="max-w-7xl mx-auto px-4 pt-4 flex flex-col gap-6">
        {currentUser?.blocked && (
          <div className="rounded-2xl bg-[#FE2C55]/15 border border-[#FE2C55]/35 px-4 py-3 text-xs text-rose-200">
            Your session ({currentUser.handle}) is currently restricted from likes and downloads by an administrator.
          </div>
        )}

        {/* HOME SCREEN */}
        {activeTab === 'home' && (
          <div className="flex flex-col gap-6">
            {/* TOP SPONSORED ADVERTISEMENTS CAROUSEL (Above Everything) */}
            <AdsBanner ads={ads} />

            {/* Hero Banner */}
            <section className="relative rounded-3xl overflow-hidden border border-white/10 min-h-[210px] sm:min-h-[260px] flex items-end bg-zinc-950">
              <img
                src={HERO_IMAGE_URL}
                alt={`${appName} architectural showcase`}
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#09090B] via-[#09090B]/65 to-black/25" />

              <div className="relative z-10 p-5 sm:p-8 max-w-2xl flex flex-col gap-3">
                <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-white text-balance">
                  {appName} - Best Wallpapers
                </h1>
                <p className="text-sm text-slate-300 max-w-lg">
                  HD wallpapers, live video backgrounds, trending music tracks, and movies — all in one dark OLED studio.
                </p>
                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => handleJumpToWallpaperCategory('All')}
                    className="min-h-[44px] px-5 rounded-xl bg-[#01875F] hover:bg-[#02996B] text-white text-sm font-semibold flex items-center gap-2 active:scale-[0.98] transition-transform whitespace-nowrap"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>Wallpapers ({wallpapers.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('music')}
                    className="min-h-[44px] px-4 rounded-xl bg-white/10 hover:bg-white/15 backdrop-blur-md border border-white/15 text-white text-sm font-medium whitespace-nowrap"
                  >
                    Music ({songs.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('videos')}
                    className="min-h-[44px] px-4 rounded-xl bg-white/10 hover:bg-white/15 backdrop-blur-md border border-white/15 text-white text-sm font-medium whitespace-nowrap"
                  >
                    Videos ({videos.length})
                  </button>
                  <div
                    className="min-h-[44px] px-4 rounded-xl bg-white/10 backdrop-blur-md border border-white/15 text-white text-sm font-medium whitespace-nowrap flex items-center gap-2"
                    aria-label={`App Users: ${totalUsers}`}
                  >
                    <Users className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>App Users: {totalUsers.toLocaleString()}</span>
                  </div>
                </div>
              </div>
            </section>

            {/* Search Bar */}
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search wallpapers, cars, cyber, or names (Brian, Neema, Aisha)..."
                aria-label="Search wallpapers"
                className="w-full min-h-[48px] pl-11 pr-11 rounded-2xl bg-[#13161E] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Categories Quick Jump */}
            <section aria-label="Wallpaper Categories">
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                {WALLPAPER_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => handleJumpToWallpaperCategory(cat)}
                    className="min-h-[44px] px-4 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 bg-[#13161E] text-slate-300 border border-white/[0.08] hover:text-white hover:border-white/20 transition-colors"
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </section>

            {searchQuery.trim().length > 0 ? (
              <section className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-lg font-bold text-white">
                    Search Results ({filteredWallpapers.length})
                  </h2>
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="text-xs text-emerald-400 font-medium"
                  >
                    Clear filter
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
                  {filteredWallpapers.map((item) => (
                    <WallpaperCard
                      key={item.id}
                      item={item}
                      isLiked={likedIds.includes(item.id)}
                      onToggleLike={handleToggleLike}
                      onDownloadComplete={handleDownloadComplete}
                      onSetWallpaper={setSetWallpaperItem}
                      onShare={handleShare}
                      onOpenPreview={setPreviewItem}
                    />
                  ))}
                </div>
              </section>
            ) : (
              <>
                {/* Trending Wallpapers */}
                <section className="flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-lg font-bold text-white">
                      Trending Wallpapers
                    </h2>
                    <button
                      type="button"
                      onClick={() => handleJumpToWallpaperCategory('All')}
                      className="min-h-[40px] px-2 text-xs font-semibold text-emerald-400 hover:text-emerald-300 whitespace-nowrap"
                    >
                      Open Wallpapers
                    </button>
                  </div>

                  {loading ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
                      {Array.from({ length: 4 }).map((_, i) => (
                        <div
                          key={i}
                          className="aspect-[9/16] rounded-2xl bg-[#13161E] animate-pulse"
                        />
                      ))}
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
                      {trendingWallpapers.map((item) => (
                        <WallpaperCard
                          key={item.id}
                          item={item}
                          isLiked={likedIds.includes(item.id)}
                          onToggleLike={handleToggleLike}
                          onDownloadComplete={handleDownloadComplete}
                          onSetWallpaper={setSetWallpaperItem}
                          onShare={handleShare}
                          onOpenPreview={setPreviewItem}
                        />
                      ))}
                    </div>
                  )}
                </section>

                {/* Top Downloads */}
                <section className="flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-lg font-bold text-white">
                      Top Downloads
                    </h2>
                    <button
                      type="button"
                      onClick={() => handleJumpToWallpaperCategory('All')}
                      className="min-h-[40px] px-2 text-xs font-semibold text-emerald-400 hover:text-emerald-300 whitespace-nowrap"
                    >
                      Browse chart
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
                    {topDownloads.map((item) => (
                      <WallpaperCard
                        key={item.id}
                        item={item}
                        isLiked={likedIds.includes(item.id)}
                        onToggleLike={handleToggleLike}
                        onDownloadComplete={handleDownloadComplete}
                        onSetWallpaper={setSetWallpaperItem}
                        onShare={handleShare}
                        onOpenPreview={setPreviewItem}
                      />
                    ))}
                  </div>
                </section>
              </>
            )}
          </div>
        )}

        {/* WALLPAPERS TAB (ALL WALLPAPERS + LIVE WALLPAPERS CATEGORY IN ONE PLACE) */}
        {activeTab === 'wallpapers' && (
          <div className="flex flex-col gap-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h1 className="font-display text-2xl font-bold text-white">
                  {selectedCategory === 'All' ? 'All Wallpapers' : selectedCategory}
                </h1>
                <p className="text-xs text-slate-400 font-mono tabular-nums mt-0.5">
                  {filteredWallpapers.length} wallpapers available
                </p>
              </div>

              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search wallpapers..."
                  className="w-full min-h-[44px] pl-10 pr-4 rounded-xl bg-[#13161E] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            {/* Horizontal Scrollable Category Tabs (Includes Live Wallpapers) */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
              {WALLPAPER_CATEGORIES.map((cat) => {
                const isActive = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`min-h-[44px] px-4 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      isActive
                        ? 'bg-[#01875F] text-white'
                        : 'bg-[#13161E] text-slate-300 border border-white/[0.08] hover:text-white'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>

            {/* Search By Name Feature for Named Wallpapers */}
            {selectedCategory === 'Named Wallpapers' && (
              <div className="rounded-2xl bg-[#13161E] border border-emerald-500/25 p-4 flex flex-col gap-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
                  <UserCheck className="w-4 h-4" />
                  <span>Search Named Wallpapers by Name</span>
                </div>
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={nameSearchQuery}
                    onChange={(e) => setNameSearchQuery(e.target.value)}
                    placeholder="Type a name (e.g. Brian, Neema, John, Aisha, Grace, David)..."
                    className="w-full min-h-[44px] pl-10 pr-10 rounded-xl bg-zinc-950 border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                  />
                  {nameSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setNameSearchQuery('')}
                      aria-label="Clear name search"
                      className="absolute right-2 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-400 hover:text-white"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                  <button
                    type="button"
                    onClick={() => setNameSearchQuery('')}
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 ${
                      nameSearchQuery === ''
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                        : 'bg-zinc-950 text-slate-400 border border-white/10'
                    }`}
                  >
                    All Names
                  </button>
                  {availableNames.map((name) => (
                    <button
                      key={name}
                      type="button"
                      onClick={() => setNameSearchQuery(name)}
                      className={`min-h-[36px] px-3 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 ${
                        nameSearchQuery.toLowerCase() === name.toLowerCase()
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                          : 'bg-zinc-950 text-slate-300 border border-white/10 hover:text-white'
                      }`}
                    >
                      {name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {filteredWallpapers.length === 0 ? (
              <div className="rounded-2xl bg-[#13161E] border border-white/[0.08] p-10 text-center flex flex-col items-center gap-3">
                <SlidersHorizontal className="w-7 h-7 text-slate-500" />
                <p className="text-sm text-slate-300">No wallpapers found for this filter.</p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('All');
                    setSearchQuery('');
                    setNameSearchQuery('');
                  }}
                  className="min-h-[44px] px-4 rounded-xl bg-white/10 text-xs font-semibold text-white"
                >
                  Reset filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
                {filteredWallpapers.map((item) => (
                  <WallpaperCard
                    key={item.id}
                    item={item}
                    isLiked={likedIds.includes(item.id)}
                    onToggleLike={handleToggleLike}
                    onDownloadComplete={handleDownloadComplete}
                    onSetWallpaper={setSetWallpaperItem}
                    onShare={handleShare}
                    onOpenPreview={setPreviewItem}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* MUSIC TAB */}
        {activeTab === 'music' && (
          <MusicTab
            songs={songs}
            likedSongIds={likedSongIds}
            onToggleLikeSong={handleToggleLikeSong}
            onSongDownloaded={handleSongDownloaded}
            onToast={showToast}
          />
        )}

        {/* VIDEOS TAB (MOVIES & ANIMATION) */}
        {activeTab === 'videos' && (
          <VideosTab
            videos={videos}
            likedVideoIds={likedVideoIds}
            onToggleLikeVideo={handleToggleLikeVideo}
            onVideoViewed={handleVideoViewed}
            onVideoDownloaded={handleVideoDownloaded}
            onToast={showToast}
          />
        )}

        {/* FAVORITES TAB */}
        {activeTab === 'favorites' && (
          <div className="flex flex-col gap-5">
            <div>
              <h1 className="font-display text-2xl font-bold text-white">Favorites</h1>
              <p className="text-xs text-slate-400 font-mono tabular-nums mt-0.5">
                {favoriteWallpapers.length} saved wallpapers
              </p>
            </div>

            {favoriteWallpapers.length === 0 ? (
              <div className="rounded-3xl bg-[#13161E] border border-white/[0.08] p-10 text-center flex flex-col items-center gap-3">
                <Heart className="w-10 h-10 text-[#FE2C55]/70" />
                <h2 className="font-display text-base font-semibold text-white">
                  No favorites yet
                </h2>
                <p className="text-sm text-slate-400 max-w-sm">
                  Tap the heart icon or double-tap any wallpaper to save it straight to your Favorites.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('wallpapers')}
                  className="mt-1 min-h-[44px] px-5 rounded-xl bg-[#01875F] hover:bg-[#02996B] text-white text-sm font-semibold"
                >
                  Browse Wallpapers
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
                {favoriteWallpapers.map((item) => (
                  <WallpaperCard
                    key={item.id}
                    item={item}
                    isLiked={true}
                    onToggleLike={handleToggleLike}
                    onDownloadComplete={handleDownloadComplete}
                    onSetWallpaper={setSetWallpaperItem}
                    onShare={handleShare}
                    onOpenPreview={setPreviewItem}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* ADMIN TAB */}
        {activeTab === 'admin' && (
          <AdminPanel
            appName={appName}
            wallpapers={wallpapers}
            songs={songs}
            videos={videos}
            ads={ads}
            onDataChanged={fetchAppState}
            onToast={showToast}
          />
        )}
      </main>

      {/* Fixed Bottom Navigation Bar (6 Tabs: Home, Wallpapers, Music, Videos, Favorites, Admin) */}
      <nav
        aria-label="Primary bottom navigation"
        className="fixed bottom-0 left-0 right-0 z-40 bg-[#09090B]/95 backdrop-blur-md border-t border-white/[0.08] pb-safe"
      >
        <div className="max-w-3xl mx-auto grid grid-cols-6 h-16 items-center">
          {(
            [
              { id: 'home', label: 'Home', icon: Home },
              { id: 'wallpapers', label: 'Wallpapers', icon: Compass },
              { id: 'music', label: 'Music', icon: Music },
              { id: 'videos', label: 'Videos', icon: Video },
              { id: 'favorites', label: 'Favorites', icon: Heart },
              { id: 'admin', label: 'Admin', icon: Shield },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors ${
                  active ? 'text-emerald-400' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon
                  className={`w-5 h-5 ${
                    active && tab.id === 'favorites'
                      ? 'text-[#FE2C55] fill-[#FE2C55]'
                      : active
                        ? 'text-emerald-400'
                        : ''
                  }`}
                />
                <span className="text-[10px] font-semibold tracking-tight whitespace-nowrap truncate max-w-[60px]">
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Fullscreen & Live Wallpaper Preview Modal */}
      <AnimatePresence>
        {previewItem && (
          <FullscreenPreviewModal
            item={previewItem}
            isLiked={likedIds.includes(previewItem.id)}
            onClose={() => setPreviewItem(null)}
            onToggleLike={handleToggleLike}
            onDownloadComplete={handleDownloadComplete}
            onSetWallpaper={(item) => {
              setPreviewItem(null);
              setSetWallpaperItem(item);
            }}
            onShare={handleShare}
          />
        )}
      </AnimatePresence>

      {/* Set as Wallpaper Sheet */}
      <AnimatePresence>
        {setWallpaperItem && (
          <SetWallpaperModal
            item={setWallpaperItem}
            onClose={() => setSetWallpaperItem(null)}
            onApplied={(target) => {
              showToast(`Applied "${setWallpaperItem.title}" to ${target}`);
            }}
          />
        )}
      </AnimatePresence>

      {/* Offline Mode Indicator */}
      <OfflineIndicator />

      {/* Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-zinc-900/95 border border-white/15 text-xs font-medium text-white shadow-xl backdrop-blur-md whitespace-nowrap"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
