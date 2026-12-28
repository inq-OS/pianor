/**
 * Moving what is picked (ft_1_02g.AC7, AC8): to the other hand, or earlier and later in time, over what is free there. The
 * lines and marks go along as `moveMarks.ts` says; every other note stays as it was. Pure, one call is
 * one undo step.
 */
import { meterAtBar } from './changes';
import { longNotes, partsAt, withoutFinger, writtenAt, type LongNote, type Place } from './longNotes';
import { barLength, barStartTick, LENGTH_TICKS, MAX_BARS, noteProblem, ordered, placedRests, refKey, refOf, settleSlurs, withRests, type EditorNote, type EditorPiece, type NoteRef, type PlacedRest } from './model';
import { movedLines, putLines, settledChords, settledTies, withoutLines, type Move } from './moveMarks';
import type { NotesEdit } from './noteEdits';
import { tieWritten } from './ties';

/** One eighth, the small step of a move in time. */
export const EIGHTH = 240;

/** The beat a bar is felt in: the dotted quarter where eighths are counted in threes, else the meter's own note. */
export function beatTicks(piece: EditorPiece, bar: number): number {
  const unit = meterAtBar(piece, bar).unit ?? 4;
  return unit === 8 ? 3 * EIGHTH : 1920 / unit;
}

/** Every note given in the other hand, at its pitch and time; the finger numbers of the hand it leaves go. */
export function toOtherHand(piece: EditorPiece, refs: readonly NoteRef[]): NotesEdit {
  return moveTo(piece, refs, ({ parts, at, ticks }) => ({ hand: parts[0]!.hand === 'RH' ? 'LH' : 'RH', at, ticks }));
}

/** Every note given `ticks` later (earlier when below 0), over bar lines too; refused before the piece's start. */
export function shiftNotes(piece: EditorPiece, refs: readonly NoteRef[], ticks: number): NotesEdit {
  return moveTo(piece, refs, (n) => ({ hand: n.parts[0]!.hand, at: n.at + ticks, ticks: n.ticks }));
}

/**
 * A beat later or earlier, by the beat of the bar the first note given stands in; earlier from the start of a bar, by the beat
 * of the bar before, so a move over a change of time lands on a beat.
 */
export function shiftBeat(piece: EditorPiece, refs: readonly NoteRef[], direction: 1 | -1): NotesEdit {
  if (refs.length === 0) return { ok: false, reason: 'no-note', at: [] };
  const bar = Math.min(...refs.map((n) => n.bar));
  const back = direction === -1 && bar > 0 && refs.some((n) => n.bar === bar && n.start === 0) ? 1 : 0;
  return shiftNotes(piece, refs, direction * beatTicks(piece, bar - back));
}

/** The placed rests of `before` that a move wrote over: the free time a note now stands in. */
export function restsGone(before: EditorPiece, after: EditorPiece): PlacedRest[] {
  return placedRests(before).filter((r) => !placedRests(after).some((o) => o.hand === r.hand && o.bar === r.bar && o.start === r.start));
}

/**
 * The notes given, each at its new place, with all that is written on and over them. One that comes to lie over a bar line is
 * written as tied notes (`longNotes.ts`), and the piece gets the bars the last of them needs. A placed rest in the way gives
 * way. With `inPlace` only lengths change: a rest in the way refuses the change, as a note does, and every tie stays written,
 * also one that reaches no note now.
 */
export function moveTo(piece: EditorPiece, refs: readonly NoteRef[], place: (note: LongNote) => Place, inPlace = false): NotesEdit {
  const held = new Set(refs.map(refKey));
  const goes = longNotes(piece, held).map((long) => ({ long, to: place(long) }));
  const refsOf = (some: typeof goes) => some.flatMap(({ long }) => long.parts.map(refOf));
  if (goes.length === 0) return { ok: false, reason: 'no-note', at: [] };
  const early = goes.filter(({ to }) => to.at < 0);
  if (early.length > 0) return { ok: false, reason: 'piece-start', at: refsOf(early) };
  let grown = piece;
  const past = () => goes.filter(({ to }) => to.at + to.ticks > barStartTick(grown, grown.bars - 1) + barLength(grown, grown.bars - 1));
  while (past().length > 0) {
    if (grown.bars >= MAX_BARS) return { ok: false, reason: 'bars-full', at: refsOf(past()) };
    grown = { ...grown, bars: grown.bars + 1 };
  }

  const first = new Map<string, EditorNote>(), last = new Map<string, EditorNote>(), tiedOn = new Set<string>();
  // the time of each note that is cut anew
  const split = new Map<EditorNote, string>();
  const written = goes.flatMap(({ long, to }) => {
    const notes = writtenAt(grown, long, to).map((n) => (n.hand === long.parts[0]!.hand ? n : withoutFinger(n)));
    const own = partsAt(grown, long, to) !== null;
    long.parts.forEach((part, i) => {
      first.set(refKey(part), own ? notes[i]! : i === 0 ? notes[0]! : notes.at(-1)!);
      last.set(refKey(part), own ? notes[i]! : notes.at(-1)!);
    });
    for (const n of notes.slice(0, -1)) tiedOn.add(refKey(n));
    if (!own && notes.length > 1) for (const n of notes) split.set(n, `${to.at}+${to.ticks}`);
    return notes;
  });
  const move: Move = { held, first: (n) => first.get(refKey(n))!, last: (n) => last.get(refKey(n))! };
  const lines = movedLines(piece, move), stay = piece.notes.filter((n) => !held.has(refKey(n)));

  // a placed rest is free time: one a note comes to stand in gives way
  const rests = placedRests(piece).filter((r) => inPlace || !written.some((n) => n.hand === r.hand && n.bar === r.bar && n.start < r.start + LENGTH_TICKS[r.length] && r.start < n.start + LENGTH_TICKS[n.length]));
  const bare = rests.length < placedRests(piece).length ? withRests(withoutLines(grown, lines), rests) : withoutLines(grown, lines);
  const refused = problemOf({ ...bare, notes: stay }, goes.length === 1 ? refsOf(goes) : [], written, split);
  if (refused) return refused;

  const now = new Set(written.map(refKey));
  const chords = settledChords(piece, settleSlurs({ ...bare, notes: ordered([...stay, ...written]) }), now, move);
  if ('ok' in chords) return chords;
  const tied = inPlace ? chords : settledTies(piece, chords, move, tiedOn);
  // no tie is written over a repeat sign, so a note cannot lie over one
  const cut = tied.notes.filter((n) => tiedOn.has(refKey(n)) && !tieWritten(tied, n)).map(refKey);
  if (cut.length > 0) return { ok: false, reason: 'bar-cross', at: refsOf(goes.filter(({ long, to }) => writtenAt(grown, long, to).some((n) => cut.includes(refKey(n))))) };
  const next = putLines(piece, tied, now, lines);
  return 'ok' in next ? next : { ok: true, piece: next, notes: written.map(refOf) };
}

/**
 * Why a note cannot stand where it is written, and the notes in its way: those that stay, else `moving`. A chord has one
 * length as it sounds, so a note `split` over a bar line makes one only with notes of its time.
 */
function problemOf(stay: EditorPiece, moving: NoteRef[], written: readonly EditorNote[], split: ReadonlyMap<EditorNote, string>): NotesEdit | null {
  const place = (n: EditorNote) => `${n.hand}|${n.bar}`;
  const beside = new Map<string, EditorNote[]>();
  for (const n of [...stay.notes, ...written]) beside.set(place(n), [...(beside.get(place(n)) ?? []), n]);
  const stays = new Set(stay.notes), time = new Map(split);
  if (split.size > 0) for (const { parts, at, ticks } of longNotes(stay, new Set(stay.notes.map(refKey)))) for (const part of parts) time.set(part, `${at}+${ticks}`);
  for (const n of written) {
    const others = beside.get(place(n))!.filter((other) => other !== n);
    const struck = split.has(n) ? others.filter((other) => other.start === n.start && time.get(other) !== split.get(n)) : [];
    const reason = struck.length > 0 ? 'no-room' : noteProblem({ ...stay, notes: others }, n, null);
    if (!reason) continue;
    const alone = noteProblem({ ...stay, rests: [], notes: [] }, n, null);
    const inTheWay = alone ? [] : others.filter((other) => stays.has(other) && (struck.includes(other) || noteProblem({ ...stay, rests: [], notes: [other] }, n, null)));
    return { ok: false, reason, at: inTheWay.length > 0 ? inTheWay.map(refOf) : moving };
  }
  return null;
}
