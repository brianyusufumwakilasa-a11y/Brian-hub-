import type { AdItem, SongItem, VideoItem } from '../shared/types';
import { getPlayableSongUrl } from './audioEngine';

function hashStr(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function safeExternalHref(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '#';
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('https://') ||
    lower.startsWith('http://') ||
    lower.startsWith('mailto:') ||
    lower.startsWith('tel:')
  ) {
    return trimmed;
  }
  return '#';
}

export function renderAlbumCoverToCanvas(
  canvas: HTMLCanvasElement,
  song: SongItem,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const [bg, c1, c2] = song.palette;
  const rand = seededRand(hashStr(`${song.id}-${song.title}`));

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, bg);
  grad.addColorStop(1, '#050609');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Vinyl / soundwave aura
  const aura = ctx.createRadialGradient(w * 0.5, h * 0.45, 0, w * 0.5, h * 0.45, w * 0.65);
  aura.addColorStop(0, `${c1}66`);
  aura.addColorStop(0.55, `${c2}22`);
  aura.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = aura;
  ctx.fillRect(0, 0, w, h);

  // Concentric vinyl grooves
  for (let i = 1; i <= 5; i += 1) {
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.46, w * (0.09 * i), 0, Math.PI * 2);
    ctx.strokeStyle = i % 2 === 0 ? `${c1}55` : 'rgba(255,255,255,0.12)';
    ctx.lineWidth = Math.max(1, w * 0.005);
    ctx.stroke();
  }

  // Equalizer bars at bottom
  const bars = 14;
  const barW = (w * 0.68) / bars;
  for (let b = 0; b < bars; b += 1) {
    const bh = h * (0.08 + rand() * 0.24);
    ctx.fillStyle = b % 2 === 0 ? `${c1}CC` : `${c2}AA`;
    ctx.fillRect(w * 0.16 + b * barW + 2, h * 0.85 - bh, Math.max(2, barW - 4), bh);
  }
}

export function renderVideoSceneToCanvas(
  canvas: HTMLCanvasElement,
  video: VideoItem,
  timeSec = 1.4,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const [bg, c1, c2] = video.palette;
  const rand = seededRand(hashStr(`${video.id}-${video.title}`));

  const grad = ctx.createLinearGradient(0, 0, w * 0.5, h);
  grad.addColorStop(0, bg);
  grad.addColorStop(0.6, '#0E131E');
  grad.addColorStop(1, '#040508');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const isAnimation = video.category === 'Animation';

  // Moving cinematic glow
  const cx = w * (0.5 + Math.sin(timeSec * 0.8) * 0.18);
  const cy = h * (0.42 + Math.cos(timeSec * 0.6) * 0.12);
  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, w * 0.72);
  glow.addColorStop(0, `${c1}66`);
  glow.addColorStop(0.5, `${c2}28`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  if (isAnimation) {
    // Stylized cartoon / cosmic shapes drifting
    for (let i = 0; i < 12; i += 1) {
      const px = ((rand() + Math.sin(timeSec * 0.5 + i) * 0.1 + 2) % 1) * w;
      const py = ((rand() + Math.cos(timeSec * 0.4 + i * 2) * 0.1 + 2) % 1) * h;
      const r = w * (0.04 + rand() * 0.08);
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fillStyle = i % 2 === 0 ? `${c1}44` : `${c2}44`;
      ctx.fill();
      ctx.strokeStyle = i % 2 === 0 ? `${c1}AA` : `${c2}AA`;
      ctx.lineWidth = Math.max(1.5, w * 0.004);
      ctx.stroke();
    }
  } else {
    // Widescreen movie skyline & light beams
    for (let i = 0; i < 7; i += 1) {
      const beamX = w * ((i / 6 + timeSec * 0.04) % 1);
      ctx.strokeStyle = i % 2 === 0 ? `${c1}44` : `${c2}33`;
      ctx.lineWidth = w * 0.05;
      ctx.beginPath();
      ctx.moveTo(beamX, 0);
      ctx.lineTo(beamX - w * 0.18, h);
      ctx.stroke();
    }
    // Mountain / skyline silhouette
    ctx.fillStyle = '#06080D';
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, h * 0.68);
    for (let x = 0; x <= w; x += w / 8) {
      ctx.lineTo(x, h * (0.62 + rand() * 0.12));
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
  }
}

export function renderAdBackdropToCanvas(
  canvas: HTMLCanvasElement,
  ad: AdItem,
  timeSec = 0,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const [bg, c1, c2] = ad.palette;

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, bg);
  grad.addColorStop(1, '#09090B');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const cx = w * (0.65 + Math.sin(timeSec * 0.9) * 0.14);
  const cy = h * (0.45 + Math.cos(timeSec * 0.7) * 0.15);
  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, w * 0.55);
  glow.addColorStop(0, `${c1}66`);
  glow.addColorStop(0.5, `${c2}22`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  // Subtle motion wave lines
  for (let i = 0; i < 5; i += 1) {
    ctx.beginPath();
    const yBase = h * (0.25 + i * 0.14);
    for (let x = 0; x <= w; x += 24) {
      const y = yBase + Math.sin((x / w) * Math.PI * 2.4 + timeSec * 2.0 + i) * (h * 0.05);
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = i % 2 === 0 ? `${c1}55` : `${c2}44`;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '') || 'brian-hub-media';
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function exportSongFile(
  song: SongItem,
  onProgress?: (pct: number) => void,
): Promise<void> {
  const slug = slugify(`${song.artist}-${song.title}`);
  onProgress?.(15);
  const url = getPlayableSongUrl(song);
  onProgress?.(45);
  const resp = await fetch(url);
  onProgress?.(82);
  const blob = await resp.blob();
  onProgress?.(100);
  const ext = song.audioUrl ? song.audioUrl.split('.').pop()?.split('?')[0] || 'mp3' : 'wav';
  triggerDownload(blob, `${slug}.${ext}`);
}

export async function exportVideoFile(
  video: VideoItem,
  onProgress?: (pct: number) => void,
): Promise<void> {
  const slug = slugify(video.title);
  onProgress?.(15);

  if (video.videoUrl) {
    onProgress?.(35);
    const resp = await fetch(video.videoUrl);
    onProgress?.(80);
    const blob = await resp.blob();
    onProgress?.(100);
    const ext = video.videoUrl.split('.').pop()?.split('?')[0] || 'mp4';
    triggerDownload(blob, `${slug}.${ext}`);
    return;
  }

  // Export animated WebM clip from canvas, fallback to crisp PNG poster
  if (typeof MediaRecorder !== 'undefined') {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 720;
      canvas.height = 405;
      const stream = canvas.captureStream(30);
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : MediaRecorder.isTypeSupported('video/webm')
          ? 'video/webm'
          : '';
      if (mimeType) {
        const recorder = new MediaRecorder(stream, { mimeType });
        const chunks: BlobPart[] = [];
        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) chunks.push(e.data);
        };
        const finished = new Promise<Blob>((resolve) => {
          recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
        });
        recorder.start();
        const frames = 40;
        for (let f = 0; f < frames; f += 1) {
          renderVideoSceneToCanvas(canvas, video, f / 24);
          onProgress?.(Math.min(92, Math.round(20 + (f / frames) * 72)));
          await new Promise((r) => setTimeout(r, 25));
        }
        recorder.stop();
        const blob = await finished;
        onProgress?.(100);
        triggerDownload(blob, `${slug}.webm`);
        return;
      }
    } catch {
      // Fallback below
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 720;
  renderVideoSceneToCanvas(canvas, video, 1.4);
  onProgress?.(85);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/png', 0.95),
  );
  onProgress?.(100);
  if (blob) triggerDownload(blob, `${slug}.png`);
}
