import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import {
  SEED_ADS,
  SEED_SONGS,
  SEED_USERS,
  SEED_VIDEOS,
  SEED_WALLPAPERS,
} from './server/seedData.ts';
import type {
  AdItem,
  AppUser,
  CategoryName,
  CategoryStat,
  MusicGenre,
  SongItem,
  VideoCategoryName,
  VideoItem,
  WallpaperCategory,
  WallpaperItem,
} from './src/shared/types.ts';

interface DatabaseSchema {
  appName: string;
  adminPasswordHash: string;
  authMigratedToBrian3026?: boolean;
  wallpapers: WallpaperItem[];
  songs: SongItem[];
  videos: VideoItem[];
  ads: AdItem[];
  users: AppUser[];
}

const PORT = Number(process.env.PORT) || 3000;
const ROOT_DIR = process.cwd();
const DATA_DIR = path.resolve(ROOT_DIR, 'data');
const DB_PATH = path.resolve(DATA_DIR, 'db.json');
const UPLOADS_DIR = path.resolve(ROOT_DIR, 'uploads');

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length > 0
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

const VALID_CATEGORIES: CategoryName[] = [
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
];

const STAT_CATEGORIES: WallpaperCategory[] = [
  'Cyberpunk',
  'Abstract',
  'Nature',
  'Minimal',
  'Car',
  'Named Wallpapers',
  'Girls',
  'Boys',
  'Live Wallpapers',
];

const VALID_MUSIC_GENRES: MusicGenre[] = [
  'Gospel',
  'Bongo Flava',
  'Amapiano',
  'Hip Hop',
  'R&B',
  'Afrobeats',
  'Worship',
  'Instrumental',
];

const VALID_VIDEO_CATEGORIES: VideoCategoryName[] = ['Movies', 'Animation'];

function ensureDirs(): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const expectedBuf = Buffer.from(keyHex, 'hex');
  const actualBuf = crypto.scryptSync(password, salt, 64);
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

function signAdminToken(): string {
  const payload = Buffer.from(
    JSON.stringify({
      role: 'admin',
      iat: Date.now(),
      exp: Date.now() + 1000 * 60 * 60 * 12,
    }),
  ).toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${signature}`;
}

function verifyAdminToken(token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  if (!payload || !sig) return false;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length) return false;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return false;

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      role?: string;
      exp?: number;
    };
    return decoded.role === 'admin' && typeof decoded.exp === 'number' && decoded.exp > Date.now();
  } catch {
    return false;
  }
}

function loadDatabase(): DatabaseSchema {
  ensureDirs();
  if (fs.existsSync(DB_PATH)) {
    try {
      const raw = fs.readFileSync(DB_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
      if (
        typeof parsed.appName === 'string' &&
        typeof parsed.adminPasswordHash === 'string' &&
        Array.isArray(parsed.wallpapers) &&
        Array.isArray(parsed.users)
      ) {
        let migrated = false;
        if (!Array.isArray(parsed.songs)) {
          parsed.songs = SEED_SONGS;
          migrated = true;
        }
        if (!Array.isArray(parsed.videos)) {
          parsed.videos = SEED_VIDEOS;
          migrated = true;
        }
        if (!Array.isArray(parsed.ads)) {
          parsed.ads = SEED_ADS;
          migrated = true;
        }
        if (!parsed.authMigratedToBrian3026) {
          parsed.adminPasswordHash = hashPassword('Brian3026');
          parsed.authMigratedToBrian3026 = true;
          delete (parsed as Record<string, unknown>).authMigratedToBrian;
          migrated = true;
        }
        const loaded = parsed as DatabaseSchema;
        if (migrated) saveDatabase(loaded);
        return loaded;
      }
    } catch {
      // Fall through to re-seed cleanly if corrupted
    }
  }

  const initialPassword =
    process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.trim().length > 0
      ? process.env.ADMIN_PASSWORD.trim()
      : 'Brian3026';

  const initialDb: DatabaseSchema = {
    appName: 'BRIAN HUB',
    adminPasswordHash: hashPassword(initialPassword),
    authMigratedToBrian3026: true,
    wallpapers: SEED_WALLPAPERS,
    songs: SEED_SONGS,
    videos: SEED_VIDEOS,
    ads: SEED_ADS,
    users: SEED_USERS,
  };
  saveDatabase(initialDb);
  return initialDb;
}

function saveDatabase(db: DatabaseSchema): void {
  ensureDirs();
  const tempPath = `${DB_PATH}.${process.pid}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tempPath, DB_PATH);
}

let db: DatabaseSchema = loadDatabase();

const ALLOWED_IMAGE_MIME = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const ALLOWED_VIDEO_MIME = new Set([
  'video/mp4',
  'video/webm',
  'video/quicktime',
]);

const ALLOWED_AUDIO_MIME = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/mp4',
  'audio/x-m4a',
  'audio/aac',
  'audio/ogg',
  'audio/webm',
]);

const ALLOWED_IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.heic']);
const ALLOWED_VIDEO_EXT = new Set(['.mp4', '.webm', '.mov', '.m4v', '.3gp']);
const ALLOWED_AUDIO_EXT = new Set(['.mp3', '.wav', '.m4a', '.aac', '.ogg', '.flac', '.opus']);

function isImageFile(file: Express.Multer.File): boolean {
  const ext = path.extname(file.originalname).toLowerCase();
  return ALLOWED_IMAGE_MIME.has(file.mimetype) || ALLOWED_IMAGE_EXT.has(ext);
}

function isVideoFile(file: Express.Multer.File): boolean {
  const ext = path.extname(file.originalname).toLowerCase();
  return ALLOWED_VIDEO_MIME.has(file.mimetype) || ALLOWED_VIDEO_EXT.has(ext);
}

function isAudioFile(file: Express.Multer.File): boolean {
  const ext = path.extname(file.originalname).toLowerCase();
  return ALLOWED_AUDIO_MIME.has(file.mimetype) || ALLOWED_AUDIO_EXT.has(ext);
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    ensureDirs();
    cb(null, UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    const rawExt = path.extname(file.originalname).toLowerCase();
    const safeExt = /^[.a-z0-9]{1,8}$/.test(rawExt) ? rawExt : '';
    cb(null, `${crypto.randomUUID()}${safeExt}`);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: 80 * 1024 * 1024, // 80 MB max
  },
  fileFilter: (_req, file, cb) => {
    if (isImageFile(file) || isVideoFile(file) || isAudioFile(file)) {
      cb(null, true);
    } else {
      cb(
        new Error(
          'Unsupported file type. Pick an image (JPG/PNG), audio (MP3/WAV/M4A), or video (MP4/WebM) from your device.',
        ),
      );
    }
  },
});

function requireAdmin(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction,
): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Admin authorization required.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!verifyAdminToken(token)) {
    res.status(401).json({ error: 'Invalid or expired admin session.' });
    return;
  }
  next();
}

function getOrTouchUser(userIdRaw: unknown, deviceRaw?: unknown): AppUser | null {
  if (typeof userIdRaw !== 'string' || userIdRaw.trim().length < 4) {
    return null;
  }
  const cleanId = userIdRaw.trim().slice(0, 64);
  const existing = db.users.find((u) => u.id === cleanId);
  const now = new Date().toISOString();
  const deviceLabel =
    typeof deviceRaw === 'string' && deviceRaw.trim().length > 0
      ? deviceRaw.trim().slice(0, 60)
      : 'Mobile Web Browser';

  if (existing) {
    existing.lastActiveAt = now;
    if (typeof deviceRaw === 'string' && deviceRaw.trim().length > 0) {
      existing.device = deviceLabel;
    }
    return existing;
  }

  const suffix = cleanId.slice(-4).toUpperCase();
  const created: AppUser = {
    id: cleanId,
    name: `Guest ${suffix}`,
    handle: `@guest_${suffix.toLowerCase()}`,
    device: deviceLabel,
    likesCount: 0,
    downloadsCount: 0,
    blocked: false,
    joinedAt: now,
    lastActiveAt: now,
  };
  db.users.unshift(created);
  saveDatabase(db);
  return created;
}

function buildCategoryStats(wallpapers: WallpaperItem[]): CategoryStat[] {
  return STAT_CATEGORIES.map((category) => {
    const items = wallpapers.filter((w) => w.category === category);
    return {
      category,
      count: items.length,
      downloads: items.reduce((sum, w) => sum + w.downloads, 0),
      likes: items.reduce((sum, w) => sum + w.likes, 0),
    };
  });
}

function removeUploadedFileIfOwned(urlPath: string): void {
  if (!urlPath || !urlPath.startsWith('/uploads/')) return;
  const filename = path.basename(urlPath);
  const resolved = path.resolve(UPLOADS_DIR, filename);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) return;
  if (fs.existsSync(resolved)) {
    try {
      fs.unlinkSync(resolved);
    } catch {
      // Ignore cleanup errors
    }
  }
}

function safeUnlinkTemp(file?: Express.Multer.File): void {
  if (!file) return;
  try {
    if (fs.existsSync(file.path)) fs.unlinkSync(file.path);
  } catch {
    // Ignore
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.use('/uploads', express.static(UPLOADS_DIR));

  // Public state (Wallpapers, Songs, Videos, Ads, App Name)
  app.get('/api/state', (req, res) => {
    const userId = req.headers['x-user-id'] ?? req.query.userId;
    const device = req.headers['x-user-device'];
    const currentUser = getOrTouchUser(userId, device);
    res.json({
      appName: db.appName,
      wallpapers: db.wallpapers,
      songs: db.songs,
      videos: db.videos,
      ads: db.ads,
      currentUser,
      totalUsers: db.users.length,
    });
  });

  app.post('/api/users/heartbeat', (req, res) => {
    const { userId, device } = req.body as { userId?: unknown; device?: unknown };
    const user = getOrTouchUser(userId, device);
    if (!user) {
      res.status(400).json({ error: 'Valid userId is required.' });
      return;
    }
    saveDatabase(db);
    res.json({ user });
  });

  // Wallpaper interactions
  app.post('/api/wallpapers/:id/like', (req, res) => {
    const { id } = req.params;
    const { delta, userId } = req.body as { delta?: unknown; userId?: unknown };
    const user = getOrTouchUser(userId);
    if (user?.blocked) {
      res.status(403).json({ error: 'Your account has been restricted by an administrator.' });
      return;
    }

    const wallpaper = db.wallpapers.find((w) => w.id === id);
    if (!wallpaper) {
      res.status(404).json({ error: 'Wallpaper not found.' });
      return;
    }

    const change = delta === -1 ? -1 : 1;
    wallpaper.likes = Math.max(0, wallpaper.likes + change);
    if (user) {
      user.likesCount = Math.max(0, user.likesCount + change);
      user.lastActiveAt = new Date().toISOString();
    }
    saveDatabase(db);
    res.json({ wallpaper });
  });

  app.post('/api/wallpapers/:id/download', (req, res) => {
    const { id } = req.params;
    const { userId } = req.body as { userId?: unknown };
    const user = getOrTouchUser(userId);
    if (user?.blocked) {
      res.status(403).json({ error: 'Your account has been restricted by an administrator.' });
      return;
    }

    const wallpaper = db.wallpapers.find((w) => w.id === id);
    if (!wallpaper) {
      res.status(404).json({ error: 'Wallpaper not found.' });
      return;
    }

    wallpaper.downloads += 1;
    if (user) {
      user.downloadsCount += 1;
      user.lastActiveAt = new Date().toISOString();
    }
    saveDatabase(db);
    res.json({ wallpaper });
  });

  // Music interactions
  app.post('/api/songs/:id/like', (req, res) => {
    const { id } = req.params;
    const { delta, userId } = req.body as { delta?: unknown; userId?: unknown };
    const user = getOrTouchUser(userId);
    if (user?.blocked) {
      res.status(403).json({ error: 'Your account has been restricted by an administrator.' });
      return;
    }

    const song = db.songs.find((s) => s.id === id);
    if (!song) {
      res.status(404).json({ error: 'Song not found.' });
      return;
    }

    const change = delta === -1 ? -1 : 1;
    song.likes = Math.max(0, song.likes + change);
    if (user) {
      user.likesCount = Math.max(0, user.likesCount + change);
      user.lastActiveAt = new Date().toISOString();
    }
    saveDatabase(db);
    res.json({ song });
  });

  app.post('/api/songs/:id/download', (req, res) => {
    const { id } = req.params;
    const { userId } = req.body as { userId?: unknown };
    const user = getOrTouchUser(userId);
    if (user?.blocked) {
      res.status(403).json({ error: 'Your account has been restricted by an administrator.' });
      return;
    }

    const song = db.songs.find((s) => s.id === id);
    if (!song) {
      res.status(404).json({ error: 'Song not found.' });
      return;
    }

    song.downloads += 1;
    if (user) {
      user.downloadsCount += 1;
      user.lastActiveAt = new Date().toISOString();
    }
    saveDatabase(db);
    res.json({ song });
  });

  // Video interactions
  app.post('/api/videos/:id/like', (req, res) => {
    const { id } = req.params;
    const { delta, userId } = req.body as { delta?: unknown; userId?: unknown };
    const user = getOrTouchUser(userId);
    if (user?.blocked) {
      res.status(403).json({ error: 'Your account has been restricted by an administrator.' });
      return;
    }

    const video = db.videos.find((v) => v.id === id);
    if (!video) {
      res.status(404).json({ error: 'Video not found.' });
      return;
    }

    const change = delta === -1 ? -1 : 1;
    video.likes = Math.max(0, video.likes + change);
    if (user) {
      user.likesCount = Math.max(0, user.likesCount + change);
      user.lastActiveAt = new Date().toISOString();
    }
    saveDatabase(db);
    res.json({ video });
  });

  app.post('/api/videos/:id/view', (req, res) => {
    const { id } = req.params;
    const video = db.videos.find((v) => v.id === id);
    if (!video) {
      res.status(404).json({ error: 'Video not found.' });
      return;
    }
    video.views += 1;
    saveDatabase(db);
    res.json({ video });
  });

  app.post('/api/videos/:id/download', (req, res) => {
    const { id } = req.params;
    const { userId } = req.body as { userId?: unknown };
    const user = getOrTouchUser(userId);
    if (user?.blocked) {
      res.status(403).json({ error: 'Your account has been restricted by an administrator.' });
      return;
    }

    const video = db.videos.find((v) => v.id === id);
    if (!video) {
      res.status(404).json({ error: 'Video not found.' });
      return;
    }

    video.downloads += 1;
    if (user) {
      user.downloadsCount += 1;
      user.lastActiveAt = new Date().toISOString();
    }
    saveDatabase(db);
    res.json({ video });
  });

  // Admin Login & Dashboard
  app.post('/api/admin/login', (req, res) => {
    const { password } = req.body as { password?: unknown };
    if (typeof password !== 'string' || password.length === 0) {
      res.status(401).json({ error: 'Wrong Password, Try Again' });
      return;
    }

    const envOverride =
      process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.trim().length > 0
        ? process.env.ADMIN_PASSWORD.trim()
        : null;

    const matchesStored = verifyPassword(password, db.adminPasswordHash);
    const matchesEnv =
      envOverride !== null &&
      password.length === envOverride.length &&
      crypto.timingSafeEqual(Buffer.from(password), Buffer.from(envOverride));

    if (!matchesStored && !matchesEnv) {
      res.status(401).json({ error: 'Wrong Password, Try Again' });
      return;
    }

    const token = signAdminToken();
    res.json({ token });
  });

  app.get('/api/admin/dashboard', requireAdmin, (_req, res) => {
    const totalDownloads = db.wallpapers.reduce((sum, w) => sum + w.downloads, 0);
    const totalLikes =
      db.wallpapers.reduce((sum, w) => sum + w.likes, 0) +
      db.songs.reduce((sum, s) => sum + s.likes, 0) +
      db.videos.reduce((sum, v) => sum + v.likes, 0);
    const totalMusicDownloads = db.songs.reduce((sum, s) => sum + s.downloads, 0);
    const totalVideoViews = db.videos.reduce((sum, v) => sum + v.views, 0);

    res.json({
      totalUsers: db.users.length,
      totalDownloads,
      totalLikes,
      totalMusicDownloads,
      totalVideoViews,
      categoryStats: buildCategoryStats(db.wallpapers),
      users: db.users,
      appName: db.appName,
    });
  });

  // Admin Wallpapers CRUD
  app.post(
    '/api/admin/wallpapers',
    requireAdmin,
    (req, res, next) => {
      upload.single('file')(req, res, (err) => {
        if (err) {
          res.status(400).json({ error: err instanceof Error ? err.message : 'File upload failed.' });
          return;
        }
        next();
      });
    },
    (req, res) => {
      const body = req.body as {
        title?: string;
        category?: string;
        nameOnWallpaper?: string;
        isLive?: string;
      };

      const title = typeof body.title === 'string' ? body.title.trim() : '';
      if (!title) {
        safeUnlinkTemp(req.file);
        res.status(400).json({ error: 'Wallpaper title is required.' });
        return;
      }

      const rawCat = typeof body.category === 'string' ? body.category.trim() : 'Abstract';
      const category = (VALID_CATEGORIES.includes(rawCat as CategoryName)
        ? rawCat
        : 'Abstract') as CategoryName;

      const isLiveUpload = body.isLive === 'true' || category === 'Live Wallpapers';

      if (!req.file) {
        res.status(400).json({
          error: isLiveUpload
            ? 'Please choose an MP4 or WebM video file to upload.'
            : 'Please choose an image file to upload.',
        });
        return;
      }

      const videoPicked = isVideoFile(req.file);
      if (isLiveUpload && !videoPicked && !isImageFile(req.file)) {
        safeUnlinkTemp(req.file);
        res.status(400).json({ error: 'Live wallpapers require a valid MP4/WebM video file.' });
        return;
      }

      const nameOnWallpaper =
        category === 'Named Wallpapers' && typeof body.nameOnWallpaper === 'string'
          ? body.nameOnWallpaper.trim()
          : undefined;

      const newItem: WallpaperItem = {
        id: `adm-${crypto.randomUUID().slice(0, 8)}`,
        title,
        category: isLiveUpload ? 'Live Wallpapers' : category,
        isLive: isLiveUpload || videoPicked,
        mediaType: videoPicked ? 'video' : 'image',
        url: `/uploads/${req.file.filename}`,
        palette: ['#09090B', '#10B981', '#F8FAFC'],
        nameOnWallpaper: nameOnWallpaper || undefined,
        likes: 1,
        downloads: 0,
        createdAt: new Date().toISOString(),
      };

      db.wallpapers.unshift(newItem);
      saveDatabase(db);
      res.status(201).json({ wallpaper: newItem });
    },
  );

  app.patch('/api/admin/wallpapers/:id', requireAdmin, (req, res) => {
    const { id } = req.params;
    const { title, category, nameOnWallpaper } = req.body as {
      title?: unknown;
      category?: unknown;
      nameOnWallpaper?: unknown;
    };

    const wallpaper = db.wallpapers.find((w) => w.id === id);
    if (!wallpaper) {
      res.status(404).json({ error: 'Wallpaper not found.' });
      return;
    }

    if (typeof title === 'string' && title.trim().length > 0) {
      wallpaper.title = title.trim();
    }
    if (typeof category === 'string' && VALID_CATEGORIES.includes(category as CategoryName)) {
      wallpaper.category = category as CategoryName;
      wallpaper.isLive =
        category === 'Live Wallpapers' ||
        wallpaper.mediaType === 'video' ||
        wallpaper.mediaType === 'procedural-live';
    }
    if (typeof nameOnWallpaper === 'string') {
      wallpaper.nameOnWallpaper = nameOnWallpaper.trim() || undefined;
    }

    saveDatabase(db);
    res.json({ wallpaper });
  });

  app.delete('/api/admin/wallpapers/:id', requireAdmin, (req, res) => {
    const { id } = req.params;
    const index = db.wallpapers.findIndex((w) => w.id === id);
    if (index === -1) {
      res.status(404).json({ error: 'Wallpaper not found.' });
      return;
    }

    const [removed] = db.wallpapers.splice(index, 1);
    removeUploadedFileIfOwned(removed.url);
    saveDatabase(db);
    res.json({ deletedId: id });
  });

  // Admin Music Upload & Delete
  app.post(
    '/api/admin/songs',
    requireAdmin,
    (req, res, next) => {
      upload.fields([
        { name: 'audio', maxCount: 1 },
        { name: 'cover', maxCount: 1 },
      ])(req, res, (err) => {
        if (err) {
          res.status(400).json({ error: err instanceof Error ? err.message : 'Upload failed.' });
          return;
        }
        next();
      });
    },
    (req, res) => {
      const files = req.files as Record<string, Express.Multer.File[]> | undefined;
      const audioFile = files?.audio?.[0];
      const coverFile = files?.cover?.[0];
      const body = req.body as { title?: string; artist?: string; category?: string };

      const title = typeof body.title === 'string' ? body.title.trim() : '';
      const artist = typeof body.artist === 'string' ? body.artist.trim() : '';
      const rawCat = typeof body.category === 'string' ? body.category.trim() : 'Gospel';
      const category = (VALID_MUSIC_GENRES.includes(rawCat as MusicGenre)
        ? rawCat
        : 'Gospel') as MusicGenre;

      if (!title || !artist) {
        safeUnlinkTemp(audioFile);
        safeUnlinkTemp(coverFile);
        res.status(400).json({ error: 'Song title and artist name are required.' });
        return;
      }

      if (!audioFile || !isAudioFile(audioFile)) {
        safeUnlinkTemp(audioFile);
        safeUnlinkTemp(coverFile);
        res.status(400).json({ error: 'Please pick a valid MP3, WAV, M4A, or OGG audio file.' });
        return;
      }

      if (coverFile && !isImageFile(coverFile)) {
        safeUnlinkTemp(audioFile);
        safeUnlinkTemp(coverFile);
        res.status(400).json({ error: 'Cover must be a valid image file.' });
        return;
      }

      const newSong: SongItem = {
        id: `sg-adm-${crypto.randomUUID().slice(0, 8)}`,
        title,
        artist,
        category,
        coverUrl: coverFile ? `/uploads/${coverFile.filename}` : '',
        audioUrl: `/uploads/${audioFile.filename}`,
        durationSec: 180,
        palette: ['#09120E', '#10B981', '#F59E0B'],
        likes: 1,
        downloads: 0,
        createdAt: new Date().toISOString(),
      };

      db.songs.unshift(newSong);
      saveDatabase(db);
      res.status(201).json({ song: newSong });
    },
  );

  app.delete('/api/admin/songs/:id', requireAdmin, (req, res) => {
    const { id } = req.params;
    const index = db.songs.findIndex((s) => s.id === id);
    if (index === -1) {
      res.status(404).json({ error: 'Song not found.' });
      return;
    }
    const [removed] = db.songs.splice(index, 1);
    removeUploadedFileIfOwned(removed.audioUrl);
    removeUploadedFileIfOwned(removed.coverUrl);
    saveDatabase(db);
    res.json({ deletedId: id });
  });

  // Admin Videos Upload & Delete
  app.post(
    '/api/admin/videos',
    requireAdmin,
    (req, res, next) => {
      upload.fields([
        { name: 'video', maxCount: 1 },
        { name: 'poster', maxCount: 1 },
      ])(req, res, (err) => {
        if (err) {
          res.status(400).json({ error: err instanceof Error ? err.message : 'Upload failed.' });
          return;
        }
        next();
      });
    },
    (req, res) => {
      const files = req.files as Record<string, Express.Multer.File[]> | undefined;
      const videoFile = files?.video?.[0];
      const posterFile = files?.poster?.[0];
      const body = req.body as { title?: string; category?: string; duration?: string };

      const title = typeof body.title === 'string' ? body.title.trim() : '';
      const duration =
        typeof body.duration === 'string' && body.duration.trim().length > 0
          ? body.duration.trim()
          : '15m 00s';
      const rawCat = typeof body.category === 'string' ? body.category.trim() : 'Movies';
      const category = (VALID_VIDEO_CATEGORIES.includes(rawCat as VideoCategoryName)
        ? rawCat
        : 'Movies') as VideoCategoryName;

      if (!title) {
        safeUnlinkTemp(videoFile);
        safeUnlinkTemp(posterFile);
        res.status(400).json({ error: 'Video title is required.' });
        return;
      }

      if (!videoFile || !isVideoFile(videoFile)) {
        safeUnlinkTemp(videoFile);
        safeUnlinkTemp(posterFile);
        res.status(400).json({ error: 'Please pick a valid MP4 or WebM video file.' });
        return;
      }

      if (posterFile && !isImageFile(posterFile)) {
        safeUnlinkTemp(videoFile);
        safeUnlinkTemp(posterFile);
        res.status(400).json({ error: 'Poster must be a valid image file.' });
        return;
      }

      const newVideo: VideoItem = {
        id: `vid-adm-${crypto.randomUUID().slice(0, 8)}`,
        title,
        category,
        duration,
        posterUrl: posterFile ? `/uploads/${posterFile.filename}` : '',
        videoUrl: `/uploads/${videoFile.filename}`,
        palette: ['#090B12', '#10B981', '#38BDF8'],
        likes: 1,
        views: 1,
        downloads: 0,
        createdAt: new Date().toISOString(),
      };

      db.videos.unshift(newVideo);
      saveDatabase(db);
      res.status(201).json({ video: newVideo });
    },
  );

  app.delete('/api/admin/videos/:id', requireAdmin, (req, res) => {
    const { id } = req.params;
    const index = db.videos.findIndex((v) => v.id === id);
    if (index === -1) {
      res.status(404).json({ error: 'Video not found.' });
      return;
    }
    const [removed] = db.videos.splice(index, 1);
    removeUploadedFileIfOwned(removed.videoUrl);
    removeUploadedFileIfOwned(removed.posterUrl);
    saveDatabase(db);
    res.json({ deletedId: id });
  });

  // Admin Ads CRUD
  app.post(
    '/api/admin/ads',
    requireAdmin,
    (req, res, next) => {
      upload.single('file')(req, res, (err) => {
        if (err) {
          res.status(400).json({ error: err instanceof Error ? err.message : 'Upload failed.' });
          return;
        }
        next();
      });
    },
    (req, res) => {
      const body = req.body as {
        title?: string;
        subtitle?: string;
        type?: string;
        whatsapp?: string;
        phone?: string;
        instagram?: string;
        email?: string;
        active?: string;
      };

      const title = typeof body.title === 'string' ? body.title.trim() : '';
      if (!title) {
        safeUnlinkTemp(req.file);
        res.status(400).json({ error: 'Ad title is required.' });
        return;
      }

      if (!req.file) {
        res.status(400).json({ error: 'Please upload a video or image file for the ad.' });
        return;
      }

      const videoAd = isVideoFile(req.file);
      const imageAd = isImageFile(req.file);
      if (!videoAd && !imageAd) {
        safeUnlinkTemp(req.file);
        res.status(400).json({ error: 'Ad media must be an image or MP4/WebM video.' });
        return;
      }

      const newAd: AdItem = {
        id: `ad-${crypto.randomUUID().slice(0, 8)}`,
        title,
        subtitle: typeof body.subtitle === 'string' ? body.subtitle.trim() : '',
        type: videoAd ? 'video' : 'image',
        mediaUrl: `/uploads/${req.file.filename}`,
        palette: ['#07120E', '#10B981', '#F59E0B'],
        whatsapp: typeof body.whatsapp === 'string' ? body.whatsapp.trim() : '',
        phone: typeof body.phone === 'string' ? body.phone.trim() : '',
        instagram: typeof body.instagram === 'string' ? body.instagram.trim() : '',
        email: typeof body.email === 'string' ? body.email.trim() : '',
        active: body.active !== 'false',
        createdAt: new Date().toISOString(),
      };

      db.ads.unshift(newAd);
      saveDatabase(db);
      res.status(201).json({ ad: newAd });
    },
  );

  app.patch('/api/admin/ads/:id/active', requireAdmin, (req, res) => {
    const { id } = req.params;
    const { active } = req.body as { active?: unknown };
    const ad = db.ads.find((a) => a.id === id);
    if (!ad) {
      res.status(404).json({ error: 'Ad not found.' });
      return;
    }
    ad.active = typeof active === 'boolean' ? active : !ad.active;
    saveDatabase(db);
    res.json({ ad });
  });

  app.delete('/api/admin/ads/:id', requireAdmin, (req, res) => {
    const { id } = req.params;
    const index = db.ads.findIndex((a) => a.id === id);
    if (index === -1) {
      res.status(404).json({ error: 'Ad not found.' });
      return;
    }
    const [removed] = db.ads.splice(index, 1);
    removeUploadedFileIfOwned(removed.mediaUrl);
    saveDatabase(db);
    res.json({ deletedId: id });
  });

  // Admin Users & Settings
  app.patch('/api/admin/users/:id/block', requireAdmin, (req, res) => {
    const { id } = req.params;
    const { blocked } = req.body as { blocked?: unknown };
    const user = db.users.find((u) => u.id === id);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    user.blocked = typeof blocked === 'boolean' ? blocked : !user.blocked;
    saveDatabase(db);
    res.json({ user });
  });

  app.patch('/api/admin/settings', requireAdmin, (req, res) => {
    const { appName, newPassword } = req.body as {
      appName?: unknown;
      newPassword?: unknown;
    };

    if (typeof appName === 'string' && appName.trim().length > 0) {
      db.appName = appName.trim().slice(0, 40);
    }

    if (typeof newPassword === 'string' && newPassword.trim().length > 0) {
      if (newPassword.trim().length < 4) {
        res.status(400).json({ error: 'New password must be at least 4 characters.' });
        return;
      }
      db.adminPasswordHash = hashPassword(newPassword.trim());
    }

    saveDatabase(db);
    res.json({
      appName: db.appName,
      passwordUpdated: typeof newPassword === 'string' && newPassword.trim().length > 0,
    });
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: process.env.DISABLE_HMR !== 'true',
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`BRIAN HUB server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
