import type { WallpaperItem } from '../shared/types';

export function formatCompactCount(value: number): string {
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  }
  if (value >= 1_000) {
    return `${(value / 1_000).toFixed(1).replace(/\.0$/, '')}k`;
  }
  return String(value);
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function renderWallpaperToCanvas(
  canvas: HTMLCanvasElement,
  item: WallpaperItem,
  timeSeconds = 1.2,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  const palette = item.palette ?? ['#09090B', '#10B981', '#F8FAFC'];
  const [bg, accent1, accent2] = palette;
  const seed = hashSeed(`${item.id}-${item.artPreset ?? item.title}`);
  const rand = seededRandom(seed);

  ctx.clearRect(0, 0, w, h);

  // Base gradient
  const baseGrad = ctx.createLinearGradient(0, 0, w * 0.4, h);
  baseGrad.addColorStop(0, bg);
  baseGrad.addColorStop(0.55, '#0F131D');
  baseGrad.addColorStop(1, '#050609');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  const preset = item.artPreset ?? '';

  if (item.category === 'Live Wallpapers' || preset.startsWith('live-')) {
    drawLiveScene(ctx, w, h, preset, accent1, accent2, timeSeconds, rand);
  } else if (item.category === 'Named Wallpapers' || preset.startsWith('named-')) {
    drawNamedWallpaper(ctx, w, h, item.nameOnWallpaper ?? item.title, accent1, accent2, rand);
  } else if (item.category === 'Cyberpunk' || preset.startsWith('cyberpunk-')) {
    drawCyberpunkScene(ctx, w, h, accent1, accent2, rand);
  } else if (item.category === 'Car' || preset.startsWith('car-')) {
    drawCarScene(ctx, w, h, accent1, accent2, rand);
  } else if (item.category === 'Nature' || preset.startsWith('nature-')) {
    drawNatureScene(ctx, w, h, accent1, accent2, rand);
  } else if (item.category === 'Minimal' || preset.startsWith('minimal-')) {
    drawMinimalScene(ctx, w, h, accent1, accent2, rand);
  } else if (item.category === 'Girls' || preset.startsWith('girls-')) {
    drawEditorialPortraitScene(ctx, w, h, accent1, accent2, 'girls', rand);
  } else if (item.category === 'Boys' || preset.startsWith('boys-')) {
    drawEditorialPortraitScene(ctx, w, h, accent1, accent2, 'boys', rand);
  } else {
    drawAbstractScene(ctx, w, h, accent1, accent2, rand);
  }

  // Subtle film vignette for OLED depth
  const vignette = ctx.createRadialGradient(
    w * 0.5,
    h * 0.45,
    w * 0.2,
    w * 0.5,
    h * 0.5,
    h * 0.72,
  );
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(0,0,0,0.48)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, w, h);
}

function drawAbstractScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  c1: string,
  c2: string,
  rand: () => number,
): void {
  // Ambient glow blobs
  for (let i = 0; i < 4; i += 1) {
    const cx = w * (0.15 + rand() * 0.7);
    const cy = h * (0.15 + rand() * 0.7);
    const r = w * (0.45 + rand() * 0.45);
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, i % 2 === 0 ? `${c1}66` : `${c2}55`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  // Layered silk ribbon waves
  for (let i = 0; i < 9; i += 1) {
    ctx.beginPath();
    const yBase = h * (0.12 + i * 0.09);
    ctx.moveTo(-20, yBase);
    for (let x = 0; x <= w + 20; x += 24) {
      const wave =
        Math.sin((x / w) * Math.PI * 2 + i * 0.65) * (h * 0.06) +
        Math.cos((x / w) * Math.PI * 3 - i * 0.3) * (h * 0.03);
      ctx.lineTo(x, yBase + wave);
    }
    ctx.strokeStyle = i % 2 === 0 ? `${c1}99` : `${c2}77`;
    ctx.lineWidth = Math.max(1.5, w * 0.004 * (1 + (i % 3) * 0.5));
    ctx.stroke();
  }

  // Refractive glass shards
  ctx.save();
  ctx.translate(w * 0.5, h * 0.48);
  ctx.rotate(rand() * 0.6 - 0.3);
  const shardGrad = ctx.createLinearGradient(-w * 0.3, -h * 0.25, w * 0.3, h * 0.25);
  shardGrad.addColorStop(0, `${c1}44`);
  shardGrad.addColorStop(0.5, 'rgba(255,255,255,0.16)');
  shardGrad.addColorStop(1, `${c2}22`);
  ctx.fillStyle = shardGrad;
  ctx.beginPath();
  ctx.moveTo(0, -h * 0.26);
  ctx.lineTo(w * 0.32, 0);
  ctx.lineTo(0, h * 0.26);
  ctx.lineTo(-w * 0.32, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = Math.max(1, w * 0.0025);
  ctx.stroke();
  ctx.restore();
}

function drawCyberpunkScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  c1: string,
  c2: string,
  rand: () => number,
): void {
  // Sky glow
  const sky = ctx.createRadialGradient(w * 0.5, h * 0.52, 0, w * 0.5, h * 0.52, w * 0.85);
  sky.addColorStop(0, `${c1}55`);
  sky.addColorStop(0.5, `${c2}28`);
  sky.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Brutalist skyscrapers
  const towerCount = 9;
  for (let i = 0; i < towerCount; i += 1) {
    const tw = (w / towerCount) * (0.9 + rand() * 0.7);
    const th = h * (0.28 + rand() * 0.42);
    const tx = (i / towerCount) * w - tw * 0.15;
    const ty = h * 0.64 - th;
    ctx.fillStyle = i % 2 === 0 ? '#0B0F1A' : '#111827';
    ctx.fillRect(tx, ty, tw, th);

    // Neon vertical strip
    ctx.fillStyle = i % 2 === 0 ? `${c1}CC` : `${c2}CC`;
    ctx.fillRect(tx + tw * 0.14, ty + th * 0.08, Math.max(2, w * 0.006), th * 0.65);

    // Window grid dots
    ctx.fillStyle = 'rgba(248,250,252,0.24)';
    for (let wy = ty + 14; wy < h * 0.62; wy += Math.max(10, h * 0.018)) {
      if (rand() > 0.35) {
        ctx.fillRect(tx + tw * 0.38, wy, tw * 0.35, Math.max(2, h * 0.004));
      }
    }
  }

  // Perspective wet asphalt grid
  const horizonY = h * 0.64;
  const floorGrad = ctx.createLinearGradient(0, horizonY, 0, h);
  floorGrad.addColorStop(0, '#070A12');
  floorGrad.addColorStop(1, '#030509');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, horizonY, w, h - horizonY);

  ctx.strokeStyle = `${c1}66`;
  ctx.lineWidth = Math.max(1, w * 0.0022);
  for (let i = -8; i <= 8; i += 1) {
    ctx.beginPath();
    ctx.moveTo(w * 0.5 + i * (w * 0.03), horizonY);
    ctx.lineTo(w * 0.5 + i * (w * 0.24), h);
    ctx.stroke();
  }
  for (let y = horizonY + 12; y < h; y += Math.max(14, (y - horizonY) * 0.24 + 8)) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Diagonal rain streaks
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = Math.max(1, w * 0.0018);
  for (let r = 0; r < 65; r += 1) {
    const rx = rand() * w;
    const ry = rand() * h;
    const len = h * (0.02 + rand() * 0.04);
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - len * 0.18, ry + len);
    ctx.stroke();
  }
}

function drawNatureScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  c1: string,
  c2: string,
  rand: () => number,
): void {
  // Atmospheric sky
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.7);
  sky.addColorStop(0, '#060A14');
  sky.addColorStop(0.45, `${c1}44`);
  sky.addColorStop(1, `${c2}22`);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Stars
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  for (let s = 0; s < 55; s += 1) {
    const sx = rand() * w;
    const sy = rand() * (h * 0.45);
    const sr = Math.max(0.8, rand() * w * 0.003);
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Moon / Sun disc
  const moonX = w * (0.3 + rand() * 0.4);
  const moonY = h * 0.25;
  const moonGlow = ctx.createRadialGradient(moonX, moonY, 0, moonX, moonY, w * 0.28);
  moonGlow.addColorStop(0, `${c2}AA`);
  moonGlow.addColorStop(0.35, `${c1}33`);
  moonGlow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = moonGlow;
  ctx.fillRect(0, 0, w, h);

  ctx.beginPath();
  ctx.arc(moonX, moonY, w * 0.085, 0, Math.PI * 2);
  ctx.fillStyle = '#F8FAFC';
  ctx.fill();

  // Layered mountain ridges
  const layers = 5;
  for (let l = 0; l < layers; l += 1) {
    const baseY = h * (0.48 + l * 0.095);
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, baseY);
    const segments = 10;
    for (let i = 1; i <= segments; i += 1) {
      const px = (i / segments) * w;
      const py = baseY - Math.sin(i * 0.9 + l * 1.4) * (h * 0.055) - rand() * (h * 0.04);
      ctx.lineTo(px, py);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    const shade = Math.max(6, 26 - l * 4);
    ctx.fillStyle = l === layers - 1 ? '#05080D' : `rgb(${shade}, ${shade + 8}, ${shade + 16})`;
    ctx.fill();
  }
}

function drawMinimalScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  c1: string,
  c2: string,
  rand: () => number,
): void {
  // Architectural clean matte surface
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#0D0E12');
  bg.addColorStop(1, '#07080A');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const cx = w * 0.5;
  const cy = h * 0.44;
  const radius = w * 0.27;

  // Corona halo
  const halo = ctx.createRadialGradient(cx, cy, radius * 0.78, cx, cy, radius * 1.6);
  halo.addColorStop(0, `${c1}66`);
  halo.addColorStop(0.5, `${c2}22`);
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, h);

  // Precision geometric ring
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.strokeStyle = c1;
  ctx.lineWidth = Math.max(2, w * 0.008);
  ctx.stroke();

  // Inner eclipse disc
  ctx.beginPath();
  ctx.arc(cx + w * 0.02, cy + h * 0.01, radius * 0.92, 0, Math.PI * 2);
  ctx.fillStyle = '#09090B';
  ctx.fill();

  // Golden ratio guide lines
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = Math.max(1, w * 0.002);
  ctx.beginPath();
  ctx.moveTo(cx, h * 0.1);
  ctx.lineTo(cx, h * 0.9);
  ctx.moveTo(w * 0.15, h * (0.68 + rand() * 0.06));
  ctx.lineTo(w * 0.85, h * (0.68 + rand() * 0.06));
  ctx.stroke();
}

function drawCarScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  c1: string,
  c2: string,
  rand: () => number,
): void {
  // Dark concrete tunnel perspective
  const tunnel = ctx.createRadialGradient(w * 0.5, h * 0.46, 0, w * 0.5, h * 0.46, w * 0.85);
  tunnel.addColorStop(0, `${c1}44`);
  tunnel.addColorStop(0.6, '#0E121B');
  tunnel.addColorStop(1, '#050608');
  ctx.fillStyle = tunnel;
  ctx.fillRect(0, 0, w, h);

  // Overhead studio light strip
  const lightBar = ctx.createLinearGradient(w * 0.5, 0, w * 0.5, h * 0.55);
  lightBar.addColorStop(0, 'rgba(255,255,255,0.95)');
  lightBar.addColorStop(1, 'rgba(255,255,255,0.05)');
  ctx.fillStyle = lightBar;
  ctx.fillRect(w * 0.492, 0, w * 0.016, h * 0.5);

  // Speed light trails
  for (let i = 0; i < 16; i += 1) {
    const y = h * (0.56 + rand() * 0.3);
    ctx.strokeStyle = i % 2 === 0 ? `${c1}AA` : `${c2}88`;
    ctx.lineWidth = Math.max(1.5, w * 0.005);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y - h * 0.03);
    ctx.stroke();
  }

  // Sleek hypercar silhouette
  const carY = h * 0.64;
  ctx.save();
  ctx.fillStyle = '#07090E';
  ctx.beginPath();
  ctx.moveTo(w * 0.1, carY);
  ctx.quadraticCurveTo(w * 0.25, carY - h * 0.06, w * 0.44, carY - h * 0.075);
  ctx.quadraticCurveTo(w * 0.62, carY - h * 0.08, w * 0.78, carY - h * 0.03);
  ctx.lineTo(w * 0.9, carY);
  ctx.lineTo(w * 0.88, carY + h * 0.045);
  ctx.lineTo(w * 0.12, carY + h * 0.045);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = Math.max(1.5, w * 0.004);
  ctx.stroke();

  // Glowing LED headlights / taillights
  ctx.fillStyle = c1;
  ctx.shadowColor = c1;
  ctx.shadowBlur = w * 0.05;
  ctx.fillRect(w * 0.16, carY + h * 0.005, w * 0.13, h * 0.009);
  ctx.fillRect(w * 0.71, carY + h * 0.005, w * 0.13, h * 0.009);
  ctx.restore();
}

function drawNamedWallpaper(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  name: string,
  c1: string,
  c2: string,
  rand: () => number,
): void {
  // Luxury gradient aura
  const aura = ctx.createRadialGradient(w * 0.5, h * 0.46, 0, w * 0.5, h * 0.46, w * 0.78);
  aura.addColorStop(0, `${c1}55`);
  aura.addColorStop(0.55, `${c2}1A`);
  aura.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = aura;
  ctx.fillRect(0, 0, w, h);

  // Subtle decorative crest rings
  ctx.strokeStyle = `${c1}66`;
  ctx.lineWidth = Math.max(1.5, w * 0.003);
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.48, w * 0.34, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = `${c2}44`;
  ctx.lineWidth = Math.max(1, w * 0.002);
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.48, w * 0.39, 0, Math.PI * 2);
  ctx.stroke();

  // Accent diamond points
  for (let i = 0; i < 18; i += 1) {
    const px = w * (0.1 + rand() * 0.8);
    const py = h * (0.12 + rand() * 0.76);
    ctx.fillStyle = i % 2 === 0 ? `${c1}66` : `${c2}66`;
    ctx.beginPath();
    ctx.arc(px, py, Math.max(1.5, w * 0.005), 0, Math.PI * 2);
    ctx.fill();
  }

  // Editorial Name Typography
  const cleanName = name.split('—')[0].trim() || 'BRIAN';
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const fontSize = Math.round(
    Math.min(w * 0.22, (w * 0.78) / Math.max(3, cleanName.length * 0.55)),
  );
  ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", sans-serif`;

  const textGrad = ctx.createLinearGradient(w * 0.2, h * 0.42, w * 0.8, h * 0.54);
  textGrad.addColorStop(0, '#FFFFFF');
  textGrad.addColorStop(0.5, c2);
  textGrad.addColorStop(1, c1);

  ctx.shadowColor = c1;
  ctx.shadowBlur = w * 0.08;
  ctx.fillStyle = textGrad;
  ctx.fillText(cleanName, w * 0.5, h * 0.48);

  // Clean hairline accent under name
  ctx.shadowBlur = 0;
  ctx.fillStyle = `${c1}CC`;
  ctx.fillRect(w * 0.38, h * 0.48 + fontSize * 0.62, w * 0.24, Math.max(2, h * 0.003));

  ctx.font = `600 ${Math.round(w * 0.032)}px "DM Sans", sans-serif`;
  ctx.fillStyle = 'rgba(248, 250, 252, 0.65)';
  ctx.fillText('SIGNATURE EDITION', w * 0.5, h * 0.48 + fontSize * 0.85);
  ctx.restore();
}

function drawEditorialPortraitScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  c1: string,
  c2: string,
  variant: 'girls' | 'boys',
  rand: () => number,
): void {
  // Dramatic studio spotlight
  const spot = ctx.createRadialGradient(
    w * (variant === 'girls' ? 0.55 : 0.45),
    h * 0.36,
    0,
    w * 0.5,
    h * 0.45,
    w * 0.85,
  );
  spot.addColorStop(0, `${c1}66`);
  spot.addColorStop(0.45, `${c2}22`);
  spot.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = spot;
  ctx.fillRect(0, 0, w, h);

  // Architectural shadow frame
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = Math.max(1.5, w * 0.003);
  ctx.strokeRect(w * 0.1, h * 0.08, w * 0.8, h * 0.84);

  // Stylized fashion silhouette
  ctx.save();
  ctx.fillStyle = '#09090D';
  ctx.shadowColor = c1;
  ctx.shadowBlur = w * 0.06;

  // Head
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.34, w * 0.095, 0, Math.PI * 2);
  ctx.fill();

  // Shoulders / Coat
  ctx.beginPath();
  if (variant === 'girls') {
    ctx.moveTo(w * 0.28, h * 0.92);
    ctx.quadraticCurveTo(w * 0.35, h * 0.48, w * 0.5, h * 0.46);
    ctx.quadraticCurveTo(w * 0.65, h * 0.48, w * 0.72, h * 0.92);
  } else {
    ctx.moveTo(w * 0.22, h * 0.92);
    ctx.lineTo(w * 0.3, h * 0.5);
    ctx.quadraticCurveTo(w * 0.5, h * 0.44, w * 0.7, h * 0.5);
    ctx.lineTo(w * 0.78, h * 0.92);
  }
  ctx.closePath();
  ctx.fill();

  // Rim highlight
  ctx.strokeStyle = `${c1}AA`;
  ctx.lineWidth = Math.max(2, w * 0.005);
  ctx.stroke();
  ctx.restore();

  // Aesthetic light flares / bokeh
  for (let i = 0; i < 12; i += 1) {
    const bx = rand() * w;
    const by = rand() * h;
    const br = w * (0.02 + rand() * 0.07);
    const bg = ctx.createRadialGradient(bx, by, 0, bx, by, br);
    bg.addColorStop(0, `${c2}33`);
    bg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawLiveScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  preset: string,
  c1: string,
  c2: string,
  t: number,
  rand: () => number,
): void {
  // Animated fluid aura
  const cx = w * (0.5 + Math.sin(t * 0.9) * 0.16);
  const cy = h * (0.45 + Math.cos(t * 0.7) * 0.14);
  const aura = ctx.createRadialGradient(cx, cy, 0, cx, cy, w * 0.82);
  aura.addColorStop(0, `${c1}77`);
  aura.addColorStop(0.5, `${c2}33`);
  aura.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = aura;
  ctx.fillRect(0, 0, w, h);

  if (preset === 'live-rain' || preset === 'live-warp') {
    for (let i = 0; i < 42; i += 1) {
      const rx = rand() * w;
      const speed = 0.35 + rand() * 0.8;
      const offset = ((rand() + t * speed) % 1) * h;
      const len = h * (0.04 + rand() * 0.07);
      ctx.strokeStyle = i % 2 === 0 ? `${c1}CC` : `${c2}BB`;
      ctx.lineWidth = Math.max(1.5, w * 0.005);
      ctx.beginPath();
      ctx.moveTo(rx, offset);
      ctx.lineTo(rx, offset + len);
      ctx.stroke();
    }
  } else if (preset === 'live-rings') {
    for (let i = 0; i < 6; i += 1) {
      const progress = ((t * 0.45 + i / 6) % 1);
      const r = progress * w * 0.65;
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.48, r, 0, Math.PI * 2);
      ctx.strokeStyle = i % 2 === 0 ? c1 : c2;
      ctx.globalAlpha = Math.max(0, 1 - progress);
      ctx.lineWidth = Math.max(2, w * 0.008);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  } else {
    // Flowing animated sine waves + floating particles
    for (let i = 0; i < 8; i += 1) {
      ctx.beginPath();
      const baseY = h * (0.18 + i * 0.085);
      for (let x = 0; x <= w; x += 16) {
        const y =
          baseY +
          Math.sin((x / w) * Math.PI * 2.5 + t * 2.2 + i * 0.6) * (h * 0.045) +
          Math.cos((x / w) * Math.PI * 1.5 - t * 1.4) * (h * 0.02);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = i % 2 === 0 ? `${c1}AA` : `${c2}88`;
      ctx.lineWidth = Math.max(2, w * 0.006);
      ctx.stroke();
    }

    for (let p = 0; p < 24; p += 1) {
      const px = ((rand() + Math.sin(t * 0.4 + p) * 0.08 + 1) % 1) * w;
      const py = ((rand() - t * (0.08 + rand() * 0.12) + 10) % 1) * h;
      ctx.fillStyle = p % 2 === 0 ? c1 : c2;
      ctx.beginPath();
      ctx.arc(px, py, Math.max(2, w * 0.008), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function slugifyTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '') || 'brian-hub-wallpaper';
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function exportWallpaperFile(
  item: WallpaperItem,
  onProgress?: (pct: number) => void,
): Promise<void> {
  const slug = slugifyTitle(item.title);
  onProgress?.(12);

  if (item.mediaType === 'video' && item.url) {
    onProgress?.(35);
    const resp = await fetch(item.url);
    onProgress?.(78);
    const blob = await resp.blob();
    onProgress?.(100);
    const ext = item.url.split('.').pop()?.split('?')[0] || 'mp4';
    triggerBlobDownload(blob, `${slug}.${ext}`);
    return;
  }

  if (item.mediaType === 'image' && item.url) {
    onProgress?.(30);
    const resp = await fetch(item.url);
    onProgress?.(70);
    const rawBlob = await resp.blob();

    // If it's a Named Wallpaper uploaded by Admin, composite the name onto the downloaded image
    if (item.nameOnWallpaper) {
      const bitmap = await createImageBitmap(rawBlob);
      const canvas = document.createElement('canvas');
      canvas.width = bitmap.width || 1080;
      canvas.height = bitmap.height || 1920;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        drawNamedOverlayOnly(ctx, canvas.width, canvas.height, item.nameOnWallpaper);
        const merged = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, 'image/png', 0.95),
        );
        if (merged) {
          onProgress?.(100);
          triggerBlobDownload(merged, `${slug}.png`);
          return;
        }
      }
    }

    onProgress?.(100);
    const ext = item.url.split('.').pop()?.split('?')[0] || 'jpg';
    triggerBlobDownload(rawBlob, `${slug}.${ext}`);
    return;
  }

  // Procedural live wallpaper: try capturing a real short WebM clip, fallback to crisp 1080x1920 PNG
  if (item.mediaType === 'procedural-live' && typeof MediaRecorder !== 'undefined') {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 720;
      canvas.height = 1280;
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

        const done = new Promise<Blob>((resolve) => {
          recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
        });

        recorder.start();
        const totalFrames = 45; // 1.5s smooth loop clip
        for (let f = 0; f < totalFrames; f += 1) {
          renderWallpaperToCanvas(canvas, item, f / 30);
          onProgress?.(Math.min(92, Math.round(15 + (f / totalFrames) * 77)));
          await new Promise((r) => setTimeout(r, 25));
        }
        recorder.stop();
        const videoBlob = await done;
        onProgress?.(100);
        triggerBlobDownload(videoBlob, `${slug}-live.webm`);
        return;
      }
    } catch {
      // Fallback to high-res PNG below
    }
  }

  // High-resolution 1080x1920 procedural PNG export
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1920;
  onProgress?.(45);
  renderWallpaperToCanvas(canvas, item, 1.2);
  onProgress?.(82);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/png', 0.96),
  );
  onProgress?.(100);
  if (blob) {
    triggerBlobDownload(blob, `${slug}.png`);
  }
}

export function drawNamedOverlayOnly(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  name: string,
): void {
  ctx.save();
  const scrim = ctx.createLinearGradient(0, h * 0.32, 0, h * 0.68);
  scrim.addColorStop(0, 'rgba(0,0,0,0)');
  scrim.addColorStop(0.5, 'rgba(0,0,0,0.45)');
  scrim.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, h * 0.32, w, h * 0.36);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const fontSize = Math.round(Math.min(w * 0.2, (w * 0.78) / Math.max(3, name.length * 0.55)));
  ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
  ctx.shadowColor = 'rgba(0,0,0,0.75)';
  ctx.shadowBlur = w * 0.04;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(name, w * 0.5, h * 0.5);
  ctx.restore();
}
