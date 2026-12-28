/**
 * The keyboard cursor of the piece maker (ft_1_02d.AC15): a place on one staff (hand, bar, start) and a
 * pitch, moved with the arrow keys so a piece can be written without the mouse. Left and right go from one note, chord or
 * rest start of the hand to the next; in free time they step by the selected length, so an empty bar of quarters is four
 * stops. Up and down go one staff step, so the cursor stops on each head of a chord. Pure.
 */
import { naturalAtPosition, staffPosition, type Step } from '../chart/pitch';
import { clefAt, pitchThere } from './clefs';
import { HAND_CLEF } from './handClefs';
import { barLength, findNote, handsOf, KEY_HIGH, KEY_LOW, LENGTH_TICKS, midiOf, placedRests, stepped, type EditorHand, type EditorLength, type EditorPiece, type NoteRef } from './model';
import { octavesUpOf } from './octaves';
import { ensureBars } from './playEntry';

/** Where the cursor is: a note ref names a pitch on a place, whether a note is there or not. */
export type KeyCursor = NoteRef;

/** The middle line of each staff: where the cursor starts on it (B4 in the treble clef, D3 in the bass clef). */
const MIDDLE_LINE = 4;

/** The cursor at the start of the piece, on the middle line of the first hand's staff. */
export function startKeyCursor(piece: EditorPiece): KeyCursor {
  return onMiddleLine(piece, { hand: handsOf(piece)[0]!, bar: 0, start: 0 });
}

/** The cursor on the middle line of a hand's staff at a place. */
export function onMiddleLine(piece: EditorPiece, at: Pick<KeyCursor, 'hand' | 'bar' | 'start'>): KeyCursor {
  return { hand: at.hand, bar: at.bar, start: at.start, ...naturalAtPosition(MIDDLE_LINE, clefAt(piece, at)) };
}

/** The cursor at another place on the same line or space: an octave line or a clef that changes between the two changes its key (core_09.AC110, AC114). */
export function cursorAt(piece: EditorPiece, cursor: KeyCursor, to: { bar: number; start: number }): KeyCursor {
  const next = { ...cursor, ...to }, moved = { ...next, ...pitchThere(piece, cursor, next) };
  return onKeys(moved) ? moved : next;
}

/**
 * The cursor after the clef or the octave line over it changed: on the note it was on, else on the line or space it was on; where
 * that is off the keyboard, on the staff's middle line (core_09.AC110, AC114).
 */
export function cursorKept(before: EditorPiece, after: EditorPiece, c: KeyCursor): KeyCursor {
  const by = octavesUpOf(after, c) - octavesUpOf(before, c);
  if (findNote(before, c)) return by === 0 ? c : { ...c, octave: c.octave + by };
  // a move put it on its note already (ft_1_02g.AC7)
  if (findNote(after, c)) return c;
  const moved = { ...c, ...pitchThere(before, c, c, after) };
  return onKeys(moved) ? moved : onMiddleLine(after, c);
}

const onKeys = (c: KeyCursor): boolean => midiOf(c.step, c.octave) >= KEY_LOW && midiOf(c.step, c.octave) <= KEY_HIGH;

/**
 * The starts the cursor stops at in one bar of a hand, earliest first: every note, chord and placed rest start, and in the
 * free time between them a stop every `length` (the selected length) from where the free time begins.
 */
export function timeStops(piece: EditorPiece, hand: EditorHand, bar: number, length: EditorLength): number[] {
  const spans = [
    ...piece.notes.filter((n) => n.hand === hand && n.bar === bar),
    ...placedRests(piece).filter((r) => r.hand === hand && r.bar === bar),
  ].map((e) => ({ start: e.start, end: e.start + LENGTH_TICKS[e.length] })).sort((a, b) => a.start - b.start);
  const stops = new Set<number>();
  const step = LENGTH_TICKS[length];
  let at = 0;
  const fill = (until: number) => {
    for (; at < until; at += step) stops.add(at);
  };
  for (const s of spans) {
    fill(s.start);
    stops.add(s.start);
    at = Math.max(at, s.end);
  }
  fill(barLength(piece, bar));
  return [...stops].sort((a, b) => a - b);
}

/** The free places of a bar, where the next played key can be written: the stops of each hand that no note starts at, earliest first. */
export function freeStops(piece: EditorPiece, bar: number, length: EditorLength): { hand: EditorHand; bar: number; start: number }[] {
  return handsOf(piece).flatMap((hand) => timeStops(piece, hand, bar, length)
    .filter((start) => !piece.notes.some((n) => n.hand === hand && n.bar === bar && n.start === start))
    .map((start) => ({ hand, bar, start }))).sort((a, b) => a.start - b.start);
}

/** Left (-1) or right (1): the previous or next stop of the hand, across bar lines; at either end of the piece it stays. */
export function moveInTime(piece: EditorPiece, cursor: KeyCursor, direction: 1 | -1, length: EditorLength): KeyCursor {
  const here = timeStops(piece, cursor.hand, cursor.bar, length);
  const inBar = direction > 0 ? here.find((s) => s > cursor.start) : [...here].reverse().find((s) => s < cursor.start);
  if (inBar !== undefined) return cursorAt(piece, cursor, { bar: cursor.bar, start: inBar });
  const bar = cursor.bar + direction;
  if (bar < 0 || bar >= piece.bars) return cursor;
  const there = timeStops(piece, cursor.hand, bar, length);
  return cursorAt(piece, cursor, { bar, start: direction > 0 ? there[0]! : there[there.length - 1]! });
}

/**
 * Ctrl + Enter's move on (ft_1_02d.AC17): the next stop, and at the last stop of the last bar four more empty bars and the
 * start of the first of them, as playing on past the end adds bars. A piece that has every bar it may have stays as it is.
 */
export function moveOnGrowing(piece: EditorPiece, cursor: KeyCursor, length: EditorLength): { piece: EditorPiece; cursor: KeyCursor } {
  const next = moveInTime(piece, cursor, 1, length);
  if (next !== cursor) return { piece, cursor: next };
  const grown = ensureBars(piece, cursor.bar + 1);
  if (grown.bars <= cursor.bar + 1) return { piece, cursor };
  return { piece: grown, cursor: cursorAt(grown, cursor, { bar: cursor.bar + 1, start: timeStops(grown, cursor.hand, cursor.bar + 1, length)[0]! }) };
}

/** Ctrl + left or right: the start of the previous or next bar; left inside a bar goes to its own start first. */
export function moveBar(piece: EditorPiece, cursor: KeyCursor, direction: 1 | -1): KeyCursor {
  if (direction < 0 && cursor.start > 0) return cursorAt(piece, cursor, { bar: cursor.bar, start: 0 });
  const bar = cursor.bar + direction;
  return bar < 0 || bar >= piece.bars ? cursor : cursorAt(piece, cursor, { bar, start: 0 });
}

/** Up (1) or down (-1) one staff step; the cursor stays on the keys a piece may use. */
export function movePitch(cursor: KeyCursor, direction: 1 | -1): KeyCursor {
  const next = stepped(cursor, direction);
  const midi = midiOf(next.step, next.octave);
  return midi < KEY_LOW || midi > KEY_HIGH ? cursor : { ...cursor, ...next };
}

/**
 * The stops of Ctrl + up or down, low to high: on each staff the space between its two lowest lines and
 * the space between its two highest, so a jump never lands on a ledger line: A2 and G3 on the bass, F4 and E5 on the treble.
 */
const STAFF_STOPS: readonly { hand: EditorHand; position: number }[] = [
  { hand: 'LH', position: 1 },
  { hand: 'LH', position: 7 },
  { hand: 'RH', position: 1 },
  { hand: 'RH', position: 7 },
];

/**
 * Ctrl + up (1) or down (-1): the next stop above or below the cursor's pitch (`STAFF_STOPS`, only the staves the piece has),
 * past the last one round to the first (A2, G3, F4, E5, A2 going up). On the other staff it goes to the same time or, inside
 * a note there, to that note's start (the stop at or before it).
 */
export function otherStaff(piece: EditorPiece, cursor: KeyCursor, length: EditorLength, direction: 1 | -1 = 1): KeyCursor {
  const hands = handsOf(piece);
  // the stops are places on the staff, so the cursor is measured by where it is printed, each staff by its own clef: a staff
  // in the other clef (core_09.AC114) or under an octave line (core_09.AC110) keeps its stops in the same order
  const heightOf = (hand: EditorHand, position: number) => {
    const { step, octave } = naturalAtPosition(position, HAND_CLEF[hand]);
    return midiOf(step, octave);
  };
  const stops = STAFF_STOPS.filter((s) => hands.includes(s.hand));
  const here = heightOf(cursor.hand, staffPosition({ step: cursor.step, alter: 0, octave: cursor.octave - octavesUpOf(piece, cursor) }, clefAt(piece, cursor)));
  const stop = direction > 0 ? stops.find((s) => heightOf(s.hand, s.position) > here) ?? stops[0]! : [...stops].reverse().find((s) => heightOf(s.hand, s.position) < here) ?? stops[stops.length - 1]!;
  const start = stop.hand === cursor.hand ? cursor.start : timeStops(piece, stop.hand, cursor.bar, length).filter((s) => s <= cursor.start).pop() ?? 0;
  const at = { ...cursor, hand: stop.hand, start }, pitch = { ...at, ...naturalAtPosition(stop.position, clefAt(piece, at)) };
  const octave = pitch.octave + octavesUpOf(piece, pitch);
  return onKeys({ ...pitch, octave }) ? { ...pitch, octave } : pitch;
}

/** The cursor after the pitch it stands on changed (Shift + up or down moved the note under it). */
export function withPitch(cursor: KeyCursor, pitch: { step: Step; octave: number }): KeyCursor {
  return { ...cursor, step: pitch.step, octave: pitch.octave };
}
