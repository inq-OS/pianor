/**
 * A radix-2 FFT for the listener (ft_Y_25): magnitudes of a real frame. Small and dependency-free; the frames are 1024 and
 * 4096 samples, a few hundred a second. Pure.
 */

/** A periodic Hann window of `size` points. */
export function hann(size: number): Float64Array {
  return Float64Array.from({ length: size }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size));
}

export class Fft {
  private readonly cos: Float64Array;
  private readonly sin: Float64Array;
  private readonly reversed: Uint32Array;
  private readonly re: Float64Array;
  private readonly im: Float64Array;

  constructor(readonly size: number) {
    if (size < 2 || (size & (size - 1)) !== 0) throw new Error(`FFT size ${size} is not a power of two`);
    this.cos = Float64Array.from({ length: size / 2 }, (_, i) => Math.cos((-2 * Math.PI * i) / size));
    this.sin = Float64Array.from({ length: size / 2 }, (_, i) => Math.sin((-2 * Math.PI * i) / size));
    const bits = Math.log2(size);
    this.reversed = Uint32Array.from({ length: size }, (_, i) => {
      let r = 0;
      for (let b = 0; b < bits; b++) r |= ((i >>> b) & 1) << (bits - 1 - b);
      return r;
    });
    this.re = new Float64Array(size);
    this.im = new Float64Array(size);
  }

  /** The magnitudes of bins 0 to size/2 of a real frame of `size` samples (window it first). */
  magnitudes(frame: ArrayLike<number>, out: Float64Array = new Float64Array(this.size / 2 + 1)): Float64Array {
    const { re, im, size } = this;
    for (let i = 0; i < size; i++) {
      re[this.reversed[i]!] = frame[i]!;
      im[i] = 0;
    }
    for (let len = 2; len <= size; len <<= 1) {
      const half = len >> 1;
      const step = size / len;
      for (let start = 0; start < size; start += len) {
        for (let k = 0; k < half; k++) {
          const c = this.cos[k * step]!;
          const s = this.sin[k * step]!;
          const a = start + k;
          const b = a + half;
          const tr = re[b]! * c - im[b]! * s;
          const ti = re[b]! * s + im[b]! * c;
          re[b] = re[a]! - tr;
          im[b] = im[a]! - ti;
          re[a] = re[a]! + tr;
          im[a] = im[a]! + ti;
        }
      }
    }
    for (let i = 0; i <= size / 2; i++) out[i] = Math.hypot(re[i]!, im[i]!);
    return out;
  }
}
