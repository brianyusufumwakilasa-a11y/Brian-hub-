import { type FormEvent, useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Check,
  Edit3,
  Eye,
  EyeOff,
  Film,
  ImagePlus,
  KeyRound,
  Lock,
  LogOut,
  Megaphone,
  Music,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
  Video,
  X,
} from 'lucide-react';
import {
  MUSIC_CATEGORIES,
  VIDEO_CATEGORIES,
  WALLPAPER_CATEGORIES,
  type AdItem,
  type AdminDashboardData,
  type CategoryName,
  type MusicGenre,
  type SongItem,
  type VideoCategoryName,
  type VideoItem,
  type WallpaperItem,
} from '../shared/types';
import { formatCompactCount } from '../utils/wallpaperStudio';
import { WallpaperMedia } from './WallpaperMedia';

type AdminSubTab =
  | 'dashboard'
  | 'wallpapers'
  | 'live'
  | 'music'
  | 'videos'
  | 'ads'
  | 'users'
  | 'settings';

interface AdminPanelProps {
  appName: string;
  wallpapers: WallpaperItem[];
  songs: SongItem[];
  videos: VideoItem[];
  ads: AdItem[];
  onDataChanged: () => Promise<void>;
  onToast: (message: string) => void;
}

const MUSIC_GENRES = MUSIC_CATEGORIES.filter((c): c is MusicGenre => c !== 'All');

function titleFromFilename(filename: string): string {
  return filename
    .replace(/\.[^.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function AdminPanel({
  appName,
  wallpapers,
  songs,
  videos,
  ads,
  onDataChanged,
  onToast,
}: AdminPanelProps) {
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  const [activeSubTab, setActiveSubTab] = useState<AdminSubTab>('dashboard');
  const [dashboard, setDashboard] = useState<AdminDashboardData | null>(null);

  // 1. Add Wallpaper state (Phone Gallery / Files)
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState<CategoryName>('Cyberpunk');
  const [nameOnWallpaper, setNameOnWallpaper] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [uploadingStatic, setUploadingStatic] = useState(false);

  // 2. Upload Live Wallpaper state (Phone Video MP4)
  const [liveTitle, setLiveTitle] = useState('');
  const [liveVideoFile, setLiveVideoFile] = useState<File | null>(null);
  const [liveVideoPreview, setLiveVideoPreview] = useState<string | null>(null);
  const [uploadingLive, setUploadingLive] = useState(false);

  // Manage Wallpapers filter & edit
  const [manageQuery, setManageQuery] = useState('');
  const [editingItem, setEditingItem] = useState<WallpaperItem | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] = useState<CategoryName>('Cyberpunk');
  const [editNameOnWallpaper, setEditNameOnWallpaper] = useState('');

  // 3. Music Upload state (Phone Audio MP3 + Cover Image)
  const [songTitle, setSongTitle] = useState('');
  const [songArtist, setSongArtist] = useState('');
  const [songCategory, setSongCategory] = useState<MusicGenre>('Bongo Flava');
  const [songAudioFile, setSongAudioFile] = useState<File | null>(null);
  const [songAudioPreview, setSongAudioPreview] = useState<string | null>(null);
  const [songCoverFile, setSongCoverFile] = useState<File | null>(null);
  const [songCoverPreview, setSongCoverPreview] = useState<string | null>(null);
  const [uploadingSong, setUploadingSong] = useState(false);

  // 4. Video Upload state (Phone Video MP4 + Optional Poster)
  const [videoTitle, setVideoTitle] = useState('');
  const [videoCategory, setVideoCategory] = useState<VideoCategoryName>('Movies');
  const [videoDuration, setVideoDuration] = useState('1h 45m');
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoPreviewUrl, setVideoPreviewUrl] = useState<string | null>(null);
  const [videoPosterFile, setVideoPosterFile] = useState<File | null>(null);
  const [videoPosterPreview, setVideoPosterPreview] = useState<string | null>(null);
  const [uploadingVideo, setUploadingVideo] = useState(false);

  // 5. Ads Upload state (Phone Image or Video)
  const [adTitle, setAdTitle] = useState('');
  const [adSubtitle, setAdSubtitle] = useState('');
  const [adWhatsapp, setAdWhatsapp] = useState('+255712345678');
  const [adPhone, setAdPhone] = useState('+255712345678');
  const [adInstagram, setAdInstagram] = useState('@brianhub.official');
  const [adEmail, setAdEmail] = useState('ads@brianhub.app');
  const [adActive, setAdActive] = useState(true);
  const [adMediaFile, setAdMediaFile] = useState<File | null>(null);
  const [adMediaPreview, setAdMediaPreview] = useState<string | null>(null);
  const [adMediaIsVideo, setAdMediaIsVideo] = useState(false);
  const [uploadingAd, setUploadingAd] = useState(false);

  // Settings state
  const [settingsAppName, setSettingsAppName] = useState(appName);
  const [settingsNewPassword, setSettingsNewPassword] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    setSettingsAppName(appName);
  }, [appName]);

  const fetchDashboard = useCallback(async (token: string) => {
    const res = await fetch('/api/admin/dashboard', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.status === 401) {
      setAdminToken(null);
      return;
    }
    if (res.ok) {
      const data = (await res.json()) as AdminDashboardData;
      setDashboard(data);
    }
  }, []);

  useEffect(() => {
    if (adminToken) {
      fetchDashboard(adminToken);
    }
  }, [adminToken, fetchDashboard, wallpapers.length, songs.length, videos.length, ads.length]);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setLoggingIn(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwordInput }),
      });
      const data = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !data.token) {
        setAuthError(data.error ?? 'Wrong Password, Try Again');
      } else {
        setAdminToken(data.token);
        setActiveSubTab('dashboard');
        setPasswordInput('');
        setShowPassword(false);
        onToast('Admin session unlocked');
      }
    } catch {
      setAuthError('Network error verifying credentials.');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleUploadStatic = async (e: FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    if (!newTitle.trim() || !imageFile) {
      onToast('Pick an image from your phone and enter a title.');
      return;
    }
    setUploadingStatic(true);
    try {
      const form = new FormData();
      form.append('title', newTitle.trim());
      form.append('category', newCategory);
      if (newCategory === 'Named Wallpapers' && nameOnWallpaper.trim()) {
        form.append('nameOnWallpaper', nameOnWallpaper.trim());
      }
      form.append('isLive', newCategory === 'Live Wallpapers' ? 'true' : 'false');
      form.append('file', imageFile);

      const res = await fetch('/api/admin/wallpapers', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
        body: form,
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        onToast(data.error ?? 'Failed to upload wallpaper.');
        return;
      }
      setNewTitle('');
      setNameOnWallpaper('');
      setImageFile(null);
      if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
      setImagePreviewUrl(null);
      await onDataChanged();
      await fetchDashboard(adminToken);
      onToast(`Wallpaper published to ${newCategory}`);
    } finally {
      setUploadingStatic(false);
    }
  };

  const handleUploadLive = async (e: FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    if (!liveTitle.trim() || !liveVideoFile) {
      onToast('Pick an MP4 video from your phone and enter a title.');
      return;
    }
    setUploadingLive(true);
    try {
      const form = new FormData();
      form.append('title', liveTitle.trim());
      form.append('category', 'Live Wallpapers');
      form.append('isLive', 'true');
      form.append('file', liveVideoFile);

      const res = await fetch('/api/admin/wallpapers', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
        body: form,
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        onToast(data.error ?? 'Failed to upload live wallpaper.');
        return;
      }
      setLiveTitle('');
      setLiveVideoFile(null);
      if (liveVideoPreview) URL.revokeObjectURL(liveVideoPreview);
      setLiveVideoPreview(null);
      await onDataChanged();
      await fetchDashboard(adminToken);
      onToast('Live wallpaper published to Wallpapers -> Live Wallpapers');
    } finally {
      setUploadingLive(false);
    }
  };

  const handleDeleteWallpaper = async (id: string) => {
    if (!adminToken) return;
    const res = await fetch(`/api/admin/wallpapers/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (res.ok) {
      await onDataChanged();
      await fetchDashboard(adminToken);
      onToast('Wallpaper deleted');
    }
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!adminToken || !editingItem) return;
    const res = await fetch(`/api/admin/wallpapers/${editingItem.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        title: editTitle.trim(),
        category: editCategory,
        nameOnWallpaper: editCategory === 'Named Wallpapers' ? editNameOnWallpaper.trim() : '',
      }),
    });
    if (res.ok) {
      setEditingItem(null);
      await onDataChanged();
      await fetchDashboard(adminToken);
      onToast('Wallpaper updated');
    }
  };

  const handleUploadSong = async (e: FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    if (!songTitle.trim() || !songArtist.trim() || !songAudioFile) {
      onToast('Pick an audio file from your phone, plus title and artist.');
      return;
    }
    setUploadingSong(true);
    try {
      const form = new FormData();
      form.append('title', songTitle.trim());
      form.append('artist', songArtist.trim());
      form.append('category', songCategory);
      form.append('audio', songAudioFile);
      if (songCoverFile) form.append('cover', songCoverFile);

      const res = await fetch('/api/admin/songs', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
        body: form,
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        onToast(data.error ?? 'Failed to upload song.');
        return;
      }
      setSongTitle('');
      setSongArtist('');
      setSongAudioFile(null);
      if (songAudioPreview) URL.revokeObjectURL(songAudioPreview);
      setSongAudioPreview(null);
      setSongCoverFile(null);
      if (songCoverPreview) URL.revokeObjectURL(songCoverPreview);
      setSongCoverPreview(null);
      await onDataChanged();
      await fetchDashboard(adminToken);
      onToast(`Song published to ${songCategory}`);
    } finally {
      setUploadingSong(false);
    }
  };

  const handleDeleteSong = async (id: string) => {
    if (!adminToken) return;
    const res = await fetch(`/api/admin/songs/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (res.ok) {
      await onDataChanged();
      await fetchDashboard(adminToken);
      onToast('Song deleted');
    }
  };

  const handleUploadVideo = async (e: FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    if (!videoTitle.trim() || !videoFile) {
      onToast('Pick a video from your phone and enter a title.');
      return;
    }
    setUploadingVideo(true);
    try {
      const form = new FormData();
      form.append('title', videoTitle.trim());
      form.append('category', videoCategory);
      form.append('duration', videoDuration.trim() || '15m 00s');
      form.append('video', videoFile);
      if (videoPosterFile) form.append('poster', videoPosterFile);

      const res = await fetch('/api/admin/videos', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
        body: form,
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        onToast(data.error ?? 'Failed to upload video.');
        return;
      }
      setVideoTitle('');
      setVideoFile(null);
      if (videoPreviewUrl) URL.revokeObjectURL(videoPreviewUrl);
      setVideoPreviewUrl(null);
      setVideoPosterFile(null);
      if (videoPosterPreview) URL.revokeObjectURL(videoPosterPreview);
      setVideoPosterPreview(null);
      await onDataChanged();
      await fetchDashboard(adminToken);
      onToast(`Video published to ${videoCategory}`);
    } finally {
      setUploadingVideo(false);
    }
  };

  const handleDeleteVideo = async (id: string) => {
    if (!adminToken) return;
    const res = await fetch(`/api/admin/videos/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (res.ok) {
      await onDataChanged();
      await fetchDashboard(adminToken);
      onToast('Video deleted');
    }
  };

  const handleUploadAd = async (e: FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    if (!adTitle.trim() || !adMediaFile) {
      onToast('Pick an image or video from your phone and enter an ad title.');
      return;
    }
    setUploadingAd(true);
    try {
      const cleanIg = adInstagram.trim();
      const normalizedIg = cleanIg.startsWith('@')
        ? `https://instagram.com/${cleanIg.slice(1)}`
        : cleanIg && !cleanIg.startsWith('http')
          ? `https://instagram.com/${cleanIg}`
          : cleanIg;

      const form = new FormData();
      form.append('title', adTitle.trim());
      form.append('subtitle', adSubtitle.trim());
      form.append('whatsapp', adWhatsapp.trim());
      form.append('phone', adPhone.trim());
      form.append('instagram', normalizedIg);
      form.append('email', adEmail.trim());
      form.append('active', adActive ? 'true' : 'false');
      form.append('file', adMediaFile);

      const res = await fetch('/api/admin/ads', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
        body: form,
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        onToast(data.error ?? 'Failed to publish ad.');
        return;
      }
      setAdTitle('');
      setAdSubtitle('');
      setAdMediaFile(null);
      if (adMediaPreview) URL.revokeObjectURL(adMediaPreview);
      setAdMediaPreview(null);
      await onDataChanged();
      onToast('Advertisement published');
    } finally {
      setUploadingAd(false);
    }
  };

  const handleToggleAdActive = async (ad: AdItem) => {
    if (!adminToken) return;
    const res = await fetch(`/api/admin/ads/${ad.id}/active`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ active: !ad.active }),
    });
    if (res.ok) {
      await onDataChanged();
      onToast(ad.active ? 'Ad paused' : 'Ad activated');
    }
  };

  const handleDeleteAd = async (id: string) => {
    if (!adminToken) return;
    const res = await fetch(`/api/admin/ads/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (res.ok) {
      await onDataChanged();
      onToast('Ad removed');
    }
  };

  const handleToggleBlockUser = async (userId: string, currentlyBlocked: boolean) => {
    if (!adminToken) return;
    const res = await fetch(`/api/admin/users/${userId}/block`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ blocked: !currentlyBlocked }),
    });
    if (res.ok) {
      await fetchDashboard(adminToken);
      onToast(!currentlyBlocked ? 'User blocked' : 'User unblocked');
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setSavingSettings(true);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          appName: settingsAppName.trim(),
          newPassword: settingsNewPassword.trim() || undefined,
        }),
      });
      const data = (await res.json()) as { error?: string; passwordUpdated?: boolean };
      if (!res.ok) {
        onToast(data.error ?? 'Failed to save settings.');
        return;
      }
      setSettingsNewPassword('');
      await onDataChanged();
      await fetchDashboard(adminToken);
      onToast(data.passwordUpdated ? 'App name & admin password updated' : 'Settings saved');
    } finally {
      setSavingSettings(false);
    }
  };

  if (!adminToken) {
    return (
      <section className="max-w-md mx-auto py-8 px-2">
        <div className="rounded-3xl bg-[#13161E] border border-white/10 p-6 flex flex-col gap-5">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
            <Lock className="w-6 h-6 text-emerald-400" />
          </div>
          <div>
            <h2 className="font-display text-xl font-bold text-white">Admin Panel</h2>
            <p className="text-sm text-slate-400 mt-1">
              Sign in to upload wallpapers, live videos, music, movies, and ads directly from your phone.
            </p>
          </div>

          <form onSubmit={handleLogin} className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-slate-300" htmlFor="admin-password-input">
                Password
              </label>
              <div className="relative">
                <input
                  id="admin-password-input"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="Enter password"
                  autoComplete="current-password"
                  className="w-full min-h-[48px] pl-4 pr-12 rounded-xl bg-zinc-950 border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-white transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {authError && (
              <p className="text-xs text-[#FE2C55] font-medium" role="alert">
                {authError}
              </p>
            )}
            <button
              type="submit"
              disabled={loggingIn}
              className="mt-1 w-full min-h-[48px] rounded-xl bg-[#01875F] hover:bg-[#02996B] text-white font-semibold text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
            >
              <KeyRound className="w-4 h-4" />
              <span>{loggingIn ? 'Verifying...' : 'Login'}</span>
            </button>
          </form>
        </div>
      </section>
    );
  }

  const filteredManageList = wallpapers.filter((w) => {
    const q = manageQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      w.title.toLowerCase().includes(q) ||
      w.category.toLowerCase().includes(q) ||
      (w.nameOnWallpaper?.toLowerCase().includes(q) ?? false)
    );
  });

  return (
    <section className="flex flex-col gap-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-white">Admin Studio</h2>
          <p className="text-xs text-slate-400">
            Upload files directly from your phone to {appName}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setAdminToken(null);
            onToast('Logged out of Admin Panel');
          }}
          className="min-h-[44px] px-3.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 text-xs font-medium text-slate-200 flex items-center gap-1.5 whitespace-nowrap"
        >
          <LogOut className="w-4 h-4" />
          <span>Logout</span>
        </button>
      </div>

      {/* Horizontal Sub-Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {(
          [
            { id: 'dashboard', label: 'Dashboard', icon: BarChart3 },
            { id: 'wallpapers', label: 'Wallpapers', icon: ImagePlus },
            { id: 'live', label: 'Live Wallpapers', icon: Film },
            { id: 'music', label: 'Music', icon: Music },
            { id: 'videos', label: 'Videos', icon: Video },
            { id: 'ads', label: 'Ads', icon: Megaphone },
            { id: 'users', label: 'Users', icon: Users },
            { id: 'settings', label: 'Settings', icon: Settings },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSubTab(tab.id)}
              className={`min-h-[44px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? 'bg-[#01875F] text-white'
                  : 'bg-[#13161E] text-slate-300 border border-white/[0.08] hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. DASHBOARD */}
      {activeSubTab === 'dashboard' && dashboard && (
        <div className="flex flex-col gap-5">
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="rounded-2xl bg-[#13161E] border border-white/[0.08] p-4">
              <p className="text-xs text-slate-400">App Users</p>
              <p className="font-display text-2xl font-bold text-white font-mono tabular-nums mt-1">
                {dashboard.totalUsers.toLocaleString()}
              </p>
            </div>
            <div className="rounded-2xl bg-[#13161E] border border-white/[0.08] p-4">
              <p className="text-xs text-slate-400">Total Downloads</p>
              <p className="font-display text-2xl font-bold text-emerald-400 font-mono tabular-nums mt-1">
                {dashboard.totalDownloads.toLocaleString()}
              </p>
            </div>
            <div className="rounded-2xl bg-[#13161E] border border-white/[0.08] p-4">
              <p className="text-xs text-slate-400">Total Likes</p>
              <p className="font-display text-2xl font-bold text-[#FE2C55] font-mono tabular-nums mt-1">
                {dashboard.totalLikes.toLocaleString()}
              </p>
            </div>
            <div className="rounded-2xl bg-[#13161E] border border-white/[0.08] p-4">
              <p className="text-xs text-slate-400">Total Music Downloads</p>
              <p className="font-display text-2xl font-bold text-sky-400 font-mono tabular-nums mt-1">
                {dashboard.totalMusicDownloads.toLocaleString()}
              </p>
            </div>
            <div className="rounded-2xl bg-[#13161E] border border-white/[0.08] p-4 col-span-2 lg:col-span-1">
              <p className="text-xs text-slate-400">Total Video Views</p>
              <p className="font-display text-2xl font-bold text-amber-400 font-mono tabular-nums mt-1">
                {dashboard.totalVideoViews.toLocaleString()}
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-[#13161E] border border-white/[0.08] overflow-hidden">
            <div className="px-4 py-3.5 border-b border-white/[0.08]">
              <h3 className="font-display text-sm font-semibold text-white">
                Wallpaper Downloads & Likes per Category
              </h3>
            </div>
            <div className="divide-y divide-white/[0.06]">
              {dashboard.categoryStats.map((stat) => (
                <div
                  key={stat.category}
                  className="px-4 py-3 flex items-center justify-between gap-3 text-sm"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-white truncate">{stat.category}</p>
                    <p className="text-xs text-slate-400 font-mono tabular-nums">
                      {stat.count} wallpapers
                    </p>
                  </div>
                  <div className="flex items-center gap-4 shrink-0 text-xs font-mono tabular-nums">
                    <span className="text-emerald-400">
                      {formatCompactCount(stat.downloads)} downloads
                    </span>
                    <span className="text-[#FE2C55]">
                      {formatCompactCount(stat.likes)} likes
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 2. WALLPAPERS (PHONE GALLERY / FILES IMAGE PICKER + MANAGE) */}
      {activeSubTab === 'wallpapers' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          <form
            onSubmit={handleUploadStatic}
            className="rounded-2xl bg-[#13161E] border border-white/[0.08] p-5 flex flex-col gap-4"
          >
            <div>
              <h3 className="font-display text-base font-bold text-white">Add Wallpaper from Phone</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Pick a JPG or PNG image directly from your phone Gallery or Files.
              </p>
            </div>

            <div className="relative rounded-2xl border border-dashed border-white/20 bg-zinc-950/70 p-4 flex flex-col items-center justify-center gap-2.5 min-h-[148px] hover:border-emerald-500/60 transition-colors">
              <input
                type="file"
                accept="image/*, video/*, audio/*"
                onChange={(e) => {
                  const file = e.target.files?.[0] ?? null;
                  if (!file) return;
                  if (!file.type.startsWith('image/') && !/\.(jpg|jpeg|png|webp|gif|heic)$/i.test(file.name)) {
                    onToast('Please pick an image file (JPG, PNG, WEBP).');
                    return;
                  }
                  setImageFile(file);
                  if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
                  setImagePreviewUrl(URL.createObjectURL(file));
                  if (!newTitle.trim()) {
                    setNewTitle(titleFromFilename(file.name));
                  }
                }}
                aria-label="Choose wallpaper image from phone Gallery"
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
              />
              {imagePreviewUrl ? (
                <div className="flex flex-col items-center gap-2 pointer-events-none">
                  <img
                    src={imagePreviewUrl}
                    alt="Selected wallpaper preview"
                    className="max-h-48 rounded-xl object-cover border border-white/10"
                  />
                  <span className="text-xs text-emerald-300 font-medium truncate max-w-[260px]">
                    {imageFile?.name} · Tap to change image
                  </span>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2 pointer-events-none text-center">
                  <div className="min-h-[44px] px-4 rounded-xl bg-white/10 border border-white/15 flex items-center gap-2 text-xs font-semibold text-white">
                    <Upload className="w-4 h-4 text-emerald-400" />
                    <span>Pick Image from Gallery / Files</span>
                  </div>
                  <span className="text-[11px] text-slate-400">JPG, PNG, WEBP supported</span>
                </div>
              )}
            </div>

            <input
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Wallpaper Title"
              className="min-h-[48px] px-4 rounded-xl bg-zinc-950 border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
            />

            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value as CategoryName)}
              className="min-h-[48px] px-4 rounded-xl bg-zinc-950 border border-white/10 text-sm text-white focus:outline-none focus:border-emerald-500"
            >
              {WALLPAPER_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            {newCategory === 'Named Wallpapers' && (
              <input
                type="text"
                required
                value={nameOnWallpaper}
                onChange={(e) => setNameOnWallpaper(e.target.value)}
                placeholder="Name on Wallpaper (e.g. Brian, Neema)"
                className="min-h-[48px] px-4 rounded-xl bg-zinc-950 border border-emerald-500/40 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
              />
            )}

            <button
              type="submit"
              disabled={uploadingStatic}
              className="min-h-[48px] rounded-xl bg-[#01875F] hover:bg-[#02996B] text-white font-semibold text-sm flex items-center justify-center gap-2"
            >
              <ImagePlus className="w-4 h-4" />
              <span>{uploadingStatic ? 'Uploading...' : 'Publish Wallpaper'}</span>
            </button>
          </form>

          <div className="flex flex-col gap-3">
            <input
              type="search"
              value={manageQuery}
              onChange={(e) => setManageQuery(e.target.value)}
              placeholder="Filter existing wallpapers..."
              className="min-h-[44px] px-4 rounded-xl bg-[#13161E] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
            />
            <div className="rounded-2xl bg-[#13161E] border border-white/[0.08] divide-y divide-white/[0.06] max-h-[520px] overflow-y-auto">
              {filteredManageList.map((item) => (
                <div key={item.id} className="p-3 flex items-center gap-3">
                  <div className="w-11 h-14 rounded-lg overflow-hidden shrink-0 bg-zinc-950 border border-white/10">
                    <WallpaperMedia item={item} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-white truncate">{item.title}</p>
                    <p className="text-xs text-slate-400 truncate">
                      {item.category}
                      {item.nameOnWallpaper ? ` · ${item.nameOnWallpaper}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingItem(item);
                      setEditTitle(item.title);
                      setEditCategory(item.category);
                      setEditNameOnWallpaper(item.nameOnWallpaper ?? '');
                    }}
                    aria-label={`Edit ${item.title}`}
                    className="min-w-[44px] min-h-[44px] rounded-xl bg-white/[0.06] flex items-center justify-center text-slate-200"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteWallpaper(item.id)}
                    aria-label={`Delete ${item.title}`}
                    className="min-w-[44px] min-h-[44px] rounded-xl bg-[#FE2C55]/15 flex items-center justify-center text-[#FE2C55]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 3. LIVE WALLPAPERS (PHONE VIDEO PICKER + PREVIEW) */}
      {activeSubTab === 'live' && (
        <form
          onSubmit={handleUploadLive}
          className="rounded-2xl bg-[#13161E] border border-white/[0.08] p-5 flex flex-col gap-4 max-w-xl"
        >
          <div>
            <h3 className="font-display text-base font-bold text-white">Upload Live Wallpaper from Phone</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Pick an MP4 video from your phone Gallery. Publishes immediately into Wallpapers &rarr; Live Wallpapers.
            </p>
          </div>

          <div className="relative rounded-2xl border border-dashed border-white/20 bg-zinc-950/70 p-4 flex flex-col items-center justify-center gap-2.5 min-h-[160px] hover:border-emerald-500/60 transition-colors">
            <input
              type="file"
              accept="image/*, video/*, audio/*"
              onChange={(e) => {
                const file = e.target.files?.[0] ?? null;
                if (!file) return;
                if (!file.type.startsWith('video/') && !/\.(mp4|webm|mov|m4v|3gp)$/i.test(file.name)) {
                  onToast('Please pick a video file (MP4, WebM).');
                  return;
                }
                setLiveVideoFile(file);
                if (liveVideoPreview) URL.revokeObjectURL(liveVideoPreview);
                setLiveVideoPreview(URL.createObjectURL(file));
                if (!liveTitle.trim()) {
                  setLiveTitle(titleFromFilename(file.name));
                }
              }}
              aria-label="Pick live wallpaper video from phone Gallery"
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
            />
            {liveVideoPreview ? (
              <div className="flex flex-col items-center gap-2 w-full">
                <video
                  src={liveVideoPreview}
                  muted
                  loop
                  autoPlay
                  playsInline
                  controls
                  className="max-h-56 rounded-xl object-cover border border-white/10 relative z-20"
                />
                <span className="text-xs text-emerald-300 font-medium truncate max-w-[260px] pointer-events-none">
                  {liveVideoFile?.name} · Tap box above to change video
                </span>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2 pointer-events-none text-center">
                <div className="min-h-[44px] px-4 rounded-xl bg-white/10 border border-white/15 flex items-center gap-2 text-xs font-semibold text-white">
                  <Film className="w-4 h-4 text-emerald-400" />
                  <span>Pick Video (MP4) from Phone Gallery</span>
                </div>
                <span className="text-[11px] text-slate-400">MP4 / WebM video supported</span>
              </div>
            )}
          </div>

          <input
            type="text"
            required
            value={liveTitle}
            onChange={(e) => setLiveTitle(e.target.value)}
            placeholder="Live Wallpaper Title"
            className="min-h-[48px] px-4 rounded-xl bg-zinc-950 border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
          />

          <button
            type="submit"
            disabled={uploadingLive}
            className="min-h-[48px] rounded-xl bg-[#01875F] hover:bg-[#02996B] text-white font-semibold text-sm flex items-center justify-center gap-2"
          >
            <Film className="w-4 h-4" />
            <span>{uploadingLive ? 'Uploading Video...' : 'Publish Live Wallpaper'}</span>
          </button>
        </form>
      )}

      {/* 4. MUSIC (PHONE AUDIO MP3 PICKER + AUTO SONG TITLE + PHONE COVER PICKER) */}
      {activeSubTab === 'music' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          <form
            onSubmit={handleUploadSong}
            className="rounded-2xl bg-[#13161E] border border-white/[0.08] p-5 flex flex-col gap-4"
          >
            <div>
              <h3 className="font-display text-base font-bold text-white">Upload Song from Phone</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Pick an MP3 audio file and a cover image from your phone. Song title fills automatically from the file name.
              </p>
            </div>

            {/* Audio File Picker Button */}
            <div className="relative rounded-2xl border border-dashed border-white/20 bg-zinc-950/70 p-4 flex flex-col items-center justify-center gap-2 hover:border-emerald-500/60 transition-colors">
              <input
                type="file"
                accept="image/*, video/*, audio/*"
                onChange={(e) => {
                  const file = e.target.files?.[0] ?? null;
                  if (!file) return;
                  if (!file.type.startsWith('audio/') && !/\.(mp3|wav|m4a|aac|ogg|flac|opus)$/i.test(file.name)) {
                    onToast('Please pick an audio file (MP3, WAV, M4A).');
                    return;
                  }
                  setSongAudioFile(file);
                  if (songAudioPreview) URL.revokeObjectURL(songAudioPreview);
                  setSongAudioPreview(URL.createObjectURL(file));
                  setSongTitle(titleFromFilename(file.name));
                }}
                aria-label="Pick MP3 audio file from phone"
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
              />
              {songAudioFile ? (
                <div className="w-full flex flex-col items-center gap-2">
                  <span className="text-xs font-semibold text-emerald-300 truncate max-w-full pointer-events-none">
                    Selected: {songAudioFile.name}
                  </span>
                  {songAudioPreview && (
                    <audio controls src={songAudioPreview} className="w-full h-10 relative z-20" />
                  )}
                </div>
              ) : (
                <div className="min-h-[44px] px-4 rounded-xl bg-white/10 border border-white/15 flex items-center gap-2 text-xs font-semibold text-white pointer-events-none">
                  <Music className="w-4 h-4 text-emerald-400" />
                  <span>Pick Audio (MP3) from Phone</span>
                </div>
              )}
            </div>

            {/* Cover Image File Picker Button */}
            <div className="relative rounded-2xl border border-dashed border-white/20 bg-zinc-950/70 p-4 flex flex-col items-center justify-center gap-2 hover:border-emerald-500/60 transition-colors">
              <input
                type="file"
                accept="image/*, video/*, audio/*"
                onChange={(e) => {
                  const file = e.target.files?.[0] ?? null;
                  if (!file) return;
                  if (!file.type.startsWith('image/') && !/\.(jpg|jpeg|png|webp|gif|heic)$/i.test(file.name)) {
                    onToast('Please pick a cover image file (JPG, PNG).');
                    return;
                  }
                  setSongCoverFile(file);
                  if (songCoverPreview) URL.revokeObjectURL(songCoverPreview);
                  setSongCoverPreview(URL.createObjectURL(file));
                }}
                aria-label="Pick cover image from phone Gallery"
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
              />
              {songCoverPreview ? (
                <div className="flex items-center gap-3 pointer-events-none">
                  <img
                    src={songCoverPreview}
                    alt="Selected cover preview"
                    className="w-16 h-16 rounded-xl object-cover border border-white/10"
                  />
                  <span className="text-xs text-emerald-300 truncate max-w-[200px]">
                    {songCoverFile?.name}
                  </span>
                </div>
              ) : (
                <div className="min-h-[44px] px-4 rounded-xl bg-white/10 border border-white/15 flex items-center gap-2 text-xs font-semibold text-white pointer-events-none">
                  <ImagePlus className="w-4 h-4 text-emerald-400" />
                  <span>Pick Cover Image from Gallery</span>
                </div>
              )}
            </div>

            <input
              type="text"
              required
              value={songTitle}
              onChange={(e) => setSongTitle(e.target.value)}
              placeholder="Song Title (auto-filled from file name)"
              className="min-h-[48px] px-4 rounded-xl bg-zinc-950 border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
            />
            <input
              type="text"
              required
              value={songArtist}
              onChange={(e) => setSongArtist(e.target.value)}
              placeholder="Artist Name"
              className="min-h-[48px] px-4 rounded-xl bg-zinc-950 border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
            />
            <select
              value={songCategory}
              onChange={(e) => setSongCategory(e.target.value as MusicGenre)}
              className="min-h-[48px] px-4 rounded-xl bg-zinc-950 border border-white/10 text-sm text-white focus:outline-none focus:border-emerald-500"
            >
              {MUSIC_GENRES.map((genre) => (
                <option key={genre} value={genre}>
                  {genre}
                </option>
              ))}
            </select>

            <button
              type="submit"
              disabled={uploadingSong}
              className="min-h-[48px] rounded-xl bg-[#01875F] hover:bg-[#02996B] text-white font-semibold text-sm flex items-center justify-center gap-2"
            >
              <Music className="w-4 h-4" />
              <span>{uploadingSong ? 'Uploading Song...' : 'Publish Song'}</span>
            </button>
          </form>

          <div className="rounded-2xl bg-[#13161E] border border-white/[0.08] divide-y divide-white/[0.06] max-h-[540px] overflow-y-auto">
            {songs.map((song) => (
              <div key={song.id} className="p-3.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white truncate">{song.title}</p>
                  <p className="text-xs text-slate-400 truncate">
                    {song.artist} · {song.category} ·{' '}
                    <span className="font-mono tabular-nums">
                      {formatCompactCount(song.downloads)} dl
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteSong(song.id)}
                  aria-label={`Delete ${song.title}`}
                  className="min-w-[44px] min-h-[44px] rounded-xl bg-[#FE2C55]/15 flex items-center justify-center text-[#FE2C55] shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. VIDEOS (PHONE MP4 PICKER + VIDEO PREVIEW + OPTIONAL POSTER) */}
      {activeSubTab === 'videos' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          <form
            onSubmit={handleUploadVideo}
            className="rounded-2xl bg-[#13161E] border border-white/[0.08] p-5 flex flex-col gap-4"
          >
            <div>
              <h3 className="font-display text-base font-bold text-white">Upload Movie or Animation</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Pick an MP4 video directly from your phone Gallery.
              </p>
            </div>

            <div className="relative rounded-2xl border border-dashed border-white/20 bg-zinc-950/70 p-4 flex flex-col items-center justify-center gap-2 min-h-[150px] hover:border-emerald-500/60 transition-colors">
              <input
                type="file"
                accept="image/*, video/*, audio/*"
                onChange={(e) => {
                  const file = e.target.files?.[0] ?? null;
                  if (!file) return;
                  if (!file.type.startsWith('video/') && !/\.(mp4|webm|mov|m4v|3gp)$/i.test(file.name)) {
                    onToast('Please pick a video file (MP4, WebM).');
                    return;
                  }
                  setVideoFile(file);
                  if (videoPreviewUrl) URL.revokeObjectURL(videoPreviewUrl);
                  setVideoPreviewUrl(URL.createObjectURL(file));
                  if (!videoTitle.trim()) {
                    setVideoTitle(titleFromFilename(file.name));
                  }
                }}
                aria-label="Pick movie or animation video from phone Gallery"
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
              />
              {videoPreviewUrl ? (
                <div className="flex flex-col items-center gap-2 w-full">
                  <video
                    src={videoPreviewUrl}
                    controls
                    muted
                    playsInline
                    className="max-h-48 rounded-xl object-cover border border-white/10 relative z-20"
                  />
                  <span className="text-xs text-emerald-300 truncate max-w-[260px] pointer-events-none">
                    {videoFile?.name}
                  </span>
                </div>
              ) : (
                <div className="min-h-[44px] px-4 rounded-xl bg-white/10 border border-white/15 flex items-center gap-2 text-xs font-semibold text-white pointer-events-none">
                  <Video className="w-4 h-4 text-emerald-400" />
                  <span>Pick Video (MP4) from Phone Gallery</span>
                </div>
              )}
            </div>

            <div className="relative rounded-2xl border border-dashed border-white/20 bg-zinc-950/70 p-3.5 flex flex-col items-center justify-center gap-2 hover:border-emerald-500/60 transition-colors">
              <input
                type="file"
                accept="image/*, video/*, audio/*"
                onChange={(e) => {
                  const file = e.target.files?.[0] ?? null;
                  if (!file) return;
                  if (!file.type.startsWith('image/') && !/\.(jpg|jpeg|png|webp|gif|heic)$/i.test(file.name)) {
                    onToast('Please pick a poster image (JPG, PNG).');
                    return;
                  }
                  setVideoPosterFile(file);
                  if (videoPosterPreview) URL.revokeObjectURL(videoPosterPreview);
                  setVideoPosterPreview(URL.createObjectURL(file));
                }}
                aria-label="Pick poster image from phone Gallery"
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
              />
              {videoPosterPreview ? (
                <div className="flex items-center gap-3 pointer-events-none">
                  <img
                    src={videoPosterPreview}
                    alt="Poster preview"
                    className="h-14 w-24 rounded-lg object-cover border border-white/10"
                  />
                  <span className="text-xs text-emerald-300 truncate max-w-[180px]">
                    {videoPosterFile?.name}
                  </span>
                </div>
              ) : (
                <div className="min-h-[40px] px-3 rounded-xl bg-white/10 border border-white/15 flex items-center gap-2 text-xs font-medium text-white pointer-events-none">
                  <ImagePlus className="w-4 h-4 text-emerald-400" />
                  <span>Pick Poster Image from Gallery (optional)</span>
                </div>
              )}
            </div>

            <input
              type="text"
              required
              value={videoTitle}
              onChange={(e) => setVideoTitle(e.target.value)}
              placeholder="Video Title"
              className="min-h-[48px] px-4 rounded-xl bg-zinc-950 border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
            />

            <div className="grid grid-cols-2 gap-3">
              <select
                value={videoCategory}
                onChange={(e) => setVideoCategory(e.target.value as VideoCategoryName)}
                className="min-h-[48px] px-4 rounded-xl bg-zinc-950 border border-white/10 text-sm text-white focus:outline-none focus:border-emerald-500"
              >
                {VIDEO_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              <input
                type="text"
                value={videoDuration}
                onChange={(e) => setVideoDuration(e.target.value)}
                placeholder="Duration (e.g. 1h 45m)"
                className="min-h-[48px] px-4 rounded-xl bg-zinc-950 border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <button
              type="submit"
              disabled={uploadingVideo}
              className="min-h-[48px] rounded-xl bg-[#01875F] hover:bg-[#02996B] text-white font-semibold text-sm flex items-center justify-center gap-2"
            >
              <Video className="w-4 h-4" />
              <span>{uploadingVideo ? 'Uploading Video...' : 'Publish Video'}</span>
            </button>
          </form>

          <div className="rounded-2xl bg-[#13161E] border border-white/[0.08] divide-y divide-white/[0.06] max-h-[540px] overflow-y-auto">
            {videos.map((v) => (
              <div key={v.id} className="p-3.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white truncate">{v.title}</p>
                  <p className="text-xs text-slate-400 truncate">
                    {v.category} · {v.duration} ·{' '}
                    <span className="font-mono tabular-nums">
                      {formatCompactCount(v.views)} views
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteVideo(v.id)}
                  aria-label={`Delete ${v.title}`}
                  className="min-w-[44px] min-h-[44px] rounded-xl bg-[#FE2C55]/15 flex items-center justify-center text-[#FE2C55] shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 6. ADS (PHONE IMAGE OR VIDEO PICKER) */}
      {activeSubTab === 'ads' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          <form
            onSubmit={handleUploadAd}
            className="rounded-2xl bg-[#13161E] border border-white/[0.08] p-5 flex flex-col gap-3.5"
          >
            <div>
              <h3 className="font-display text-base font-bold text-white">Add Advertisement from Phone</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Pick an Image or Video directly from your phone Gallery.
              </p>
            </div>

            <div className="relative rounded-2xl border border-dashed border-white/20 bg-zinc-950/70 p-4 flex flex-col items-center justify-center gap-2 min-h-[150px] hover:border-emerald-500/60 transition-colors">
              <input
                type="file"
                accept="image/*, video/*, audio/*"
                onChange={(e) => {
                  const file = e.target.files?.[0] ?? null;
                  if (!file) return;
                  const isVid =
                    file.type.startsWith('video/') || /\.(mp4|webm|mov|m4v|3gp)$/i.test(file.name);
                  const isImg =
                    file.type.startsWith('image/') || /\.(jpg|jpeg|png|webp|gif|heic)$/i.test(file.name);
                  if (!isVid && !isImg) {
                    onToast('Please pick an image or video file from your phone.');
                    return;
                  }
                  setAdMediaFile(file);
                  setAdMediaIsVideo(isVid);
                  if (adMediaPreview) URL.revokeObjectURL(adMediaPreview);
                  setAdMediaPreview(URL.createObjectURL(file));
                }}
                aria-label="Pick ad image or video from phone Gallery"
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
              />
              {adMediaPreview ? (
                <div className="flex flex-col items-center gap-2 w-full">
                  {adMediaIsVideo ? (
                    <video
                      src={adMediaPreview}
                      controls
                      muted
                      loop
                      playsInline
                      className="max-h-48 rounded-xl object-cover border border-white/10 relative z-20"
                    />
                  ) : (
                    <img
                      src={adMediaPreview}
                      alt="Ad preview"
                      className="max-h-44 rounded-xl object-cover border border-white/10 pointer-events-none"
                    />
                  )}
                  <span className="text-xs text-emerald-300 truncate max-w-[260px] pointer-events-none">
                    {adMediaFile?.name}
                  </span>
                </div>
              ) : (
                <div className="min-h-[44px] px-4 rounded-xl bg-white/10 border border-white/15 flex items-center gap-2 text-xs font-semibold text-white pointer-events-none">
                  <Megaphone className="w-4 h-4 text-emerald-400" />
                  <span>Pick Image or Video from Gallery</span>
                </div>
              )}
            </div>

            <input
              type="text"
              required
              value={adTitle}
              onChange={(e) => setAdTitle(e.target.value)}
              placeholder="Ad Title"
              className="min-h-[48px] px-4 rounded-xl bg-zinc-950 border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
            />
            <input
              type="text"
              value={adSubtitle}
              onChange={(e) => setAdSubtitle(e.target.value)}
              placeholder="Short promo text (optional)"
              className="min-h-[48px] px-4 rounded-xl bg-zinc-950 border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
            />

            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                value={adWhatsapp}
                onChange={(e) => setAdWhatsapp(e.target.value)}
                placeholder="WhatsApp Number"
                className="min-h-[44px] px-3 rounded-xl bg-zinc-950 border border-white/10 text-xs text-white focus:outline-none focus:border-emerald-500"
              />
              <input
                type="text"
                value={adPhone}
                onChange={(e) => setAdPhone(e.target.value)}
                placeholder="Phone Number"
                className="min-h-[44px] px-3 rounded-xl bg-zinc-950 border border-white/10 text-xs text-white focus:outline-none focus:border-emerald-500"
              />
              <input
                type="text"
                value={adInstagram}
                onChange={(e) => setAdInstagram(e.target.value)}
                placeholder="Instagram (@handle)"
                className="min-h-[44px] px-3 rounded-xl bg-zinc-950 border border-white/10 text-xs text-white focus:outline-none focus:border-emerald-500"
              />
              <input
                type="email"
                value={adEmail}
                onChange={(e) => setAdEmail(e.target.value)}
                placeholder="Contact Email"
                className="min-h-[44px] px-3 rounded-xl bg-zinc-950 border border-white/10 text-xs text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer min-h-[40px]">
              <input
                type="checkbox"
                checked={adActive}
                onChange={(e) => setAdActive(e.target.checked)}
                className="w-4 h-4 accent-emerald-500"
              />
              <span>Set as Active on Home Screen</span>
            </label>

            <button
              type="submit"
              disabled={uploadingAd}
              className="min-h-[48px] rounded-xl bg-[#01875F] hover:bg-[#02996B] text-white font-semibold text-sm flex items-center justify-center gap-2"
            >
              <Megaphone className="w-4 h-4" />
              <span>{uploadingAd ? 'Publishing Ad...' : 'Publish Ad'}</span>
            </button>
          </form>

          <div className="rounded-2xl bg-[#13161E] border border-white/[0.08] divide-y divide-white/[0.06]">
            {ads.map((ad) => (
              <div key={ad.id} className="p-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white truncate">{ad.title}</p>
                  <p className="text-xs text-slate-400 truncate mt-0.5">
                    {ad.type === 'video' ? 'Video Ad' : 'Image Ad'} ·{' '}
                    {ad.active ? 'Active' : 'Paused'}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleToggleAdActive(ad)}
                    className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold ${
                      ad.active
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                        : 'bg-white/[0.06] text-slate-300 border border-white/10'
                    }`}
                  >
                    {ad.active ? 'Active' : 'Set Active'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteAd(ad.id)}
                    aria-label={`Delete ${ad.title}`}
                    className="min-w-[40px] min-h-[40px] rounded-xl bg-[#FE2C55]/15 flex items-center justify-center text-[#FE2C55]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 7. MANAGE USERS */}
      {activeSubTab === 'users' && dashboard && (
        <div className="rounded-2xl bg-[#13161E] border border-white/[0.08] divide-y divide-white/[0.06]">
          {dashboard.users.map((user) => (
            <div key={user.id} className="p-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white truncate">
                  {user.name} <span className="text-xs font-normal text-slate-400">{user.handle}</span>
                </p>
                <p className="text-xs text-slate-400 truncate mt-0.5">
                  {user.device} ·{' '}
                  <span className="font-mono tabular-nums">
                    {user.downloadsCount} dl · {user.likesCount} likes
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleToggleBlockUser(user.id, user.blocked)}
                className={`min-h-[44px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 shrink-0 ${
                  user.blocked
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/35'
                    : 'bg-[#FE2C55]/15 text-[#FE2C55] border border-[#FE2C55]/30'
                }`}
              >
                {user.blocked ? (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>Unblock</span>
                  </>
                ) : (
                  <>
                    <ShieldAlert className="w-4 h-4" />
                    <span>Block user</span>
                  </>
                )}
              </button>
            </div>
          ))}
        </div>
      )}

      {/* 8. SETTINGS */}
      {activeSubTab === 'settings' && (
        <form
          onSubmit={handleSaveSettings}
          className="rounded-2xl bg-[#13161E] border border-white/[0.08] p-5 flex flex-col gap-4 max-w-xl"
        >
          <h3 className="font-display text-base font-bold text-white">App Settings</h3>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-slate-300" htmlFor="settings-app-name">
              Change App Name
            </label>
            <input
              id="settings-app-name"
              type="text"
              required
              value={settingsAppName}
              onChange={(e) => setSettingsAppName(e.target.value)}
              className="min-h-[48px] px-4 rounded-xl bg-zinc-950 border border-white/10 text-sm text-white focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-slate-300" htmlFor="settings-admin-pass">
              Change Admin Password (leave blank to keep current)
            </label>
            <input
              id="settings-admin-pass"
              type="password"
              value={settingsNewPassword}
              onChange={(e) => setSettingsNewPassword(e.target.value)}
              placeholder="Enter new admin password"
              autoComplete="new-password"
              className="min-h-[48px] px-4 rounded-xl bg-zinc-950 border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
            />
          </div>

          <button
            type="submit"
            disabled={savingSettings}
            className="min-h-[48px] rounded-xl bg-[#01875F] hover:bg-[#02996B] text-white font-semibold text-sm flex items-center justify-center gap-2"
          >
            <Check className="w-4 h-4" />
            <span>{savingSettings ? 'Saving...' : 'Save Settings'}</span>
          </button>
        </form>
      )}

      {/* Edit Wallpaper Modal */}
      {editingItem && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-md rounded-3xl bg-[#13161E] border border-white/10 p-5 flex flex-col gap-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-white">Edit Wallpaper</h3>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="min-w-[44px] min-h-[44px] rounded-xl bg-white/[0.06] flex items-center justify-center text-slate-300"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <input
              type="text"
              required
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className="min-h-[48px] px-4 rounded-xl bg-zinc-950 border border-white/10 text-sm text-white focus:outline-none focus:border-emerald-500"
            />

            <select
              value={editCategory}
              onChange={(e) => setEditCategory(e.target.value as CategoryName)}
              className="min-h-[48px] px-4 rounded-xl bg-zinc-950 border border-white/10 text-sm text-white focus:outline-none focus:border-emerald-500"
            >
              {WALLPAPER_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            {editCategory === 'Named Wallpapers' && (
              <input
                type="text"
                value={editNameOnWallpaper}
                onChange={(e) => setEditNameOnWallpaper(e.target.value)}
                placeholder="Name on Wallpaper"
                className="min-h-[48px] px-4 rounded-xl bg-zinc-950 border border-emerald-500/40 text-sm text-white focus:outline-none focus:border-emerald-400"
              />
            )}

            <button
              type="submit"
              className="min-h-[48px] rounded-xl bg-[#01875F] hover:bg-[#02996B] text-white font-semibold text-sm"
            >
              Save Changes
            </button>
          </form>
        </div>
      )}
    </section>
  );
}
