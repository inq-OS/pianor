/**
 * The changes that move the whole phrase, both hands (core_19 rule 3): `key`, the same degrees in another key, and `shift`, the
 * same hand shape in another five-finger position of its own key. The generator's remake moves a made pair's degrees the
 * same way (core_21 rule 30); a phrase of a book has a chart and no derivation, so it is moved note by note. Pure.
 */
import type { ChartNote } from '../chart';
import { keyAt, tonicStep } from '../chart/key.ts';
import { diatonicIndex, isBlackKey, spellingToMidi, staffPosition, STEPS, type Clef, type Spelling } from '../chart/pitch.ts';
import type { Change, Hand, KnownPhrase, Refusal } from './contract.ts';
import { notesIn } from './gate.ts';
import { handFor, lettersAway, rebuilt, refuse, tracksOf, type Changed } from './parts.ts';
import { mostlyOnLedgers } from './tune.ts';

/** The furthest signature `key` takes: seven sharps or flats. */
export const KEY_MAX = 7;
/** The furthest `shift` goes, in letters: a seventh; an octave is `octave`'s. */
export const SHIFT_MAX = 6;
/** A five-finger position: its outer notes are four letters apart. */
const POSITION_LETTERS = 4;

/**
 * `key`: every note of the phrase on the same degree of the key of `arg` fifths, the nearer way that stays on the staves; refused
 * where no note is another than in the old signature, which would be a `shift`.
 */
export function key(change: Extract<Change, { kind: 'key' }>, phrase: KnownPhrase): Changed | Refusal {
  if (!Number.isInteger(change.arg) || Math.abs(change.arg) > KEY_MAX) return refuse('bad-argument', `key takes a signature of -${KEY_MAX} to ${KEY_MAX} fifths, not ${String(change.arg)}`);
  const { chart, bars } = phrase;
  const start = chart.bars[bars.from]!.startTick;
  const end = chart.bars[bars.to]!.endTick;
  const from = keyAt(chart.keyMap, start);
  if (chart.keyMap.some((k) => k.tick > start && k.tick < end)) return refuse('nothing-to-change', 'the phrase changes its key itself');
  if (from.fifths === change.arg) return refuse('bad-argument', `the phrase is already in the key of ${change.arg} fifths`);
  const tonic = (fifths: number) => STEPS.indexOf(tonicStep(fifths, from.mode));
  const up = (tonic(change.arg) - tonic(from.fifths) + 7) % 7;
  const notes = notesIn(phrase);
  // up or down to the new home note: the nearer way, unless it alone leaves the staff; C to C sharp stays on its letters
  const ways = up === 0 ? [0] : up <= 3 ? [up, up - 7] : [up - 7, up];
  const off = (letters: number) => offStaff(phrase, notes, (s) => lettersAway(s, letters, from.fifths, change.arg));
  const letters = [...ways].sort((a, b) => off(a) - off(b))[0]!;
  if (notes.every((n) => midiAway(n.spelling, letters, from.fifths, change.arg) === midiAway(n.spelling, letters, from.fifths))) {
    return refuse('nothing-to-change', 'no note of the phrase meets the change of signature');
  }
  // the fingers stay where each hand keeps one position and its thumb and little finger, the short ones, stay on white keys
  const fingers = leftPosition(phrase) === null && !notes.some((n) => (n.finger === 1 || n.finger === 5) && isBlackKey(midiAway(n.spelling, letters, from.fifths, change.arg)));
  const moved = moveAll(phrase, (s) => lettersAway(s, letters, from.fifths, change.arg), fingers);
  if ('reason' in moved) return moved;
  const after = keyAt(chart.keyMap, end);
  const keyMap = [
    ...chart.keyMap.filter((k) => k.tick < start),
    { tick: start, fifths: change.arg, mode: from.mode },
    ...(end < chart.bars.at(-1)!.endTick ? [{ ...after, tick: end }] : []),
    ...chart.keyMap.filter((k) => k.tick > end),
  ];
  return { ...moved, chart: { ...moved.chart, keyMap } };
}

/**
 * `shift`: every note of the phrase `arg` letters up or down in its own key, where that keeps every interval to the semitone and
 * each hand plays the phrase in one five-finger position: the hand moves over and does the same thing there.
 */
export function shift(change: Extract<Change, { kind: 'shift' }>, phrase: KnownPhrase): Changed | Refusal {
  if (!Number.isInteger(change.arg) || change.arg === 0 || Math.abs(change.arg) > SHIFT_MAX) return refuse('bad-argument', `shift takes 1 to ${SHIFT_MAX} letters up or down, not ${String(change.arg)}`);
  const { chart } = phrase;
  const notes = notesIn(phrase);
  const wide = leftPosition(phrase);
  if (wide) return refuse('nothing-to-change', `the ${wide} leaves its five-finger position`);
  const start = keyAt(chart.keyMap, chart.bars[phrase.bars.from]!.startTick);
  if (notes.some((n) => keyAt(chart.keyMap, n.tick).fifths !== start.fifths)) return refuse('nothing-to-change', 'the phrase changes its key');
  const to = (s: Spelling) => lettersAway(s, change.arg, start.fifths);
  const by = new Set(notes.map((n) => spellingToMidi(to(n.spelling)) - n.midi));
  if (by.size > 1) return refuse('nothing-to-change', 'the shape does not stay the same there');
  return moveAll(phrase, to, true);
}

/** Every note of the phrase, in every track, moved by one rule; refused where most would newly need ledger lines or one a double sharp or flat. */
function moveAll(phrase: KnownPhrase, to: (s: Spelling) => Spelling, fingers: boolean): Changed | Refusal {
  const notes = notesIn(phrase);
  if (notes.length === 0) return refuse('no-hand', `no notes in bars ${phrase.bars.from + 1} to ${phrase.bars.to + 1}`);
  const moves = new Map(notes.map((n) => [n, to(n.spelling)]));
  if ([...moves.values()].some((s) => Math.abs(s.alter) > 1)) return refuse('nothing-to-change', 'a note would need a double sharp or flat');
  if (mostlyOnLedgers(phrase.chart, moves)) return refuse('ledger', 'most of the notes would stand on ledger lines they did not need');
  return { hand: handFor({ kind: 'shift', arg: 1 }, phrase), ...rebuilt(phrase.chart, moves, { move: (n) => to(n.spelling), fingers }) };
}

const midiAway = (s: Spelling, letters: number, from: number, to = from) => spellingToMidi(lettersAway(s, letters, from, to));

/** The hand that plays the phrase over more than five fingers, or null: a phrase in one position keeps its fingers where it is moved. */
function leftPosition(phrase: KnownPhrase): Hand | null {
  const wide = (hand: Hand) => {
    const tracks = tracksOf(phrase.chart, hand);
    const letters = notesIn(phrase).filter((n) => tracks.has(n.track)).map((n) => diatonicIndex(n.spelling));
    return letters.length > 0 && Math.max(...letters) - Math.min(...letters) > POSITION_LETTERS;
  };
  return (['RH', 'LH'] as const).find(wide) ?? null;
}

/** How many of the notes a move takes past the first ledger line of their staff (middle C on the treble staff) that stood within it. */
function offStaff(phrase: KnownPhrase, notes: readonly ChartNote[], to: (s: Spelling) => Spelling): number {
  const clefOf = new Map<string, Clef>(phrase.chart.tracks.map((t) => [t.id, t.clef]));
  const past = (n: ChartNote, s: Spelling) => {
    const position = staffPosition(s, clefOf.get(n.track) ?? 'treble');
    return position < -2 || position > 10;
  };
  return notes.filter((n) => past(n, to(n.spelling)) && !past(n, n.spelling)).length;
}
