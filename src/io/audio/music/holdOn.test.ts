// Covers ft_1_41.AC6 (a held note goes on past the end of its recording).
import { describe, expect, it } from 'vitest';
import { holdOn } from './holdOn';

const RATE = 8000;
const wave = (seconds: number, at: (s: number) => number) => Float32Array.from({ length: seconds * RATE }, (_, i) => at(i / RATE));
/** The recording as it sounds when it goes round, from its beginning. */
function played(channel: Float32Array, { from, to }: { from: number; to: number }, seconds: number): Float32Array {
  const [a, b] = [Math.round(from * RATE), Math.round(to * RATE)];
  return Float32Array.from({ length: seconds * RATE }, (_, i) => channel[i < b ? i : a + ((i - b) % (b - a))]!);
}
const biggestStep = (x: Float32Array) => x.reduce((most, v, i) => (i === 0 ? 0 : Math.max(most, Math.abs(v - x[i - 1]!))), 0);
const loudness = (x: Float32Array, from: number) => Math.sqrt(x.slice(from * RATE, (from + 0.1) * RATE).reduce((sum, v) => sum + v * v, 0) / (0.1 * RATE));

describe('a held recording that goes round (ft_1_41)', () => {
  // two reeds a little apart and an overtone, fading over the last 0.4 s as the files do
  const reed = (s: number) => (Math.sin(2 * Math.PI * 293.7 * s) + Math.sin(2 * Math.PI * 295.9 * s) + 0.5 * Math.sin(2 * Math.PI * 881 * s)) * 0.3 * Math.min(1, (4.5 - s) / 0.4);

  it('ft_1_41.AC6 goes on without a click and without falling silent, however long the note', () => {
    const channel = wave(4.5, reed);
    const smooth = biggestStep(channel);
    const long = played(channel, holdOn([channel], RATE)!, 12);
    expect(biggestStep(long)).toBeLessThan(smooth * 1.1);
    // the two reeds beat, so the loudness is looked at over a whole second
    for (let s = 1; s < 11; s++) expect(Math.max(...Array.from({ length: 10 }, (_, i) => loudness(long, s + i / 10)))).toBeGreaterThan(0.25);
  });

  it('ft_1_41.AC6 leaves the first three and a half seconds as they were recorded', () => {
    const channel = wave(4.5, reed), before = channel.slice();
    holdOn([channel], RATE);
    expect(channel.slice(0, 3.5 * RATE)).toEqual(before.slice(0, 3.5 * RATE));
  });

  it('goes round a sound with no wave to fit, such as breath, at its own loudness', () => {
    let x = 1;
    const breath = wave(4.5, () => ((x = (x * 16807) % 2147483647) / 2147483647 - 0.5));
    const long = played(breath, holdOn([breath], RATE)!, 8);
    for (let s = 1; s < 7.8; s += 0.1) expect(loudness(long, Math.round(s * 10) / 10)).toBeCloseTo(0.289, 1);
  });

  it('leaves a recording too short to go round as it is', () => {
    expect(holdOn([wave(2, reed)], RATE)).toBeNull();
    expect(holdOn([], RATE)).toBeNull();
  });
});
