/**
 * A theory lesson as content (ft_1_39): the catalog topic it teaches, the topics it needs (d305), and its six steps. Show
 * is what Kiur plays (Copy asks the same notes back), Pitfall the classic mistake played once, Try and Check items made by a
 * generator, Play-along a short tune with the idea marked. Every line is a string key (d326: at most twelve words, naming and
 * pointing; while the student plays a mark or a number, d312). Show has no line: the ear icon says it (d312). A mark ties two of a step's notes and names what lies between them (a half or a whole step). Pure: no DOM, no
 * engine. Never saved.
 */
import type { z } from 'zod';
import { diatonicIndex, isWhiteKey, midiToSpelling, naturalAtPosition, noteName, parseNoteName, spellingToMidi, staffPosition, type Spelling } from '../chart/pitch';
import { Random } from '../random';
import { MARK } from '../text/marks';
import type { NoteNaming } from '../text/noteName';
import { scaleSpellings, signatureAlter } from '../trainer/scaleChart';
import { topicGraph, type TopicGraph } from '../knowledge/topics';
import { catalogTopicIds, type Catalog } from './catalog';

import { rhythmItems, strikes, type WrittenBar } from './rhythm';
import { asWritten } from './strikes';
import type { Dance } from './dances';
import type { FormAsked, VoiceAsked } from './form';
import { ledBy, wrongLead, type AlongAsked } from './along';
import { isPlaced, placedGroups } from './findQuestions';
import { heardGroups } from './heardQuestions';
import { performed, wrongOrnamentKeys } from './ornament';
import { phraseWriting, playedPath, wrongPhrase, type BarsTwice, type StaffSign } from './phrase';
import type { Hairpin } from '../chart/directions';
import type { OctaveLine } from '../chart/octaveLines';
import type { RoadMark } from '../chart/roadMap';
import { isSignMark, signMarkRight } from './signMarks';
import { BASS_FIGURES, type BassFigure, FIGURES, isBassFigure, CADENCE_KINDS, CADENCES, compoundSum, type Harmony, HARMONIES, HARMONY_NUMBERS, isSecondary, SECONDARY, type ThumbFigure, type SecondaryKind, wrongArcs, wrongChange, type StaffWriting, type CadenceKind, type ChordKind, CHORD_SYMBOL, isCadence, intervalOf, isChord, isNumeral, type FigureKind, isFigure, isPattern, isPlace, isScale, itemsSchema, NUMERALS, type NumeralKind, type PatternKind, PATTERNS, PLACES, type ScaleKind, SCALES, type SYMBOL_KINDS, TONE_KINDS, type ToneKind, type TriadKind, lessonSchema, spelledNotes, type markSchema } from './parts';
import { isKeyItems, isKeyMark, keyGroups, keyMarkRight } from './keyQuestions';
import { lessonFromSource, lessonSourceSchema } from './source';
import { MAJOR_SCALE, chordLetters, CHORDS, NUMERAL_CHORDS, letterOf, sameName, KEYS_NAMED, HIGHEST_READ, signOnWhite, above, chordOfKey } from './writing';
export { letterOf, MAJOR_SCALE } from './writing';

export { itemsSchema, lessonSchema };

export type Lesson = z.infer<typeof lessonSchema>;
export type LessonMark = z.infer<typeof markSchema>;
export type LessonItems = z.infer<typeof itemsSchema>;

/** One question: the notes shown on the staff, and the keys to play, in order. */
export interface LessonItem {
  shown: number[];
  answer: number[];
  /** How the notes are written; without it a black key is a sharp. */
  spelled?: { shown: readonly Spelling[]; answer: readonly Spelling[] };
  /** The key signature written before them (sharps above 0, flats below); none when absent. */
  fifths?: number;
  /** The shown notes are themselves what is played, read from the staff; otherwise the answer comes after them. */
  read?: true;
  /** How many of the shown notes stand together, where some are a chord; without it each stands alone. */
  given?: readonly number[];
  /** How many of the answer's notes each strike holds (`strikes.ts`); without it each note is struck alone. */
  chords?: readonly number[];
  /** Each chord may be struck in any inversion from the shown note up: its name does not say which note is lowest. `overRoot`, only with the shown note, its root, lowest: a ninth may then lie beside it. `overBass`, a slash chord: its bass in any octave under the chord. `anywhere`, in any inversion and octave. `octaves`, in any octave, its lowest note the same. `open`, spread wider than an octave over the shown root, each note once. */
  turns?: true | 'overRoot' | 'overBass' | 'anywhere' | 'octaves' | 'open' | 'underTune';
  /** The answer is struck with the first note shown, under it, not after the last one. */
  under?: true;
  /** How the strikes fill the bars where they are no quarters in 4/4 (`StaffWriting`). */
  measure?: 'three' | 'whole';
  /** The number of its first bar, where the bars are counted (`StaffWriting`). */
  firstBar?: number;
  /** The notes tied into a second one, struck once, and the first and last note under each slur (`StaffWriting`). */
  ties?: readonly number[];
  slurs?: readonly (readonly [number, number])[];
  /** The note a new key signature stands before, and that signature (`StaffWriting`); in an item that is asked, the answer's note, before which it is written from the start. */
  change?: readonly [number, number];
  /** The staff the notes stand on, where the lesson says it (`StaffWriting`). */
  clefs?: 'treble' | 'bass' | 'both';
  /** How long each strike lasts, the signs on the notes shown and the bars played twice (`StaffWriting`). */
  beats?: readonly number[];
  signs?: readonly (readonly [number, StaffSign])[];
  repeats?: readonly BarsTwice[];
  /** The hairpins, the words of the tempo and the octave lines along the notes, the signs that send the player round them, and the notes a new clef stands before (`StaffWriting`). */
  hairpins?: readonly (readonly [number, number, Hairpin])[];
  words?: readonly (readonly [number, string])[];
  octaves?: readonly (readonly [number, number, OctaveLine])[];
  road?: readonly RoadMark[];
  clefChanges?: readonly (readonly [number, 'treble' | 'bass'])[];
  /** The small notes before a note, by their names. */
  graces?: readonly (readonly [number, string])[];
  /** The first and last note of each stretch the pedal is down, and the chord symbols over the notes: with those a tune's answer has the chords under it (`along.ts`). */
  pedals?: readonly (readonly [number, number])[];
  symbols?: readonly (readonly [number, string])[];
  /** The notes shown that the lower of two voices on the staff plays: each voice's note lasts to its next one (`form.ts`). */
  lower?: readonly number[];
  /** The places of the answer's notes among the ones shown, where they are not played once each from the first to the last. */
  path?: readonly number[];
  /** How long each strike of the answer lasts, in quarters, where ornaments make more of it than the staff writes (`ornament.ts`); `given` is then how the notes shown stand together. */
  lengths?: readonly number[];
  /** How the keys are held and struck is judged too (`touch.ts`). */
  touch?: true;
  /** The answer is heard, not read: the game sounds the notes shown and then it (`heardQuestions.ts`). */
  heard?: true;
  /** The notes still to come are hidden once the first is played: the phrase is played from memory. */
  memory?: true;
  /** Read at first sight: it sounds only as far as it was played. */
  firstSight?: true;
  /** Of a rhythm: the game plays it first, and its notes are written only once it was tapped. */
  unseen?: true;
  /** The finger numbers written at the notes. */
  fingers?: { shown: readonly number[]; answer: readonly number[] };
  /** A bar asked in time, whole: its lengths and its meter, and whether any key taps it or its notes are played (`rhythm.ts`). */
  rhythm?: WrittenBar & { readonly tapped: boolean };
  /** The hand that plays it, when the item asks one. */
  hand?: 'R' | 'L';
  /** The cadence it asks, by name: the words are the screen's. */
  cadence?: CadenceKind;
  /** The scale it asks, by name: the words are the screen's, the sign its first note's letter, small for a minor one. */
  scale?: ScaleKind;
  /** What it asks by name, for the screen's words: a figure, a tone that is not in the chord, a bar of the blues; the sign is then the chord's symbol or the key. */
  named?: PatternKind | ToneKind | 'blues' | 'position' | 'line' | 'space' | Harmony | `${ThumbFigure}Thumbs` | 'softToLoud' | 'loudToSoft' | 'slowToFast' | 'fastToSlow' | 'motifAgain' | 'secondPhrase' | AlongAsked | FormAsked | VoiceAsked | Dance;
  /** The number of what it asks by name: a bar of the blues, a finger, a line or a space of the staff. */
  number?: number;
  /** The sign while the lesson still helps, with what is asked filled in ("4→3"). */
  helped?: string;
  /** What this item asks, when its generator asks several things ("5▲"); otherwise the step's line says it. */
  sign?: string;
}

/**
 * The spellings of `notes` written as `names`: a name that is not its note's key (a teacher changed the notes, not the names)
 * gives way to the default spelling. Undefined without names.
 */
export function spellingsOf(notes: readonly number[], names: string | undefined): Spelling[] | undefined {
  if (names === undefined) return undefined;
  const written = spelledNotes(names);
  return notes.map((midi, i) => (written[i] && spellingToMidi(written[i]) === midi ? written[i] : midiToSpelling(midi)));
}


/** What a staff's notes ask to be played, in order: as they stand, or by its repeats and the signs that send the player round it, or by its ornaments, or with the chords its symbols name under it. */
export function playedAs(written: readonly Spelling[], staff: StaffWriting): Pick<LessonItem, 'answer' | 'path' | 'lengths' | 'chords' | 'given'> & { spelled: NonNullable<LessonItem['spelled']> } {
  const { chords } = staff, more = performed(written, staff) ?? ledBy(written, staff), path = more?.path ?? playedPath(written.length, staff), answer = more?.written ?? path?.map((at) => written[at]!) ?? [...written];
  const struck = more ? more.chords : chords;
  return { answer: answer.map(spellingToMidi), spelled: { shown: [...written], answer }, ...(path ? { path } : {}), ...(more ? { lengths: more.lengths } : {}), ...(struck ? { chords: struck } : {}), ...(more && chords ? { given: chords } : {}) };
}

/** The chords of a key asked where a generator names none. */
const DEFAULT_NUMERALS: readonly NumeralKind[] = ['one', 'four', 'five'];
/** The kind of the chord a numeral names. */
export const numeralKind = (numeral: NumeralKind): TriadKind => NUMERAL_CHORDS[numeral][2];
/** The triads asked where a generator names none. */
const DEFAULT_TRIADS: readonly TriadKind[] = ['major', 'minor'];
/** How many letters on and half steps up an interval told by its half steps goes, by its mark. */
const INTERVALS = { majorThird: [2, 4], minorThird: [2, 3], perfectFourth: [3, 5], perfectFifth: [4, 7], augmentedSecond: [1, 3], augmentedFourth: [3, 6], diminishedFifth: [4, 6] } as const;

/** The root of a chord's notes when they are a chord of this kind, in any order; null when they are not. */
function chordRoot(written: readonly Spelling[], kind: ChordKind): Spelling | null {
  const mod = (n: number, by: number) => ((n % by) + by) % by;
  const holds = (root: Spelling, letters: number, keys: number) => written.some((note) => mod(diatonicIndex(note) - diatonicIndex(root), 7) === letters % 7 && mod(spellingToMidi(note) - spellingToMidi(root), 12) === keys % 12);
  const over: readonly number[] = CHORDS[kind], letters = chordLetters(kind);
  if (written.length !== over.length + 1) return null;
  return written.find((root) => over.every((keys, i) => holds(root, letters[i]!, keys))) ?? null;
}

/** A chord's symbol from its notes, lowest first, in the letters the player reads, and its root's letter: "Am", or "C/E" when another note than the root is the lowest; null when they are no such chord. */
export function chordSymbol(written: readonly Spelling[], kind: ChordKind, naming: NoteNaming = 'B'): { root: string; symbol: string } | null {
  const found = chordRoot(written, kind);
  if (!found) return null;
  const root = letterOf(found, naming), lowest = letterOf(written[0]!, naming);
  return { root, symbol: `${root}${CHORD_SYMBOL[kind]}${lowest === root ? '' : `/${lowest}`}` };
}


/** The fifths from C to each letter. */
const FIFTHS: Readonly<Record<Spelling['step'], number>> = { F: -1, C: 0, G: 1, D: 2, A: 3, E: 4, B: 5 };
/** The signature of the major key on a note, sharps above 0 and flats below, as it is written over the note ("2♯", "1♭", "0"); null for a key with more than seven. */
export function signsOfKey({ step, alter }: Spelling): string | null {
  const fifths = FIFTHS[step] + 7 * alter;
  return Math.abs(fifths) > 7 ? null : fifths === 0 ? '0' : `${Math.abs(fifths)}${fifths > 0 ? '♯' : '♭'}`;
}

/** The number of an interval and of the same one turned over, its four notes given low to high twice: "3→6". */
export function turnedNumbers(written: readonly Spelling[]): string {
  const number = (from: number) => diatonicIndex(written[from + 1]!) - diatonicIndex(written[from]!) + 1;
  return `${number(0)}${MARK.to}${number(2)}`;
}

/** The places a natural minor scale has a half step lower than the major scale on the same note. */
const LOWER_IN_MINOR: readonly number[] = [PLACES.mediant, PLACES.submediant, PLACES.leading];

/** Whether a mark's one note, or the root of its chord, has the place in the major key, or in the minor key on the same note, that the mark names. */
function inKey(mark: LessonMark, kind: keyof typeof PLACES | NumeralKind, written: readonly Spelling[], fifths: number): boolean {
  const scale = scaleSpellings(fifths, 'major');
  if (isPlace(kind)) {
    // the minor scale on the same note has its third, sixth and seventh a half step lower: the places keep their numbers
    const note = written[mark.from]!, asked = scale[PLACES[kind] - 1]!, lowered = LOWER_IN_MINOR.includes(PLACES[kind]);
    return mark.from === mark.to && (sameName(note, asked) || (lowered && sameName(note, { ...asked, alter: asked.alter - 1 })));
  }
  const [letters, keys, chord] = NUMERAL_CHORDS[kind], root = chordRoot(written.slice(mark.from, mark.to + 1), chord);
  return root !== null && sameName(root, above(scale[0]!, letters, keys));
}

/** A triad's notes in a figure from its lowest root up, strike by strike. */
function patternOn(root: Spelling, chord: 'major' | 'minor', kind: PatternKind): Spelling[][] {
  const tones = [root, ...CHORDS[chord].map((keys, i) => above(root, 2 * (i + 1), keys))];
  return PATTERNS[kind].strikes.map((strike) => strike.map(([tone, up]) => ({ ...tones[tone]!, octave: tones[tone]!.octave + up })));
}

/** The chord a figure's notes are of, by its symbol; null when they are no such figure of a major or a minor triad. */
export function patternChord(written: readonly Spelling[], kind: PatternKind, naming: NoteNaming = 'B'): string | null {
  const lowest = [...written].sort((a, b) => spellingToMidi(a) - spellingToMidi(b))[0];
  const chord = lowest && (['major', 'minor'] as const).find((mode) => patternOn(lowest, mode, kind).flat().map(noteName).join(' ') === written.map(noteName).join(' '));
  return chord ? `${letterOf(lowest, naming)}${CHORD_SYMBOL[chord]}` : null;
}

/** The symbol of a triad over a bass note, "F/G", or the chord's alone over its own root; null when the notes over the bass are no major or minor triad. */
export function slashSymbol([bass, ...over]: readonly Spelling[], naming: NoteNaming = 'B'): string | null {
  const kind = (['major', 'minor'] as const).find((mode) => chordRoot(over, mode) !== null);
  if (!bass || !kind) return null;
  const root = chordRoot(over, kind)!;
  return `${letterOf(root, naming)}${CHORD_SYMBOL[kind]}${sameName(root, bass) ? '' : `/${letterOf(bass, naming)}`}`;
}

/** The symbol of a chord a figure stands under, by its lowest note, which comes first ("C/E"); null where it is no major or minor triad. */
export const figuredSymbol = (notes: readonly Spelling[], naming: NoteNaming = 'B'): string | null => (chordSymbol(notes, 'major', naming) ?? chordSymbol(notes, 'minor', naming))?.symbol ?? null;

/** Whether three notes of a melody go on by step through the middle one, or by step to it and back. */
function isBetween(kind: 'passing' | 'neighbour', notes: readonly Spelling[]): boolean {
  const [a, b, c] = notes.map(diatonicIndex);
  return notes.length === 3 && Math.abs(b! - a!) === 1 && (kind === 'passing' ? c! - b! === b! - a! : noteName(notes[0]!) === noteName(notes[2]!));
}

/** The notes of a scale from its first one up to the octave. */
const scaleOn = (first: Spelling, kind: ScaleKind): Spelling[] => SCALES[kind].letters.map((letters, i) => above(first, letters, SCALES[kind].keys[i]!));

/** Whether these notes are the whole scale, from the first of them up to its octave; one that would need a triple sign has no name to compare, so the notes are compared. */
const isWhole = (notes: readonly Spelling[], kind: ScaleKind): boolean => {
  const scale = scaleOn(notes[0]!, kind);
  return notes.length === scale.length && scale.every((note, i) => sameName(note, notes[i]!) && note.octave === notes[i]!.octave);
};

/** Whether four notes are an interval, low to high, and the same one with its lower note an octave up. */
function isTurned([low, high, below, top, ...more]: readonly Spelling[]): boolean {
  if (!low || !high || !below || !top || more.length > 0) return false;
  const again = (a: Spelling, b: Spelling, octaves: number) => sameName(a, b) && b.octave === a.octave + octaves;
  return diatonicIndex(high) > diatonicIndex(low) && again(high, below, 0) && again(low, top, 1);
}

/** Whether a note is held over from the chord before and falls a step into the next. */
const isHeldOver = (held: Spelling, before: Spelling | undefined, after: Spelling | undefined): boolean => before !== undefined && after !== undefined && noteName(before) === noteName(held) && diatonicIndex(after) === diatonicIndex(held) - 1;
/** Whether an interval of this number is one the lessons call so. */
const isHarmony = (kind: Harmony, number: number): boolean => (HARMONY_NUMBERS[kind] as readonly number[]).includes(number);
/** Whether a hand goes past its end between two fingers: the thumb under the third or the fourth, or one of them over the thumb. */
const isCrossing = (kind: 'thumbUnder' | 'crossOver', from: number | undefined, to: number | undefined): boolean => {
  const [thumb, other] = kind === 'thumbUnder' ? [to, from] : [from, to];
  return thumb === 1 && (other === 3 || other === 4);
};

/** The line or the space of the staff a note stands on, counted from the bottom, `among` the notes of its staff (the bass one when all are under middle C); null when it is off its five lines. */
export function staffPlaceOf(note: Spelling, among: readonly Spelling[]): { kind: 'line' | 'space'; number: number } | null {
  const at = staffPosition(note, among.every((other) => spellingToMidi(other) < 60) ? 'bass' : 'treble');
  return at < 0 || at > 8 ? null : { kind: at % 2 === 0 ? 'line' : 'space', number: Math.floor(at / 2) + 1 };
}

/** Whether a tie starts at this note, or a slur goes over just these. */
const isBow = (kind: 'tie' | 'slur', from: number, to: number, { ties = [], slurs = [] }: StaffWriting): boolean => (kind === 'tie' ? from === to && ties.includes(from) : slurs.some((slur) => slur[0] === from && slur[1] === to));

/** Whether these are five neighbouring letters, up. */
const isPosition = (notes: readonly Spelling[]): boolean => notes.length === 5 && notes.every((note, i) => diatonicIndex(note) === diatonicIndex(notes[0]!) + i);

/**
 * Whether the notes under a mark are the figure, the slash chord or the tone out of the chord it names. A tone's mark is on
 * that tone alone: a passing or a neighbour one is told by the notes beside it, a held one by the triads before and after it.
 */
function figureRight(kind: FigureKind, { from, to }: LessonMark, written: readonly Spelling[], staff: StaffWriting): boolean {
  const { fingers = [], fifths = 0 } = staff;
  if (isSignMark(kind)) return signMarkRight(kind, from, to, written, staff);
  if (isKeyMark(kind)) return keyMarkRight(kind, from, to, written, fifths);
  if (isSecondary(kind)) return isSecondaryOf(kind, written.slice(from, to + 1), fifths);
  if (kind === 'tie' || kind === 'slur') return isBow(kind, from, to, staff);
  const apart = Math.abs(diatonicIndex(written[to]!) - diatonicIndex(written[from]!));
  if (kind === 'consonant' || kind === 'dissonant') return to === from + 1 && isHarmony(kind, apart + 1);
  if (kind === 'thumbUnder' || kind === 'crossOver') return to === from + 1 && apart > 0 && apart < 5 && isCrossing(kind, fingers[from], fingers[to]);
  if (kind === 'line' || kind === 'space') return from === to && staffPlaceOf(written[from]!, written)?.kind === kind;
  if (kind === 'position') return isPosition(written.slice(from, to + 1));
  if (isBassFigure(kind)) return isFigured(kind, written.slice(from, to + 1));
  if (kind === 'slash') return slashSymbol(written.slice(from, to + 1)) !== null;
  if (isPattern(kind)) return patternChord(written.slice(from, to + 1), kind) !== null;
  if (kind === 'suspension') return from === to && isHeldOver(written[from]!, written[from - 3], written[from + 3]);
  return from > 0 && from === to && isBetween(kind, written.slice(from - 1, from + 2));
}

/** Whether a chord's notes, its lowest first, are the ones the figure counts over it, in whichever octave. */
const isFigured = (kind: BassFigure, [bass, ...over]: readonly Spelling[]): boolean => over.length > 0 && figuredSymbol([bass!, ...over]) !== null && [...new Set(over.map((note) => (diatonicIndex(note) - diatonicIndex(bass!)) % 7 + 1))].filter((number) => number !== 1).sort((a, b) => a - b).join() === FIGURES[kind].over.join();

/** The key signature a note of a staff stands under. */
export const fifthsAt = ({ fifths = 0, change }: StaffWriting, at: number): number => (change && at >= change[0] ? change[1] : fifths);

/** Whether these notes are the major chord a fifth over the chord of the key that a secondary dominant's name says. */
function isSecondaryOf(kind: SecondaryKind, notes: readonly Spelling[], fifths: number): boolean {
  const root = chordRoot(notes, 'major');
  return root !== null && sameName(root, secondaryChord(scaleSpellings(fifths, 'major')[0]!, kind)[0]!);
}

/** Whether the key signature writes this note's sharp or flat. */
const isSignedBy = (note: Spelling, alter: 1 | -1, fifths: number): boolean => note.alter === alter && signatureAlter(fifths, note.step) === alter;

/** Whether a mark says what lies between its notes; a sign stands on one note, and one that the key signature changes; a chord's mark goes over all its notes. */
function markRight(mark: LessonMark, notes: readonly number[], written: readonly Spelling[], staff: StaffWriting): boolean {
  const fifths = fifthsAt(staff, mark.from);
  const from = written[mark.from]!, to = written[mark.to]!;
  const keys = notes[mark.to]! - notes[mark.from]!, letters = diatonicIndex(to) - diatonicIndex(from);
  if (isChord(mark.kind)) return chordRoot(written.slice(mark.from, mark.to + 1), mark.kind) !== null;
  if (isPlace(mark.kind) || isNumeral(mark.kind)) return inKey(mark, mark.kind, written, fifths);
  if (isCadence(mark.kind)) return mark.to === mark.from + 5 && CADENCES[mark.kind].every((numeral, i) => inKey({ ...mark, from: mark.from + 3 * i, to: mark.from + 3 * i + 2 }, numeral, written, fifths));
  if (isFigure(mark.kind)) return figureRight(mark.kind, mark, written, { ...staff, fifths });
  if (isScale(mark.kind)) return isWhole(written.slice(mark.from, mark.to + 1), mark.kind);
  switch (mark.kind) {
    case 'flatFifth': {
      const fifth = scaleSpellings(fifths, 'major')[4]!;
      return mark.from === mark.to && sameName(from, { ...fifth, alter: fifth.alter - 1 });
    }
    case 'turned':
      return isTurned(written.slice(mark.from, mark.to + 1));
    case 'signature':
      return mark.from === mark.to && signsOfKey(from) !== null;
    case 'sharp':
    case 'flat':
      return mark.from === mark.to && isSignedBy(from, mark.kind === 'sharp' ? 1 : -1, fifths);
    case 'half':
      return Math.abs(keys) === 1;
    case 'whole':
      return Math.abs(keys) === 2;
    case 'majorThird':
    case 'minorThird':
    case 'augmentedSecond':
    case 'perfectFourth':
    case 'perfectFifth':
    case 'augmentedFourth':
    case 'diminishedFifth': {
      const [on, up] = INTERVALS[mark.kind];
      return Math.abs(letters) === on && Math.abs(keys) === up;
    }
    case 'same':
      return keys === 0 && letters !== 0;
    default:
      return Math.abs(letters) === intervalOf(mark.kind)! - 1;
  }
}

/** A staff's marks that still say what is there: a teacher who changes the notes leaves the marks behind, and a false one must not stand. */
export function standingMarks(staff: StaffWriting & { notes: readonly number[]; marks: readonly LessonMark[] }): LessonMark[] {
  const written = spellingsOf(staff.notes, staff.names) ?? staff.notes.map((midi) => midiToSpelling(midi));
  return staff.marks.filter((mark) => written[mark.from] !== undefined && written[mark.to] !== undefined && markRight(mark, staff.notes, written, staff));
}

/** What is wrong with what is written over a step's notes, or null. */
const wrongWriting = (written: readonly Spelling[], step: StaffWriting): string | null =>
  wrongArcs(written.length, step) ?? wrongChange(written.length, step) ?? wrongPhrase(written.length, step, written.map(spellingToMidi)) ?? wrongOrnamentKeys(written, step) ?? wrongLead(written, step);

/**
 * Validate lessons against the catalog: each lesson's shape, a topic and needs the catalog knows, one lesson per topic,
 * every line a known string key (`isKey`), every mark between two of its step's notes, and the topic graph they make with
 * the catalog (no loop of needs or of encompassing links, core_14.AC1).
 */
export function loadLessons(jsons: readonly unknown[], catalog: Catalog, isKey: (key: string) => boolean): Lesson[] {
  const topics = new Set(catalogTopicIds(catalog));
  const taught = new Set<string>();
  const lessons = jsons.map((json) => {
    // format 2 (core_17) reads back as the runner's steps; format 1 as it is
    const version = (json as { schemaVersion?: unknown } | null)?.schemaVersion;
    const lesson = lessonSchema.parse(version === 2 ? lessonFromSource(lessonSourceSchema.parse(json)) : json);
    const linked = (lesson.encompasses ?? []).flatMap((e) => [e.from, e.to]);
    for (const id of [lesson.topic, ...lesson.needs, ...linked]) if (!topics.has(id)) throw new Error(`lesson ${lesson.id}: ${id} is not in the catalog`);
    for (const e of lesson.encompasses ?? []) if (e.from !== lesson.topic) throw new Error(`lesson ${lesson.id}: encompasses only from its own topic ${lesson.topic}, not ${e.from}`);
    if (taught.has(lesson.topic)) throw new Error(`lesson ${lesson.id}: a lesson for ${lesson.topic} exists already`);
    taught.add(lesson.topic);
    for (const line of [lesson.show.line, lesson.pitfall.line, lesson.try.line, lesson.playAlong.line, lesson.check.line]) {
      if (line !== undefined && !isKey(line)) throw new Error(`lesson ${lesson.id}: the line ${line} has no string key`);
    }
    for (const step of [lesson.show, lesson.pitfall, lesson.playAlong]) {
      const written = spellingsOf(step.notes, step.names) ?? step.notes.map((m) => midiToSpelling(m));
      if (step.names !== undefined && written.map(noteName).join(' ') !== step.names) throw new Error(`lesson ${lesson.id}: the names ${step.names} are not its notes`);
      const { fingers, chords } = step;
      if (fingers !== undefined && fingers.length !== step.notes.length) throw new Error(`lesson ${lesson.id}: ${fingers.length} fingers for ${step.notes.length} notes`);
      if (chords !== undefined && chords.reduce((sum, n) => sum + n, 0) !== step.notes.length) throw new Error(`lesson ${lesson.id}: its chords hold other than its ${step.notes.length} notes`);
      if (step.rhythm !== undefined && !strikes(step.rhythm, step.notes)) throw new Error(`lesson ${lesson.id}: the rhythm ${step.rhythm} does not strike its ${step.notes.length} notes`);
      const wrong = wrongWriting(written, step);
      if (wrong) throw new Error(`lesson ${lesson.id}: ${wrong}`);
      for (const mark of step.marks) {
        const from = step.notes[mark.from], to = step.notes[mark.to];
        if (from === undefined || to === undefined) throw new Error(`lesson ${lesson.id}: a mark past its notes`);
        if (!markRight(mark, step.notes, written, step)) throw new Error(`lesson ${lesson.id}: a ${mark.kind} mark between ${from} and ${to} is not one`);
      }
    }
    return lesson;
  });
  lessonTopicGraph(catalog, lessons);
  return lessons;
}

/** The topic graph of the catalog and these lessons' needs and encompassing links (core_14 rule 1); throws on a loop. */
export function lessonTopicGraph(catalog: Catalog, lessons: readonly Lesson[]): TopicGraph {
  return topicGraph(
    catalogTopicIds(catalog),
    lessons.map((l) => ({ topic: l.topic, needs: l.needs })),
    lessons.flatMap((l) => l.encompasses ?? []),
  );
}

/**
 * `AX-3 provisional:` where step items are asked: the right hand from middle C, the shown note and the answer both between
 * B3 and D5, so the student reads them on the treble staff with no more than one ledger line.
 */
const STEP_STARTS = { up: { low: 60, high: 72 }, down: { low: 62, high: 74 } } as const;
/**
 * `AX-3 provisional:` the major scales asked, one octave up from the tonic in the right hand (up to A5): C and the sharp
 * keys G, D, A and E, until the lesson on all twelve asks them all.
 */
const SCALE_TONICS = [60, 67, 62, 69, 64] as const;
/** The twelve major keys by their signs, five flats (D flat) to six sharps (F sharp), each tonic from D flat 4 to B4. */
const ALL_KEYS = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6] as const;
/** `AX-3 provisional:` the minor keys asked by their signs, c to a, each tonic from C4 to A4 so the scale ends on A5 at the highest. */
const MINOR_KEYS = [-3, -2, -1, 0, 1] as const;
/** `AX-3 provisional:` the white keys an interval item lies between: middle C to A5, one hand on the treble staff. */
const INTERVAL_KEYS = Array.from({ length: 81 - 60 + 1 }, (_, i) => 60 + i).filter(isWhiteKey);
/** F5, the top line of the treble staff: the highest note an interval item asks to be read. */
const TREBLE_TOP = 77;
/** G5, over the staff's top line: the highest note shown where an interval wider than an octave is asked down, so a twelfth has a key to go to. */
const WIDE_TOP = 79;

/** `AX-3 provisional:` the lowest keys of the five-finger places a finger is asked in, by hand: C, G and F, all white. */
const FINGER_PLACES = { R: [60, 67, 65], L: [48, 43, 41] } as const;
/** The finger whose key is shown: the thumb, the middle or the little one, which a hand is placed by. */
const GIVEN_FINGERS = [1, 3, 5] as const;
const FIVE = [1, 2, 3, 4, 5] as const;
/** `AX-3 provisional:` the white keys a third and a triad are asked on: middle C to A4, so the fifth stays on the treble staff. */
const ROOTS = [60, 62, 64, 65, 67, 69] as const;

/** `AX-3 provisional:` the keys a diminished seventh is asked on, C sharp to A4: most stand on a sharp, the seventh note of a minor key. */
const DIMINISHED_ROOTS = [61, 63, 64, 66, 68, 69] as const;
/** `AX-3 provisional:` the major keys by their signs whose third and sixth notes are asked beside the minor key's on the same white key, C4 to A4. */
const PARALLEL_KEYS = [0, 2, 4, -1, 1, 3] as const;
/** The minor key on a note has three flats more, or three sharps fewer, than the major one. */
const MINOR_FIFTHS = 3;
/** The major keys asked by their signature alone, one to five signs: six or seven put a sign on a white key. */
const SIGNATURES_ASKED = [1, 2, 3, 4, 5, -1, -2, -3, -4, -5] as const;
/** `AX-3 provisional:` the keys whose neighbour on the circle is asked: a sharp more from up to three sharps, a flat more from up to three flats. */
const NEXT_KEYS = [[0, 1], [1, 1], [2, 1], [3, 1], [0, -1], [-1, -1], [-2, -1], [-3, -1]] as const;
/** The keys whose V7 is asked, up to three signs; its root stands from C4 to B4. */
const RESOLVE_KEYS = [0, 1, 2, 3, -1, -2, -3] as const;
/** The chord notes of V7 that lead on, the third and the seventh, with the letters and half steps each goes, and the places in the key it goes between. */
const LEADS = { third: [1, 1, 1, 7, 1], seventh: [3, -1, -1, 4, 3] } as const;
/** Another finger of a hand resting on five neighbouring white keys: a right hand's thumb is on the lowest, a left hand's on the highest. */
function fingerQuestions(hands: readonly ('R' | 'L')[]): LessonItem[] {
  return hands.flatMap((hand) => FINGER_PLACES[hand].flatMap((low) => {
    const keys = Array.from({ length: 12 }, (_, i) => low + i).filter(isWhiteKey).slice(0, 5);
    const keyOf = (finger: number) => keys[hand === 'R' ? finger - 1 : 5 - finger]!;
    return GIVEN_FINGERS.flatMap((given) => FIVE.filter((finger) => finger !== given).map((finger): LessonItem => ({
      shown: [keyOf(given)], answer: [keyOf(finger)], sign: String(finger), hand, fingers: { shown: [given], answer: [finger] },
    })));
  }));
}

/** The white-key triads of these kinds with their root (0), third (1) or fifth (2) lowest, that note between middle C and A4. */
function inverted(inversion: 0 | 1 | 2, kinds: readonly TriadKind[]): LessonItem[] {
  return [...ROOTS, 53, 55, 57].flatMap((midi) => kinds.flatMap((kind): LessonItem[] => {
    const root = midiToSpelling(midi), [third, fifth] = CHORDS[kind];
    const close = [root, above(root, 2, third), above(root, 4, fifth)];
    const written = [...close.slice(inversion), ...close.slice(0, inversion).map((note) => ({ ...note, octave: note.octave + 1 }))];
    const answer = written.map(spellingToMidi);
    // no lowest note is a B, so no symbol waits on the B or H setting
    if (!answer.every(isWhiteKey) || answer[0]! < 60 || answer[0]! > 69) return [];
    return [{ shown: answer.slice(0, 1), answer, spelled: { shown: written.slice(0, 1), answer: written }, chords: [3], sign: chordSymbol(written, kind)!.symbol }];
  }));
}

/** The same chords by the figures of their lowest note, whose chord symbol helps after a miss. */
const figured = (kind: BassFigure): LessonItem[] => inverted(BASS_FIGURES.indexOf(kind) as 0 | 1 | 2, DEFAULT_TRIADS).map((item) => ({ ...item, sign: FIGURES[kind].sign, helped: `${FIGURES[kind].sign} = ${item.sign!}` }));

/** `AX-3 provisional:` a mode is asked with one or two sharps or flats: with none it is only the white keys from its note on, which needs no thought of the mode. */
const between = (signs: number): boolean => signs === 1 || signs === 2;
/** Whether a scale is a mode, seven notes: the pentatonic ones and the blues scale have other numbers of them. */
export const isMode = (kind: ScaleKind): boolean => SCALES[kind].keys.length === MAJOR_SCALE.length;
/** What sets a scale apart: a mode by the major or minor key it is nearest to and the places that differ ("= Am: 6▲½"), the others by their places. */
export const scaleTells = (kind: ScaleKind, letter: string): string => (isMode(kind) ? `= ${letter}${SCALES[kind].minor ? CHORD_SYMBOL.minor : ''}: ${SCALES[kind].tells}` : SCALES[kind].tells);

/** `AX-3 provisional:` the lowest roots a figure is asked on, white keys all: an arpeggio's in the right hand, an accompaniment's in the left, all of it under middle C. */
const PATTERN_ROOTS: Readonly<Record<PatternKind, readonly number[]>> = { arpeggioUp: ROOTS, arpeggioDown: ROOTS, alberti: [48, 50, 52, 43, 45], waltz: [48, 50, 52, 43, 45], stride: [36, 38, 40], closeVoicing: [48, 50, 52, 53, 55], openVoicing: [41, 43, 45, 48, 50, 52] };
/** The slash chords asked: with the third in the bass, with the fifth, and with a note that is not in the chord; none that names a B or an H. */
const SLASHES = {
  third: [['C', 'major', 'E3'], ['F', 'major', 'A2'], ['D', 'major', 'F#3'], ['A', 'minor', 'C3'], ['D', 'minor', 'F3'], ['E', 'minor', 'G2']],
  fifth: [['C', 'major', 'G2'], ['F', 'major', 'C3'], ['G', 'major', 'D3'], ['D', 'major', 'A2'], ['A', 'minor', 'E3'], ['G', 'minor', 'D3']],
  other: [['F', 'major', 'G2'], ['C', 'major', 'D3'], ['G', 'major', 'A2'], ['G', 'major', 'F3'], ['D', 'major', 'C3'], ['A', 'minor', 'G2'], ['D', 'minor', 'C3']],
} as const;
const SLASH_GROUPS = ['third', 'fifth', 'other'] as const;
/** The chord of each bar of the twelve-bar blues. */
export const TWELVE_BARS: readonly NumeralKind[] = ['one', 'one', 'one', 'one', 'four', 'four', 'one', 'one', 'five', 'four', 'one', 'one'];
/** The bars asked, by the changes they are at: not 2 and 12, where many a blues has another chord (IV and V). */
const BLUES_ASKED = [[5, 6], [9], [10], [1, 3, 4, 7, 8, 11]] as const;
/** Melodies over a major chord by the places of its key, each with one passing and one neighbour tone, both on weak beats, among chord tones. */
const MELODIES = [[1, 2, 3, 4, 3], [3, 4, 5, 6, 5], [5, 4, 3, 2, 3], [5, 6, 5, 4, 3], [3, 2, 3, 4, 5], [3, 4, 3, 2, 1]] as const;

/** IV, the V that keeps its fifth and the V it falls into, by letters and half steps from the held note: it lies in the middle, or on top. */
const HELD_IN = {
  middle: [[[-2, -3], [0, 0], [3, 5]], [[-3, -5], [0, 0], [1, 2]], [[-3, -5], [-1, -1], [1, 2]]],
  top: [[[-4, -7], [-2, -3], [0, 0]], [[-6, -10], [-3, -5], [0, 0]], [[-6, -10], [-3, -5], [-1, -1]]],
} as const;

/** The key's first chord close together in the left hand, all of it from C3 to B3, a hand of its own under the melody. */
const underMelody = (tonic: Spelling): Spelling[] => chordOfKey(tonic, 'one').map((note) => ({ ...note, octave: 3 })).sort((a, b) => spellingToMidi(a) - spellingToMidi(b));

/** The tone of each kind in every melody and key: a passing or a neighbour one over the key's first chord, and the fourth held over from IV into V, on a strong beat. */
function toneQuestions(kind: ToneKind): LessonItem[] {
  return KEYS_NAMED.flatMap((fifths): LessonItem[] => {
    const scale = scaleSpellings(fifths, 'major'), tonic = scale[0]!;
    const asked = (shown: Spelling[], given: number[], tone: Spelling): LessonItem => ({ shown: shown.map(spellingToMidi), given, answer: [spellingToMidi(tone)], spelled: { shown, answer: [tone] }, fifths, named: kind, sign: letterOf(tonic) });
    if (kind === 'suspension') {
      return (['middle', 'top'] as const).map((place) => {
        const held = place === 'top' && spellingToMidi(tonic) + 12 <= HIGHEST_HELD ? above(tonic, 7, 12) : tonic;
        const [four, over, five] = HELD_IN[place].map((chord) => chord.map(([letters, keys]) => above(held, letters, keys)));
        return asked([...four!, ...four!, ...over!, ...five!], [3, 3, 3, 3], held);
      });
    }
    return MELODIES.map((places) => {
      const melody = places.map((place) => scale[place - 1]!);
      const at = places.findIndex((place, i) => i > 0 && i < 4 && ![1, 3, 5].includes(place) && isBetween(kind, melody.slice(i - 1, i + 2)));
      return asked([...underMelody(tonic), ...melody], [4, 1, 1, 1, 1], melody[at]!);
    });
  });
}
/** `AX-3 provisional:` the highest held note asked, F5. */
const HIGHEST_HELD = 77;

/** The major scales: on the first few tonics, or in all twelve keys, each in its own names. */
function majorScales(keys: Extract<LessonItems, { kind: 'majorScale' }>['keys']): LessonItem[] {
  if (keys !== 'all') return SCALE_TONICS.map((tonic) => ({ shown: [tonic], answer: MAJOR_SCALE.map((s) => tonic + s) }));
  return ALL_KEYS.map((fifths) => {
    const written = scaleSpellings(fifths, 'major'), answer = written.map(spellingToMidi);
    return { shown: answer.slice(0, 1), answer, spelled: { shown: written.slice(0, 1), answer: written } };
  });
}

/** The kinds asked by a name or a symbol of their own: figures, a bass note's figures, slash chords, the blues, tones out of the chord, places on the staff and of the hand, chord symbols of every kind. */
const NAMED_KINDS = ['pattern', 'figured', 'slash', 'blues', 'tone', 'staffPlace', 'position', 'symbol', 'harmony', 'secondary', 'nearest', 'crossing'] as const;
type NamedItems = Extract<LessonItems, { kind: (typeof NAMED_KINDS)[number] }>;
const isNamed = (items: LessonItems): items is NamedItems => (NAMED_KINDS as readonly string[]).includes(items.kind);

/** `AX-3 provisional:` the places of a hand asked by the letter under its lowest finger, by that key, white ones all. */
const HAND_PLACES = { R: [60, 62, 65, 67, 69], L: [48, 50, 41, 43, 45] } as const;
/** The key each finger lies on, in a hand on five neighbouring letters from `low` up. */
const placeOf = (hand: 'R' | 'L', finger: number): number => (hand === 'R' ? finger - 1 : 5 - finger);

/** One finger's key in a hand place told by its letter, over middle C or the C under it: not a key that is black in the major key there, which a place alone does not say, nor the C shown. */
function positionQuestions(hand: 'R' | 'L'): LessonItem[] {
  const shown = hand === 'R' ? 60 : 48;
  return HAND_PLACES[hand].flatMap((low) => {
    const root = midiToSpelling(low);
    return FIVE.flatMap((finger): LessonItem[] => {
      const at = placeOf(hand, finger), key = above(root, at, MAJOR_SCALE[at]!), midi = spellingToMidi(key);
      if (key.alter !== 0 || midi === shown) return [];
      return [{ shown: [shown], answer: [midi], chords: [1], turns: 'anywhere', fingers: { shown: [], answer: [finger] }, hand, named: 'position', number: finger, sign: letterOf(root), helped: `(${hand === 'R' ? 1 : 5} = ${letterOf(root)})` }];
    });
  });
}

/** A line or a space of the treble staff by its number from the bottom, over the lowest line's E, which is shown. */
const staffPlaces = (named: 'line' | 'space'): LessonItem[] => (named === 'line' ? [2, 3, 4, 5] : [1, 2, 3, 4]).map((number) => {
  const note: Spelling = { ...naturalAtPosition(2 * (number - 1) + (named === 'space' ? 1 : 0), 'treble'), alter: 0 };
  return { shown: [spellingToMidi({ step: 'E', alter: 0, octave: 4 })], answer: [spellingToMidi(note)], named, number, sign: '' };
});

/** What each symbol says of the major key on its root: the places of its notes. */
const SYMBOL_TELLS: Readonly<Partial<Record<ChordKind, string>>> = {
  major: '1 3 5', minor: `1 3${MARK.down}${MARK.half} 5`, diminished: `1 3${MARK.down}${MARK.half} 5${MARK.down}${MARK.half}`, augmented: `1 3 5${MARK.up}${MARK.half}`, suspendedFourth: '1 4 5',
  dominantSeventh: `1 3 5 7${MARK.down}${MARK.half}`, majorSeventh: '1 3 5 7', minorSeventh: `1 3${MARK.down}${MARK.half} 5 7${MARK.down}${MARK.half}`,
};

/** The chords of one kind by their symbol, told by the places of their notes while Try helps. */
function symbolQuestions(kind: (typeof SYMBOL_KINDS)[number]): LessonItem[] {
  const asked = kind === 'dominantSeventh' || kind === 'majorSeventh' || kind === 'minorSeventh' ? questions({ kind: 'seventh', kinds: [kind] }) : questions({ kind: 'triad', kinds: [kind] });
  return asked.map((q) => ({ ...q, helped: `${q.sign} = ${SYMBOL_TELLS[kind]}` }));
}

/** `AX-3 provisional:` the keys two intervals stand on, C4 to G4, white ones all. */
const HARMONY_LOWS = [60, 62, 64, 65, 67] as const;
/** Two intervals of white keys over one note, one of this kind and one of the other; which comes first turns with the question. */
function harmonyQuestions(asked: Harmony): LessonItem[] {
  const others = HARMONY_NUMBERS[asked === 'consonant' ? 'dissonant' : 'consonant'];
  return HARMONY_LOWS.flatMap((low, k) => HARMONY_NUMBERS[asked].flatMap((number, i): LessonItem[] => {
    const root = midiToSpelling(low), over = (n: number): Spelling[] => [root, midiToSpelling(whiteOver(low, n))];
    const answer = over(number), other = over(others[(k + i) % others.length]!), shown = (k + i) % 2 === 0 ? [...answer, ...other] : [...other, ...answer];
    // a tritone is dissonant whatever its number says
    if (shown.some((note) => Math.abs(spellingToMidi(note) - low) === 6)) return [];
    return [{ shown: shown.map(spellingToMidi), given: [2, 2], answer: answer.map(spellingToMidi), chords: [2], spelled: { shown, answer }, named: asked, sign: '', helped: `(${HARMONY_NUMBERS[asked].join(' ')})` }];
  }));
}
/** The white key `number` letters over a white one, both counted. */
const whiteOver = (low: number, number: number): number => Array.from({ length: 13 }, (_, i) => low + i).filter(isWhiteKey)[number - 1]!;

/** The three notes of a secondary dominant from its root: the major chord a fifth over the chord of the key it leads to, its root within the octave over the key's first note. */
function secondaryChord(tonic: Spelling, kind: SecondaryKind): Spelling[] {
  const [letters, keys] = NUMERAL_CHORDS[SECONDARY[kind].of], fifth = above(tonic, letters + 4, keys + 7), root = spellingToMidi(fifth) - spellingToMidi(tonic) >= 12 ? { ...fifth, octave: fifth.octave - 1 } : fifth;
  return [root, ...CHORDS.major.map((up, i) => above(root, 2 * (i + 1), up))];
}
/** A secondary dominant by its name in each major key where none of its notes is a sharp or a flat on a white key. */
const secondaryQuestions = (kind: SecondaryKind): LessonItem[] => KEYS_NAMED.flatMap((fifths): LessonItem[] => {
  const tonic = scaleSpellings(fifths, 'major')[0]!, written = secondaryChord(tonic, kind), { sign, tells } = SECONDARY[kind];
  if (written.some((note) => signOnWhite(note) || spellingToMidi(note) > HIGHEST_READ)) return [];
  return [{ shown: [spellingToMidi(tonic)], answer: written.map(spellingToMidi), spelled: { shown: [tonic], answer: written }, chords: [3], turns: true, fifths, sign: `${letterOf(tonic)}: ${sign}${MARK.up}`, helped: `${letterOf(tonic)}: ${sign} = ${tells}` }];
});

/** `AX-3 provisional:` the chords that follow each other in the keys of C, F and G, white keys all, by their roots' letters. */
const NEAR_CHORDS = [['C', 'Am'], ['C', 'F'], ['C', 'G'], ['Am', 'F'], ['Am', 'Dm'], ['Dm', 'G'], ['G', 'C'], ['G', 'Em'], ['F', 'C'], ['F', 'Dm'], ['Em', 'C'], ['Em', 'Am']] as const;
/** Where the chord to come lies nearest is asked between these keys, B3 and A5. */
const NEAR_RANGE = { low: 59, high: 81 } as const;
/** Whether a chord lies in that range. */
const inNearRange = (notes: readonly Spelling[]): boolean => spellingToMidi(notes[0]!) >= NEAR_RANGE.low && spellingToMidi(notes[2]!) <= NEAR_RANGE.high;
/** The three ways a white-key triad lies close together, in three octaves, wider than the range. */
function layings(symbol: string): Spelling[][] {
  const root = { ...parseNoteName(`${symbol[0]!}3`) }, tones = [root, ...CHORDS[symbol.endsWith('m') ? 'minor' : 'major'].map((keys, i) => above(root, 2 * (i + 1), keys))];
  const up = (note: Spelling, octaves: number): Spelling => ({ ...note, octave: note.octave + octaves });
  return [0, 1, 2].flatMap((octave) => [0, 1, 2].map((turn) => [...tones.slice(turn), ...tones.slice(0, turn).map((note) => up(note, 1))].map((note) => up(note, octave))));
}
/** The second chord from every laying of the first, where one laying of it is nearer than all the others; `helped`, what each note does, from the lowest up. */
function nearestQuestions([from, to]: (typeof NEAR_CHORDS)[number]): LessonItem[] {
  return layings(from).filter(inNearRange).flatMap((shown): LessonItem[] => {
    const moves = (notes: readonly Spelling[]) => notes.map((note, i) => spellingToMidi(note) - spellingToMidi(shown[i]!));
    const far = (notes: readonly Spelling[]) => moves(notes).reduce((sum, n) => sum + Math.abs(n), 0);
    const [best, next] = layings(to).sort((a, b) => far(a) - far(b));
    if (!best || !inNearRange(best) || (next && far(next) === far(best))) return [];
    const sign = `${from}${MARK.to}${to}`;
    return [{ shown: shown.map(spellingToMidi), given: [3], answer: best.map(spellingToMidi), chords: [3], spelled: { shown, answer: best }, sign: `${sign}: =`, helped: `${sign}: ${moves(best).map((n) => (n === 0 ? '=' : n > 0 ? MARK.up : MARK.down)).join(' ')}` }];
  });
}

/** How a hand goes past its end, up or down the keys: the thumb under finger 3 or 4, or one of them over the thumb. */
const CROSSINGS = { R: [{ up: true, under: true }, { up: false, under: false }], L: [{ up: true, under: false }, { up: false, under: true }] } as const;
/** `AX-3 provisional:` the keys a crossing is asked between, white ones all: middle C to A5, and F2 to A3 for the left hand, each hand on its own staff. */
const CROSSING_RANGE = { R: { low: 60, high: 81 }, L: { low: 41, high: 57 } } as const;
/** A crossing and one more finger, from each white key where all three keys are in the hand's range. */
function crossingQuestions(hand: 'R' | 'L', { up, under }: (typeof CROSSINGS)['R' | 'L'][number]): LessonItem[] {
  const { low, high } = CROSSING_RANGE[hand], white = Array.from({ length: high - low + 1 }, (_, i) => low + i).filter(isWhiteKey), way = up ? 1 : -1;
  return ([3, 4] as const).flatMap((other) => (under ? [2, 3, 4, 5] : [other - 1, 1]).flatMap((last) => white.flatMap((midi, at): LessonItem[] => {
    // the new place: the fingers after the thumb once it is under, or those before the one that crossed over
    const next = white[at + way], then = white[at + way * (1 + (under ? last - 1 : other - last))];
    if (next === undefined || then === undefined) return [];
    const fingers = under ? [other, 1, last] : [1, other, last];
    return [{ shown: [midi], answer: [next, then], fingers: { shown: fingers.slice(0, 1), answer: fingers.slice(1) }, hand, sign: `${fingers.join(MARK.to)}${up ? MARK.up : MARK.down}` }];
  })));
}

/** The questions of a kind asked by a name or a symbol. */
function namedQuestions(items: NamedItems): LessonItem[] {
  switch (items.kind) {
    case 'pattern':
      return items.patterns.flatMap((named) => (['major', 'minor'] as const).flatMap((mode) => PATTERN_ROOTS[named].map((midi): LessonItem => {
        const root = midiToSpelling(midi), strikes = patternOn(root, mode, named), written = strikes.flat();
        return { shown: [spellingToMidi(written[0]!)], answer: written.map(spellingToMidi), spelled: { shown: written.slice(0, 1), answer: written }, chords: strikes.map((strike) => strike.length), ...(named === 'waltz' ? { measure: 'three' } : {}), ...(named === 'openVoicing' ? { turns: 'open' } : {}), named, sign: `${letterOf(root)}${CHORD_SYMBOL[mode]}`, helped: PATTERNS[named].says };
      })));
    case 'figured':
      return BASS_FIGURES.flatMap(figured);
    case 'slash':
      return SLASH_GROUPS.flatMap((group) => SLASHES[group].map(([letter, kind, low]): LessonItem => {
        const [root, bass] = spelledNotes(`${letter}4 ${low}`) as [Spelling, Spelling], written = [bass, root, ...CHORDS[kind].map((keys, i) => above(root, 2 * (i + 1), keys))];
        const symbol = slashSymbol(written)!;
        return { shown: [spellingToMidi(root)], answer: written.map(spellingToMidi), spelled: { shown: [root], answer: written }, chords: [4], turns: 'overBass', sign: symbol, helped: `${symbol}: ${letterOf(bass)}${MARK.down} + ${symbol.split('/')[0]}` };
      }));
    case 'blues':
      return BLUES_ASKED.flat().flatMap((bar) => KEYS_NAMED.map((fifths): LessonItem => {
        const tonic = scaleSpellings(fifths, 'major')[0]!, numeral = TWELVE_BARS[bar - 1]!, written = chordOfKey(tonic, numeral);
        return { shown: [spellingToMidi(tonic)], answer: written.map(spellingToMidi), spelled: { shown: [tonic], answer: written }, chords: [3], turns: 'anywhere', fifths, named: 'blues', number: bar, sign: letterOf(tonic), helped: `= ${NUMERALS[numeral]}` };
      }));
    case 'tone':
      return TONE_KINDS.flatMap(toneQuestions);
    case 'staffPlace':
      return [...staffPlaces('line'), ...staffPlaces('space')];
    case 'position':
      return items.hands.flatMap(positionQuestions);
    case 'symbol':
      return items.kinds.flatMap(symbolQuestions);
    case 'harmony':
      return HARMONIES.flatMap(harmonyQuestions);
    case 'secondary':
      return items.of.flatMap(secondaryQuestions);
    case 'nearest':
      return NEAR_CHORDS.flatMap(nearestQuestions);
    case 'crossing':
      return items.hands.flatMap((hand) => CROSSINGS[hand].flatMap((way) => crossingQuestions(hand, way)));
  }
}

/** Every question a generator can ask. */
function questions(items: LessonItems): LessonItem[] {
  if (isNamed(items)) return namedQuestions(items);
  if (isKeyItems(items)) return keyGroups(items).flat();
  if (isPlaced(items)) return placedGroups(items).flat();
  if (items.kind === 'heard') return heardGroups(items).flat();
  switch (items.kind) {
    case 'step': {
      const { low, high } = STEP_STARTS[items.direction];
      const by = (items.direction === 'up' ? 1 : -1) * items.semitones;
      const letter = (midi: number) => diatonicIndex(midiToSpelling(midi));
      return Array.from({ length: high - low + 1 }, (_, i) => low + i)
        // a whole step is a next letter: D sharp to F, which only a flat would write right, is not asked
        .filter((from) => items.semitones === 1 || Math.abs(letter(from + by) - letter(from)) === 1)
        .map((from) => ({ shown: [from], answer: [from + by] }));
    }
    case 'majorScale':
      return majorScales(items.keys);
    case 'minorScale':
      return MINOR_KEYS.map((fifths) => {
        const natural = scaleSpellings(fifths, 'minor'), raised = { natural: [], harmonic: [6], melodic: [5, 6] }[items.form] as readonly number[];
        const up = natural.map((note, i) => (raised.includes(i) ? { ...note, alter: note.alter + 1 } : note));
        // the melodic one is asked up and down, for it comes down with the natural one's notes
        const written = items.form === 'melodic' ? [...up, ...natural.slice(0, -1).reverse()] : up;
        return { shown: [spellingToMidi(written[0]!)], answer: written.map(spellingToMidi), spelled: { shown: written.slice(0, 1), answer: written }, sign: `${written[0]!.step}${CHORD_SYMBOL.minor}${MARK.up}${items.form === 'harmonic' ? ` 7${MARK.half}8` : items.form === 'melodic' ? MARK.down : ''}` };
      });
    case 'relativeMinor':
      return KEYS_NAMED.map((fifths) => {
        const [low] = scaleSpellings(fifths, 'major');
        const major = spellingToMidi(low!) - 3 < 60 ? { ...low!, octave: low!.octave + 1 } : low!;
        const minor = above(major, -2, -3);
        return { shown: [spellingToMidi(major)], answer: [spellingToMidi(minor)], spelled: { shown: [major], answer: [minor] }, fifths, sign: `${letterOf(major)}→?${CHORD_SYMBOL.minor}` };
      });
    case 'place':
      return items.places.flatMap((place) => KEYS_NAMED.map((fifths) => {
        const scale = scaleSpellings(fifths, 'major'), tonic = scale[0]!, asked = scale[place - 1]!;
        return { shown: [spellingToMidi(tonic)], answer: [spellingToMidi(asked)], spelled: { shown: [tonic], answer: [asked] }, fifths, sign: `${letterOf(tonic)}: ${place}${MARK.up}` };
      }));
    case 'parallel':
      return [3, 6].flatMap((place) => (['major', 'minor'] as const).flatMap((mode) => PARALLEL_KEYS.map((key) => {
        const scale = scaleSpellings(mode === 'major' ? key : key - MINOR_FIFTHS, mode), tonic = scale[0]!, asked = scale[place - 1]!;
        return { shown: [spellingToMidi(tonic)], answer: [spellingToMidi(asked)], spelled: { shown: [tonic], answer: [asked] }, sign: `${letterOf(tonic)}${CHORD_SYMBOL[mode]}: ${place}${MARK.up}` };
      })));
    case 'signature':
      return [...SIGNATURES_ASKED.map((fifths): LessonItem => {
        // the last sharp is the key's seventh note, just under its first; the last flat its fourth, over it
        const tonic = scaleSpellings(fifths, 'major')[0]!, last = fifths > 0 ? above(tonic, -1, -1) : above(tonic, 3, 5);
        return { shown: [spellingToMidi(last)], answer: [spellingToMidi(tonic)], spelled: { shown: [last], answer: [tonic] }, fifths, sign: `?${MARK.to}1${fifths > 0 ? MARK.up : MARK.down}`, helped: `${fifths > 0 ? 7 : 4}${MARK.to}1${fifths > 0 ? MARK.up : MARK.down}` };
      }), ...NEXT_KEYS.map(([fifths, by]): LessonItem => {
        // down a fifth from a low note would leave the treble staff: then an octave higher
        const low = scaleSpellings(fifths, 'major')[0]!, tonic = by < 0 && spellingToMidi(low) < 67 ? { ...low, octave: low.octave + 1 } : low, next = above(tonic, 4 * by, 7 * by);
        return { shown: [spellingToMidi(tonic)], answer: [spellingToMidi(next)], spelled: { shown: [tonic], answer: [next] }, fifths, sign: `+${by > 0 ? `♯${MARK.up}` : `♭${MARK.down}`}` };
      })];
    case 'invert':
      return [2, 3, 4, 5, 6, 7].flatMap((number) => ROOTS.flatMap((low) => {
        const high = INTERVAL_KEYS[INTERVAL_KEYS.indexOf(low) + number - 1]!, written = [high, low + 12].map((midi) => midiToSpelling(midi));
        // the tritone turns into itself, and has its own lesson (F4)
        if (high - low === 6) return [];
        return [{ shown: [low, high], given: [2], answer: [high, low + 12], spelled: { shown: [midiToSpelling(low), written[0]!], answer: written }, chords: [2], sign: `${number}${MARK.to}?${MARK.up}` }];
      }));
    case 'resolve':
      return (['seventh', 'third'] as const).flatMap((tone) => RESOLVE_KEYS.map((fifths) => {
        const tonic = scaleSpellings(fifths, 'major')[0]!, fifth = above(tonic, 4, 7), root = spellingToMidi(fifth) > 71 ? { ...fifth, octave: fifth.octave - 1 } : fifth;
        const chord = [root, ...CHORDS.dominantSeventh.map((keys, i) => above(root, 2 * (i + 1), keys))], [place, letters, keys, from, to] = LEADS[tone];
        const shown = [...chord, chord[place]!], answer = above(chord[place]!, letters, keys);
        return { shown: shown.map(spellingToMidi), given: [4, 1], answer: [spellingToMidi(answer)], spelled: { shown, answer: [answer] }, fifths, sign: `${from}${MARK.to}?`, helped: `${from}${MARK.to}${to}` };
      }));
    case 'numeral':
      return (items.chords ?? DEFAULT_NUMERALS).flatMap((numeral) => KEYS_NAMED.flatMap((fifths) => {
        const tonic = scaleSpellings(fifths, 'major')[0]!, written = chordOfKey(tonic, numeral);
        // no chord goes over C6, the last ledger line taught
        if (written.some((note) => spellingToMidi(note) > HIGHEST_READ)) return [];
        return [{ shown: [spellingToMidi(tonic)], answer: written.map(spellingToMidi), spelled: { shown: [tonic], answer: written }, chords: [3], turns: true, fifths, sign: `${letterOf(tonic)}: ${NUMERALS[numeral]}${numeral === 'one' ? '' : MARK.up}` }];
      }));
    case 'cadence':
      return CADENCE_KINDS.flatMap((cadence) => KEYS_NAMED.flatMap((fifths) => {
        const tonic = scaleSpellings(fifths, 'major')[0]!, written = CADENCES[cadence].flatMap((numeral) => chordOfKey(tonic, numeral));
        if (written.some((note) => spellingToMidi(note) > HIGHEST_READ)) return [];
        return [{ shown: [spellingToMidi(tonic)], answer: written.map(spellingToMidi), spelled: { shown: [tonic], answer: written }, chords: [3, 3], turns: true, fifths, cadence, sign: `${letterOf(tonic)}:` }];
      }));
    case 'progression':
      return items.of.flatMap((numerals) => KEYS_NAMED.flatMap((fifths) => {
        const tonic = scaleSpellings(fifths, 'major')[0]!, written = numerals.flatMap((numeral) => chordOfKey(tonic, numeral));
        if (written.some((note) => spellingToMidi(note) > HIGHEST_READ)) return [];
        return [{ shown: [spellingToMidi(tonic)], answer: written.map(spellingToMidi), spelled: { shown: [tonic], answer: written }, chords: numerals.map(() => 3), turns: true, fifths, sign: `${letterOf(tonic)}: ${[...numerals.slice(0, -1).map((numeral) => NUMERALS[numeral]), '?'].join(' ')}`, helped: `${letterOf(tonic)}: ${numerals.map((numeral) => NUMERALS[numeral]).join(' ')}` }];
      }));
    case 'scale':
      return items.scales.flatMap((scale) => ROOTS.flatMap((midi) => {
        const first = midiToSpelling(midi), written = scaleOn(first, scale);
        if (written.some(signOnWhite) || (isMode(scale) && !between(written.filter((note) => note.alter !== 0).length))) return [];
        const five = scale === 'majorFive' || scale === 'minorFive';
        const sign = scale === 'minorPentatonic' || scale === 'minorFive' ? letterOf(first).toLowerCase() : letterOf(first);
        return [{ shown: [midi], answer: written.map(spellingToMidi), spelled: { shown: [first], answer: written }, ...(five ? { fingers: { shown: [1], answer: FIVE } } : {}), scale, sign, helped: scaleTells(scale, letterOf(first)) }];
      }));
    case 'seventh':
      return items.kinds.flatMap((kind) => (kind === 'diminishedSeventh' ? DIMINISHED_ROOTS : ROOTS).flatMap((midi) => {
        const root = midiToSpelling(midi), written = [root, ...CHORDS[kind].map((keys, i) => above(root, chordLetters(kind)[i]!, keys))];
        if (written.some(signOnWhite)) return [];
        // the ninth may be played as the second beside the root, as most hands do
        return [{ shown: [midi], answer: written.map(spellingToMidi), spelled: { shown: [root], answer: written }, chords: [4], ...(kind === 'addedNinth' ? { turns: 'overRoot' as const } : {}), sign: `${letterOf(root)}${CHORD_SYMBOL[kind]}` }];
      }));
    case 'read':
      return items.of.map((phrase) => {
        const written = spelledNotes(phrase.notes);
        const notes = written.map(spellingToMidi), { measure } = phrase, asked = playedAs(written, phrase);
        return { shown: notes, ...asked, read: true, ...(measure ? { measure } : {}), ...phraseWriting(phrase), ...(asked.path && phrase.symbols ? { turns: 'underTune' as const } : {}), ...(items.touch ? { touch: true } : {}), ...(items.memory ? { memory: true } : {}), ...(items.firstSight ? { firstSight: true } : {}), ...(phrase.ties ? { ties: phrase.ties } : {}), ...(phrase.slurs ? { slurs: phrase.slurs } : {}), ...(phrase.change ? { change: phrase.change } : {}), ...(phrase.fifths === undefined ? {} : { fifths: phrase.fifths }) };
      });
    case 'interval':
      return items.numbers.flatMap((number) => INTERVAL_KEYS.slice(0, INTERVAL_KEYS.length - (number - 1)).flatMap((low, i) => {
        const high = INTERVAL_KEYS[i + number - 1]!;
        // a tritone (F to B) is no plain fourth, nor its turning a plain fifth: left out until it has its lesson (F4)
        if (high - low === 6) return [];
        const helped = (way: string) => (number > 8 ? { helped: compoundSum(number, way) } : {});
        return [
          ...(items.direction === 'down' ? [] : [{ shown: [low], answer: [high], sign: `${number}${MARK.up}`, ...helped(MARK.up) }]),
          ...(items.direction === 'up' || high > (number > 8 ? WIDE_TOP : TREBLE_TOP) ? [] : [{ shown: [high], answer: [low], sign: `${number}${MARK.down}`, ...helped(MARK.down) }]),
        ];
      }));
    case 'rhythm':
      return items.bars.flatMap((bar) => barsOf(items, bar));
    case 'finger':
      return fingerQuestions(items.hands);
    case 'third':
      return ROOTS.flatMap((midi) => [4, 3].map((keys) => {
        const root = midiToSpelling(midi), top = above(root, 2, keys);
        return { shown: [midi], answer: [midi + keys], spelled: { shown: [root], answer: [top] }, sign: Array.from({ length: keys }, () => MARK.half).join(' ') + MARK.up };
      }));
    case 'perfect':
      return [...ROOTS, 71].flatMap((midi) => (['perfectFourth', 'perfectFifth'] as const).map((kind) => {
        const root = midiToSpelling(midi), [letters, keys] = INTERVALS[kind];
        return { shown: [midi], answer: [midi + keys], spelled: { shown: [root], answer: [above(root, letters, keys)] }, sign: `${letters + 1}${MARK.up}` };
      }));
    case 'tritone':
      // the perfect ones among them, so the sign must be read: not every answer is six half steps up
      return [...questions({ kind: 'perfect' }), ...[...ROOTS, 71].flatMap((midi) => (['augmentedFourth', 'diminishedFifth'] as const).flatMap((kind) => {
        const root = midiToSpelling(midi), [letters, keys] = INTERVALS[kind], top = above(root, letters, keys);
        if (signOnWhite(top)) return [];
        return [{ shown: [midi], answer: [midi + keys], spelled: { shown: [root], answer: [top] }, sign: `${letters + 1}${kind === 'augmentedFourth' ? '+' : '°'}${MARK.up}` }];
      }))];
    case 'triad':
      if (items.inversions) return items.inversions.flatMap((inversion) => inverted(inversion, items.kinds ?? DEFAULT_TRIADS));
      return ROOTS.flatMap((midi) => (items.kinds ?? DEFAULT_TRIADS).flatMap((kind) => {
        const root = midiToSpelling(midi), letters = chordLetters(kind);
        const written = [root, ...CHORDS[kind].map((keys, i) => above(root, letters[i]!, keys))];
        // a chord whose sharp or flat is a white key (F A flat C flat) is not asked
        if (written.some(signOnWhite)) return [];
        // the chord's symbol: the root's letter, alone for major (no root is a B, so no name waits on the B or H setting)
        return [{ shown: [midi], answer: written.map(spellingToMidi), spelled: { shown: [root], answer: written }, chords: [3], sign: `${root.step}${CHORD_SYMBOL[kind]}` }];
      }));
  }
}

/** The lowest and highest key a generator can show or ask. */
export function itemsRange(items: LessonItems): { low: number; high: number } {
  const keys = questions(items).flatMap((q) => [...q.shown, ...q.answer]);
  return { low: Math.min(...keys), high: Math.max(...keys) };
}

/** `drawGroups` of the kinds asked by a name or a symbol. */
function namedGroups(items: NamedItems): LessonItem[][] {
  if (items.kind === 'pattern') return items.patterns.flatMap((named) => ['', CHORD_SYMBOL.minor].map((mode) => questions({ kind: 'pattern', patterns: [named] }).filter((q) => q.sign!.slice(1) === mode)));
  if (items.kind === 'figured') return BASS_FIGURES.map(figured);
  if (items.kind === 'slash') return SLASH_GROUPS.map((group) => questions(items).filter((q) => SLASHES[group].some(([letter, kind, low]) => q.sign === `${letter}${CHORD_SYMBOL[kind]}/${letterOf(parseNoteName(low))}`)));
  if (items.kind === 'blues') return BLUES_ASKED.map((bars) => questions(items).filter((q) => (bars as readonly number[]).includes(q.number!)));
  if (items.kind === 'tone') return TONE_KINDS.map(toneQuestions);
  if (items.kind === 'staffPlace') return [staffPlaces('line'), staffPlaces('space')];
  if (items.kind === 'position') return items.hands.map(positionQuestions);
  if (items.kind === 'harmony') return HARMONIES.map(harmonyQuestions);
  if (items.kind === 'secondary') return items.of.map(secondaryQuestions);
  if (items.kind === 'nearest') return NEAR_CHORDS.map(nearestQuestions);
  if (items.kind === 'crossing') return items.hands.flatMap((hand) => CROSSINGS[hand].map((way) => crossingQuestions(hand, way)));
  return items.kinds.map(symbolQuestions);
}

/** The bars one text of a rhythm asks. */
const barsOf = ({ heard }: Extract<LessonItems, { kind: 'rhythm' }>, bar: string): LessonItem[] => rhythmItems(bar).map((item) => (heard ? { ...item, unseen: true } : item));

/** Whether phrases go round in turn, so a short check has none twice: those with ties, a new key or clef, an octave line, repeats, signs of the road, a touch, or read at first sight. */
const goInTurn = ({ touch, firstSight, of }: Extract<LessonItems, { kind: 'read' }>): boolean => (touch ?? firstSight) === true || of.some((phrase) => phrase.ties ?? phrase.change ?? phrase.repeats ?? phrase.road ?? phrase.clefChanges ?? phrase.octaves);

/** The questions a draw goes round in turn, where some are the point of the lesson: a rhythm's texts, a chord's inversions or else its kinds, the scales, the progressions, the figures, the slash chords by their bass, the blues by its changes, the tones not in a chord, the cadences, the ways the circle of fifths is asked, the intervals to turn over, the notes of V7 that lead on, the third and the sixth of major and minor, the tritone's two names and the perfect fourth and fifth, the minor keys, the places in a key, and of the perfect intervals the two that need a black key. */
function drawGroups(items: LessonItems): LessonItem[][] | null {
  if (isNamed(items)) return namedGroups(items);
  if (isKeyItems(items)) return keyGroups(items);
  if (isPlaced(items)) return placedGroups(items);
  if (items.kind === 'heard') return heardGroups(items);
  if (items.kind === 'rhythm') return items.bars.map((bar) => barsOf(items, bar));
  if (items.kind === 'place') return items.places.map((place) => questions({ kind: 'place', places: [place] }));
  if (items.kind === 'numeral') return (items.chords ?? DEFAULT_NUMERALS).map((numeral) => questions(items).filter((q) => q.sign!.split(' ')[1]!.replace(MARK.up, '') === NUMERALS[numeral]));
  if (items.kind === 'cadence') return CADENCE_KINDS.map((cadence) => questions(items).filter((q) => q.cadence === cadence));
  if (items.kind === 'read') return goInTurn(items) ? questions(items).map((item) => [item]) : null;
  if (items.kind === 'interval' && items.numbers.some((number) => number > 8)) return items.numbers.map((number) => questions({ ...items, numbers: [number] }));
  if (items.kind === 'scale') return items.scales.map((scale) => questions({ kind: 'scale', scales: [scale] }));
  if (items.kind === 'progression') return items.of.map((numerals) => questions({ kind: 'progression', of: [numerals] }));
  if (items.kind === 'tritone') return ['4+', '5°', '4', '5'].map((sign) => questions(items).filter((q) => q.sign === `${sign}${MARK.up}`));
  if (items.kind === 'invert' || items.kind === 'resolve' || items.kind === 'parallel' || items.kind === 'signature') {
    // an interval's number; the seventh and the third of V7; from sharps, from flats, a sharp and a flat more; the third and the sixth, each major and minor
    const all = questions(items), of = (q: LessonItem) => (items.kind !== 'parallel' ? q.sign! : `${q.sign!.includes(`${CHORD_SYMBOL.minor}:`)} ${q.sign!.split(' ')[1]}`);
    return [...new Set(all.map(of))].map((group) => all.filter((q) => of(q) === group));
  }
  if (items.kind === 'seventh') return items.kinds.length === 1 ? questions(items).map((q) => [q]) : items.kinds.map((kind) => questions({ kind: 'seventh', kinds: [kind] }));
  if (items.kind === 'triad' && items.inversions) return items.inversions.map((inversion) => questions({ ...items, inversions: [inversion] }));
  if (items.kind === 'triad') return (items.kinds ?? DEFAULT_TRIADS).map((kind) => questions({ kind: 'triad', kinds: [kind] }));
  if (items.kind === 'minorScale' || items.kind === 'relativeMinor') return questions(items).map((q) => [q]);
  if (items.kind !== 'perfect') return null;
  const all = questions(items), black = all.filter((q) => !isWhiteKey(q.answer[0]!)), white = all.filter((q) => isWhiteKey(q.answer[0]!));
  return [...black.map((q) => [q]), ...['4', '5'].map((number) => white.filter((q) => q.sign!.startsWith(number)))];
}

/** `count` items, one of each group in its turn, in a new order each time round, so a check leaves none out; no item twice in a row, nor again while its group has another. */
function groupDraw(groups: readonly LessonItem[][], random: Random, count: number, after: LessonItem | null): LessonItem[] {
  // a chord's keys stand in the order they were struck in
  const sounds = ({ heard, answer, chords }: LessonItem) => heard && asWritten(answer, chords);
  const same = (a: LessonItem | null | undefined, b: LessonItem) => a != null && JSON.stringify([a.shown, a.sign, a.cadence, a.scale, a.named, a.number, a.rhythm, sounds(a)]) === JSON.stringify([b.shown, b.sign, b.cadence, b.scale, b.named, b.number, b.rhythm, sounds(b)]);
  const out: LessonItem[] = [], fresh = groups.map((group) => [...group]);
  let left: number[] = [], previous = after;
  while (out.length < count) {
    if (left.length === 0) left = groups.map((_, i) => i);
    const open = left.filter((i) => groups[i]!.some((q) => !same(previous, q)));
    const at = random.pick(open.length > 0 ? open : left);
    left.splice(left.indexOf(at), 1);
    if (!fresh[at]!.some((q) => !same(previous, q))) fresh[at] = [...groups[at]!];
    const choice = fresh[at]!.filter((q) => !same(previous, q));
    const item = random.pick(choice.length > 0 ? choice : groups[at]!);
    fresh[at] = fresh[at]!.filter((q) => !same(item, q));
    previous = item;
    out.push(item);
  }
  return out;
}

/** Whether only the lesson itself asks this, not Kiur's cards or a test: how the keys are held and struck, what is found by ear or played from memory, a piece put together from its bars, and a bar tapped in time. */
export const staysInLesson = (items: LessonItems): boolean => items.kind === 'rhythm' || items.kind === 'heard' || (items.kind === 'read' && (items.touch ?? items.memory ?? items.inOrder) === true);

/**
 * `count` items of a generator, drawn by `seed` (the same seed gives the same items), never the same question twice in a
 * row; `after` is the question just before them, if any.
 */
export function lessonItems(items: LessonItems, seed: string, count: number, after: LessonItem | null = null): LessonItem[] {
  if (items.kind === 'read' && items.inOrder) {
    const same = (q: LessonItem) => JSON.stringify([q.shown, q.beats, q.fifths, q.words]), all = questions(items), from = after === null ? 0 : all.findIndex((q) => same(q) === same(after)) + 1;
    return Array.from({ length: count }, (_, i) => all[(from + i) % all.length]!);
  }
  const random = Random.derive('lesson', seed);
  const groups = drawGroups(items);
  if (groups) return groupDraw(groups, random, count, after);
  const all = questions(items);
  const key = (notes: readonly number[]) => notes.join(' ');
  const own = (q: LessonItem) => key(q.shown);
  const out: LessonItem[] = [];
  let previous = after === null ? null : key(after.shown);
  for (let i = 0; i < count; i++) {
    const item = random.pick(all.filter((q) => own(q) !== previous));
    previous = own(item);
    out.push(item);
  }
  return out;
}
