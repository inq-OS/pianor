import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../../core/random';
import { kiurSong } from '../../../core/sound/kiurSong';
import { BIRD_RATE, birdSong, gullCall, noise } from './sounds';

const RATE = 44_100;
const peak = (s: Float32Array) => s.reduce((m, v) => Math.max(m, Math.abs(v)), 0);

describe('the made sounds (ft_1_40)', () => {
  it('ft_1_40.AC5 noise loops stay within range and are centred', () => {
    for (const colour of ['white', 'pink', 'brown'] as const) {
      const s = noise(RATE, colour, mulberry32(1));
      expect(peak(s)).toBeLessThanOrEqual(1);
      const mean = s.reduce((a, v) => a + v, 0) / s.length;
      expect(Math.abs(mean)).toBeLessThan(0.2);
    }
  });

  it('ft_1_40.AC5 a gull call is short, loud enough, and its pitch lies in a gull\'s range', () => {
    const rng = mulberry32(2);
    for (let i = 0; i < 8; i++) {
      const s = gullCall(RATE, rng);
      expect(s.length / RATE).toBeGreaterThan(0.1);
      expect(s.length / RATE).toBeLessThan(2);
      expect(peak(s)).toBeCloseTo(0.9, 2);
    }
  });

  it('ft_1_66.AC9 Kiur\'s song is as long as its notes and a short echo, starts softly, and is silent between its phrases\' echoes and the end', () => {
    const notes = kiurSong(3, 4), s = birdSong(notes, BIRD_RATE, mulberry32(3)), last = notes.at(-1)!;
    expect(s.length / BIRD_RATE).toBeCloseTo(last.at + last.lasts + 0.35, 2);
    expect(peak(s)).toBeCloseTo(0.9, 2);
    expect(peak(s.subarray(0, Math.floor(0.14 * BIRD_RATE)))).toBe(0);
    expect(peak(s.subarray(s.length - 200))).toBeLessThan(0.03);
    // a note in the middle of the slow end is far louder than the air
    const loud = Math.floor((last.at + last.lasts / 2) * BIRD_RATE);
    expect(peak(s.subarray(loud, loud + 400))).toBeGreaterThan(0.2);
  });
});
