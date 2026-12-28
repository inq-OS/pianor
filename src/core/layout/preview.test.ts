// Covers ft_1_02d.AC25, ft_1_02d.AC26, ft_1_02d.AC29, ft_1_02d.AC30, ft_1_02d.AC33, ft_1_02g.AC16 (d286: every pick shows its result before the click).
import { describe, expect, it } from 'vitest';
import { arcInto } from '../editor/arcs';
import { toChart } from '../editor/chart';
import { autoFingers } from '../editor/fingers';
import { graceFromPlace } from '../editor/graces';
import { toggleMark } from '../editor/marks';
import { setAlters } from '../editor/noteEdits';
import { octaveInto } from '../editor/octaves';
import { wedgeInto } from '../editor/wedges';
import { tieAll } from '../editor/ties';
import { setFingers } from '../editor/pick';
import { emptyPiece, setDynamic, type Edit, type EditorNote, type EditorPiece, type NoteRef } from '../editor/model';
import { editorStaff } from '../editor/staff';
import { addedMarks, addedWords, curvePoints, NO_MARKS, noteMarks, pendingArc, replacedMarks, slurPoints, tiePoints } from './preview';

const n = (bar: number, start: number, step: EditorNote['step']): EditorNote => ({ hand: 'RH', bar, start, length: 'quarter', step, octave: 4, alter: 0 });
/** Right hand: C C E G in bar 0. */
const piece: EditorPiece = { ...emptyPiece({ title: 'Preview', hands: 'RH', beats: 4, bars: 2 }), notes: [n(0, 0, 'C'), n(0, 480, 'C'), n(0, 960, 'E'), n(0, 1440, 'G')] };
const at = (start: number, step: NoteRef['step']): NoteRef => ({ hand: 'RH', bar: 0, start, step, octave: 4 });
const layoutOf = (p: EditorPiece) => editorStaff(p, toChart(p, { id: 'draft' }), { width: 1366, height: 344 });
const made = (edit: Edit) => {
  if (!edit.ok) throw new Error(`refused: ${edit.reason}`);
  return edit.piece;
};

describe('the preview of a pick (d286)', () => {
  it('ft_1_02d.AC25 note A then the same key right after shows one tie between their heads, and nothing else', () => {
    const before = layoutOf(piece);
    const after = layoutOf(made(arcInto(piece, at(0, 'C'), at(480, 'C'))));
    const marks = addedMarks(before, after);
    expect(marks.ties).toHaveLength(1);
    expect(marks.slurs).toEqual([]);
    expect(marks.graces).toEqual([]);
    const tie = marks.ties[0]!;
    const heads = after.notes.filter((h) => h.index === 0 || h.index === 1).map((h) => h.x);
    expect(tie.x1).toBeGreaterThanOrEqual(Math.min(...heads) - after.staffSpace);
    expect(tie.x2).toBeLessThanOrEqual(Math.max(...heads) + after.staffSpace);
  });

  it('ft_1_02d.AC25 note A then another key shows one slur from A to that note', () => {
    const marks = addedMarks(layoutOf(piece), layoutOf(made(arcInto(piece, at(0, 'C'), at(1440, 'G')))));
    expect(marks.ties).toEqual([]);
    expect(marks.slurs).toHaveLength(1);
    expect(marks.slurs[0]).toMatchObject({ from: 0, to: 3 });
  });

  it('ft_1_02d.AC25 an edit that takes a mark away, or none, shows nothing added', () => {
    const tied = made(arcInto(piece, at(0, 'C'), at(480, 'C')));
    expect(addedMarks(layoutOf(tied), layoutOf(piece))).toEqual(NO_MARKS);
    expect(addedMarks(layoutOf(piece), layoutOf(piece))).toEqual(NO_MARKS);
  });

  it('core_09.AC110 an octave line shows itself on its staff as it stands now, and no curve beside it as new', () => {
    const slurred = made(arcInto(piece, at(0, 'C'), at(1440, 'G')));
    const before = layoutOf(slurred), marks = addedMarks(before, layoutOf(made(octaveInto(slurred, at(0, 'C'), at(1440, 'G'), '8va'))));
    expect(marks).toEqual({ ...NO_MARKS, octaves: [expect.objectContaining({ system: 0, number: '8' })] });
    const line = marks.octaves[0]!, staff = before.systems[0]!.staves[0]!;
    expect(line.y).toBeLessThan(staff.topLineY);
    expect(line.hook).toBeGreaterThan(line.y);
  });

  it('core_09.AC111 core_09.AC112 a wedge or a mark shows itself alone, at its height over the staff as it stands, also when it is taken away', () => {
    const slurred = made(arcInto(piece, at(0, 'C'), at(1440, 'G')));
    const plain = layoutOf(slurred), top = plain.systems[0]!.staves[0]!.topLineY;
    const wedged = layoutOf(made(wedgeInto(slurred, at(0, 'C'), at(960, 'E'), 'crescendo')));
    const wedge = addedMarks(plain, wedged);
    expect(wedge).toEqual({ ...NO_MARKS, hairpins: [expect.objectContaining({ system: 0, kind: 'crescendo' })] });
    expect(wedge.hairpins[0]!.y - top).toBeCloseTo(wedged.hairpins![0]!.y - wedged.systems[0]!.staves[0]!.topLineY);
    const dotted = layoutOf(made(toggleMark(slurred, at(960, 'E'), 'staccato')));
    expect(addedMarks(plain, dotted)).toEqual({ ...NO_MARKS, articulations: [expect.objectContaining({ note: 2, kind: 'staccato' })] });
    // the mark that gives way, as it stands now
    const accented = made(toggleMark(slurred, at(960, 'E'), 'accent'));
    expect(replacedMarks(layoutOf(accented), layoutOf(made(toggleMark(accented, at(960, 'E'), 'marcato'))))).toEqual({ ...NO_MARKS, articulations: layoutOf(accented).articulations });
    expect(replacedMarks(plain, wedged)).toEqual(NO_MARKS);
    // taken away: drawn where the staff has it now
    expect(addedMarks(plain, wedged, wedged).hairpins).toEqual(wedged.hairpins);
    expect(addedMarks(plain, dotted, dotted).articulations).toEqual(dotted.articulations);
  });

  it('core_09.AC111 core_09.AC112 a grace note shows beside a mark, a wedge and an octave line that move aside for it', () => {
    for (const edit of [toggleMark(piece, at(1440, 'G'), 'staccato'), wedgeInto(piece, at(960, 'E'), at(1440, 'G'), 'crescendo'), octaveInto(piece, at(0, 'C'), at(480, 'C'), '8va')]) {
      const before = made(edit);
      expect(addedMarks(layoutOf(before), layoutOf(made(graceFromPlace(before, at(960, 'E'), 'D', 4)))).graces).toHaveLength(1);
    }
  });

  it('core_09.AC112 a note\'s name goes under the dot or the accent at its head, never over it, and the other names stay', () => {
    const plain = layoutOf(piece);
    for (const kind of ['staccato', 'accent'] as const) {
      const marked = layoutOf(made(toggleMark(piece, at(960, 'E'), kind))), mark = marked.articulations![0]!;
      expect(mark.below).toBe(true);
      const name = (l: typeof plain, i: number) => l.notes.find((h) => h.index === i)!.labelY;
      expect(name(marked, 2) - 0.55 * marked.staffSpace).toBeGreaterThan(mark.y + mark.height / 2);
      expect(name(marked, 3)).toBe(name(plain, 3));
    }
  });

  it('ft_1_02d.AC26 a pre-note pick shows the small head before its note at the pointed place', () => {
    const marks = addedMarks(layoutOf(piece), layoutOf(made(graceFromPlace(piece, at(960, 'E'), 'D', 4))));
    expect(marks.graces).toHaveLength(1);
    expect(marks.graces[0]).toMatchObject({ main: 2, label: 'D' });
  });

  it('ft_1_02d.AC25 the curves start and end on their ends and bow to their side', () => {
    expect(curvePoints(0, 0, 5, -10, 10, 0, 4)).toEqual([{ x: 0, y: 0 }, { x: 2.5, y: -3.75 }, { x: 5, y: -5 }, { x: 7.5, y: -3.75 }, { x: 10, y: 0 }]);
    const tie = tiePoints({ system: 0, staff: 0, from: 0, to: 1, x1: 0, x2: 20, y: 50, up: true, height: 3 });
    expect(tie[0]).toEqual({ x: 0, y: 50 });
    expect(tie.at(-1)).toEqual({ x: 20, y: 50 });
    expect(Math.min(...tie.map((p) => p.y))).toBeLessThan(50);
    const slur = slurPoints({ system: 0, staff: 0, from: 0, to: 1, x1: 0, x2: 20, y1: 40, y2: 30, controlY: 60, up: false, label: { x: 0, y: 0 } });
    expect(slur[0]).toEqual({ x: 0, y: 40 });
    expect(slur.at(-1)).toEqual({ x: 20, y: 30 });
    expect(Math.max(...slur.map((p) => p.y))).toBeGreaterThan(40);
  });

  it('ft_1_02d.AC25 the curve to the pointer follows it, bows to its side, and never more than the bow allowed', () => {
    const up = pendingArc({ x: 0, y: 0 }, { x: 100, y: 0 }, true, 8);
    expect(up[0]).toEqual({ x: 0, y: 0 });
    expect(up.at(-1)).toEqual({ x: 100, y: 0 });
    expect(Math.min(...up.map((p) => p.y))).toBeCloseTo(-4);
    const down = pendingArc({ x: 0, y: 0 }, { x: 10, y: 0 }, false, 8);
    expect(Math.max(...down.map((p) => p.y))).toBeCloseTo(1);
  });

  it('ft_1_02d.AC29 ALL shows every tie it would make, and only those', () => {
    const repeats: EditorPiece = { ...piece, notes: [n(0, 0, 'C'), n(0, 480, 'C'), n(0, 960, 'E'), n(0, 1440, 'E')] };
    const marks = addedMarks(layoutOf(repeats), layoutOf(made(tieAll(repeats))));
    expect(marks.ties).toHaveLength(2);
    expect(marks.slurs).toEqual([]);
  });

  it('ft_1_02d.AC30 AUTO shows the finger it would write on each note that gets one, where the staff draws fingers', () => {
    const after = autoFingers(piece, { fingerings: {} }).piece;
    const marks = noteMarks(layoutOf(piece), layoutOf(after)).added;
    expect(marks.fingers).toHaveLength(after.notes.filter((x) => x.finger !== undefined).length);
    expect(marks.fingers.length).toBeGreaterThan(0);
    const drawn = layoutOf(after).notes.find((h) => h.headFinger !== null)!;
    expect(marks.fingers).toContainEqual({ system: drawn.system, x: drawn.fingerX, y: drawn.y, finger: drawn.headFinger });
    // fingers that stay as they were show nothing
    expect(noteMarks(layoutOf(after), layoutOf(after)).added.fingers).toEqual([]);
  });

  it('ft_1_02d.AC33 the finger preview shows every note of a chord, not only the top one', () => {
    const dyad: EditorPiece = { ...piece, notes: [n(0, 0, 'C'), n(0, 0, 'E')] };
    const after = autoFingers(dyad, { fingerings: {} }).piece;
    expect(after.notes.every((x) => x.finger !== undefined)).toBe(true);
    expect(noteMarks(layoutOf(dyad), layoutOf(after)).added.fingers).toHaveLength(2);
  });
});

describe('ft_1_02g.AC16 a sign, a finger or a loudness mark before it is set', () => {
  const same = (p: EditorPiece, edit: ReturnType<typeof setAlters>) => {
    if (!edit.ok) throw new Error(edit.reason);
    const [before, after] = [layoutOf(p), layoutOf(edit.piece)];
    const { added, gone } = noteMarks(before, after);
    return { before, marks: added, gone };
  };

  it('ft_1_02g.AC16 a sharp on several notes stands left of each of their heads as they stand now, and nowhere else', () => {
    const { before, marks, gone } = same(piece, setAlters(piece, [at(0, 'C'), at(1440, 'G')], 1));
    // the second C is natural again, which the staff then has to say
    expect(marks.signs.map((s) => s.alter)).toEqual([1, 0, 1]);
    marks.signs.forEach((sign, i) => {
      const head = before.notes[[0, 1, 3][i]!]!;
      expect(sign.y).toBeCloseTo(head.y);
      expect(sign.x).toBeLessThan(head.x - head.headRx);
      expect(sign.x).toBeGreaterThan(head.x - 2.5 * before.staffSpace);
    });
    expect(gone).toEqual(NO_MARKS);
  });

  it('ft_1_02g.AC16 one that takes the place of another stands beside it, and the other is told', () => {
    const sharp = { ...piece, notes: piece.notes.map((x) => (x.step === 'E' ? { ...x, alter: 1 as const, finger: 2 as const, dynamic: 'p' as const } : x)) };
    const flat = same(sharp, setAlters(sharp, [at(960, 'E')], -1));
    expect([flat.gone.signs.map((s) => s.alter), flat.marks.signs.map((s) => s.alter)]).toEqual([[1], [-1]]);
    expect(flat.marks.signs[0]!.x).toBeLessThan(flat.gone.signs[0]!.x - flat.before.staffSpace / 2);
    const finger = same(sharp, setFingers(sharp, [at(960, 'E')], 4));
    expect([finger.gone.fingers.map((f) => f.finger), finger.marks.fingers.map((f) => f.finger)]).toEqual([[2], [4]]);
    expect(finger.marks.fingers[0]!.x).toBeGreaterThan(finger.gone.fingers[0]!.x);
    const loud = noteMarks(layoutOf(sharp), layoutOf(made(setDynamic(sharp, at(960, 'E'), 'f'))));
    expect([loud.gone.dynamics.map((d) => d.text), loud.added.dynamics.map((d) => d.text)]).toEqual([['p'], ['f']]);
    expect(loud.added.dynamics[0]!.y).toBeGreaterThan(loud.gone.dynamics[0]!.y);
    // taken away: only what goes
    const off = noteMarks(layoutOf(sharp), layoutOf(made(setDynamic(sharp, at(960, 'E'), undefined))));
    expect([off.gone.dynamics.map((d) => d.text), off.added]).toEqual([['p'], NO_MARKS]);
  });

  it('ft_1_02g.AC16 the marks that only make room for it are no change', () => {
    const slur = { hand: 'RH' as const, from: { bar: 0, start: 480 }, to: { bar: 0, start: 1440 } };
    const full: EditorPiece = { ...piece, notes: piece.notes.map((x, i) => (i === 3 ? { ...x, marks: ['staccato' as const], ornament: 'trill' as const } : x)), slurs: [slur], octaves: [{ ...slur, kind: '8va' }], wedges: [{ ...slur, from: { bar: 0, start: 0 }, kind: 'crescendo' }] };
    const { marks, gone } = same(full, setAlters(full, [at(0, 'C')], 1));
    expect([marks, gone]).toEqual([{ ...NO_MARKS, signs: marks.signs }, NO_MARKS]);
    // the C under the 8va is printed on another line, so it needs no natural
    expect(marks.signs.map((s) => s.alter)).toEqual([1]);
    const loud = noteMarks(layoutOf(full), layoutOf(made(setDynamic(full, at(0, 'C'), 'f'))));
    expect(loud.added).toEqual({ ...NO_MARKS, dynamics: [expect.objectContaining({ text: 'f' })] });
  });

  it('ft_1_02g.AC16 in a chord a new sign stands left of the signs there are, also where the keys change places', () => {
    const chord: EditorPiece = { ...piece, notes: [n(0, 0, 'C'), { ...n(0, 0, 'E'), alter: 1 }, n(0, 0, 'G')] };
    const one = same(chord, setAlters(chord, [at(0, 'G')], 1));
    const there = one.before.notes.find((x) => x.accidental)!.accidental!;
    expect(one.marks.signs).toHaveLength(1);
    expect(one.marks.signs[0]!.x).toBeLessThan(there.x - one.before.staffSpace * 0.8);
    const second: EditorPiece = { ...piece, notes: [{ ...n(0, 0, 'E'), alter: 1 }, { ...n(0, 0, 'F'), alter: 1 }] };
    const swapped = same(second, setAlters(second, [at(0, 'F')], -1));
    expect([swapped.gone.signs.map((s) => s.alter), swapped.marks.signs.map((s) => s.alter)]).toEqual([[1], [-1]]);
  });

  it('ft_1_02g.AC16 what is there already shows nothing', () => {
    const { marks, gone } = same(piece, setAlters(piece, piece.notes, 0));
    expect([marks, gone]).toEqual([NO_MARKS, NO_MARKS]);
  });

  it('core_09.AC119 a new word is shown alone over the staff as it stands, also when it moves its neighbour, and one taken away as it stands now', () => {
    const drawn = (p: EditorPiece) => ({ chart: toChart(p, { id: 'own-test' }), layout: layoutOf(p) });
    const one: EditorPiece = { ...piece, notes: [n(0, 0, 'C'), { ...n(0, 480, 'D'), word: 'espressivo' }] };
    const two: EditorPiece = { ...one, notes: one.notes.map((x, i) => (i === 0 ? { ...x, word: 'ritenuto' } : x)) };
    const [bare, was, after] = [drawn({ ...one, notes: [n(0, 0, 'C'), n(0, 480, 'D')] }), drawn(one), drawn(two)];
    expect(after.layout.words!.find((w) => w.text === 'espressivo')!.x).not.toBe(was.layout.words![0]!.x);
    expect(addedWords(was, after).map((w) => w.text)).toEqual(['ritenuto']);
    expect(addedWords(after, was)).toEqual([]);
    expect(addedWords(bare, was, was.layout)).toEqual(was.layout.words);
    // the staff moves down for its first row of words; the preview stands over the staff where it is
    const [word] = addedWords(bare, was);
    expect(word!.y - bare.layout.systems[0]!.topLineY).toBeCloseTo(was.layout.words![0]!.y - was.layout.systems[0]!.topLineY);
  });
});
