/**
 * The sound as the listener's detector sees it (ft_Y_25): the magnitudes of a spectrum gathered into bands a third of a half
 * step wide, on a log scale. On that scale the partials of every key lie at the same distances from it, so one small detector
 * serves all 88 keys. Pure. The trainer computes the same bands (`feats` in `tools/listen/train/make_sound.py`); change both together.
 */

/** Samples in a spectrum of the detector: 85 ms at 48 kHz, enough to part neighbouring keys by their upper partials. */
export const BAND_FRAME = 4096;
/** The first band lies at this MIDI pitch, an octave below the lowest key (its half-frequency is evidence too). */
export const FIRST_BAND_MIDI = 9;
export const BANDS_PER_KEY = 3;
export const BANDS = 331;
/** Magnitudes below this (-100 dB) are silence. */
const FLOOR = 1e-5;

/** Triangular filters over the bins of a spectrum, one a band: each at least one bin wide to either side. */
export class Bands {
  private readonly from = new Int32Array(BANDS);
  private readonly weights: Float32Array[] = [];

  constructor(sampleRate: number) {
    const binHz = sampleRate / BAND_FRAME;
    const last = BAND_FRAME / 2;
    for (let b = 0; b < BANDS; b++) {
      const hz = 440 * 2 ** ((FIRST_BAND_MIDI + b / BANDS_PER_KEY - 69) / 12);
      const width = Math.max(binHz, hz * (2 ** (1 / (12 * BANDS_PER_KEY)) - 1));
      const from = Math.max(0, Math.ceil((hz - width) / binHz));
      const to = Math.min(last, Math.floor((hz + width) / binHz));
      const raw = Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => Math.max(0, 1 - Math.abs((from + i) * binHz - hz) / width));
      const sum = raw.reduce((a, w) => a + w, 0);
      this.from[b] = from;
      this.weights.push(Float32Array.from(raw, (w) => (sum > 0 ? w / sum : 0)));
    }
  }

  /** The bands of a Hann-windowed spectrum, from -1 (silence, -100 dB) to 1 (full scale). */
  of(magnitudes: ArrayLike<number>): Float32Array {
    const out = new Float32Array(BANDS);
    for (let b = 0; b < BANDS; b++) {
      const weights = this.weights[b]!;
      const from = this.from[b]!;
      let sum = 0;
      for (let i = 0; i < weights.length; i++) sum += weights[i]! * magnitudes[from + i]!;
      out[b] = Math.log10((sum * 4) / BAND_FRAME + FLOOR) / 2.5 + 1;
    }
    return out;
  }
}
