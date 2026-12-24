import { describe, expect, it } from 'vitest';
import { Random } from '../random.ts';
import { makeSecond, type SecondRequest } from './index.ts';

const C = { bass: 36, notes: [60, 64, 67] };
const F = { bass: 41, notes: [60, 65, 69] };
const G = { bass: 43, notes: [59, 62, 67] };
const sung = (...notes: [at: number, length: number, midi: number][]) => notes.map(([at, length, midi]) => ({ at, length, midi }));
/** A quiet tune over C, its last note held. */
const tune = sung([0, 0.8, 76], [0.8, 0.8, 79], [1.6, 0.8, 77], [2.4, 0.8, 76], [3.2, 3, 79]);
const request = (over: Partial<SecondRequest> = {}): SecondRequest => ({
  melody: tune, sounding: tune, chord: C, chords: [C, F, G], range: { low: 45, high: 78 }, rings: false, manner: { pace: 0.5, firm: 0.5 }, seconds: 6.2, ...over,
});
const at = (melody: SecondRequest['melody'], time: number) => melody.filter((n) => n.at <= time + 0.001).at(-1)!.midi;

describe('a second voice under another character\'s tune (ft_1_82.AC15)', () => {
  it('keeps under the tune, begins after it, moves slower than it and is softer', () => {
    const second = makeSecond(request())!;
    expect(second.length).toBeGreaterThanOrEqual(2);
    expect(second[0]!.at).toBeGreaterThan(0);
    for (const [i, n] of second.entries()) {
      expect(n.midi).toBeLessThan(at(tune, n.at));
      if (i > 0) expect(n.at - second[i - 1]!.at).toBeGreaterThanOrEqual(0.85 - 0.001);
      expect(n.level).toBeLessThan(0.34);
      expect(n.at + n.length).toBeLessThanOrEqual(6.2 + 0.001);
    }
  });

  it('goes in thirds and sixths where it can, and ends on a note of the chord', () => {
    const second = makeSecond(request())!;
    const sweet = second.filter((n) => [3, 4, 8, 9].includes((at(tune, n.at) - n.midi) % 12));
    expect(sweet.length).toBeGreaterThanOrEqual(second.length / 2);
    expect([0, 4, 7]).toContain(second.at(-1)!.midi % 12);
  });

  it('never rubs a half step against the tune, or against what the strings under the tune keep sounding', () => {
    // under the tune a string holds an E: no F is held against it
    const sounding = [...tune, { at: 0, length: 6, midi: 52 }];
    const second = makeSecond(request({ sounding, chord: F }))!;
    for (const n of second) for (const other of sounding) {
      const together = Math.min(n.at + n.length, other.at + other.length) - Math.max(n.at, other.at);
      if (together > 0.3) expect([1, 11]).not.toContain(Math.abs(n.midi - other.midi) % 12);
    }
  });

  it('lets no string ring into the next step of its own line', () => {
    const second = makeSecond(request({ rings: true }))!;
    for (const [i, n] of second.entries()) for (const next of second.slice(i + 1)) if (Math.abs(next.midi - n.midi) <= 2) expect(n.at + n.length).toBeLessThanOrEqual(next.at + 0.001);
  });

  it('lets no string ring on above a tune that goes down past it', () => {
    const random = new Random('falls');
    for (let k = 0; k < 200; k++) {
      const tune = sung(...[0, 1, 2, 3, 4, 5].map((i): [number, number, number] => [i * 0.7, i === 5 ? 2.5 : 0.7, random.pick([60, 62, 64, 65, 67, 69, 71, 72, 74, 76])]));
      const second = makeSecond(request({ melody: tune, sounding: tune, rings: true, manner: { pace: 1, firm: 0.5 } }));
      for (const n of second ?? []) for (const m of tune) if (Math.min(n.at + n.length, m.at + m.length) - Math.max(n.at, m.at) > 0.01) expect(n.midi).toBeLessThan(m.midi);
    }
  });

  it('is played by the player\'s nature: a quick one moves oftener, a firm one is louder', () => {
    const slow = makeSecond(request({ manner: { pace: 0, firm: 0 } }))!, quick = makeSecond(request({ manner: { pace: 1, firm: 1 } }))!;
    expect(quick.length).toBeGreaterThan(slow.length);
    expect(quick[0]!.level).toBeGreaterThan(slow[0]!.level + 0.1);
  });

  it('is not there where the instrument has no room below, and never above the tune', () => {
    expect(makeSecond(request({ range: { low: 79, high: 96 } }))).toBeNull();
    expect(makeSecond(request({ melody: [] }))).toBeNull();
  });
});
