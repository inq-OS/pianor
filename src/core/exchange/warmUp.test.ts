import { describe, expect, it } from 'vitest';
import type { Chart } from '../chart';
import { pairsForPlay } from '../phrases/index.ts';
import { compilePiece } from '../piece/compile';
import { warmUpAsked, warmUpDue, type WarmUpBook } from './warmUp';

const metaOf = (hands: string[]) => JSON.stringify({ id: 't', title: 'T', level: 7, status: 'draft', hands, phrases: [], source: 'test', license: 'CC0-1.0', generator: { kind: 'manual' } });
function chartOf(abc: string): Chart {
  const r = compilePiece({ abc: `X:1\nT:T\nM:4/4\nL:1/4\nK:C\n${abc}`, meta: metaOf(abc.includes('V:LH') ? ['RH', 'LH'] : ['RH']) });
  if (!r.chart) throw new Error(JSON.stringify(r.diagnostics));
  return r.chart;
}
const bookOf = (...pieces: [string, string][]): WarmUpBook[] => pieces.flatMap(([id, abc]) => {
  const chart = chartOf(abc);
  return pairsForPlay(chart, id).map((pair) => ({ pair, chart }));
});
const BOOK = bookOf(['one', 'C D C E | D4 | E D E C | C4 |]'], ['two', 'E D E G | D4 | E F E D | C4 |]'], ['three', 'G F G E | D4 | E D E F | C4 |]']);
const seeds = Array.from({ length: 12 }, (_, i) => `day-${i}`);
const made = seeds.flatMap((seed) => warmUpAsked({ kind: 'widen', book: BOOK, seed }) ?? []);

describe('a concept character\'s warm-up (ft_1_52 rule 4)', () => {
  it('ft_1_52.AC8 plays a pair of the book as written, then the same bars with one note changed', () => {
    expect(made.length).toBeGreaterThan(6);
    for (const { plain, changed, moved } of made) {
      expect(changed.staff.bars.length).toBe(plain.staff.bars.length);
      const differ = changed.staff.notes.flatMap((n, i) => (n.midi === plain.staff.notes[i]!.midi ? [] : [i]));
      expect(moved).toEqual(differ);
      expect(moved).toHaveLength(1);
      // the character plays the whole pair, both times
      expect(plain.question.notes).toHaveLength(plain.staff.notes.length);
      expect(changed.question.notes).toHaveLength(changed.staff.notes.length);
    }
  });

  it('ft_1_52.AC8 the student echoes the half the change is in, from the staff', () => {
    for (const { changed, moved } of made) {
      expect(changed.answerOnStaff).toContain(moved[0]);
      expect(changed.answer.notes.map((n) => n.midi)).toEqual(changed.answerOnStaff.map((i) => changed.staff.notes[i]!.midi));
      expect(changed.answerOnStaff.length).toBeLessThan(changed.staff.notes.length);
    }
    // both halves turn up over the days
    expect(new Set(made.map((w) => w.changed.answerBars.from)).size).toBeGreaterThan(1);
  });

  it('ft_1_52.AC8 the same day and book give the same warm-up; its notes are practice under a made name, never the piece\'s bars', () => {
    expect(warmUpAsked({ kind: 'widen', book: BOOK, seed: 'day-1' })).toEqual(warmUpAsked({ kind: 'widen', book: BOOK, seed: 'day-1' }));
    for (const { changed } of made) expect(changed.piece).toMatch(/^made-/);
  });

  it('ft_1_52.AC8 none where no pair can take the change, or where the changed hand is not the one the student learned', () => {
    expect(warmUpAsked({ kind: 'widen', book: [], seed: 's' })).toBeNull();
    const twoHands = chartOf('V:RH clef=treble\nV:LH clef=bass\nV:RH\nC D C E | D4 | E D E C | C4 |]\nV:LH\nC,4 | G,4 | C,4 | C,4 |]');
    const book = pairsForPlay(twoHands, 'both').map((pair) => ({ pair, chart: twoHands }));
    expect(book.length).toBeGreaterThan(0);
    const from = (hand?: 'RH' | 'LH') => seeds.flatMap((seed) => warmUpAsked({ kind: 'widen', book: book.map((b) => ({ ...b, ...(hand ? { hand } : {}) })), seed }) ?? []);
    expect(from('RH').length).toBeGreaterThan(0);
    expect(from('LH')).toEqual([]);
  });

  it('ft_1_52 rule 4 is due once a day: until an exchange with the character got an answer today', () => {
    const at = (day: string, turns: number, visitor = 'puuvaim') => ({ at: `${day}T10:00:00.000Z`, visitor, turns: Array.from({ length: turns }, () => ({})) });
    const due = (...exchanges: ReturnType<typeof at>[]) => warmUpDue({ exchanges, visitor: 'puuvaim', today: '1998-11-20', dayOf: (iso) => iso.slice(0, 10) });
    expect(due()).toBe(true);
    expect(due(at('1998-11-19', 5))).toBe(true);
    // left before the first answer: the warm-up comes again
    expect(due(at('1998-11-20', 0))).toBe(true);
    expect(due(at('1998-11-20', 2, 'kiur'))).toBe(true);
    expect(due(at('1998-11-20', 1))).toBe(false);
  });
});
