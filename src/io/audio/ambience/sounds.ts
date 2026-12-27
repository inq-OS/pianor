/**
 * The raw sounds the wind, the waves and the gulls are made from (ft_1_40), computed as samples at start: nothing is
 * downloaded for them. Pure functions of a sample rate and a random source, so a test can measure them without Web Audio.
 */

import type { BirdNote } from '../../../core/sound/kiurSong';

/** A random source giving numbers in [0, 1). */
export type Rng = () => number;

/** Noise of a colour: white (hiss), pink (wind), brown (deep rumble). Peaks near 1. */
export function noise(length: number, colour: 'white' | 'pink' | 'brown', rng: Rng): Float32Array {
  const out = new Float32Array(length);
  // Paul Kellet's economy pink filter; brown is integrated white with a leak so it stays centred
  let b0 = 0, b1 = 0, b2 = 0, brown = 0;
  for (let i = 0; i < length; i++) {
    const white = rng() * 2 - 1;
    if (colour === 'white') out[i] = white;
    else if (colour === 'pink') {
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      out[i] = (b0 + b1 + b2 + white * 0.1848) * 0.2;
    } else {
      brown = (brown + 0.02 * white) * 0.998;
      out[i] = brown * 3.5;
    }
  }
  return loopable(normalise(out, 0.9));
}

/** Scales a sound so its loudest sample is `peak`. */
export function normalise(samples: Float32Array, peak: number): Float32Array {
  let most = 0;
  for (const s of samples) most = Math.max(most, Math.abs(s));
  if (most > 0) for (let i = 0; i < samples.length; i++) samples[i] = samples[i]! * (peak / most);
  return samples;
}

/** Fades the first and last 50 ms into each other, so the buffer loops with no click. */
function loopable(samples: Float32Array): Float32Array {
  const n = Math.min(2205, Math.floor(samples.length / 4));
  for (let i = 0; i < n; i++) {
    const w = i / n;
    const end = samples.length - n + i;
    samples[i] = samples[i]! * w + samples[end]! * (1 - w);
  }
  return samples.subarray(0, samples.length - n).slice();
}

/**
 * One gull's call (a herring gull's "kyow", or a short laughing run): a few harsh, nasal notes whose pitch jumps up and
 * slides down, with a rough throat and a breath of air, heard across open water.
 */
export function gullCall(sampleRate: number, rng: Rng): Float32Array {
  const laugh = rng() < 0.35;
  const notes = laugh ? 3 + Math.floor(rng() * 4) : 1 + Math.floor(rng() * 3);
  const base = 820 + rng() * 380;
  const parts: { start: number; length: number; top: number }[] = [];
  let t = 0;
  for (let n = 0; n < notes; n++) {
    const length = laugh ? 0.09 + rng() * 0.05 : 0.22 + rng() * 0.16;
    // a run sinks a little note by note
    const top = base * (laugh ? 1.25 - n * 0.04 : 1.35 + rng() * 0.15);
    parts.push({ start: t, length, top });
    t += length + (laugh ? 0.05 + rng() * 0.04 : 0.09 + rng() * 0.12);
  }
  const out = new Float32Array(Math.ceil((t + 0.05) * sampleRate));
  const rough = 70 + rng() * 50;
  for (const part of parts) {
    let phase = 0;
    const first = Math.floor(part.start * sampleRate);
    const count = Math.floor(part.length * sampleRate);
    for (let i = 0; i < count; i++) {
      const x = i / count;
      // up fast to the top, then a long slide down to below where it began
      const pitch = x < 0.15 ? base + (part.top - base) * (x / 0.15) : part.top - (part.top - base * 0.78) * ((x - 0.15) / 0.85) ** 1.3;
      phase += (2 * Math.PI * pitch) / sampleRate;
      // a nasal tone: harmonics 2 to 5 stronger than the fundamental (the multiples by the sine recurrence, one sin and one cos)
      const s1 = Math.sin(phase), c2 = 2 * Math.cos(phase);
      const s2 = c2 * s1, s3 = c2 * s2 - s1, s4 = c2 * s3 - s2, s5 = c2 * s4 - s3, s6 = c2 * s5 - s4, s7 = c2 * s6 - s5;
      let v = 0.35 * s1 + 0.8 * s2 + 0.7 * s3 + 0.45 * s4 + 0.25 * s5 + 0.12 * s7;
      v *= 1 - 0.35 * (0.5 + 0.5 * Math.sin((2 * Math.PI * rough * i) / sampleRate));
      v += (rng() * 2 - 1) * 0.12;
      const envelope = Math.min(1, x / 0.08) * Math.min(1, (1 - x) / 0.25);
      out[first + i] = out[first + i]! + v * envelope;
    }
  }
  return normalise(across(out, sampleRate, 5200), 0.9);
}

/** Heard from afar over water: the highest tones softened (a one-pole low-pass) and one faint echo off the shore. */
function across(samples: Float32Array, sampleRate: number, cutoffHz: number): Float32Array {
  const a = Math.exp((-2 * Math.PI * cutoffHz) / sampleRate);
  const echo = Math.floor(0.11 * sampleRate);
  const out = new Float32Array(samples.length + echo);
  let y = 0;
  for (let i = 0; i < samples.length; i++) {
    y = (1 - a) * samples[i]! + a * y;
    out[i] = out[i]! + y;
    out[i + echo] = out[i + echo]! + y * 0.18;
  }
  return out;
}

/** Samples a second his song is made at: twice his highest octave, and half the work of a full rate, so the picture never waits for it. */
export const BIRD_RATE = 24_000;
/** How many samples of his song share one reckoning of pitch and loudness. */
const CONTROL = 16;

/**
 * Kiur's song (ft_1_66 rule 9) from its notes (`core/sound/kiurSong.ts`): each a nearly pure whistle that slides through its three
 * pitches, as a small bird's is, with a breath of its octave and a soft start and end, heard in a room: a short scatter of
 * echoes off its walls and the sharpest edge taken off.
 */
export function birdSong(notes: readonly BirdNote[], sampleRate: number, rng: Rng): Float32Array {
  const ends = notes.reduce((most, note) => Math.max(most, note.at + note.lasts), 0);
  const dry = new Float32Array(Math.ceil((ends + 0.35) * sampleRate));
  for (const { at, lasts, hz: [from, over, to], loud } of notes) {
    let phase = 0;
    const first = Math.floor(at * sampleRate), count = Math.floor(lasts * sampleRate);
    const flutter = 24 + rng() * 14;
    let loudness = 0;
    // pitch and loudness are worked out every few samples and the loudness slid between, which the ear cannot tell and costs a third
    for (let i = 0; i < count; i += CONTROL) {
      const x = i / count, next = Math.min(1, (i + CONTROL) / count);
      const slide = x < 0.33 ? from + (over - from) * Math.sin((x / 0.33) * (Math.PI / 2)) : over + (to - over) * ((x - 0.33) / 0.67) ** 1.2;
      const step = (2 * Math.PI * slide) / sampleRate;
      const envelope = Math.sin(Math.PI * Math.min(1, next / 0.36) * 0.5) ** 2 * Math.max(0, Math.cos(Math.PI * 0.5 * Math.max(0, (next - 0.36) / 0.64))) ** 1.4;
      const target = envelope * loud * (1 - 0.14 * Math.sin((2 * Math.PI * flutter * i) / sampleRate));
      const rise = (target - loudness) / CONTROL;
      for (let k = first + i, end = Math.min(first + i + CONTROL, first + count); k < end; k++) {
        phase += step;
        loudness += rise;
        dry[k] = dry[k]! + (Math.sin(phase) + 0.07 * Math.sin(2 * phase)) * loudness;
      }
    }
  }
  const out = dry.slice();
  for (let k = 0; k < 14; k++) {
    const late = Math.floor((0.007 + 0.17 * ((k + rng()) / 14) ** 1.3) * sampleRate), share = 0.3 * 0.8 ** k * (rng() < 0.5 ? -1 : 1);
    for (let i = late; i < out.length; i++) out[i] = out[i]! + dry[i - late]! * share;
  }
  // one pole, low: a wooden room with a bed and curtains
  const a = 1 - Math.exp((-2 * Math.PI * 5200) / sampleRate);
  let last = 0;
  for (let i = 0; i < out.length; i++) out[i] = last += a * (out[i]! - last);
  return normalise(out, 0.9);
}
