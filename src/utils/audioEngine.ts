import type { MusicGenre, SongItem } from '../shared/types';

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

const GENRE_PROFILES: Record<
  MusicGenre,
  { bpm: number; scale: number[]; bassStyle: 'logdrum' | '808' | 'warm' | 'pad' }
> = {
  Gospel: { bpm: 96, scale: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25], bassStyle: 'warm' },
  'Bongo Flava': { bpm: 104, scale: [293.66, 329.63, 369.99, 440.0, 493.88, 587.33], bassStyle: 'warm' },
  Amapiano: { bpm: 112, scale: [220.0, 261.63, 293.66, 329.63, 392.0, 440.0], bassStyle: 'logdrum' },
  'Hip Hop': { bpm: 90, scale: [196.0, 233.08, 261.63, 293.66, 349.23, 392.0], bassStyle: '808' },
  'R&B': { bpm: 84, scale: [246.94, 277.18, 329.63, 369.99, 440.0, 493.88], bassStyle: 'warm' },
  Afrobeats: { bpm: 108, scale: [261.63, 293.66, 349.23, 392.0, 440.0, 523.25], bassStyle: 'warm' },
  Worship: { bpm: 74, scale: [261.63, 329.63, 392.0, 493.88, 523.25, 659.25], bassStyle: 'pad' },
  Instrumental: { bpm: 88, scale: [220.0, 246.94, 293.66, 329.63, 440.0, 493.88], bassStyle: 'pad' },
};

const songBlobCache = new Map<string, string>();

/**
 * Synthesizes a musical, genre-authentic stereo 16-bit PCM WAV Blob URL
 * for seeded songs that do not have an Admin-uploaded MP3/WAV file.
 */
export function getPlayableSongUrl(song: SongItem): string {
  if (song.audioUrl) return song.audioUrl;
  const cached = songBlobCache.get(song.id);
  if (cached) return cached;

  const sampleRate = 22050;
  const durationSec = Math.max(16, Math.min(32, song.durationSec || 24));
  const totalSamples = Math.floor(sampleRate * durationSec);
  const profile = GENRE_PROFILES[song.category] ?? GENRE_PROFILES.Afrobeats;
  const seed = hashString(`${song.id}-${song.title}-${song.artist}`);

  const buffer = new ArrayBuffer(44 + totalSamples * 4);
  const view = new DataView(buffer);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i += 1) {
      view.setUint8(offset + i, s.charCodeAt(i));
    }
  };

  // Standard RIFF/WAV header
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + totalSamples * 4, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM
  view.setUint16(20, 1, true); // Linear PCM
  view.setUint16(22, 2, true); // Stereo
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 4, true);
  view.setUint16(32, 4, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, totalSamples * 4, true);

  const beatSec = 60 / profile.bpm;
  const transpose = 1 + ((seed % 5) - 2) * 0.04;

  for (let i = 0; i < totalSamples; i += 1) {
    const t = i / sampleRate;
    const beatPos = t / beatSec;
    const stepIndex = Math.floor(beatPos * 2);
    const stepFrac = (beatPos * 2) - stepIndex;
    const barIndex = Math.floor(beatPos / 4) % 4;

    // Chord root & 5th
    const rootFreq = profile.scale[(barIndex + (seed % 3)) % profile.scale.length] * transpose;
    const thirdFreq = profile.scale[(barIndex + 2) % profile.scale.length] * transpose;
    const fifthFreq = rootFreq * 1.498;

    // Warm chord pad / keys
    const padEnv = Math.min(1, t * 2) * Math.min(1, (durationSec - t) * 2);
    const chord =
      (Math.sin(2 * Math.PI * rootFreq * t) * 0.35 +
        Math.sin(2 * Math.PI * thirdFreq * t) * 0.25 +
        Math.sin(2 * Math.PI * fifthFreq * t) * 0.22) *
      0.24 *
      padEnv;

    // Melodic pluck pattern
    const melIdx = (stepIndex * 3 + (seed % 7) + barIndex) % profile.scale.length;
    const melFreq = profile.scale[melIdx] * 2 * transpose;
    const pluckEnv = Math.exp(-stepFrac * 5.2);
    const melody =
      (Math.sin(2 * Math.PI * melFreq * t) + 0.3 * Math.sin(4 * Math.PI * melFreq * t)) *
      0.16 *
      pluckEnv;

    // Genre-specific groove bass / drum pulse
    let groove = 0;
    const kickFrac = beatPos - Math.floor(beatPos);
    if (profile.bassStyle === 'logdrum') {
      const logPitch = 95 * Math.exp(-stepFrac * 9) + 46;
      const hit = stepIndex % 4 === 0 || stepIndex % 4 === 3 ? 1 : 0.35;
      groove = Math.sin(2 * Math.PI * logPitch * t) * Math.exp(-stepFrac * 6.5) * 0.38 * hit;
    } else if (profile.bassStyle === '808') {
      const subPitch = 110 * Math.exp(-kickFrac * 12) + 44;
      groove = Math.sin(2 * Math.PI * subPitch * t) * Math.exp(-kickFrac * 4.5) * 0.4;
    } else if (profile.bassStyle === 'warm') {
      const kick = Math.sin(2 * Math.PI * (120 * Math.exp(-kickFrac * 14) + 48) * t) * Math.exp(-kickFrac * 7) * 0.28;
      const bass = Math.sin(2 * Math.PI * (rootFreq * 0.5) * t) * 0.16;
      groove = kick + bass;
    } else {
      groove = Math.sin(2 * Math.PI * (rootFreq * 0.5) * t) * 0.14 * padEnv;
    }

    const left = Math.max(-0.95, Math.min(0.95, chord + melody * 0.92 + groove));
    const right = Math.max(-0.95, Math.min(0.95, chord * 0.95 + melody * 1.05 + groove));

    const offset = 44 + i * 4;
    view.setInt16(offset, Math.round(left * 32767), true);
    view.setInt16(offset + 2, Math.round(right * 32767), true);
  }

  const blob = new Blob([buffer], { type: 'audio/wav' });
  const url = URL.createObjectURL(blob);
  songBlobCache.set(song.id, url);
  return url;
}

export function formatAudioTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}
