/**
 * Bar-level editing of the piece editor: select bars, copy them, cut them, paste or insert them, repeat them and
 * move their notes. Pure, like model.ts: every edit returns a new piece or a reason it was refused, and one call is one
 * undo step for the screen. A bar is the smallest unit; both hands go together unless the selection names one (`BarSelection`):
 * then only that hand's notes, rests and lines change, and no bar line moves.
 *
 * Insert never wastes space: empty bars at the end of the piece are used up first, so a piece only grows when its real
 * content needs the room (`insertBars`). A cut takes its bars out, so the later bars move back.
 */
import { keyAtBar, keyChanges, keysPerBar, meterAtBar, meterChanges, metersPerBar, withKeysPerBar, withMetersPerBar, type EditorKey } from './changes';
import { BARS_MIN, MAX_BARS, handsOf, keepInBars, movedLines, wholeFirstBar, placedRests, refOf, settleSlurs, withRests, withSlurs } from './model';
import type { Edit, EditorHand, EditorNote, EditorOctave, EditorPiece, EditorSlur, EditorWedge, NoteRef, PlacedRest, Refusal, SlurOnset } from './model';
import { clefsAtEnd, clefsAtStart, clefsPerBar, handsClefs, withClefsPerBar, type BarClefs } from './handClefs';
import { fittedLines, lineBetween, lineSpan, shiftedLines, withOctaves, withWedges, type HandLine } from './handLines';
import { moveNotes } from './noteEdits';
import { octavesOf } from './octaves';
import { lastBarOf, repeatsReplaced, repeatsWithBars, repeatsWithoutBars } from './repeats';
import { lastRoadBar, roadReplaced, roadWithBars, roadWithoutBars, withRoad } from './road';
import { pasteWedge, wedgesOf } from './wedges';
import { fittedSlurs, slurProblem } from './slurRules';

/** Bars `from` to `to`, both included, counted from 0. */
export interface BarRange {
  from: number;
  to: number;
}

/** Selected bars, in every hand or only in `hands` (absent: every hand). The one value that copy, cut, clear and move read. */
export interface BarSelection extends BarRange {
  hands?: readonly EditorHand[];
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
  /** Set when only this hand of a two-hand piece was copied: `pasteHand` writes it over one hand's bars. */
  hand?: EditorHand;
  bars: number;
  notes: EditorNote[];
  rests: PlacedRest[];
  /** The slurs copied whole (both ends in the bars), with their bar numbers counted from the first copied bar (core_09.AC30). */
  slurs?: EditorSlur[];
  /** The octave lines over the copied notes, cut to the bars (core_09.AC110). */
  octaves?: EditorOctave[];
  /** The wedges over the copied notes, cut to the bars (core_09.AC111). */
  wedges?: EditorWedge[];
  /** The clefs of each copied bar (core_09.AC114; empty bars put in have none): bars keep their clefs where they are pasted. */
  clefs?: BarClefs[];
}

const refuse = (reason: Refusal): Edit => ({ ok: false, reason });

/** Whether the range names bars of the piece, from before to after. */
export function isValidRange(piece: Pick<EditorPiece, 'bars'>, range: BarRange): boolean {
  return Number.isInteger(range.from) && Number.isInteger(range.to) && range.from >= 0 && range.from <= range.to && range.to < piece.bars;
}

const inRange = (bar: number, range: BarRange) => bar >= range.from && bar <= range.to;

/** The one hand of a two-hand piece the selection holds, or null when it holds every hand of the piece. */
export function oneHandOf(piece: Pick<EditorPiece, 'hands'>, selection: BarSelection): EditorHand | null {
  const all = handsOf(piece), held = all.filter((hand) => !selection.hands || selection.hands.includes(hand));
  return held.length === 1 && all.length > 1 ? held[0]! : null;
}

/** The notes in the selection, only those of the letter `step` when it is given: the notes an edit of chosen notes takes. */
export function notesIn(piece: EditorPiece, selection: BarSelection, step?: EditorNote['step']): NoteRef[] {
  return piece.notes
    .filter((n) => inRange(n.bar, selection) && (!selection.hands || selection.hands.includes(n.hand)) && (step === undefined || n.step === step))
    .map(refOf);
}

/** The piece with the notes, rests and lines of one hand only. */
function onlyHand(piece: EditorPiece, hand: EditorHand): EditorPiece {
  const of = <T extends { hand: EditorHand }>(all: readonly T[] | undefined) => (all ?? []).filter((e) => e.hand === hand);
  return withWedges(withOctaves(withSlurs(withRests({ ...piece, notes: of(piece.notes) }, of(piece.rests)), of(piece.slurs)), of(piece.octaves)), of(piece.wedges));
}

/**
 * The bars of the range, with their notes and rests moved to start at bar 0. The piece is not changed. A slur is copied
 * only when both its ends are in the range: a slur that reaches out of the bars stays behind (core_09.AC30).
 */
export function copyBars(whole: EditorPiece, range: BarSelection): Clip {
  const hand = oneHandOf(whole, range), piece = hand ? onlyHand(whole, hand) : whole;
  const slurs = (piece.slurs ?? [])
    .filter((s) => inRange(s.from.bar, range) && inRange(s.to.bar, range))
    .map((s) => ({ hand: s.hand, from: { bar: s.from.bar - range.from, start: s.from.start }, to: { bar: s.to.bar - range.from, start: s.to.start } }));
  const inside = { ...piece, notes: piece.notes.filter((n) => inRange(n.bar, range)) };
  const cut = <K extends string>(lines: readonly HandLine<K>[]) => shiftedLines(fittedLines(inside, lines), (bar) => bar - range.from);
  const octaves = cut(octavesOf(piece)), wedges = cut(wedgesOf(piece));
  const first = meterAtBar(piece, range.from);
  return {
    ...withMetersPerBar(first, metersPerBar(piece).slice(range.from, range.to + 1)),
    hands: hand ? [hand] : handsOf(piece),
    ...(hand ? { hand } : {}),
    bars: range.to - range.from + 1,
    notes: piece.notes.filter((n) => inRange(n.bar, range)).map((n) => ({ ...n, bar: n.bar - range.from })),
    rests: placedRests(piece).filter((r) => inRange(r.bar, range)).map((r) => ({ ...r, bar: r.bar - range.from })),
    ...(slurs.length > 0 ? { slurs } : {}),
    ...(octaves.length > 0 ? { octaves } : {}),
    ...(wedges.length > 0 ? { wedges } : {}),
    clefs: clefsPerBar(piece).slice(range.from, range.to + 1),
  };
}

/**
 * Cut: the range is copied, then taken out, so the later bars move back and the piece gets shorter, never below
 * BARS_MIN bars. The clip is what a paste brings back. One hand cut leaves its bars empty: the other hand still needs them.
 */
export function cutBars(piece: EditorPiece, range: BarSelection): { clip: Clip; piece: EditorPiece } {
  if (oneHandOf(piece, range)) return { clip: copyBars(piece, range), piece: clearBars(piece, range) };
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
  const repeats = piece.repeats ? { repeats: repeatsWithoutBars(piece.repeats, range.from, range.to) } : {};
  // with no music left there is nothing to go back to
  const road = piece.road && notes.length + rests.length > 0 ? roadWithoutBars(piece.road, range.from, range.to) : undefined;
  // a cut last bar makes another bar the short one (core_09.AC30)
  // the later bars keep their key, their time and their clefs, whatever bar they move to (core_09.AC107, AC108, AC114)
  const timed = withClefsPerBar(withMetersPerBar(withKeysPerBar(withRoad({ ...moved, ...repeats }, road), out(keysPerBar(piece))), out(metersPerBar(piece))), out(clefsPerBar(piece)));
  return keepInBars(withSlurs(withRests(timed, rests.map((r) => ({ ...r, bar: shift(r.bar) }))), slurs));
}

/**
 * The range empties: its notes and rests go, and the bars stay; with `hands`, only those hands' notes and rests. Slurs shrink
 * or go with their notes (core_09.AC30).
 */
export function clearBars(piece: EditorPiece, range: BarSelection, hands: readonly EditorHand[] = range.hands ?? ['RH', 'LH']): EditorPiece {
  const goes = (e: { hand: EditorHand; bar: number }) => inRange(e.bar, range) && hands.includes(e.hand);
  return settleSlurs(withRests({ ...piece, notes: piece.notes.filter((n) => !goes(n)) }, placedRests(piece).filter((r) => !goes(r))));
}

/** The last bar with a note or a placed rest, or -1 for an empty piece. */
function lastContentBar(notes: EditorNote[], rests: PlacedRest[]): number {
  return Math.max(-1, ...notes.map((n) => n.bar), ...rests.map((r) => r.bar));
}

/** The clip's slurs, octave lines and wedges over its notes, which stand from bar `at` on, each only where it fits. */
export function withClipLines(piece: EditorPiece, clip: Pick<Clip, 'slurs' | 'octaves' | 'wedges'>, at: number): EditorPiece {
  let next = piece;
  for (const s of clip.slurs ?? []) {
    const slur: EditorSlur = { hand: s.hand, from: { bar: at + s.from.bar, start: s.from.start }, to: { bar: at + s.to.bar, start: s.to.start } };
    if (!slurProblem(next, slur)) next = withSlurs(next, [...(next.slurs ?? []), slur]);
  }
  // a copied line stands where no line of its hand does: under one that does, the pasted notes still sound as copied (core_09.AC110)
  for (const o of clip.octaves ?? []) {
    const line = shiftedLines([o], (bar) => at + bar)[0]!;
    if (!lineBetween(next, next.octaves ?? [], o.hand, ...lineSpan(next, line))) next = withOctaves(next, [...(next.octaves ?? []), line]);
  }
  for (const w of shiftedLines(clip.wedges ?? [], (bar) => at + bar)) next = pasteWedge(next, w);
  return next;
}

/**
 * Inserts the clip `times` times in a row before bar `at` (at the piece's end when `at` is its bar count). Bars after it
 * move forward. The piece gets as long as its content needs, but never shorter than it was: empty bars at the end are
 * used up before the piece grows. The bars that go in keep the time they were copied in (core_09.AC108) and are in the key of
 * the bar before them (core_09.AC107) or in `keys`, one a bar; so with the clefs, where the clip brings none (core_09.AC114).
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
  const repeats = piece.repeats ? { repeats: repeatsWithBars(piece.repeats, at, count) } : {}, road = piece.road ? { road: roadWithBars(piece.road, at, count) } : {};
  const lastRepeatBar = Math.max(-1, ...(repeats.repeats ?? []).map(lastBarOf));
  const lastChange = Math.max(-1, ...[...keyChanges(piece), ...meterChanges(piece), ...(piece.clefs ?? [])].map((c) => shift(c.bar)));
  const bars = Math.max(piece.bars, lastContentBar(notes, rests) + 1, lastRepeatBar + 1, lastRoadBar(road.road ?? {}) + 1, lastChange + 1);
  if (bars > MAX_BARS) return refuse('bars-full');
  // the piece's slurs move with their notes; a copied slur is pasted only where it fits (no shared time, no repeat sign), so
  // a paste never breaks a slur that was there, and the notes are always pasted (core_09.AC30)
  const shiftOnset = (o: SlurOnset): SlurOnset => ({ bar: shift(o.bar), start: o.start });
  const put = <T>(perBar: T[], into: readonly T[]) => [...perBar.slice(0, at), ...into, ...perBar.slice(at)].slice(0, bars);
  const inKeys = keys ?? Array.from({ length: count }, () => keyAtBar(piece, Math.max(0, at - 1)));
  const timed = withMetersPerBar(withKeysPerBar({ ...piece, bars, notes, ...repeats, ...road }, put(keysPerBar(piece), inKeys)), put(metersPerBar(piece), copies.flatMap(() => metersPerBar(clip))));
  const perBar = clefsPerBar(piece);
  const around = at === 0 ? clefsAtStart(perBar[0]!) : clefsAtEnd(perBar[at - 1]!);
  // a hand the clip has no bars of goes on in its own clef
  const inClefs = copies.flatMap(() => Array.from({ length: clip.bars }, (_, i) => (clip.clefs ? handsClefs(around, clip.clefs[i]!, clip.hands) : around)));
  let next = withClefsPerBar(movedLines(withRests(timed, rests), shiftOnset), put(perBar, inClefs));
  for (const offset of copies) next = withClipLines(next, clip, at + offset);
  // bars put in after the short last bar make another bar the short one (core_09.AC30)
  return { ok: true, piece: keepInBars(next) };
}

/**
 * Pasted over: the range's bars are replaced by the clip (removed, then inserted at the range's start). The piece keeps
 * its length, so pasting over empty bars does not make it shorter.
 */
export function replaceBars(piece: EditorPiece, range: BarRange, clip: Clip): Edit {
  // the pasted bars are in the key of the bars they replace (core_09.AC107), and in their clefs when they bring none (core_09.AC114)
  const keys = Array.from({ length: clip.bars }, (_, i) => keyAtBar(piece, Math.min(range.to, range.from + i)));
  const own = clefsPerBar(piece);
  const clefs = Array.from({ length: clip.bars }, (_, i) => {
    const here = own[Math.min(range.to, range.from + i)]!;
    return clip.clefs ? handsClefs(here, clip.clefs[i]!, clip.hands) : here;
  });
  const road = piece.road && roadReplaced(piece.road, range.from, range.to, clip.bars);
  if (road && lastRoadBar(road) >= MAX_BARS) return refuse('bars-full');
  const inserted = insertBars(removeBars(piece, range), range.from, clip, 1, keys);
  if (!inserted.ok) return inserted;
  // a repeat round the bars, or the ending they are in, gets as much longer or shorter; as many in as out, and none changes
  const out = { ...inserted.piece, bars: Math.max(inserted.piece.bars, piece.bars, lastRoadBar(road ?? {}) + 1), ...(piece.repeats ? { repeats: repeatsReplaced(piece.repeats, range.from, range.to, clip.bars) } : {}), ...(road ? { road } : {}) };
  // empty bars given back at the end keep their key, their time and their clefs too
  const put = <T>(perBar: T[], into: readonly T[]) => [...perBar.slice(0, range.from), ...into, ...perBar.slice(range.to + 1)].slice(0, out.bars);
  return { ok: true, piece: keepInBars(withClefsPerBar(withMetersPerBar(withKeysPerBar(out, put(keysPerBar(piece), keys)), put(metersPerBar(piece), metersPerBar(clip))), put(clefsPerBar(piece), clefs))) };
}

/** The notes of the selection one staff step or one octave up or down (`moveNotes`); bars with no note stay as they are. */
export function moveBars(piece: EditorPiece, range: BarSelection, direction: 1 | -1, unit: 'step' | 'octave'): Edit {
  const notes = notesIn(piece, range);
  if (notes.length === 0) return { ok: true, piece };
  const moved = moveNotes(piece, notes, direction, unit);
  return moved.ok ? { ok: true, piece: moved.piece } : refuse(moved.reason);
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
    // more copies over the bars picked are in the same ending as the first
    if (i > 0 && piece.repeats && selection && !fresh) made = { ...made, repeats: repeatsReplaced(piece.repeats, selection.from, selection.to, span.to - span.from + 1) };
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
