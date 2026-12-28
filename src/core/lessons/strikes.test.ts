// Covers ft_1_39.AC12: notes struck together, their keys in any order.
import { describe, expect, it } from 'vitest';
import { parseNoteName, spellingToMidi } from '../chart/pitch';
import { lessonItems, type LessonItem } from './lesson';
import { PIANO_KEYS } from '../piano/standIn';
import { StandInKeys } from '../piano/standInKeys';
import { asWritten, strikeBegun, strikeLeft, strikeOthers, strikesOf, takeKey } from './strikes';

const spelled = ['C4', 'Eb4', 'G4'].map((n) => parseNoteName(n));
const chord: LessonItem = { shown: [60], answer: spelled.map(spellingToMidi), spelled: { shown: [spelled[0]!], answer: spelled }, chords: [3] };

describe('notes struck together', () => {
  it('ft_1_39.AC12 groups the places of the notes by strike, each alone without chords or when they do not add up', () => {
    expect(strikesOf(5, [1, 3, 1])).toEqual([[0], [1, 2, 3], [4]]);
    expect(strikesOf(2)).toEqual([[0], [1]]);
    expect(strikesOf(2, [3])).toEqual([[0], [1]]);
  });

  it('ft_1_39.AC12 awaits what is left of the strike begun, and nothing past the last', () => {
    expect(strikeLeft(4, [1, 3], 0)).toEqual([0]);
    expect(strikeLeft(4, [1, 3], 2)).toEqual([2, 3]);
    expect(strikeLeft(4, [1, 3], 4)).toEqual([]);
  });

  it('ft_1_39.AC12 takes a chord\'s keys in any order, its spelling moving with the key, and no key twice', () => {
    const fifthFirst = takeKey(chord, 0, 67)!;
    expect(fifthFirst.answer).toEqual([67, 60, 63]);
    expect(fifthFirst.spelled!.answer.map(spellingToMidi)).toEqual([67, 60, 63]);
    expect(fifthFirst.shown).toEqual([60]);
    expect(takeKey(fifthFirst, 1, 67)).toBeNull();
    expect(takeKey(fifthFirst, 1, 63)!.answer).toEqual([67, 63, 60]);
    expect(takeKey(chord, 0, 64)).toBeNull();
  });

  it('takes single notes only in their order', () => {
    const line: LessonItem = { shown: [60, 62], answer: [60, 62] };
    expect(takeKey(line, 0, 62)).toBeNull();
    expect(takeKey(line, 0, 60)).toBe(line);
  });

  it('takes each chord of the slash lesson\'s play-along as the answer to its own symbol', () => {
    const items = lessonItems({ kind: 'slash' }, 's', 200);
    for (const [sign, keys] of [['Am/G', [43, 60, 64, 69]], ['F/G', [43, 60, 65, 69]]] as const) {
      const asked = items.find((q) => q.sign === sign)!;
      expect(keys.reduce<LessonItem | null>((item, midi, i) => item && takeKey(item, i, midi), asked), sign).not.toBeNull();
    }
  });

  const orders = (keys: readonly number[]): number[][] => (keys.length === 0 ? [[]] : keys.flatMap((key, i) => orders(keys.filter((_, j) => j !== i)).map((rest) => [key, ...rest])));
  const taken = (item: LessonItem, keys: readonly number[]) => keys.reduce<LessonItem | null>((now, midi, i) => now && takeKey(now, i, midi), item);
  /** The three notes over `from` in each inversion that fits under `to`. */
  const inversions = (notes: readonly number[], from: number, to: number) => Array.from({ length: to - from }, (_, i) => from + i).filter((low) => notes.some((n) => n % 12 === low % 12))
    .map((low) => notes.map((n) => low + ((((n - low) % 12) + 12) % 12)).sort((a, b) => a - b)).filter((keys) => keys[2]! <= to);

  it('takes every slash chord in every voicing, its keys landing in any order', () => {
    const items = new Map(lessonItems({ kind: 'slash' }, 's', 200).map((q) => [q.sign!, q]));
    expect(items.size).toBe(19);
    for (const [sign, item] of items) for (const over of inversions(item.answer.slice(1), 55, 80)) for (const bass of [item.answer[0]!, item.answer[0]! + 12]) {
      if (bass >= over[0]!) continue;
      for (const keys of orders([bass, ...over])) {
        const done = taken(item, keys);
        expect(done?.answer, `${sign}: ${keys.join(' ')}`).toEqual(keys);
        expect(done!.spelled!.answer.map(spellingToMidi)).toEqual(keys);
      }
    }
  });

  it('takes no key of a chord that may turn twice', () => {
    for (const kind of ['slash', 'blues', 'numeral'] as const) for (const item of lessonItems({ kind }, 's', 30)) expect(taken(item, [item.answer[1]!, item.answer[1]!])).toBeNull();
  });

  it('takes every bar of the blues in every octave and inversion of the keyboard, in any order', () => {
    const items = new Map(lessonItems({ kind: 'blues' }, 's', 600).map((q) => [`${q.sign} ${q.number}`, q]));
    for (const [name, item] of items) for (const voicing of inversions(item.answer, 36, 96)) for (const keys of orders(voicing)) expect(taken(item, keys)?.answer, `${name}: ${keys.join(' ')}`).toEqual(keys);
  });

  it('takes a bar of the blues in any octave and inversion, its root lowest or not, and no other chord', () => {
    const five = lessonItems({ kind: 'blues' }, 's', 200).find((q) => q.sign === 'C' && q.number === 9)!;
    const play = (...keys: number[]) => keys.reduce<LessonItem | null>((item, midi, i) => item && takeKey(item, i, midi), five);
    for (const keys of [[67, 71, 74], [55, 59, 62], [59, 62, 67]]) expect(play(...keys)).not.toBeNull();
    expect(play(65, 69, 72)).toBeNull();
  });

  it('takes a slash chord with its bass in any octave under the chord, the chord itself in any inversion, and no other note lowest', () => {
    const over = lessonItems({ kind: 'slash' }, 's', 60).find((q) => q.sign === 'C/E')!;
    const play = (...keys: number[]) => keys.reduce<LessonItem | null>((item, midi, i) => item && takeKey(item, i, midi), over);
    expect(play(52, 60, 64, 67)).not.toBeNull();
    expect(play(40, 60, 64, 67)).not.toBeNull();
    expect(play(40, 64, 67, 72)).not.toBeNull();
    // turned under its root, as a hand near middle C has it
    expect(play(52, 55, 60, 64)).not.toBeNull();
    expect(play(48, 60, 64, 67)).toBeNull();
    expect(play(60, 64, 67, 72)).toBeNull();
  });

  it('takes a chord named by its place in the key in any inversion from the shown note up, and no other octave or key', () => {
    const four = lessonItems({ kind: 'numeral' }, 's', 60).find((q) => q.sign === 'C: IV▲')!;
    const strike = (keys: number[]) => keys.reduce<LessonItem | null>((item, midi, played) => item && takeKey(item, played, midi), four);
    for (const keys of [[65, 69, 72], [60, 65, 69], [69, 65, 60], [65, 60, 69], [69, 72, 77], [72, 77, 69]]) {
      const item = strike(keys);
      expect(item?.answer).toEqual(keys);
      expect(item!.spelled!.answer.map(spellingToMidi)).toEqual(keys);
    }
    for (const keys of [[57], [53], [67], [60, 65, 72], [65, 69, 81]]) expect(strike(keys), keys.join()).toBeNull();
  });

  it('ft_1_39.AC12 takes a cadence chord by chord, each in an inversion of its own, and no key of the second before the first is done', () => {
    const perfect = lessonItems({ kind: 'cadence' }, 's', 60).find((q) => q.cadence === 'perfectCadence' && q.shown[0] === 60)!;
    const strike = (keys: number[]) => keys.reduce<LessonItem | null>((item, midi, played) => item && takeKey(item, played, midi), perfect);
    for (const keys of [[67, 71, 74, 60, 64, 67], [62, 67, 71, 60, 64, 67], [71, 67, 62, 72, 76, 67]]) expect(strike(keys)?.answer, keys.join()).toEqual(keys);
    for (const keys of [[60], [67, 71, 60], [67, 71, 74, 62], [62, 67, 74], [67, 71, 74, 60, 64, 79]]) expect(strike(keys), keys.join()).toBeNull();
  });

  it('ft_1_39.AC12 knows a chord with some of its keys down from one not begun or done', () => {
    const begun = (played: number) => strikeBegun({ answer: [60, 64, 67, 72], chords: [3, 1], played });
    expect([0, 1, 2, 3, 4].map(begun)).toEqual([false, true, true, false, false]);
  });

  it('ft_1_39.AC12 takes the ninth of an add9 chord beside its root too, but keeps a sixth chord as it is shown', () => {
    const chord = (sign: string) => lessonItems({ kind: 'seventh', kinds: ['addedNinth', 'addedSixth'] }, 's', 60).find((q) => q.sign === sign)!;
    let item: LessonItem | null = chord('Cadd9');
    for (const [i, midi] of [60, 62, 64, 67].entries()) item = item && takeKey(item, i, midi);
    expect(item && asWritten(item.answer, item.chords)).toEqual([60, 62, 64, 67]);
    expect(takeKey(chord('Cadd9'), 0, 74)?.answer[0]).toBe(74);
    // its root stays the lowest, as in every chord asked by its symbol
    expect(takeKey(chord('Cadd9'), 0, 72)).toBeNull();
    expect(takeKey(chord('C6'), 0, 72)).toBeNull();
  });
});

describe('a chord on a piano too short for it', () => {
  it('ft_1_89.AC12 may begin with the stand-in key of any of its notes', () => {
    const wide: LessonItem = { shown: [67], answer: [67, 71, 74], chords: [3] };
    PIANO_KEYS.now = { low: 48, high: 72 };
    const keys = new StandInKeys();
    let item = wide;
    // D is played on D4, now the lowest of the three, so it comes first
    [62, 67, 71].forEach((midi, played) => {
      keys.awaits({ keys: [item.answer[played]!], strike: strikeOthers({ ...item, played }), id: played });
      const [heard] = keys.heard({ kind: 'on', midi, velocity: 70, timeMs: played * 40, source: 'midi' });
      const taken = takeKey(item, played, heard!.midi);
      expect(taken).not.toBeNull();
      item = taken!;
    });
    PIANO_KEYS.now = null;
    expect(item.answer).toEqual([74, 67, 71]);
    // two notes of it on one key are one press
    PIANO_KEYS.now = { low: 53, high: 84 };
    keys.awaits({ keys: [52], strike: [60, 64, 67], id: 'next' });
    expect(keys.heard({ kind: 'on', midi: 64, velocity: 70, timeMs: 900, source: 'midi' }).map((e) => e.midi)).toEqual([52, 64]);
    PIANO_KEYS.now = null;
    expect(strikeOthers({ ...wide, played: 1 })).toEqual([74]);
  });
});
