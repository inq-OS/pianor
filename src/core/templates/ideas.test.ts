// Covers core_21.AC41: a question and its answer made from an idea (rule 40).
import { describe, expect, it } from 'vitest';
import { Random } from '../random.ts';
import { FOLK_FORMS } from '../folkForms.ts';
import { IdeaComposer, ideaMemory, type IdeaCell, type IdeaNotes, type IdeaRequest, type IdeaTune } from './ideas.ts';

const BEAT = 480;
/** A synthetic level: C4 to E5 read, every step up to a fifth, bars of four quarters. */
const cell = (id: string, beats: readonly number[], more: Partial<IdeaCell> = {}): IdeaCell => {
  let tick = 0;
  const lengths = beats.map((b) => ({ ticks: Math.abs(b) * BEAT, rest: b < 0 }));
  const slots = lengths.map((l) => ({ ...l, tick: (tick += l.ticks) - l.ticks, tie: false, tiedFrom: false }));
  const made = { id, meter: { num: 4, den: 4 }, lengths, from: { pieces: 3, examples: [] } } as unknown as IdeaCell['cell'];
  return { cell: made, slots, inside: 1, closing: 1, shows: false, tied: false, ...more };
};
const CELLS = [cell('quarters', [1, 1, 1, 1]), cell('half-first', [2, 1, 1]), cell('half-last', [1, 1, 2]), cell('halves', [2, 2]), cell('whole', [4])];
const NOTES = Array.from({ length: 10 }, (_, i) => i);
const placed = (notes: readonly number[]): IdeaNotes | null =>
  notes.every((n, i) => NOTES.includes(n) && (i === 0 || Math.abs(n - notes[i - 1]!) <= 4)) ? { notes, figure: { id: notes.map((n) => n - notes[0]!).join() }, pieces: 1, ok: true, shows: false } : null;
const all = (count: number): number[][] => (count === 0 ? [[]] : all(count - 1).flatMap((before) => NOTES.map((n) => [...before, n])));
const placements = new Map([1, 2, 3, 4].map((count) => [count, all(count).flatMap((notes) => placed(notes) ?? []).filter((o) => count < 4 || new Set(o.notes).size > 2)] as const));
const degree = (n: number) => (n % 7) + 1;
const request: IdeaRequest = {
  half: 4, repeated: false, beat: BEAT, bar: 4 * BEAT, cells: CELLS, whole: placements, beats: placements, placed, degree, diminished: 7, leads: 5,
  canMove: (from, to) => Math.abs(to - from) <= 4, asks: () => false, jars: () => false,
  question: [3, 2], answer: [2, 1], showAt: -1, problem: () => null, dislike: () => 0,
};
const compose = (seed: string, more: Partial<IdeaRequest> = {}) => new IdeaComposer({ ...request, ...more }, new Random(seed)).compose();
const SEEDS = Array.from({ length: 100 }, (_, i) => `idea-${i}`);
const tunes = SEEDS.map((seed) => compose(seed)!);
const notesOf = (bar: IdeaTune['bars'][number]) => bar.pitches.filter((p): p is number => p !== null);
const shape = (bar: IdeaTune['bars'][number]) => notesOf(bar).map((n, _, notes) => n - notes[0]!).join();

describe('a question and answer made from an idea (core_21 rule 40)', () => {
  it('core_21.AC41 the same seed makes the same tune, and the phrases close on their cadences', () => {
    expect(compose('once')).toEqual(compose('once'));
    for (const { bars } of tunes) {
      expect(bars).toHaveLength(8);
      expect(bars.slice(0, 4).flatMap(notesOf).slice(-2).map(degree)).toEqual([3, 2]);
      expect(bars.flatMap(notesOf).slice(-2).map(degree)).toEqual([2, 1]);
    }
  });

  it('core_21.AC41 what is remembered from the tunes before never changes a tune', () => {
    const memory = ideaMemory();
    expect(SEEDS.map((seed) => compose(seed, { memory }))).toEqual(tunes);
    expect(memory.ways.size).toBeGreaterThan(0);
  });

  it('core_21.AC41 a tune that may not be shown is never kept, however well it reads', () => {
    const problem: IdeaRequest['problem'] = (bars) => (bars[0]!.cell.id === 'quarters' ? 'not shown' : null);
    expect(tunes.some(({ bars }) => problem(bars) !== null)).toBe(true);
    for (const seed of SEEDS) {
      const tune = compose(seed, { problem });
      if (tune) expect(problem(tune.bars)).toBeNull();
    }
  });

  it('core_21.AC41 the idea comes back: the answer takes up a rhythm or a shape of the question, and a shape is said again higher or lower', () => {
    const short = SEEDS.map((seed) => compose(seed, { half: 2 })!);
    const back = short.filter(({ bars: [asked, , answered] }) => asked!.cell.id === answered!.cell.id || shape(asked!) === shape(answered!));
    expect(back.length).toBe(SEEDS.length);
    const moved = tunes.filter(({ bars }) => bars.slice(1, 7).some((b, i) => notesOf(b).length > 2 && bars.slice(0, i + 1).some((a) => shape(a) === shape(b))));
    expect(moved.length).toBeGreaterThan(20); // with new notes in every bar: 7
  });

  it('core_21.AC41 a bar starts on a note of the chord it is made over, but now and then', () => {
    const starts = tunes.flatMap(({ bars, chords }) => bars.flatMap((b, i) => (i % 4 === 3 ? [] : [[0, 2, 4].includes((degree(notesOf(b)[0]!) - chords[i]! + 7) % 7)])));
    expect(starts.filter(Boolean).length / starts.length).toBeGreaterThan(0.75); // by chance 3 in 7
  });

  it('core_21.AC41 the answer comes to rest: its last note is the longest of its bar and half a bar or more', () => {
    for (const { bars } of tunes) {
      const lengths = bars.at(-1)!.cell.lengths.map((l) => l.ticks);
      expect(lengths.at(-1)).toBe(Math.max(...lengths));
      expect(lengths.at(-1)).toBeGreaterThanOrEqual(2 * BEAT);
    }
  });

  it('core_21.AC41 of the drafts the one that reads best is kept: few sevenths, scale runs or leaps that go on the same way', () => {
    const faults = tunes.map(({ bars }) => {
      const notes = bars.flatMap(notesOf);
      const moves = notes.slice(1).map((n, i) => n - notes[i]!);
      const on = moves.filter((m, i) => Math.abs(m) >= 3 && i + 1 < moves.length && Math.sign(moves[i + 1]!) !== -Math.sign(m)).length;
      const runs = moves.filter((m, i) => i >= 6 && Math.abs(m) === 1 && moves.slice(i - 6, i).every((x) => x === m)).length;
      return on + runs;
    });
    expect(faults.reduce((a, b) => a + b, 0) / tunes.length).toBeLessThan(0.5);
  });

  it('core_21.AC41 a repeated opening, a bar that must show the new length, and a voice\'s dislike are kept', () => {
    for (const seed of SEEDS.slice(0, 10)) {
      const again = compose(seed, { repeated: true })!;
      expect(again.bars[4]!.pitches).toEqual(again.bars[0]!.pitches);
      const cells = CELLS.map((c) => ({ ...c, shows: c.cell.id === 'half-first' }));
      const showing = compose(seed, { cells, showAt: 1 })!;
      expect([showing.bars[1]!.cell.id, showing.bars[5]!.cell.id]).toEqual(['half-first', 'half-first']);
      const high = compose(seed, { dislike: (bars) => 5 * bars.flatMap((b) => b.pitches).filter((p) => p !== null && p > 7).length })!;
      expect(Math.max(...high.bars.flatMap(notesOf))).toBeLessThanOrEqual(7);
    }
  });

  it('core_21.AC41 a move that jars is seldom kept, and the level\'s new step, however wide, stands in the tune', () => {
    const jars = (from: number, to: number) => Math.abs(to - from) === 3;
    const count = (all: readonly (IdeaTune | null)[], bad: (from: number, to: number) => boolean) =>
      all.reduce((sum, tune) => sum + tune!.bars.flatMap(notesOf).filter((n, i, notes) => i > 0 && bad(notes[i - 1]!, n)).length, 0);
    const fewer = SEEDS.slice(0, 40).map((seed) => compose(seed, { jars }));
    expect(count(fewer, jars)).toBeLessThan(count(tunes.slice(0, 40), jars) / 3);
    // a sixth, which no figure here holds: it stands between two bars
    const sixth = (from: number, to: number) => Math.abs(to - from) === 5;
    const wide = { canMove: (from: number, to: number) => Math.abs(to - from) <= 5 };
    const asked = SEEDS.slice(0, 40).map((seed) => compose(seed, { ...wide, asks: sixth }));
    const unasked = SEEDS.slice(0, 40).map((seed) => compose(seed, wide));
    expect(count(asked, sixth)).toBeGreaterThan(1.5 * count(unasked, sixth));
  });

  it('core_21.AC41 a rhythm drawn more often inside a phrase fills more of its bars', () => {
    const share = (inside: number) => {
      const cells = CELLS.map((c) => (c.cell.id === 'quarters' ? { ...c, inside } : c));
      const bars = SEEDS.slice(0, 40).flatMap((seed) => compose(seed, { cells })!.bars.filter((_, i) => i % 4 !== 3));
      return bars.filter((b) => b.cell.id === 'quarters').length / bars.length;
    };
    expect(share(8)).toBeGreaterThan(share(1) + 0.2);
  });

  it('core_21.AC41 a note tied over the bar line keeps its pitch and is struck once, a rest has none, and a phrase does not close on a rest', () => {
    const tied = cell('tied', [2, 2], { tied: true }), rest = cell('rest', [1, -1, 2]), late = cell('late', [2, 1, -1]);
    const made = SEEDS.slice(0, 40).map((seed) => compose(seed, { cells: [...CELLS, tied, rest, late] })!);
    let over = 0;
    for (const { bars } of made) {
      bars.forEach((b, i) => {
        expect(b.tiedIn ?? false).toBe(bars[i - 1]?.cell.id === 'tied');
        if (b.tiedIn) expect(b.pitches[0]).toBe(bars[i - 1]!.pitches.at(-1));
        if (b.tiedIn) over++;
        b.cell.lengths.forEach((l, at) => expect(b.pitches[at] === null).toBe(l.rest));
      });
      expect(bars.at(-1)!.cell.lengths.at(-1)!.rest).toBe(false);
    }
    expect(over).toBeGreaterThan(5);
  });

  it('core_21.AC41 a tune of eight bars is made in a folk form: how it begins comes back, note for note', () => {
    const played = (bar: IdeaTune['bars'][number], by = 0) => `${bar.cell.id} ${bar.pitches.map((p) => (p === null ? 'z' : p + by)).join()}`;
    // the answered form is a stricter case of the one that only begins alike, so it is looked for first
    const formsOf = (made: readonly IdeaTune[]) => made.map(({ bars }) => [FOLK_FORMS.answered, FOLK_FORMS.begins].findIndex((form) =>
      form.every(({ piece, by }, i) => { const from = form.findIndex((b) => b.piece === piece); return played(bars[i]!) === played(bars[from]!, by); })));
    const forms = formsOf(tunes);
    for (const form of [0, 1]) expect(forms.filter((f) => f === form).length).toBeGreaterThan(30);
    expect(forms.filter((form) => form < 0).length).toBeLessThan(5);
    // also where most rhythms are tied into the next bar
    expect(formsOf(SEEDS.map((seed) => compose(seed, { cells: [cell('tied', [2, 2], { tied: true }), cell('whole', [4])] })!)).filter((form) => form < 0).length).toBeLessThan(5);
    for (const seed of SEEDS.slice(0, 20)) { const { bars } = compose(seed, { repeated: true })!; expect(played(bars[4]!)).toBe(played(bars[0]!)); }
  });

  it('core_21.AC41 a tune of eight bars comes home by a small step, its high point after the question', () => {
    const sung = tunes.map(({ bars }) => ({ last: notesOf(bars[7]!), before: notesOf(bars[6]!), tops: bars.map((b) => Math.max(...notesOf(b))) }));
    expect(sung.filter(({ last, before }) => Math.abs(last[0]! - before.at(-1)!) >= 3).length).toBeLessThan(8);
    expect(sung.filter(({ tops }) => tops.indexOf(Math.max(...tops)) >= 4).length).toBeGreaterThan(50);
  });

  it('core_21.AC41 a tune of eight bars closes on a short last note only now and then, however often its rhythm is met', () => {
    const cells = CELLS.map((c) => ({ ...c, closing: c.cell.id === 'quarters' ? 30 : 1 }));
    const short = SEEDS.filter((seed) => compose(seed, { cells })!.bars[7]!.cell.id === 'quarters');
    expect(short.length).toBeLessThan(30); // at the cost of a tune of four bars: 35
  });

  it('core_21.AC41 where no form fits, a tune of eight bars is made without one', () => {
    const refused = (bars: readonly { readonly pitches: readonly (number | null)[] }[]) => (bars.some((b, i) => bars.slice(0, i).some((a) => a.pitches.join() === b.pitches.join())) ? 'a bar twice' : null);
    const made = SEEDS.slice(0, 10).map((seed) => compose(seed, { problem: refused }));
    expect(made.filter((tune) => tune !== null).length).toBeGreaterThan(7);
  });

  it('core_21.AC41 no tune comes back where every draft has a problem', () => {
    expect(compose('none', { problem: () => 'refused' })).toBeNull();
  });
});
