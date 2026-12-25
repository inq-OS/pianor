import { describe, expect, it } from 'vitest';
import { shiftDay } from '../plans/give';
import { choosePiece, distanceTo, onlySuggested, resting, standingOf, stepTo, SUGGEST_RULES, suggestToday, withTaken, workedOn, type OfferedPiece, type Suggested, type SuggestInput } from '.';

const piece = (id: string, points: number, demand: Record<string, number>): OfferedPiece => ({ id, points, demand, together: false });
const LIBRARY = [
  piece('first', 2, { c4: 2, values: 3, hands: 1 }),
  piece('right', 4, { c4: 4, values: 6, hands: 1 }),
  piece('left', 6, { c3: 5, values: 3, hands: 2 }),
  piece('chords', 7, { c4: 4, values: 3, hands: 8 }),
  piece('both', 10, { c4: 7, c3: 6, values: 6, hands: 6 }),
  piece('concert', 45, { c4: 10, c3: 7, values: 16, hands: 11 }),
];
const LEVELLED = new Set(['c4', 'c3', 'values']);
const DAY = '1999-03-01';
const input = (over: Partial<SuggestInput> = {}): SuggestInput => ({ offered: LIBRARY, levels: {}, levelled: LEVELLED, known: new Set(), won: new Set(), log: [], today: DAY, ...over });
const shown = (over: Partial<SuggestInput> = {}) => suggestToday(input(over))?.shown.piece;

describe('the choice of the next piece (core_26)', () => {
  it('core_26.AC1 a new student is given the easiest piece, and each piece learned moves the choice one step on', () => {
    const known: string[] = [];
    while (known.length < LIBRARY.length) known.push(shown({ known: new Set(known) })!);
    expect(known).toEqual(['first', 'right', 'left', 'chords', 'both', 'concert']);
  });

  it('core_26.AC1 a skill left behind comes back: an easy piece with one new thing is still a step up for a student far above it', () => {
    const known = new Set(['first', 'right', 'left', 'both']);
    expect(shown({ known })).toBe('chords');
  });

  it('core_26.AC1 a student who reads much does not begin with the first tune, nor with the concert piece', () => {
    expect(shown({ levels: { c4: 10, c3: 7, values: 10 } })).toBe('left');
  });

  it('core_26.AC1 with nothing new the nearest to the student\'s level is chosen, then a known piece with stages to win, then nothing', () => {
    const standing = { levels: { c4: 20, c3: 20, values: 20, hands: 20 }, points: 90, pieces: 9, together: true };
    const choose = (known: string[], won: string[]) => choosePiece({ offered: LIBRARY, standing, known: new Set(known), won: new Set(won), resting: new Set() });
    expect(choose([], [])).toEqual({ piece: 'concert', step: 0 });
    const all = LIBRARY.map((p) => p.id);
    expect(choose(all, ['first'])).toMatchObject({ piece: 'right', again: true });
    expect(choose(all, all)).toBeNull();
  });

  it('core_26.AC1 a study waits for the tunes that are a step up, and comes before a leap', () => {
    const offered = [...LIBRARY, { ...piece('study', 4, { c4: 4, values: 4, hands: 1 }), study: true }];
    expect(shown({ offered, known: new Set(['first']) })).toBe('right');
    expect(shown({ offered, known: new Set(['first', 'right', 'left', 'chords', 'both']) })).toBe('study');
  });

  it('core_26.AC1 a piece at the student\'s level comes before a leap', () => {
    const offered = [...LIBRARY, piece('same', 9, { c4: 7, c3: 5, values: 6, hands: 5 })];
    const known = new Set(['first', 'right', 'left', 'chords', 'both']);
    expect(shown({ offered, known })).toBe('same');
    expect(shown({ offered, known: new Set([...known, 'same']) })).toBe('concert');
  });

  it('core_26.AC1 the piece in hand is never suggested', () => {
    expect(shown({ inHand: 'first' })).toBe('right');
    expect(suggestToday(input({ offered: [LIBRARY[0]!], inHand: 'first' }))).toBeNull();
  });

  it('core_26.AC1 a step is the levels and points above the student; a ladder never met comes nearer with every piece known', () => {
    const at = standingOf({ levels: {}, levelled: LEVELLED, offered: LIBRARY, known: new Set(['both']) });
    expect(at).toEqual({ levels: { c4: 7, c3: 6, values: 6, hands: 6 }, points: 10, pieces: 1, together: false });
    expect(stepTo(LIBRARY[5]!, at)).toBe(3 + 1 + 10 + 5 + 35);
    expect(stepTo(LIBRARY[3]!, at)).toBe(2);
    expect(distanceTo(LIBRARY[1]!, at)).toBe(SUGGEST_RULES.nothingNew + 6 * SUGGEST_RULES.perPointBelow);
    const right = (known: string[]) => stepTo(piece('bass', 4, { c3: 5 }), standingOf({ levels: {}, levelled: LEVELLED, offered: LIBRARY.map((p) => ({ ...p, demand: { c4: 4 }, points: 4 })), known: new Set(known) }));
    expect([right(['first']), right(['first', 'right']), right(['first', 'right', 'left', 'chords', 'both'])]).toEqual([3, 1, 1]);
  });

  it('core_26.AC1 both hands together come before the easy one-hand tunes run out, once', () => {
    const tunes = Array.from({ length: 20 }, (_, i) => piece(`tune-${String(i).padStart(2, '0')}`, 3 + Math.floor(i / 4), { c4: 4, c3: 5, values: 3 + Math.floor(i / 4), hands: 2 }));
    const both = ['both-1', 'both-2'].map((id) => ({ ...piece(id, 9, { c4: 7, c3: 5, values: 3, hands: 5 }), together: true }));
    const offered = [...tunes, ...both];
    const known: string[] = [];
    while (known.length < offered.length) known.push(shown({ offered, known: new Set(known) })!);
    expect(known.indexOf('both-1')).toBeGreaterThan(4);
    expect(known.indexOf('both-1')).toBeLessThan(8);
    const standing = (ids: string[]) => standingOf({ levels: {}, levelled: LEVELLED, offered, known: new Set(ids) });
    const one = standing(['tune-00']), three = standing(['tune-00', 'tune-01', 'tune-02']), after = standing(['tune-00', 'both-1']);
    expect(distanceTo(both[1]!, one) - distanceTo(both[1]!, three)).toBe(2 * SUGGEST_RULES.togetherEach);
    // a long wait makes no leap near: only the easiest of them is
    const [ten, twenty] = [10, 20].map((n) => distanceTo(both[1]!, standing(tunes.slice(-n).map((p) => p.id))));
    expect(ten).toBe(twenty);
    expect(distanceTo(both[1]!, after)).toBe(distanceTo({ ...both[1]!, together: false }, after));
  });

  it('core_26.AC1 the left hand comes within the first four pieces, however many easy right-hand tunes are left', () => {
    const tunes = Array.from({ length: 12 }, (_, i) => piece(`tune-${String(i).padStart(2, '0')}`, 2 + Math.floor(i / 3), { c4: 2 + Math.floor(i / 4), values: 3, hands: 1 }));
    const offered = [...tunes, piece('left', 4, { c3: 5, values: 3, hands: 2 })];
    const known: string[] = [];
    while (!known.includes('left')) known.push(shown({ offered, known: new Set(known) })!);
    expect(known).toEqual(['tune-00', 'tune-03', 'tune-04', 'left']);
  });
});

describe('the suggestion over the days (core_26)', () => {
  /** The pieces shown on `days` days, the student taking none. */
  const ignored = (days: number) => {
    let log: readonly Suggested[] = [];
    return Array.from({ length: days }, (_, i) => {
      const s = suggestToday(input({ log, today: shiftDay(DAY, i) }))!;
      log = s.log;
      return s.shown.piece;
    });
  };

  it('core_26.AC3 it stays the same all day, also when the levels rise, and changes at once when it is learned or in hand', () => {
    const first = suggestToday(input())!;
    const again = suggestToday(input({ log: first.log, levels: { c4: 10, c3: 7, values: 10 } }))!;
    expect(again.shown).toBe(first.shown);
    expect(again.log).toBe(first.log);
    expect(shown({ log: first.log, known: new Set(['first']) })).toBe('right');
    expect(shown({ log: first.log, inHand: 'first' })).toBe('right');
    expect(shown({ log: first.log, offered: LIBRARY.slice(1) })).toBe('right');
  });

  it('ft_1_36.AC19 the next part of a song begun goes before every other piece, the same all day, until it is left lying for days', () => {
    const follows = piece('part-2', 12, { c4: 6 });
    const first = suggestToday(input({ follows }))!;
    expect(first.shown).toMatchObject({ piece: 'part-2', step: 6 + 12 });
    expect(suggestToday(input({ follows, log: first.log }))!.log).toBe(first.log);
    let log: readonly Suggested[] = [];
    const days = Array.from({ length: 5 }, (_, i) => {
      const s = suggestToday(input({ follows, log, today: shiftDay(DAY, i) }))!;
      log = s.log;
      return s.shown.piece;
    });
    expect(days).toEqual(['part-2', 'part-2', 'part-2', 'first', 'first']);
  });

  it('core_26.AC3 a suggestion nobody takes gives way after three days and comes back two weeks later', () => {
    const days = ignored(19);
    expect(days.slice(0, 3)).toEqual(['first', 'first', 'first']);
    expect(days.slice(3, 17)).not.toContain('first');
    expect(days[17]).toBe('first');
  });

  it('core_26.AC3 one that was taken does not rest, and with every piece resting there is still a suggestion', () => {
    const log = [0, 1, 2].map((i): Suggested => ({ day: shiftDay(DAY, i), piece: 'first', step: 8 }));
    expect([...resting(log, shiftDay(DAY, 3))]).toEqual(['first']);
    expect([...resting(withTaken(log, 'first', shiftDay(DAY, 2)), shiftDay(DAY, 3))]).toEqual([]);
    expect(suggestToday(input({ offered: LIBRARY.slice(0, 1), log, today: shiftDay(DAY, 3) }))?.shown.piece).toBe('first');
  });

  it('core_26.AC3 one shown again after its rest gets its three days anew', () => {
    const log = [0, 1, 2, 17].map((i): Suggested => ({ day: shiftDay(DAY, i), piece: 'first', step: 8 }));
    expect([...resting(log, shiftDay(DAY, 18))]).toEqual([]);
  });

  it('core_26.AC4 the last suggestion is only looked at until it is taken; any other piece is not', () => {
    const { log } = suggestToday(input())!;
    expect([onlySuggested(log, 'first', DAY), onlySuggested(log, 'right', DAY), onlySuggested(withTaken(log, 'first', DAY), 'first', DAY), onlySuggested([], 'first', DAY)]).toEqual([true, false, false, false]);
    // one from another day is no suggestion any more: the piece is the student's own pick, or the teacher's
    expect(onlySuggested(log, 'first', shiftDay(DAY, 1))).toBe(false);
  });

  it('core_26.AC5 taking the suggested piece in hand marks it as taken, once; another piece marks nothing', () => {
    const { log } = suggestToday(input())!;
    expect(withTaken(log, 'right', DAY)).toBe(log);
    expect(withTaken(log, 'first', shiftDay(DAY, 1))).toBe(log);
    const taken = withTaken(log, 'first', DAY);
    expect(taken).toEqual([{ day: DAY, piece: 'first', step: 8, taken: true }]);
    expect(withTaken(taken, 'first', DAY)).toBe(taken);
    expect(withTaken([], 'first', DAY)).toEqual([]);
  });

  it('core_26.AC4 a piece in hand is worked on for some days after it was taken in hand or its notes were practised, never once every stage is won', () => {
    expect(workedOn({ lastDay: DAY, won: false }, shiftDay(DAY, SUGGEST_RULES.workDays))).toBe(true);
    expect(workedOn({ lastDay: DAY, won: false }, shiftDay(DAY, SUGGEST_RULES.workDays + 1))).toBe(false);
    expect(workedOn({ lastDay: DAY, won: true }, DAY)).toBe(false);
    expect(workedOn({ lastDay: null, won: false }, DAY)).toBe(false);
    expect(workedOn({ since: DAY, lastDay: null, won: false }, shiftDay(DAY, SUGGEST_RULES.workDays))).toBe(true);
    expect(workedOn({ since: DAY, lastDay: null, won: false }, shiftDay(DAY, SUGGEST_RULES.workDays + 1))).toBe(false);
  });
});
