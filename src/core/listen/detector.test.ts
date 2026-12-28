// Covers ft_Y_25.AC1, ft_Y_25.AC3 for the trained detector: it gives the chances its trainer gave, and knows a key from its octaves.
import { describe, expect, it } from 'vitest';
import { BAND_FRAME, Bands, BANDS } from './bands';
import { Detector, KEYS, LOOK_BACK } from './detector';
import { Fft, hann } from './fft';
import { LOWEST_KEY } from './keys';
import { renderTones } from './testTones';

/** The chances the trainer printed for the same made-up bands (`tools/listen/train/export.py`). */
const TRAINER: number[] = [
  0.0243, 0.0008, 0.0001, 0.0, 0.0003, 0.0017, 0.0092, 0.0001, 0.0, 0.0, 0.0008, 0.0098, 0.0092, 0.0001, 0.0, 0.0003, 0.0491, 0.0609, 0.0007, 0.0, 0.0,
  0.0002, 0.0148, 0.0087, 0.0001, 0.0, 0.0, 0.0031, 0.0099, 0.003, 0.0, 0.0, 0.0, 0.0189, 0.0212, 0.0005, 0.0, 0.0, 0.0, 0.0064, 0.008, 0.0001, 0.0,
  0.0, 0.0007, 0.0081, 0.0042, 0.0, 0.0, 0.0, 0.0246, 0.0262, 0.0015, 0.0, 0.0, 0.0, 0.0216, 0.005, 0.0001, 0.0, 0.0, 0.0003, 0.0212, 0.0195, 0.0, 0.0,
  0.0, 0.0015, 0.1672, 0.001, 0.0, 0.0, 0.0, 0.0754, 0.0368, 0.0, 0.0, 0.0, 0.0, 0.0902, 0.0478, 0.0001, 0.0, 0.0, 0.0011, 0.0964, 0.0176, 0.0005,
];

const RATE = 48_000;
const HOP = 512;
/** The highest chance each key shows in the 150 ms after a strike at 0.4 s. */
function shown(midis: number[]): number[] {
  const sound = renderTones(midis.map((midi) => ({ midi, at: 0.4 })), 0.6, RATE);
  const [fft, window, bands, detector] = [new Fft(BAND_FRAME), hann(BAND_FRAME), new Bands(RATE), new Detector()];
  const look = (end: number) => bands.of(fft.magnitudes(window.map((w, i) => w * (sound[end - BAND_FRAME + i] ?? 0))));
  const best = new Array<number>(KEYS).fill(0);
  for (let end = 0.4 * RATE + HOP; end < 0.55 * RATE; end += HOP) {
    detector.chances(LOOK_BACK.map((back) => look(end - back * HOP))).forEach((c, k) => { best[k] = Math.max(best[k]!, c); });
  }
  return best;
}

describe('the trained detector of struck keys (ft_Y_25)', () => {
  it('gives the chances its trainer computed', () => {
    const looks = LOOK_BACK.map((_, l) => Float32Array.from({ length: BANDS }, (_, i) => -0.6 + 0.5 * Math.sin(i * 0.37 * (l + 1) + l)));
    const chances = new Detector().chances(looks);
    expect(chances).toHaveLength(KEYS);
    TRAINER.forEach((c, k) => expect(chances[k]!, `key ${k}`).toBeCloseTo(c, 3));
  });

  it('gives no key a chance in silence', () => {
    expect(Math.max(...new Detector().chances(LOOK_BACK.map(() => new Float32Array(BANDS).fill(-1))))).toBeLessThan(0.1);
  });

  it.each([48, 60, 67, 79])('ft_Y_25.AC3 shows key %i above its octaves and its twelfth', (midi) => {
    const best = shown([midi]);
    const at = midi - LOWEST_KEY;
    expect(best.indexOf(Math.max(...best))).toBe(at);
    for (const other of [-12, 12, 19]) expect(best[at + other]!).toBeLessThan(best[at]!);
  });
});
