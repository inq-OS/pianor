// Covers ft_1_02g.AC5, ft_1_02g.AC6. Copied notes written elsewhere, and where a paste of bars goes.
import { describe, expect, it } from 'vitest';
import { copyBars } from './bars';
import { emptyPiece, type EditorNote, type EditorPiece } from './model';
import { copyNotes, pasteNotes } from './noteClip';
import { removeNotes } from './noteEdits';
import { planPaste } from './pastePlan';

const note = (over: Partial<EditorNote> = {}): EditorNote => ({ hand: 'LH', bar: 0, start: 0, length: 'quarter', step: 'C', octave: 3, alter: 0, ...over });
const right = [0, 1, 2, 3].map((bar) => note({ hand: 'RH', bar, length: 'whole', step: 'G', octave: 4 }));
const piece = (notes: EditorNote[]): EditorPiece => ({ ...emptyPiece({ title: 'Test', hands: 'both', beats: 4, bars: 4 }), notes: [...right, ...notes] });
const hand = (p: EditorPiece | null | false, h = 'LH') => (p ? p.notes.filter((n) => n.hand === h).map((n) => `${n.bar}:${n.start}${n.step}`).sort() : p);

describe('copied notes', () => {
  const p = piece([note(), note({ start: 480, step: 'E' }), note({ bar: 1, step: 'F' }), note({ bar: 1, start: 1440, step: 'A' })]);
  const clip = copyNotes(p, p.notes.filter((n) => n.hand === 'LH' && n.bar === 0))!;

  it('ft_1_02g.AC6 are written over the same time of their hand only', () => {
    const made = pasteNotes(p, { hand: 'LH', bar: 1, start: 0 }, clip);
    expect(made.ok && hand(made.piece)).toEqual(['0:0C', '0:480E', '1:0C', '1:1440A', '1:480E']);
    expect(made.over).toMatchObject([{ bar: 1, step: 'F' }]);
    expect(made.ok && hand(made.piece, 'RH')).toEqual(hand(p, 'RH'));
  });

  it('ft_1_02g.AC6 of one hand go to the hand of the place', () => {
    const made = pasteNotes(piece([]), { hand: 'RH', bar: 2, start: 0 }, clip);
    expect(made.ok && hand(made.piece, 'RH')).toEqual(['0:0G', '1:0G', '2:0C', '2:480E', '3:0G']);
  });

  it('ft_1_02g.AC6 are refused whole over a bar line, past the end, or into a note held on', () => {
    expect(pasteNotes(p, { hand: 'LH', bar: 1, start: 240 + 720 }, copyNotes(p, right.slice(0, 1))!)).toMatchObject({ ok: false, reason: 'bar-line' });
    expect(pasteNotes(p, { hand: 'LH', bar: 3, start: 1440 }, clip)).toMatchObject({ ok: false, reason: 'bar' });
    expect(pasteNotes(p, { hand: 'RH', bar: 1, start: 480 }, clip)).toMatchObject({ ok: false, reason: 'no-room', at: [{ hand: 'RH', bar: 1 }] });
    expect(copyNotes(p, [])).toBeNull();
  });
});

describe('ties and slurs of copied notes', () => {
  const of = (made: ReturnType<typeof pasteNotes>) => { if (!made.ok) throw new Error(made.reason); return made.piece; };

  it('ft_1_02g.AC6 a tie into a note not picked is left behind, one between picked notes is kept', () => {
    const p = piece([note({ tieNext: true }), note({ start: 480, tieNext: true }), note({ start: 960 }), note({ bar: 2, start: 960 })]);
    const two = p.notes.filter((n) => n.hand === 'LH' && n.bar === 0 && n.start < 960);
    const made = of(pasteNotes(p, { hand: 'LH', bar: 2, start: 0 }, copyNotes(p, two)!));
    expect(made.notes.filter((n) => n.hand === 'LH' && n.bar === 2).map((n) => n.tieNext ?? false)).toEqual([true, false, false]);
  });

  it('ft_1_02g.AC6 a tie into a note written over goes, and the other hand gets no finger numbers', () => {
    const p = piece([note({ tieNext: true, finger: 5 }), note({ start: 480 }), note({ start: 960 })]);
    const clip = copyNotes(p, p.notes.filter((n) => n.hand === 'LH' && n.start === 960))!;
    expect(of(pasteNotes(p, { hand: 'LH', bar: 0, start: 480 }, clip)).notes.find((n) => n.hand === 'LH' && n.start === 0)).not.toHaveProperty('tieNext');
    const over = pasteNotes(piece([note({ finger: 5 })]), { hand: 'RH', bar: 1, start: 0 }, copyNotes(piece([note({ finger: 5 })]), [note()])!);
    expect(of(over).notes.find((n) => n.hand === 'RH' && n.bar === 1)).not.toHaveProperty('finger');
  });

  it('ft_1_02g.AC6 a slur between picked notes goes with them, also when they were cut', () => {
    const slur = { hand: 'LH' as const, from: { bar: 0, start: 0 }, to: { bar: 0, start: 960 } };
    const p = { ...piece([note(), note({ start: 480, step: 'D' }), note({ start: 960, step: 'E' })]), slurs: [slur] };
    const picked = p.notes.filter((n) => n.hand === 'LH');
    const clip = copyNotes(p, picked)!;
    const cut = removeNotes(p, picked);
    const back = of(pasteNotes(cut.ok ? cut.piece : p, { hand: 'LH', bar: 0, start: 0 }, clip));
    expect(back.slurs).toEqual([slur]);
    expect(of(pasteNotes(p, { hand: 'LH', bar: 1, start: 0 }, clip)).slurs).toHaveLength(2);
    // without both its ends the slur stays where it is
    expect(copyNotes(p, picked.slice(1))!.slurs).toEqual([]);
  });
});

describe('where a paste of bars goes', () => {
  const p = piece([note(), note({ bar: 1, step: 'D' }), note({ bar: 2, step: 'E' }), note({ bar: 3, step: 'F' })]);

  it('ft_1_02g.AC5 one hand\'s bar fills a longer pick and moves nothing', () => {
    const clip = copyBars(p, { from: 0, to: 0, hands: ['LH'] });
    const plan = planPaste(p, { from: 1, to: 3, hands: ['LH'] }, false, null, clip);
    expect(hand(plan.piece)).toEqual(['0:0C', '1:0C', '2:0C', '3:0C']);
    expect(hand(plan.piece, 'RH')).toEqual(hand(p, 'RH'));
    expect(plan).toMatchObject({ over: 3, shift: null, bars: { from: 1, to: 3, hands: ['LH'] } });
  });

  it('ft_1_02g.AC5 a bar of both hands over a longer pick fills it: the bars after it stay', () => {
    const plan = planPaste(p, { from: 1, to: 2 }, false, null, copyBars(p, { from: 0, to: 0 }));
    expect(hand(plan.piece)).toEqual(['0:0C', '1:0C', '2:0C', '3:0F']);
    expect(plan.over).toBe(4);
  });

  it('ft_1_02g.AC5 whole bars right after their copy go in between, one hand\'s are written after it', () => {
    const both = planPaste(p, { from: 0, to: 0 }, true, null, copyBars(p, { from: 0, to: 0 }));
    expect(hand(both.piece)).toEqual(['0:0C', '1:0C', '2:0D', '3:0E', '4:0F']);
    const one = planPaste(p, { from: 0, to: 0, hands: ['LH'] }, true, null, copyBars(p, { from: 0, to: 0, hands: ['LH'] }));
    expect(hand(one.piece)).toEqual(['0:0C', '1:0C', '2:0E', '3:0F']);
    const other = planPaste(p, null, false, { bar: 2, hand: 'RH' }, copyBars(p, { from: 0, to: 0, hands: ['LH'] }), 2);
    expect(hand(other.piece, 'RH')).toEqual(['0:0G', '1:0G', '2:0C', '3:0C']);
  });
});
