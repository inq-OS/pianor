// Covers ft_1_02g.AC1, ft_1_02g.AC2, ft_1_02g.AC3, ft_1_02g.AC4. What a box, Ctrl + click and Ctrl + A pick, and that a change of it leaves the rest alone.
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { toChart } from './chart';
import { emptyPiece, refKey, type EditorNote, type EditorPiece, type NoteRef } from './model';
import { moveNotes, setAlters } from './noteEdits';
import { barsBetween, commonAlter, framed, nextHands, pickBoxes, pickedNotes, setFingers, setLengths, stepLengths, togglePick, widen, type Part } from './pick';
import { editorStaff } from './staff';

const note = (over: Partial<EditorNote> = {}): EditorNote => ({ hand: 'RH', bar: 0, start: 0, length: 'quarter', step: 'C', octave: 5, alter: 0, ...over });
const left = (over: Partial<EditorNote> = {}) => note({ hand: 'LH', octave: 3, ...over });
const piece = (notes: EditorNote[]): EditorPiece => ({ ...emptyPiece({ title: 'Test', hands: 'both', beats: 4, bars: 4 }), notes });
/** Four bars: a chord and two notes in the right hand of bars 0 and 1, B flat and B natural in the left. */
const tune = piece([0, 1].flatMap((bar) => [
  note({ bar }), note({ bar, step: 'E' }), note({ bar, start: 480, step: 'D' }), note({ bar, start: 960, step: 'G' }),
  left({ bar, step: 'B', octave: 2, alter: -1 }), left({ bar, start: 960, step: 'B', octave: 2 }),
]));
const chart = toChart(tune, { id: 'test' });
const layout = editorStaff(tune, chart, { width: 1800, height: 800 });
const names = (part: Part | null) => part?.kind === 'notes' ? part.notes.map((n) => `${n.hand}${n.bar}:${n.start}${n.step}`) : part;
const head = (ref: Partial<NoteRef>) => {
  const n = layout.notes.find((g) => {
    const c = chart.notes[g.index]!;
    return c.track === (ref.hand ?? 'RH').toLowerCase() && c.bar === ref.bar && c.tick - chart.bars[c.bar]!.startTick === ref.start && c.spelling.step === ref.step;
  })!;
  return { x: n.x, y: n.y };
};
const box = (a: { x: number; y: number }, b: { x: number; y: number }, by = 1) => framed(tune, chart, layout, 0, { x1: Math.min(a.x, b.x) - by, y1: Math.min(a.y, b.y) - by, x2: Math.max(a.x, b.x) + by, y2: Math.max(a.y, b.y) + by });

describe('a box', () => {
  it('ft_1_02g.AC2 picks exactly the heads inside it: the top of a chord, half a bar, notes across a bar line', () => {
    expect(names(box(head({ bar: 0, start: 0, step: 'E' }), head({ bar: 0, start: 0, step: 'E' })))).toEqual(['RH0:0E']);
    expect(names(box(head({ bar: 0, start: 0, step: 'C' }), head({ bar: 0, start: 480, step: 'D' })))).toEqual(['RH0:0C', 'RH0:480D']);
    expect(names(box(head({ bar: 0, start: 960, step: 'G' }), head({ bar: 1, start: 0, step: 'C' })))).toEqual(['RH0:960G', 'RH1:0C', 'RH1:0E']);
  });

  it('ft_1_02g.AC2 round whole bars, or with no note in it, picks the bars, of the staves it covers', () => {
    const bar = layout.bars[1]!, [rh, lh] = layout.systems[0]!.staves;
    const S = layout.staffSpace;
    const wide = { x1: bar.x, x2: bar.x + bar.width };
    expect(framed(tune, chart, layout, 0, { ...wide, y1: lh!.topLineY - 2 * S, y2: lh!.bottomLineY + 2 * S })).toEqual({ kind: 'bars', bars: { from: 1, to: 1, hands: ['LH'] } });
    expect(framed(tune, chart, layout, 0, { ...wide, y1: rh!.topLineY - 6 * S, y2: lh!.bottomLineY + 2 * S })).toEqual({ kind: 'bars', bars: { from: 1, to: 1 } });
    // a hand that stops a little short of the bar line, or a little over it, still means the bar
    for (const by of [S / 2, -S / 2]) {
      expect(framed(tune, chart, layout, 0, { x1: bar.x + by, x2: bar.x + bar.width - by, y1: lh!.topLineY - 2 * S, y2: lh!.bottomLineY + 2 * S })).toMatchObject({ kind: 'bars', bars: { from: 1, to: 1 } });
    }
    const empty = layout.bars[2]!;
    expect(framed(tune, chart, layout, 0, { x1: empty.x + S, x2: empty.x + 2 * S, y1: rh!.topLineY, y2: rh!.bottomLineY })).toEqual({ kind: 'bars', bars: { from: 2, to: 2, hands: ['RH'] } });
  });

  it('ft_1_02g.AC2 an empty box over two lines of staves takes both hands, for it crosses both', () => {
    const long = { ...piece([]), bars: 16 }, longChart = toChart(long, { id: 'long' }), page = editorStaff(long, longChart, { width: 1000, height: 800 });
    const [one, two] = page.systems, bar = page.bars[0]!;
    const rect = { x1: bar.x + 5, x2: bar.x + bar.width - 5, y1: one!.staves[0]!.topLineY, y2: two!.staves[0]!.bottomLineY };
    expect(framed(long, longChart, page, 0, rect)).toMatchObject({ kind: 'bars', bars: { from: 0 } });
    expect(framed(long, longChart, page, 0, rect)).not.toHaveProperty('bars.hands');
  });

  it('ft_1_02g.AC2 one hand\'s bars are lit over its staff only', () => {
    const [one] = pickBoxes(layout, { from: 0, to: 0, hands: ['LH'] }), [both] = pickBoxes(layout, { from: 0, to: 0 });
    expect(one!.y1).toBeGreaterThan(both!.y1);
    expect(one!.y2).toBe(both!.y2);
  });
});

describe('growing and changing a pick', () => {
  it('ft_1_02g.AC1 Ctrl + click adds a note and takes it out again', () => {
    const [a, b] = tune.notes;
    const two = togglePick(togglePick([], a!), b!);
    expect(two).toHaveLength(2);
    expect(togglePick(two, a!).map(refKey)).toEqual([refKey(b!)]);
  });

  it('ft_1_02g.AC2 Shift + click takes the bars between two places in the hands of both; H turns the hands', () => {
    expect(barsBetween(tune, { bar: 2, hand: 'LH' }, { bar: 1, hand: 'LH' })).toEqual({ from: 1, to: 2, hands: ['LH'] });
    const both = barsBetween(tune, { bar: 0, hand: 'LH' }, { bar: 1, hand: 'RH' });
    expect(both).toEqual({ from: 0, to: 1 });
    const l = nextHands(tune, both), r = nextHands(tune, l);
    expect([l.hands, r.hands, nextHands(tune, r)]).toEqual([['LH'], ['RH'], both]);
  });

  it('ft_1_02g.AC3 Ctrl + A goes from a note to every same note of its hand, its sign too, then the hand, then both', () => {
    const natural = tune.notes.find((n) => n.hand === 'LH' && n.alter === 0)!;
    const alike = widen(tune, { kind: 'notes', notes: [natural] });
    expect(names(alike)).toEqual(['LH0:960B', 'LH1:960B']);
    const hand = widen(tune, alike);
    expect(hand).toEqual({ kind: 'bars', bars: { from: 0, to: 1, hands: ['LH'] } });
    expect(widen(tune, hand)).toEqual({ kind: 'bars', bars: { from: 0, to: 1 } });
    expect(widen(tune, null)).toEqual(widen(tune, hand));
  });

  it('ft_1_02g.AC4 lengths change by whole chords, and a refusal names what is in the way', () => {
    const top = tune.notes.find((n) => n.step === 'E')!;
    const short = setLengths(tune, [top], 'eighth');
    expect(short.ok && short.piece.notes.filter((n) => n.hand === 'RH' && n.bar === 0 && n.start === 0).map((n) => n.length)).toEqual(['eighth', 'eighth']);
    const long = stepLengths(tune, [top], 1);
    expect(long).toMatchObject({ ok: false, reason: 'no-room', at: [{ start: 480, step: 'D' }] });
    expect(setLengths(tune, tune.notes, 'eighth').ok).toBe(true);
    const tiny = setLengths(tune, tune.notes, 'sixteenth');
    expect(tiny.ok && stepLengths(tiny.piece, tiny.notes, -1)).toMatchObject({ ok: false, reason: 'shortest' });
  });

  it('ft_1_02g.AC4 a finger goes on every note picked and off again', () => {
    const on = setFingers(tune, tune.notes.slice(0, 2), 3);
    expect(on.ok && on.piece.notes.filter((n) => n.finger === 3)).toHaveLength(2);
    expect(on.ok && setFingers(on.piece, on.notes, null)).toMatchObject({ ok: true });
    expect(on.ok && setFingers(on.piece, on.notes, null)).not.toHaveProperty('piece.notes.0.finger');
    expect([commonAlter(tune, tune.notes), commonAlter(tune, tune.notes.slice(0, 2))]).toEqual([null, 0]);
  });

  it('ft_1_02g.AC4 whatever is picked, no tool touches a note that is not', async () => {
    await fc.assert(fc.property(fc.subarray(tune.notes, { minLength: 1 }), fc.constantFrom('sign', 'step', 'octave', 'shorter', 'finger'), (chosen, tool) => {
      const refs = pickedNotes(tune, { kind: 'notes', notes: chosen });
      const made = tool === 'sign' ? setAlters(tune, refs, -1) : tool === 'shorter' ? stepLengths(tune, refs, -1) : tool === 'finger' ? setFingers(tune, refs, 2) : moveNotes(tune, refs, 1, tool);
      if (!made.ok) return;
      // a chord has one length, so its other heads get the new one too
      const mates = new Set(tool === 'shorter' ? refs.map((n) => `${n.hand}${n.bar}:${n.start}`) : []);
      const picked = new Set(refs.map(refKey));
      const rest = tune.notes.filter((n) => !picked.has(refKey(n)) && !mates.has(`${n.hand}${n.bar}:${n.start}`));
      for (const n of rest) expect(made.piece.notes).toContainEqual(n);
      expect(made.piece.notes).toHaveLength(tune.notes.length);
    }));
  });
});
