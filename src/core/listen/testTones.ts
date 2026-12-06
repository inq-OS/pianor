/**
 * Synthetic piano-like sound for the listener's tests (ft_Y_25): stiff-string partials at `n * f0 * sqrt(1 + B n^2)`, falling
 * with the partial number and decaying with time, plus a short hammer click and a little noise. Labelled `synthetic`: it is no
 * recording of a piano, only close enough in the ways the listener relies on (a comb of inharmonic partials and a sharp start).
 */
import { inharmonicity, keyHz } from './keys';

export interface ToneNote {
  midi: number;
  /** When the key is struck, in seconds from the start. */
  at: number;
  /** Peak level of the first partial, 0 to 1. */
  level?: number;
  /** How long it sounds before it is cut (the damper), in seconds; default to the end. */
  length?: number;
}

/** A pseudo-random sequence with a seed, so every test hears the same noise. */
function noise(seed: number): () => number {
  let state = seed >>> 0 || 1;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return ((state >>> 0) / 0xffffffff) * 2 - 1;
  };
}

/** The notes rendered at `sampleRate` for `seconds`, with white noise at `noiseLevel` (default -60 dB). */
export function renderTones(notes: readonly ToneNote[], seconds: number, sampleRate = 48_000, noiseLevel = 0.001, a4Hz = 440): Float32Array {
  const out = new Float32Array(Math.round(seconds * sampleRate));
  const random = noise(7);
  for (let i = 0; i < out.length; i++) out[i] = noiseLevel * random();
  for (const note of notes) {
    const f0 = keyHz(note.midi, a4Hz);
    const b = inharmonicity(note.midi);
    const level = note.level ?? 0.1;
    const start = Math.round(note.at * sampleRate);
    const end = Math.min(out.length, note.length === undefined ? out.length : start + Math.round(note.length * sampleRate));
    // a low key's first partial is weaker than its next ones, as on a piano
    const firstWeight = note.midi < 45 ? 0.4 : 1;
    const decay = 0.8 + (108 - note.midi) / 40; // seconds to fall by e; the bass rings longer
    for (let n = 1; n <= 16; n++) {
      const hz = n * f0 * Math.sqrt(1 + b * n * n);
      if (hz > sampleRate / 2.2) break;
      const amp = (level / n) * (n === 1 ? firstWeight : 1);
      const phase = n * 1.3;
      for (let i = start; i < end; i++) {
        const t = (i - start) / sampleRate;
        out[i]! += amp * Math.exp(-t / (decay / Math.sqrt(n))) * Math.sin(2 * Math.PI * hz * t + phase);
      }
    }
    // the hammer: 3 ms of noise at the start
    const click = Math.round(0.003 * sampleRate);
    for (let i = start; i < Math.min(end, start + click); i++) out[i]! += level * 0.3 * random();
  }
  return out;
}
