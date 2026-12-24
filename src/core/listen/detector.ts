/**
 * Which keys were struck a moment ago (ft_Y_25 rule 3): a small trained detector, a few thousand numbers, that looks at the
 * sound now and at three moments before it and gives each of the 88 keys a chance of 0 to 1 that its strike lies about 15 to
 * 150 ms back. Every key is judged by the same numbers, laid over its own partials, then beside what its neighbours two
 * octaves either way show, so an octave or a twelfth above a struck key is known for what it is. It was trained on openly
 * licensed recordings of six pianos with thumps, clicks, voices, room echo and noise mixed in (`tools/listen/train/`), and
 * tested on a piano it never heard (docs/hardware/acoustic-piano-input.md, section 8). It knows nothing of what the game
 * awaits: the listener brings that in. Pure.
 */
import { BANDS, BANDS_PER_KEY, FIRST_BAND_MIDI } from './bands';
import { HIGHEST_KEY, LOWEST_KEY } from './keys';
import model from './detector.model.json';

export const KEYS = HIGHEST_KEY - LOWEST_KEY + 1;
/** How far back the detector looks: the sound now and this many hops earlier. */
export const LOOK_BACK = [0, 3, 6, 10] as const;
/** The bands read for a key, as distances in bands: half its frequency, itself, 1.5, 2, 3, 4, 5, 6, 7 and 8 times it. */
const PARTIAL_BANDS = [-36, 0, 21, 36, 57, 72, 84, 93, 101, 108] as const;
const PLACES = KEYS * BANDS_PER_KEY;
/** The band one below the lowest key's own, so that each key has its three bands around it. */
const FIRST_PLACE = (LOWEST_KEY - FIRST_BAND_MIDI) * BANDS_PER_KEY - 1;
const REACH = 12;

/** The model file holds whole numbers and one scale a table. */
const table = (t: { scale: number; values: number[] }): Float32Array => Float32Array.from(t.values, (v) => v * t.scale);
const { a: A, b: B, c: C, d: D } = model.sizes;
const INPUTS = PARTIAL_BANDS.length * LOOK_BACK.length + 1;
const [mixW, mixB, shapeW, shapeB, keyW, keyB, nearW, nearB, joinW, joinB, outW, outB] = [
  model.mix.weights, model.mix.bias, model.shape.weights, model.shape.bias, model.key.weights, model.key.bias,
  model.near.weights, model.near.bias, model.join.weights, model.join.bias, model.out.weights, model.out.bias,
].map(table) as [Float32Array, Float32Array, Float32Array, Float32Array, Float32Array, Float32Array, Float32Array, Float32Array, Float32Array, Float32Array, Float32Array, Float32Array];

export class Detector {
  private readonly mixed = new Float32Array(A * (PLACES + 4));
  private readonly shaped = new Float32Array(B * PLACES);
  private readonly keyed = new Float32Array(C * (KEYS + 2 * REACH));
  private readonly joined = new Float32Array(2 * C);

  /** The chance of each key, lowest first; `looks` are the bands at the moments of `LOOK_BACK`. */
  chances(looks: readonly Float32Array[]): Float32Array {
    this.mix(looks);
    this.shape();
    this.gather();
    return this.judge();
  }

  /** Each place's partials at all moments mixed into `A` numbers (two empty places at each end). */
  private mix(looks: readonly Float32Array[]): void {
    const { mixed } = this;
    const [now, near, before, long] = looks as [Float32Array, Float32Array, Float32Array, Float32Array];
    for (let out = 0; out < A; out++) {
      const row = out * (PLACES + 4) + 2;
      const weights = out * INPUTS;
      const register = mixW[weights + INPUTS - 1]!;
      for (let p = 0; p < PLACES; p++) mixed[row + p] = mixB[out]! + register * (-1 + (2 * p) / (PLACES - 1));
      for (let h = 0; h < PARTIAL_BANDS.length; h++) {
        const at = FIRST_PLACE + PARTIAL_BANDS[h]!;
        const w = weights + h * LOOK_BACK.length;
        const [w0, w1, w2, w3] = [mixW[w]!, mixW[w + 1]!, mixW[w + 2]!, mixW[w + 3]!];
        const start = Math.max(0, -at);
        const stop = Math.min(PLACES, BANDS - at);
        for (let p = start; p < stop; p++) mixed[row + p]! += w0 * now[at + p]! + w1 * near[at + p]! + w2 * before[at + p]! + w3 * long[at + p]!;
        // outside the bands is silence
        const silence = w0 + w1 + w2 + w3;
        for (let p = 0; p < start; p++) mixed[row + p]! -= silence;
        for (let p = stop; p < PLACES; p++) mixed[row + p]! -= silence;
      }
      for (let p = 0; p < PLACES; p++) if (mixed[row + p]! < 0) mixed[row + p] = 0;
    }
  }

  /** Five neighbouring places seen together. */
  private shape(): void {
    const { mixed, shaped } = this;
    for (let out = 0; out < B; out++) {
      const row = out * PLACES;
      shaped.fill(shapeB[out]!, row, row + PLACES);
      for (let i = 0; i < A; i++) {
        const from = i * (PLACES + 4);
        const w = (out * A + i) * 5;
        const [w0, w1, w2, w3, w4] = [shapeW[w]!, shapeW[w + 1]!, shapeW[w + 2]!, shapeW[w + 3]!, shapeW[w + 4]!];
        for (let p = from; p < from + PLACES; p++) {
          shaped[row + p - from]! += w0 * mixed[p]! + w1 * mixed[p + 1]! + w2 * mixed[p + 2]! + w3 * mixed[p + 3]! + w4 * mixed[p + 4]!;
        }
      }
      for (let p = 0; p < PLACES; p++) if (shaped[row + p]! < 0) shaped[row + p] = 0;
    }
  }

  /** A key's three places gathered into `C` numbers. */
  private gather(): void {
    const { shaped, keyed } = this;
    for (let out = 0; out < C; out++) {
      const row = out * (KEYS + 2 * REACH) + REACH;
      for (let key = 0; key < KEYS; key++) {
        let sum = keyB[out]!;
        for (let i = 0; i < B; i++) {
          for (let k = 0; k < 3; k++) sum += keyW[(out * B + i) * 3 + k]! * shaped[i * PLACES + key * 3 + k]!;
        }
        keyed[row + key] = Math.max(0, sum);
      }
    }
  }

  /** Each key beside its neighbours within an octave, and the chance that comes of it. */
  private judge(): Float32Array {
    const { keyed, joined } = this;
    const width = 2 * REACH + 1;
    const chances = new Float32Array(KEYS);
    for (let key = 0; key < KEYS; key++) {
      for (let c = 0; c < C; c++) {
        const row = c * (KEYS + 2 * REACH) + key;
        joined[c] = keyed[row + REACH]!;
        let near = nearB[c]!;
        for (let k = 0; k < width; k++) near += nearW[c * width + k]! * keyed[row + k]!;
        joined[C + c] = Math.max(0, near);
      }
      let sum = outB[0]!;
      for (let d = 0; d < D; d++) {
        let v = joinB[d]!;
        for (let i = 0; i < 2 * C; i++) v += joinW[d * 2 * C + i]! * joined[i]!;
        if (v > 0) sum += outW[d]! * v;
      }
      chances[key] = 1 / (1 + Math.exp(-sum));
    }
    return chances;
  }
}
