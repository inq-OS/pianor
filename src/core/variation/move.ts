/**
 * The changes that move the whole phrase, both hands (core_19 rule 3): `key`, the same degrees in another key, and `shift`, the
 * same hand shape in another five-finger position of its own key. The generator's remake moves a made pair's degrees the
 * same way (core_21 rule 30); a phrase of a book has a chart and no derivation, so it is moved note by note. Pure.
 */
import type { ChartNote } from '../chart';
import { clefsOf } from '../chart/clefs.ts';
import { homeStep, inMode, keyAt, modeOf, type ModeName } from '../chart/key.ts';
import { diatonicIndex, isBlackKey, spellingToMidi, staffPosition, STEPS, type Spelling } from '../chart/pitch.ts';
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
  const tonic = (fifths: number) => STEPS.indexOf(homeStep({ ...from, fifths }));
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
  return 'reason' in moved ? moved : inKeyOf(phrase, moved, change.arg);
}

/** The moved phrase under its new signature, and its mode where that is new too, the piece's own again after it. */
export function inKeyOf(phrase: KnownPhrase, moved: Changed, fifths: number, mode: ModeName = modeOf(keyAt(phrase.chart.keyMap, phrase.chart.bars[phrase.bars.from]!.startTick))): Changed {
  const { chart, bars } = phrase;
  const start = chart.bars[bars.from]!.startTick, end = chart.bars[bars.to]!.endTick;
  const keyMap = [
    ...chart.keyMap.filter((k) => k.tick < start),
    { tick: start, fifths, ...inMode(mode) },
    ...(end < chart.bars.at(-1)!.endTick ? [{ ...keyAt(chart.keyMap, end), tick: end }] : []),
    ...chart.keyMap.filter((k) => k.tick > end),
  ];
  return { ...moved, chart: { ...moved.chart, keyMap } };
}

/** Another place for a whole phrase, every interval kept: how far it is in keys and in letters, and the signature it stands in there. */
export interface Home {
  readonly semitones: number;
  readonly letters: number;
  readonly fifths: number;
}

/** The signatures a home is written in: one for each of the twelve keys, six sharps rather than six flats. */
const HOME_FIFTHS = [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6] as const;

/** Every other place within an octave up or down, the fewest sharps and flats first; none where the phrase changes its key itself. */
export function homesOf(phrase: KnownPhrase): Home[] {
  const { chart, bars } = phrase;
  const start = chart.bars[bars.from]!.startTick, end = chart.bars[bars.to]!.endTick;
  if (chart.keyMap.some((k) => k.tick > start && k.tick < end)) return [];
  const from = keyAt(chart.keyMap, start);
  const tonic = (fifths: number) => STEPS.indexOf(homeStep({ ...from, fifths }));
  return HOME_FIFTHS.flatMap((fifths) => {
    const semitones = (((fifths - from.fifths) * 7) % 12 + 12) % 12;
    if (semitones === 0) return [];
    const letters = (tonic(fifths) - tonic(from.fifths) + 7) % 7;
    // B to B flat is a semitone down on the same letter, so up it is the seventh above
    const up = letters === 0 && semitones > 6 ? 7 : letters;
    return [{ semitones, letters: up, fifths }, { semitones: semitones - 12, letters: up - 7, fifths }];
  });
}

/**
 * The whole phrase at another home, every interval kept (core_19 rule 8): `key` with the way named, and also where no note meets
 * the new signature. Refused as `key` is where most notes newly need a ledger line or one a double sharp or flat; with
 * `asAsked`, a move a book asks for, such a note is named by the next letter instead, and the fingers stay or go as it says.
 */
export function atHome(phrase: KnownPhrase, home: Home, asAsked?: { readonly fingers: boolean }): Changed | Refusal {
  const from = keyAt(phrase.chart.keyMap, phrase.chart.bars[phrase.bars.from]!.startTick).fifths;
  const away = (s: Spelling) => lettersAway(s, home.letters, from, home.fifths), to = asAsked ? (s: Spelling) => singleSign(away(s)) : away;
  const notes = notesIn(phrase);
  const off = notes.find((n) => spellingToMidi(to(n.spelling)) !== n.midi + home.semitones);
  if (off) return refuse('bad-argument', `${home.letters} letters and ${home.fifths} fifths are not ${home.semitones} semitones away`);
  const fingers = asAsked?.fingers ?? (leftPosition(phrase) === null && !notes.some((n) => (n.finger === 1 || n.finger === 5) && isBlackKey(n.midi + home.semitones)));
  const moved = moveAll(phrase, to, fingers);
  return 'reason' in moved ? moved : inKeyOf(phrase, moved, home.fifths);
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

/** The same key by the next letter where `s` has a double sharp or flat, else `s`. */
function singleSign(s: Spelling): Spelling {
  if (Math.abs(s.alter) < 2) return s;
  const letter = diatonicIndex(s) + Math.sign(s.alter), next = { step: STEPS[((letter % 7) + 7) % 7]!, octave: Math.floor(letter / 7), alter: 0 };
  return { ...next, alter: spellingToMidi(s) - spellingToMidi(next) };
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
  const clefOf = clefsOf(phrase.chart);
  const past = (n: ChartNote, s: Spelling) => {
    const position = staffPosition(s, clefOf(n.track, n.tick));
    return position < -2 || position > 10;
  };
  return notes.filter((n) => past(n, to(n.spelling)) && !past(n, n.spelling)).length;
}
