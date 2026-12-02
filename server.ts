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

// ===== FIX MPYA - HAPA NDIPO TULIPOBADILISHA =====
// Sasa inasoma kutoka kwenye Render Disk kama umeweka Env Vars,
// kama hakuna, inarudi kwenye data/ ya kawaida
const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.resolve(ROOT_DIR, 'data');
const DB_PATH = path.resolve(DATA_DIR, 'db.json');
const UPLOADS_DIR = process.env.UPLOADS_DIR
  ? path.resolve(process.env.UPLOADS_DIR)
  : path.resolve(ROOT_DIR, 'uploads');
// ===== MWISHO WA FIX =====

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
    fileSize: 80 * 1024 * 1024,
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
        palette: ['#09090B', '#10B981'],
      createdAt: new Date().toISOString(),
    };
    wallpapers.push(newItem);
    saveWallpapers();
    return res.status(201).json(newItem);
  } catch (e) {
    return res.status(500).json({ error: String(e) });
  }
});

app.get("/", (req, res) => res.send("OK"));

const port = Number(process.env.PORT || 3000);
app.listen(port, () => console.log(`Listening on ${port}`));
