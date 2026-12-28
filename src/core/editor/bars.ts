/**
 * Bar-level editing of the piece editor: select bars, copy them, cut them, paste or insert them, repeat them and
 * move their notes. Pure, like model.ts: every edit returns a new piece or a reason it was refused, and one call is one
 * undo step for the screen. A bar is the smallest unit; both hands move together.
 *
 * Insert never wastes space: empty bars at the end of the piece are used up first, so a piece only grows when its real
 * content needs the room (`insertBars`). A cut takes its bars out, so the later bars move back.
 */
import { keyAtBar, keyChanges, keysPerBar, meterAtBar, meterChanges, metersPerBar, withKeysPerBar, withMetersPerBar, type EditorKey } from './changes';
import { BARS_MIN, KEY_HIGH, KEY_LOW, MAX_BARS, gracesOf, handsOf, mapGraces, keepInBars, movedLines, keyAlterOf, wholeFirstBar, placedRests, settleSlurs, soundingMidi, stepped, withRests, withSlurs } from './model';
import type { Edit, EditorHand, EditorNote, EditorOctave, EditorPiece, EditorSlur, EditorWedge, PlacedRest, Refusal, SlurOnset } from './model';
import { clefsAtEnd, clefsAtStart, clefsPerBar, withClefsPerBar, type BarClefs } from './handClefs';
import { fittedLines, lineBetween, lineSpan, shiftedLines, withOctaves, withWedges, type HandLine } from './handLines';
import { octavesOf } from './octaves';
import { pasteWedge, wedgesOf } from './wedges';
import { fittedSlurs, slurProblem } from './slurRules';

/** Bars `from` to `to`, both included, counted from 0. */
export interface BarRange {
  from: number;
  to: number;
}

/**
 * Copied bars: their notes and placed rests, with bar numbers counted from the first copied bar (0). Nothing else of the
 * piece but the time each bar is in goes with it, so a clip can be pasted anywhere, in this piece or another one.
 */
export interface Clip {
  beats: EditorPiece['beats'];
  /** The meter's note when not the quarter (core_09.AC77). */
  unit?: EditorPiece['unit'];
  /** The changes of time inside the copied bars, counted from the first (core_09.AC108): bars keep their time where they are pasted. */
  meters?: EditorPiece['meters'];
  hands: EditorHand[];
  bars: number;
  notes: EditorNote[];
  rests: PlacedRest[];
  /** The slurs copied whole (both ends in the bars), with their bar numbers counted from the first copied bar (core_09.AC30). */
  slurs?: EditorSlur[];
  /** The octave lines over the copied notes, cut to the bars (core_09.AC110). */
  octaves?: EditorOctave[];
  /** The wedges over the copied notes, cut to the bars (core_09.AC111). */
  wedges?: EditorWedge[];
  /** The clefs of each copied bar, from a piece that changes them (core_09.AC113): bars keep their clefs where they are pasted. */
  clefs?: BarClefs[];
}

const refuse = (reason: Refusal): Edit => ({ ok: false, reason });

/** Whether the range names bars of the piece, from before to after. */
export function isValidRange(piece: Pick<EditorPiece, 'bars'>, range: BarRange): boolean {
  return Number.isInteger(range.from) && Number.isInteger(range.to) && range.from >= 0 && range.from <= range.to && range.to < piece.bars;
}

const inRange = (bar: number, range: BarRange) => bar >= range.from && bar <= range.to;

/**
 * The bars of the range, with their notes and rests moved to start at bar 0. The piece is not changed. A slur is copied
 * only when both its ends are in the range: a slur that reaches out of the bars stays behind (core_09.AC30).
 */
export function copyBars(piece: EditorPiece, range: BarRange): Clip {
  const slurs = (piece.slurs ?? [])
    .filter((s) => inRange(s.from.bar, range) && inRange(s.to.bar, range))
    .map((s) => ({ hand: s.hand, from: { bar: s.from.bar - range.from, start: s.from.start }, to: { bar: s.to.bar - range.from, start: s.to.start } }));
  const inside = { ...piece, notes: piece.notes.filter((n) => inRange(n.bar, range)) };
  const cut = <K extends string>(lines: readonly HandLine<K>[]) => shiftedLines(fittedLines(inside, lines), (bar) => bar - range.from);
  const octaves = cut(octavesOf(piece)), wedges = cut(wedgesOf(piece));
  const first = meterAtBar(piece, range.from);
  return {
    ...withMetersPerBar(first, metersPerBar(piece).slice(range.from, range.to + 1)),
    hands: handsOf(piece),
    bars: range.to - range.from + 1,
    notes: piece.notes.filter((n) => inRange(n.bar, range)).map((n) => ({ ...n, bar: n.bar - range.from })),
    rests: placedRests(piece).filter((r) => inRange(r.bar, range)).map((r) => ({ ...r, bar: r.bar - range.from })),
    ...(slurs.length > 0 ? { slurs } : {}),
    ...(octaves.length > 0 ? { octaves } : {}),
    ...(wedges.length > 0 ? { wedges } : {}),
    ...(piece.clefs ? { clefs: clefsPerBar(piece).slice(range.from, range.to + 1) } : {}),
  };
}

/**
 * Cut: the range is copied, then taken out, so the later bars move back and the piece gets shorter, never below
 * BARS_MIN bars. The clip is what a paste brings back.
 */
export function cutBars(piece: EditorPiece, range: BarRange): { clip: Clip; piece: EditorPiece } {
  return { clip: copyBars(piece, range), piece: removeBars(piece, range) };
}

/**
 * The bars after `range` move back by its length; the range's own notes and rests go, and so does a repeat that starts or
 * ends in it. Used by cut and paste over. A slur that
 * held a note of the range shrinks to the notes that stay, as `fittedSlurs` says, before the bars move (core_09.AC30).
 */
function removeBars(whole: EditorPiece, range: BarRange): EditorPiece {
  // a cut pick-up leaves a piece without one (core_09.AC30)
  const piece = range.from === 0 ? wholeFirstBar(whole) : whole;
  const count = range.to - range.from + 1;
  const shift = (bar: number) => (bar > range.to ? bar - count : bar);
  const notes = piece.notes.filter((n) => !inRange(n.bar, range));
  const rests = placedRests(piece).filter((r) => !inRange(r.bar, range));
  const slurs = fittedSlurs({ ...piece, notes }).map((s) => ({ hand: s.hand, from: { bar: shift(s.from.bar), start: s.from.start }, to: { bar: shift(s.to.bar), start: s.to.start } }));
  const kept = <K extends string>(lines: readonly HandLine<K>[] | undefined) => shiftedLines(fittedLines({ ...piece, notes }, lines), shift);
  const moved = { ...withWedges(withOctaves(piece, kept(piece.octaves)), kept(piece.wedges)), bars: Math.max(BARS_MIN, piece.bars - count), notes: notes.map((n) => ({ ...n, bar: shift(n.bar) })) };
  const out = <T>(perBar: T[]) => perBar.filter((_, bar) => !inRange(bar, range));
  const repeats = movedRepeats(piece, shift, (r) => !inRange(r.startBar, range) && !inRange(r.endBar, range));
  // a cut last bar makes another bar the short one (core_09.AC30)
  // the later bars keep their key, their time and their clefs, whatever bar they move to (core_09.AC107, AC108, AC113)
  const timed = withClefsPerBar(withMetersPerBar(withKeysPerBar({ ...moved, ...repeats }, out(keysPerBar(piece))), out(metersPerBar(piece))), out(clefsPerBar(piece)));
  return keepInBars(withSlurs(withRests(timed, rests.map((r) => ({ ...r, bar: shift(r.bar) }))), slurs));
}

/**
 * The range empties: its notes and rests go, and the bars stay; with `hands`, only those hands' notes and rests. Slurs shrink
 * or go with their notes (core_09.AC30).
 */
export function clearBars(piece: EditorPiece, range: BarRange, hands: readonly EditorHand[] = ['RH', 'LH']): EditorPiece {
  const goes = (e: { hand: EditorHand; bar: number }) => inRange(e.bar, range) && hands.includes(e.hand);
  return settleSlurs(withRests({ ...piece, notes: piece.notes.filter((n) => !goes(n)) }, placedRests(piece).filter((r) => !goes(r))));
}

/** The piece's repeat signs moved by `shift` (a repeat around an insert gets longer), without the ones `keep` drops; none stays none. */
function movedRepeats(piece: EditorPiece, shift: (bar: number) => number, keep: (r: { startBar: number; endBar: number }) => boolean = () => true): Pick<EditorPiece, 'repeats'> {
  if (!piece.repeats) return {};
  return { repeats: piece.repeats.filter(keep).map((r) => ({ startBar: shift(r.startBar), endBar: shift(r.endBar) })) };
}

/** The last bar with a note or a placed rest, or -1 for an empty piece. */
function lastContentBar(notes: EditorNote[], rests: PlacedRest[]): number {
  return Math.max(-1, ...notes.map((n) => n.bar), ...rests.map((r) => r.bar));
}

/**
 * Inserts the clip `times` times in a row before bar `at` (at the piece's end when `at` is its bar count). Bars after it
 * move forward. The piece gets as long as its content needs, but never shorter than it was: empty bars at the end are
 * used up before the piece grows. The bars that go in keep the time they were copied in (core_09.AC108) and are in the key of
 * the bar before them (core_09.AC107) or in `keys`, one a bar; so with the clefs, where the clip brings none (core_09.AC113).
 * The bars after them keep their own.
 */
export function insertBars(before: EditorPiece, at: number, clip: Clip, times = 1, keys?: readonly EditorKey[]): Edit {
  // bars put in before a pick-up make it a whole bar (core_09.AC30)
  const piece = at === 0 ? wholeFirstBar(before) : before;
  const hands = handsOf(piece);
  if (clip.notes.some((n) => !hands.includes(n.hand)) || clip.rests.some((r) => !hands.includes(r.hand))) return refuse('hand');
  if (!Number.isInteger(at) || at < 0 || at > piece.bars) return refuse('bar');
  const count = clip.bars * times;
  const shift = (bar: number) => (bar >= at ? bar + count : bar);
  const copies = Array.from({ length: times }, (_, t) => t * clip.bars);
  const notes = [
    ...piece.notes.map((n) => ({ ...n, bar: shift(n.bar) })),
    ...copies.flatMap((offset) => clip.notes.map((n) => ({ ...n, bar: at + offset + n.bar }))),
  ];
  const rests = [
    ...placedRests(piece).map((r) => ({ ...r, bar: shift(r.bar) })),
    ...copies.flatMap((offset) => clip.rests.map((r) => ({ ...r, bar: at + offset + r.bar }))),
  ];
  // a moved repeat keeps its bars: the piece grows for it like for a note
  const repeats = movedRepeats(piece, shift);
  const lastRepeatBar = Math.max(-1, ...(repeats.repeats ?? []).map((r) => r.endBar));
  const lastChange = Math.max(-1, ...[...keyChanges(piece), ...meterChanges(piece), ...(piece.clefs ?? [])].map((c) => shift(c.bar)));
  const bars = Math.max(piece.bars, lastContentBar(notes, rests) + 1, lastRepeatBar + 1, lastChange + 1);
  if (bars > MAX_BARS) return refuse('bars-full');
  // the piece's slurs move with their notes; a copied slur is pasted only where it fits (no shared time, no repeat sign), so
  // a paste never breaks a slur that was there, and the notes are always pasted (core_09.AC30)
  const shiftOnset = (o: SlurOnset): SlurOnset => ({ bar: shift(o.bar), start: o.start });
  const put = <T>(perBar: T[], into: readonly T[]) => [...perBar.slice(0, at), ...into, ...perBar.slice(at)].slice(0, bars);
  const inKeys = keys ?? Array.from({ length: count }, () => keyAtBar(piece, Math.max(0, at - 1)));
  const timed = withMetersPerBar(withKeysPerBar({ ...piece, bars, notes, ...repeats }, put(keysPerBar(piece), inKeys)), put(metersPerBar(piece), copies.flatMap(() => metersPerBar(clip))));
  const perBar = clefsPerBar(piece);
  const inClefs = clip.clefs ? copies.flatMap(() => clip.clefs!) : Array.from({ length: count }, () => (at === 0 ? clefsAtStart(perBar[0]!) : clefsAtEnd(perBar[at - 1]!)));
  let next = withClefsPerBar(movedLines(withRests(timed, rests), shiftOnset), put(perBar, inClefs));
  for (const offset of copies) {
    for (const s of clip.slurs ?? []) {
      const slur: EditorSlur = { hand: s.hand, from: { bar: at + offset + s.from.bar, start: s.from.start }, to: { bar: at + offset + s.to.bar, start: s.to.start } };
      if (!slurProblem(next, slur)) next = withSlurs(next, [...(next.slurs ?? []), slur]);
    }
    // a copied line stands where no line of its hand does: under one that does, the pasted notes still sound as copied (core_09.AC110)
    for (const o of clip.octaves ?? []) {
      const line = shiftedLines([o], (bar) => at + offset + bar)[0]!;
      if (!lineBetween(next, next.octaves ?? [], o.hand, ...lineSpan(next, line))) next = withOctaves(next, [...(next.octaves ?? []), line]);
    }
    for (const w of shiftedLines(clip.wedges ?? [], (bar) => at + offset + bar)) next = pasteWedge(next, w);
  }
  // bars put in after the short last bar make another bar the short one (core_09.AC30)
  return { ok: true, piece: keepInBars(next) };
}

/**
 * Pasted over: the range's bars are replaced by the clip (removed, then inserted at the range's start). The piece keeps
 * its length, so pasting over empty bars does not make it shorter.
 */
export function replaceBars(piece: EditorPiece, range: BarRange, clip: Clip): Edit {
  // the pasted bars are in the key of the bars they replace (core_09.AC107), and in their clefs when they bring none (core_09.AC113)
  const keys = Array.from({ length: clip.bars }, (_, i) => keyAtBar(piece, Math.min(range.to, range.from + i)));
  const clefs = clip.clefs ?? Array.from({ length: clip.bars }, (_, i) => clefsPerBar(piece)[Math.min(range.to, range.from + i)]!);
  const inserted = insertBars(removeBars(piece, range), range.from, clip, 1, keys);
  if (!inserted.ok) return inserted;
  // the same number of bars in as out: no bar moves, so the repeat signs stay where they were
  const same = clip.bars === range.to - range.from + 1 && piece.repeats ? { repeats: piece.repeats } : {};
  const out = { ...inserted.piece, bars: Math.max(inserted.piece.bars, piece.bars), ...same };
  // empty bars given back at the end keep their key, their time and their clefs too
  const put = <T>(perBar: T[], into: readonly T[]) => [...perBar.slice(0, range.from), ...into, ...perBar.slice(range.to + 1)].slice(0, out.bars);
  return { ok: true, piece: keepInBars(withClefsPerBar(withMetersPerBar(withKeysPerBar(out, put(keysPerBar(piece), keys)), put(metersPerBar(piece), metersPerBar(clip))), put(clefsPerBar(piece), clefs))) };
}

/**
 * One staff step (`unit` "step", as the wheel and the arrows do, with the key's spelling) or one octave, up or down, for
 * every note of the range. All or nothing: a note that would leave the keyboard refuses the whole move, so the selection
 * keeps its shape. A note's pre-note moves with it by the same unit, and refuses the move the same way (core_09.AC35).
 */
export function moveBars(piece: EditorPiece, range: BarRange, direction: 1 | -1, unit: 'step' | 'octave'): Edit {
  const moved: EditorNote[] = [];
  for (const note of piece.notes) {
    if (!inRange(note.bar, range)) {
      moved.push(note);
      continue;
    }
    const shifted = <P extends Pick<EditorNote, 'step' | 'octave' | 'alter'>>(p: P): P => {
      const to = unit === 'step' ? stepped(p, direction) : { step: p.step, octave: p.octave + direction };
      return { ...p, ...to, alter: unit === 'step' ? keyAlterOf(piece, to.step, note.bar) : p.alter };
    };
    // the pre-notes move with their note by the same unit, so the ornament keeps its shape (core_09.AC35)
    const candidate = mapGraces(shifted(note), shifted);
    const heads = [...gracesOf(candidate), candidate], keys = heads.map(soundingMidi);
    if (heads.some((h) => h.octave < -1 || h.octave > 9) || keys.some((k) => k < KEY_LOW || k > KEY_HIGH)) return refuse('range');
    // a step move gives each the key's alter, so a pre-note can land on the key of the one after it
    if (keys.some((k, i) => k === keys[i + 1])) return refuse('grace-pitch');
    moved.push(candidate);
  }
  const seen = new Set<string>();
  for (const n of moved) {
    const key = `${n.hand}|${n.bar}|${n.start}|${n.step}|${n.octave}`;
    if (seen.has(key)) return refuse('duplicate');
    seen.add(key);
  }
  return { ok: true, piece: { ...piece, notes: moved } };
}

/**
 * Where a paste goes. After a fresh copy or paste, with the selection still on those bars, the clip is inserted
 * right after the selection, so repeated pastes build a piece up. With another selection the selected bars are replaced.
 * With none, the clip goes before the last clicked bar, or at the end when nothing was clicked. `range` is the pasted
 * bars, which become the selection.
 */
export function pasteAt(
  piece: EditorPiece,
  selection: BarRange | null,
  fresh: boolean,
  lastClicked: number | null,
  clip: Clip,
): { edit: Edit; range: BarRange | null } {
  let edit: Edit;
  let from: number;
  if (selection && fresh) {
    from = selection.to + 1;
    edit = insertBars(piece, from, clip, 1);
  } else if (selection) {
    from = selection.from;
    edit = replaceBars(piece, selection, clip);
  } else {
    from = lastClicked ?? piece.bars;
    edit = insertBars(piece, from, clip, 1);
  }
  return { edit, range: edit.ok ? { from, to: from + clip.bars - 1 } : null };
}

/** What an edit did to the bars' places: at bar `at` (from 0) `removed` bars went and `added` came in. */
export interface BarShift {
  at: number;
  removed: number;
  added: number;
}

/** Bar numbers (from 1, in order) after `shift`: the later ones move with their bars, one whose bar went or was pasted over is gone. */
export function shiftedNumbers(numbers: readonly number[], { at, removed, added }: BarShift): number[] {
  return numbers.filter((n) => n <= at || n > at + removed).map((n) => (n <= at ? n : n - removed + added));
}

/**
 * A paste x1, x2 or x4 as one edit (ft_1_02d.AC28): the pastes go one after another, each after the bars the one before put
 * in. `piece` is the piece with them (null when the first is refused), `span` all the bars they took, `last` the bars of the
 * last one, `shift` what became of the bars' places, and `refused` why the pastes stopped early.
 */
export function pasteTimes(
  piece: EditorPiece, selection: BarRange | null, fresh: boolean, lastClicked: number | null, clip: Clip, times: number,
): { piece: EditorPiece | null; span: BarRange | null; last: BarRange | null; shift: BarShift | null; refused: Refusal | null } {
  let made: EditorPiece | null = null;
  let span: BarRange | null = null;
  let last: BarRange | null = null;
  let shift: BarShift | null = null;
  for (let i = 0; i < times; i++) {
    // copied empty bars at the piece's end are bars too: the next copy goes after them
    const base: EditorPiece = made && last ? { ...made, bars: Math.max(made.bars, last.to + 1) } : piece;
    const { edit, range } = pasteAt(base, last ?? selection, last ? true : fresh, lastClicked, clip);
    if (!edit.ok) return { piece: made, span, last, shift, refused: edit.reason };
    made = edit.piece;
    last = range!;
    span = { from: i === 0 || !span ? last.from : span.from, to: last.to };
    shift = { at: span.from, removed: selection && !fresh ? selection.to - selection.from + 1 : 0, added: span.to - span.from + 1 };
  }
  return { piece: made, span, last, shift, refused: null };
}

/** The bars a paste x1, x2 or x4 would take, first to last (d286, ft_1_02d.AC28). Null when the first is refused; a later refusal ends the span where the pastes stop. */
export function pasteSpan(piece: EditorPiece, selection: BarRange | null, fresh: boolean, lastClicked: number | null, clip: Clip, times: number): BarRange | null {
  return pasteTimes(piece, selection, fresh, lastClicked, clip, times).span;
}

/**
 * Empty bars put in before bar `at`: the later bars move forward, using up the empty bars at the
 * end first, so the piece only gets longer when its content needs the room. Refused past MAX_BARS.
 */
export function insertBlankBars(piece: EditorPiece, at: number, count: number): Edit {
  return insertBars(piece, at, { ...meterAtBar(piece, Math.max(0, at - 1)), hands: handsOf(piece), bars: count, notes: [], rests: [] });
}

/**
 * The notes a paste would write over (ft_1_02d.AC37): a paste over a selection that is not the fresh copy replaces its
 * bars, so their notes go; an insert moves bars on and loses none. The screen warns before such a paste.
 */
export function pasteOverwrites(piece: EditorPiece, selection: BarRange | null, fresh: boolean): number {
  if (!selection || fresh) return 0;
  return piece.notes.filter((n) => inRange(n.bar, selection)).length;
}

/** A paste that warned it writes over notes: the piece and bars it was for, and when it was shown. */
export interface PasteWarning extends BarRange {
  piece: EditorPiece;
  atMs: number;
}

/** How long the warning stands before the same paste is taken as a yes, so a habitual double press reads it first. */
export const PASTE_CONFIRM_MS = 400;

/** What a paste does (ft_1_02d.AC37): writes, warns that notes go, or waits because its warning has only just been shown. */
export function pasteStep(warned: PasteWarning | null, piece: EditorPiece, selection: BarRange | null, fresh: boolean, nowMs: number): 'paste' | 'warn' | 'wait' {
  if (!selection || pasteOverwrites(piece, selection, fresh) === 0) return 'paste';
  if (!warned || warned.piece !== piece || warned.from !== selection.from || warned.to !== selection.to) return 'warn';
  return nowMs - warned.atMs < PASTE_CONFIRM_MS ? 'wait' : 'paste';
}

/**
 * The first bar `after` differs from `before` in (its notes, placed rests, slurs, octave lines, wedges or repeats; changes of key, time or clef; with fewer bars the last one
 * left, with more the first new one), or null when only the whole piece changed (title, tempo, key): undo and redo turn
 * to that bar's page (ft_1_02a.AC11).
 */
export function changedBar(before: EditorPiece, after: EditorPiece): number | null {
  const bars = new Set<number>();
  const differ = <T>(a: readonly T[], b: readonly T[], barsOf: (item: T) => number[]) => {
    const key = (item: T) => JSON.stringify(item);
    const inB = new Set(b.map(key));
    const inA = new Set(a.map(key));
    for (const item of a) if (!inB.has(key(item))) barsOf(item).forEach((bar) => bars.add(bar));
    for (const item of b) if (!inA.has(key(item))) barsOf(item).forEach((bar) => bars.add(bar));
  };
  differ(before.notes, after.notes, (n) => [n.bar]);
  differ(before.rests ?? [], after.rests ?? [], (r) => [r.bar]);
  differ(before.slurs ?? [], after.slurs ?? [], (s) => [s.from.bar]);
  differ(before.octaves ?? [], after.octaves ?? [], (o) => [o.from.bar]);
  differ(before.wedges ?? [], after.wedges ?? [], (w) => [w.from.bar]);
  differ(before.repeats ?? [], after.repeats ?? [], (r) => [r.startBar]);
  differ(before.keys ?? [], after.keys ?? [], (k) => [k.bar]);
  differ(before.meters ?? [], after.meters ?? [], (m) => [m.bar]);
  differ(before.clefs ?? [], after.clefs ?? [], (c) => [c.bar]);
  if (before.bars !== after.bars) bars.add(after.bars < before.bars ? after.bars - 1 : before.bars);
  const first = Math.min(...[...bars].map((bar) => Math.min(bar, after.bars - 1)));
  return Number.isFinite(first) ? first : null;
}
