import { describe, expect, it } from 'vitest';
import { chartWith, graceAt } from '../../../tests/helpers/charts';
import { playbackLengthMs, playbackNotes, type Chart } from '../chart';
import { playsAs, playsPlainly } from './index.ts';

/** Four bars of 4/4 in quarters at 120, the third bar one long note. */
const phrase = (): Chart =>
  chartWith([0, 1, 2, 3, 4, 5, 6, 7, 8, 12, 13, 14, 15].map((beat, i) => ({ tick: beat * 480, dur: beat === 8 ? 1920 : 480, midi: 60 + (i % 5) })));

const loud = (chart: Chart, plays = playsPlainly) => plays(chart).notes.map((n) => n.velocity);
const mean = (of: number[]) => of.reduce((a, b) => a + b, 0) / of.length;

describe('a character playing written music by its nature (ft_1_82.AC15)', () => {
  it('plays the written notes, none left out, none changed, each lit as before', () => {
    const { notes } = playsAs({ pace: 0.2, firm: 0.9 })(phrase());
    const plain = playbackNotes(phrase());
    expect(notes.map((n) => [n.midi, n.noteIndexes])).toEqual(plain.map((n) => [n.midi, n.noteIndexes]));
  });

  it('is slower the lower its pace, and louder the firmer it is', () => {
    const lengths = [0, 0.25, 0.5, 0.75, 1].map((pace) => playsAs({ pace, firm: 0.5 })(phrase()).lengthMs);
    expect([...lengths].sort((a, b) => b - a)).toEqual(lengths);
    expect(lengths[0]! / lengths[4]!).toBeGreaterThan(1.4);
    const means = [0, 0.25, 0.5, 0.75, 1].map((firm) => mean(loud(phrase(), playsAs({ pace: 0.5, firm }))));
    for (const [i, m] of means.entries()) if (i > 0) expect(m).toBeGreaterThan(means[i - 1]! + 5);
  });

  it('ft_1_20.AC34 plays the same phrase at another rate: every note at the same place of it, as loud, a grace note still short before its own', () => {
    for (const plays of [playsPlainly, playsAs({ pace: 0, firm: 0.3 })]) {
      const usual = plays(phrase()), quick = plays(phrase(), 3);
      expect(quick.lengthMs).toBeCloseTo(usual.lengthMs / 3);
      quick.notes.forEach((n, i) => expect(n.startMs).toBeCloseTo(usual.notes[i]!.startMs / 3));
      expect(quick.notes.map((n) => n.velocity)).toEqual(usual.notes.map((n) => n.velocity));
      expect(quick.notes.every((n) => n.endMs > n.startMs)).toBe(true);
    }
  });

  it('lets a soft phrase swell to its middle and a firm one lean on the first beat of the bar', () => {
    const soft = loud(phrase(), playsAs({ pace: 0.5, firm: 0 }));
    expect(soft[6]! - soft[0]!).toBeGreaterThan(10);
    expect(soft[6]! - soft.at(-1)!).toBeGreaterThan(10);
    const firm = loud(phrase(), playsAs({ pace: 0.5, firm: 1 }));
    expect(firm[4]! - firm[5]!).toBeGreaterThan(8);
    expect(firm[4]! - firm[3]!).toBeGreaterThan(8);
  });

  it('keeps the rhythm to be read: even but in the last bar, which only grows slower, and no note after its neighbour', () => {
    const { notes, lengthMs } = playsAs({ pace: 0, firm: 0.5 })(phrase());
    const steps = notes.slice(1).map((n, i) => n.startMs - notes[i]!.startMs);
    expect(new Set(steps.slice(0, 8).map((s) => Math.round(s)))).toHaveLength(1);
    const last = steps.slice(-3);
    expect([...last].sort((a, b) => a - b)).toEqual(last);
    // the longest quarter still sounds like a quarter, nowhere near a dotted one
    expect(last.at(-1)! / steps[0]!).toBeLessThan(1.4);
    expect(lengthMs).toBeGreaterThanOrEqual(notes.at(-1)!.endMs - 0.01);
  });

  it('keeps the marks the student reads: an accent stays the louder one, a staccato short', () => {
    const marked = { ...phrase(), notes: phrase().notes.map((n, i) => (i === 5 ? { ...n, articulations: ['accent' as const] } : i === 6 ? { ...n, articulations: ['staccato' as const] } : n)) };
    const { notes } = playsAs({ pace: 0.5, firm: 0.5 })(marked);
    expect(notes[5]!.velocity).toBeGreaterThan(notes[4]!.velocity);
    expect(notes[5]!.velocity).toBeGreaterThan(notes[6]!.velocity + 5);
    expect(notes[6]!.endMs - notes[6]!.startMs).toBeLessThan(0.7 * (notes[3]!.endMs - notes[3]!.startMs));
  });

  it('asks a question of one bar in order, with a grace note before it and an accent the loudest even from the firmest', () => {
    const plain = chartWith([0, 1, 2, 3].map((beat) => ({ tick: beat * 480, dur: 480, midi: 60 + beat })), { graces: [graceAt(0, 59)] });
    const one = { ...plain, notes: plain.notes.map((n, i) => (i === 1 ? { ...n, articulations: ['accent' as const] } : n)) };
    const { notes, lengthMs } = playsAs({ pace: 0, firm: 1 })(one);
    expect(notes.map((n) => n.midi)).toEqual([59, 60, 61, 62, 63]);
    expect(notes[0]!.startMs).toBeLessThan(0);
    for (const [i, n] of notes.entries()) expect(n.startMs).toBeLessThan(notes[i + 1]?.startMs ?? lengthMs);
    expect(Math.max(...notes.map((n) => n.velocity))).toBe(notes[2]!.velocity);
    expect(notes[2]!.velocity).toBeGreaterThan(notes[1]!.velocity);
  });

  it('gives a pick-up no weight of a first beat', () => {
    const upbeat = { ...chartWith([{ tick: 0, dur: 480, midi: 55 }, { tick: 480, dur: 1440, midi: 60 }]), bars: [{ index: 0, startTick: 0, endTick: 480 }, { index: 1, startTick: 480, endTick: 2400 }] };
    const [up, down] = loud(upbeat, playsAs({ pace: 0.5, firm: 1 }));
    expect(down! - up!).toBeGreaterThan(8);
  });

  it('without a nature plays in one loudness, as written', () => {
    expect(playsPlainly(phrase())).toEqual({ notes: playbackNotes(phrase()), lengthMs: playbackLengthMs(phrase()) });
  });
});
