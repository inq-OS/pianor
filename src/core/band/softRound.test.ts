// Covers ft_1_83.AC1: the lullaby the lamp technician asks for, a line as the student always plays and then softly, told against their own touch.
import { describe, expect, it } from 'vitest';
import { chartSchema, type Chart } from '../chart';
import { midiToSpelling } from '../chart/pitch';
import { softness, softRound, type Struck } from './softRound';

const BAR = 1440;
/** Sixteen bars of one note each, the last two tied. */
const tune: Chart = chartSchema.parse({
  schemaVersion: 2, contentVersion: 1, level: 5, id: 'carol-tune', title: 'A lullaby', composer: 'Anon.', ppq: 480,
  tempoMap: [{ tick: 0, bpm: 84 }], meterMap: [{ tick: 0, num: 3, den: 4 }], keyMap: [{ tick: 0, fifths: 0, mode: 'major' }],
  tracks: [{ id: 'rh', hand: 'RH', role: 'play', clef: 'treble' }],
  notes: Array.from({ length: 16 }, (_, bar) => bar === 15 ? 74 : 60 + bar).map((midi, bar) => ({ tick: bar * BAR, dur: BAR, midi, spelling: midiToSpelling(midi), track: 'rh', voice: 1, bar, ...(bar === 14 ? { tieNext: true } : {}) })),
  rests: [], bars: Array.from({ length: 16 }, (_, index) => ({ index, startTick: index * BAR, endTick: (index + 1) * BAR })), phrases: [], range: { low: 60, high: 74 },
});
const midis = (n: number) => softRound(tune, n).tune.notes.map((x) => x.midi);
/** Every note struck, those before `softFrom` at `usual`, the others at `then`. */
const played = (n: number, usual: number | null, then: number | null, first = true) => {
  const round = softRound(tune, n);
  return { round, struck: new Map<number, Struck>(round.tune.notes.map((_, i) => [i, { loudness: i < round.softFrom ? usual : then, first }])) };
};
const told = (...args: Parameters<typeof played>) => { const { round, struck } = played(...args); return softness(round, struck); };

describe('a lullaby played softly', () => {
  it('ft_1_83.AC1 is asked a line at a time, as ever and then softly, and at last whole, soft from its second line on', () => {
    expect(midis(0)).toEqual([60, 61, 62, 63, 60, 61, 62, 63]);
    expect(midis(1)).toEqual([68, 69, 70, 71, 68, 69, 70, 71]);
    expect(midis(2)).toEqual(tune.notes.map((n) => n.midi));
    expect(midis(7)).toEqual(midis(2));
    for (const n of [0, 1, 2]) {
      const { tune: asked, softFrom } = softRound(tune, n);
      expect(asked.notes.flatMap((x, i) => (x.dynamic ? [[i, x.dynamic]] : []))).toEqual([[0, 'mf'], [4, 'p']]);
      expect(softFrom).toBe(4);
      expect(asked.notes.every((x, i) => i === 0 || x.tick === asked.notes[i - 1]!.tick + BAR)).toBe(true);
      expect(asked.id).not.toBe(tune.id);
    }
  });

  it('ft_1_83.AC1 soft is softer than the student\'s own touch, however hard they press; a very quiet key is soft in any case', () => {
    expect(told(0, 0.6, 0.4)).toMatchObject({ right: 4, of: 4, counts: true });
    expect(told(0, 0.6, 0.55)).toMatchObject({ right: 0, counts: false, loud: new Set([4, 5, 6, 7]) });
    expect(told(0, 0.4, 0.29).counts).toBe(true);
    expect(told(0, 0.1, 0.1).counts).toBe(true);
  });

  it('ft_1_83.AC1 counts when six soft notes in ten come right at the first key, and a tied note is not asked twice', () => {
    const { round, struck } = played(2, 0.6, 0.3);
    expect(softness(round, struck).of).toBe(11);
    const some = (loud: number) => softness(round, new Map([...struck].filter(([i]) => i !== 15).map(([i, s]) => [i, i >= 4 && i < 4 + loud ? { ...s, loudness: 0.6 } : s])));
    expect([some(4).counts, some(5).counts]).toEqual([true, false]);
    expect(told(0, 0.6, 0.3, false)).toMatchObject({ right: 0, counts: false, late: new Set([4, 5, 6, 7]) });
  });

  it('ft_1_83.AC1 keys that have no touch are never held to it', () => {
    expect(told(0, null, null)).toMatchObject({ limit: null, right: 4, counts: true });
  });

  it('ft_1_83.AC1 a keyboard whose touch is switched off sends one loudness for every press, so it is not held to softness either', () => {
    expect(told(0, 0.51, 0.51)).toMatchObject({ limit: null, right: 4, counts: true });
    const { round, struck } = played(0, 0.51, 0.51);
    // while only their own line is played there is nothing to tell by, and its bars stand
    expect(softness(round, new Map([...struck].filter(([i]) => i < round.softFrom)))).toMatchObject({ usual: 0.51 });
    // a note played on the screen's keys between them tells nothing either
    expect(softness(round, new Map([...struck, [1, { loudness: null, first: true }]]))).toMatchObject({ limit: null, counts: true });
    // one press that differs shows that the keys do have touch
    expect(softness(round, new Map([...struck, [1, { loudness: 0.53, first: true }]]))).toMatchObject({ right: 0, counts: false });
  });
});
