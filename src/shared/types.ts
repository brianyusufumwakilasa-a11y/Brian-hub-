export const WALLPAPER_CATEGORIES = [
  'All',
  'Cyberpunk',
  'Abstract',
  'Nature',
  'Minimal',
  'Car',
  'Named Wallpapers',
  'Girls',
  'Boys',
  'Live Wallpapers',
] as const;

export type CategoryName = (typeof WALLPAPER_CATEGORIES)[number];
export type WallpaperCategory = Exclude<CategoryName, 'All'>;

export interface WallpaperItem {
  id: string;
  title: string;
  category: CategoryName;
  isLive: boolean;
  mediaType: 'image' | 'video' | 'procedural' | 'procedural-live';
  url: string;
  artPreset?: string;
  palette?: [string, string, string];
  nameOnWallpaper?: string;
  likes: number;
  downloads: number;
  createdAt: string;
}

export const MUSIC_CATEGORIES = [
  'All',
  'Gospel',
  'Bongo Flava',
  'Amapiano',
  'Hip Hop',
  'R&B',
  'Afrobeats',
  'Worship',
  'Instrumental',
] as const;

export type MusicCategoryName = (typeof MUSIC_CATEGORIES)[number];
export type MusicGenre = Exclude<MusicCategoryName, 'All'>;

export interface SongItem {
  id: string;
  title: string;
  artist: string;
  category: MusicGenre;
  coverUrl: string;
  audioUrl: string;
  durationSec: number;
  palette: [string, string, string];
  likes: number;
  downloads: number;
  createdAt: string;
}

export const VIDEO_CATEGORIES = ['Movies', 'Animation'] as const;
export type VideoCategoryName = (typeof VIDEO_CATEGORIES)[number];

export interface VideoItem {
  id: string;
  title: string;
  category: VideoCategoryName;
  duration: string;
  posterUrl: string;
  videoUrl: string;
  palette: [string, string, string];
  likes: number;
  views: number;
  downloads: number;
  createdAt: string;
}

export interface AdItem {
  id: string;
  title: string;
  subtitle: string;
  type: 'image' | 'video';
  mediaUrl: string;
  palette: [string, string, string];
  whatsapp: string;
  phone: string;
  instagram: string;
  email: string;
  active: boolean;
  createdAt: string;
}

export interface AppUser {
  id: string;
  name: string;
  handle: string;
  device: string;
  likesCount: number;
  downloadsCount: number;
  blocked: boolean;
  joinedAt: string;
  lastActiveAt: string;
}

export interface CategoryStat {
  category: WallpaperCategory;
  count: number;
  downloads: number;
  likes: number;
}

export interface AdminDashboardData {
  totalUsers: number;
  totalDownloads: number;
  totalLikes: number;
  totalMusicDownloads: number;
  totalVideoViews: number;
  categoryStats: CategoryStat[];
  users: AppUser[];
  appName: string;
}

export interface PublicAppState {
  appName: string;
  wallpapers: WallpaperItem[];
  songs: SongItem[];
  videos: VideoItem[];
  ads: AdItem[];
  currentUser: AppUser | null;
  totalUsers: number;
}
