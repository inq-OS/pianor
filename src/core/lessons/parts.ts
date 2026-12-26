/**
 * The parts a lesson is written of, in both formats (format 1 in `lesson.ts`, format 2 in `source.ts`): a key, a mark between
 * two of a step's notes, an encompassing link, and the generators that make a step's items. Pure: no DOM, no engine.
 */
import { KEY_RANGE } from './keyRange';
import { wrongOrnamentKeys } from './ornament';
import { isRhythm } from './rhythm';
import { z } from 'zod';
import type { Hairpin } from '../chart/directions';
import type { OctaveLine } from '../chart/octaveLines';
import type { RoadMark } from '../chart/roadMap';
import { beatsSchema, clefChangesSchema, hairpinsSchema, gracesSchema, lowerSchema, motifAgain, octavesSchema, pedalsSchema, repeatsSchema, roadSchema, signsSchema, symbolsSchema, untoldTouch, wordsSchema, wrongPhrase, type BarsTwice, type StaffSign } from './phrase';
import { isOrnamentSign } from './ornament';
import { ALONG_ASKED, placesAsked, wrongLead, type AlongAsked } from './along';
import { DANCE_BARS, danceAsked, isDance, type Dance } from './dances';
import { FORM_ASKED, isFormAsked, isVoiceAsked, partAsked, VOICE_ASKED, voicePlaces, wrongParts, type FormAsked, type VoiceAsked } from './form';
import { beatsInBar, strikesOf } from './strikes';
import { isSignMark, SIGN_KINDS, type SignKind } from './signMarks';
import { noteName, parseNoteName, spellingToMidi, type Spelling } from '../chart/pitch';

export { KEY_RANGE };

export const keySchema = z.number().int().min(KEY_RANGE.low).max(KEY_RANGE.high);
/** What lies between two notes: a half or a whole step (keys), or an interval by its number (letters, both ends counted), or on one note the sign its key signature gives it; a third and a perfect fourth or fifth by its half steps; and on a chord its kind, whichever of its notes is lowest; `same`, one key by two names; `augmentedSecond`, the harmonic minor's wide step, a next letter three half steps on. On one note, its place in the key (`tonic` 1 to `leading` 7), and on a chord of the key the place its root has (`one` to `seven`: I, ii, iii, IV, V, vi, vii°). The tritone as a fourth or a fifth (six half steps), and over two chords the cadence they make. A suspended chord has a fourth or a second in place of its third. `signature`, on one note, the sharps or flats of the major key that begins on it. `turned`, over an interval and the same one with its lower note an octave up. A chord with a note added to its triad (`addedSixth`, `minorAddedSixth`, `addedNinth`). Over a whole scale, first note to its octave, the scale's name (`SCALES`); `flatFifth`, on one note, the fifth of the key a half step lower, the blues scale's own note. Over a chord's notes in a figure, the figure's name (`PATTERNS`). `slash`, a chord over a bass note of its own. The tones of a melody that are not in the chord: each on the one note it names, `passing` and `neighbour` between two of the chord's, `suspension` held over from the chord before. `line` and `space`, on one note, where on the staff it stands, counted from the bottom; `position`, over five neighbouring letters under one hand, the place named by its lowest. `ninth` to `twelfth`, an interval wider than an octave. `tie`, on a note held on into a second one, and `slur`, over the notes joined under its bow. `consonant` and `dissonant`, over the two notes of an interval; `fiveOfTwo` to `fiveOfSix`, over the major chord a fifth above that chord of the key; `thumbUnder` and `crossOver`, from one finger to the next where the thumb goes under it, or it over the thumb. `borrowedFour` to `germanSixth`, over a chord from outside the major key (`ALTERED`); a ninth, an eleventh or a thirteenth chord. `motif`, over the notes the next ones copy higher or lower, or that come again later, `sequence`, over such a copy; `question` and `reply`, over a phrase that ends off the key's first note, or on it. `figureFive` to `figureSixFour`, over a chord whose lowest note comes first, the figures a bass player reads it from. How a phrase is played and built: `signMarks.ts`. */
export const MARK_KINDS = ['half', 'whole', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'octave', 'sharp', 'flat', 'majorThird', 'minorThird', 'perfectFourth', 'perfectFifth', 'major', 'minor', 'diminished', 'augmented', 'same', 'augmentedSecond', 'dominantSeventh', 'majorSeventh', 'minorSeventh', 'halfDiminishedSeventh', 'diminishedSeventh', 'tonic', 'supertonic', 'mediant', 'subdominant', 'dominant', 'submediant', 'leading', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'augmentedFourth', 'diminishedFifth', 'perfectCadence', 'plagalCadence', 'imperfectCadence', 'interruptedCadence', 'suspendedFourth', 'suspendedSecond', 'signature', 'turned', 'addedSixth', 'minorAddedSixth', 'addedNinth', 'majorPentatonic', 'minorPentatonic', 'blues', 'dorian', 'phrygian', 'lydian', 'mixolydian', 'locrian', 'flatFifth', 'arpeggioUp', 'arpeggioDown', 'alberti', 'waltz', 'stride', 'slash', 'passing', 'neighbour', 'suspension', 'line', 'space', 'position', 'ninth', 'tenth', 'eleventh', 'twelfth', 'majorFive', 'minorFive', 'wholeTone', 'closeVoicing', 'openVoicing', 'tie', 'slur', 'consonant', 'dissonant', 'fiveOfTwo', 'fiveOfFive', 'fiveOfSix', 'thumbUnder', 'crossOver', 'borrowedFour', 'borrowedSix', 'borrowedSeven', 'neapolitan', 'italianSixth', 'germanSixth', 'dominantNinth', 'majorNinth', 'minorNinth', 'dominantEleventh', 'dominantThirteenth', 'motif', 'sequence', 'question', 'reply', 'figureFive', 'figureSix', 'figureSixFour', ...SIGN_KINDS] as const;
export type MarkKind = (typeof MARK_KINDS)[number];
export const markSchema = z.object({ from: z.number().int().min(0), to: z.number().int().min(0), kind: z.enum(MARK_KINDS) });

/** The chords of three notes a chord's mark and the triad items know; a suspended one has a fourth or a second in place of its third. */
export const TRIAD_KINDS = ['major', 'minor', 'diminished', 'augmented', 'suspendedFourth', 'suspendedSecond'] as const;
export type TriadKind = (typeof TRIAD_KINDS)[number];
/** The chords asked side by side by their symbols alone. */
export const SYMBOL_KINDS = ['major', 'minor', 'diminished', 'augmented', 'suspendedFourth', 'dominantSeventh', 'majorSeventh', 'minorSeventh'] as const satisfies readonly MarkKind[];
/** The seventh chords, four notes: a triad and a third on top. */
export const SEVENTH_KINDS = ['dominantSeventh', 'majorSeventh', 'minorSeventh', 'halfDiminishedSeventh', 'diminishedSeventh'] as const;
export type SeventhKind = (typeof SEVENTH_KINDS)[number];
/** A major or a minor triad and one note more: the sixth over its root, or the ninth. */
export const ADDED_KINDS = ['addedSixth', 'minorAddedSixth', 'addedNinth'] as const;
export type AddedKind = (typeof ADDED_KINDS)[number];
/** The chords of five notes, a third on top of a seventh chord. */
export const NINTH_KINDS = ['dominantNinth', 'majorNinth', 'minorNinth'] as const;
export type NinthKind = (typeof NINTH_KINDS)[number];
/** The dominant chords that go further up, as they are played: an eleventh leaves out its third and fifth, a thirteenth its fifth and ninth. `AX-3 provisional:` shown, not asked, for what is left out is the player's choice. */
export const EXTENDED_KINDS = ['dominantEleventh', 'dominantThirteenth'] as const;
export type ChordKind = TriadKind | SeventhKind | AddedKind | NinthKind | (typeof EXTENDED_KINDS)[number];
export const isChord = (kind: MarkKind): kind is ChordKind => ([...TRIAD_KINDS, ...SEVENTH_KINDS, ...ADDED_KINDS, ...NINTH_KINDS, ...EXTENDED_KINDS] as readonly MarkKind[]).includes(kind);
/**
 * The scales asked and marked by name: how many letters and half steps over the first note each note lies, up to its octave (a five-finger pattern's up to its fifth), and
 * what sets the scale apart (`tells`): its places in the major or the minor key on that note, or for a mode the places a half step higher or lower than in that key (no sign: a raised note may be a white key); the whole-tone scale by its six steps.
 */
export const SCALES = {
  majorPentatonic: { letters: [0, 1, 2, 4, 5, 7], keys: [0, 2, 4, 7, 9, 12], minor: false, tells: '1 2 3 5 6' },
  minorPentatonic: { letters: [0, 2, 3, 4, 6, 7], keys: [0, 3, 5, 7, 10, 12], minor: true, tells: '1 3 4 5 7' },
  blues: { letters: [0, 2, 3, 4, 4, 6, 7], keys: [0, 3, 5, 6, 7, 10, 12], minor: true, tells: '1 3 4 ♭5 5 7' },
  dorian: { letters: [0, 1, 2, 3, 4, 5, 6, 7], keys: [0, 2, 3, 5, 7, 9, 10, 12], minor: true, tells: '6▲½' },
  phrygian: { letters: [0, 1, 2, 3, 4, 5, 6, 7], keys: [0, 1, 3, 5, 7, 8, 10, 12], minor: true, tells: '2▼½' },
  lydian: { letters: [0, 1, 2, 3, 4, 5, 6, 7], keys: [0, 2, 4, 6, 7, 9, 11, 12], minor: false, tells: '4▲½' },
  mixolydian: { letters: [0, 1, 2, 3, 4, 5, 6, 7], keys: [0, 2, 4, 5, 7, 9, 10, 12], minor: false, tells: '7▼½' },
  locrian: { letters: [0, 1, 2, 3, 4, 5, 6, 7], keys: [0, 1, 3, 5, 6, 8, 10, 12], minor: true, tells: '2▼½ 5▼½' },
  wholeTone: { letters: [0, 1, 2, 3, 4, 6, 7], keys: [0, 2, 4, 6, 8, 10, 12], minor: false, tells: '1 1 1 1 1 1' },
  majorFive: { letters: [0, 1, 2, 3, 4], keys: [0, 2, 4, 5, 7], minor: false, tells: '' },
  minorFive: { letters: [0, 1, 2, 3, 4], keys: [0, 2, 3, 5, 7], minor: true, tells: '3▼½' },
} as const satisfies Partial<Record<MarkKind, { letters: readonly number[]; keys: readonly number[]; minor: boolean; tells: string }>>;
export type ScaleKind = keyof typeof SCALES;
export const SCALE_KINDS = Object.keys(SCALES) as ScaleKind[];
export const isScale = (kind: MarkKind): kind is ScaleKind => kind in SCALES;
/** The chords of a major key named by the place of their root: capitals for its major chords, small for its minor ones, ° for the diminished one. */
export const NUMERALS = { one: 'I', two: 'ii', three: 'iii', four: 'IV', five: 'V', six: 'vi', seven: 'vii°' } as const;
export const NUMERAL_KINDS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven'] as const satisfies readonly (keyof typeof NUMERALS)[];
export type NumeralKind = keyof typeof NUMERALS;
export const isNumeral = (kind: MarkKind): kind is NumeralKind => kind in NUMERALS;
/** The places in a key, each with its number, which is what the staff writes. */
export const PLACES = { tonic: 1, supertonic: 2, mediant: 3, subdominant: 4, dominant: 5, submediant: 6, leading: 7 } as const;
export const isPlace = (kind: MarkKind): kind is keyof typeof PLACES => kind in PLACES;
/** The cadences, each with the places in the key of its two chords. `AX-3 provisional:` the imperfect one is asked from I alone. */
export const CADENCES = { perfectCadence: ['five', 'one'], plagalCadence: ['four', 'one'], imperfectCadence: ['one', 'five'], interruptedCadence: ['five', 'six'] } as const satisfies Partial<Record<MarkKind, readonly [NumeralKind, NumeralKind]>>;
export type CadenceKind = keyof typeof CADENCES;
export const CADENCE_KINDS = Object.keys(CADENCES) as CadenceKind[];
export const isCadence = (kind: MarkKind): kind is CadenceKind => kind in CADENCES;
/**
 * The figures a triad is played in, and the ways its notes are spread in one strike, strike by strike: each tone by its place in the chord (0 its root, 1 its third, 2 its fifth) and the
 * octaves over the lowest root. `says`, the places the figure takes, read left to right.
 */
export const PATTERNS = {
  arpeggioUp: { strikes: [[[0, 0]], [[1, 0]], [[2, 0]], [[0, 1]]], says: '1 3 5 8' },
  arpeggioDown: { strikes: [[[0, 1]], [[2, 0]], [[1, 0]], [[0, 0]]], says: '8 5 3 1' },
  alberti: { strikes: [[[0, 0]], [[2, 0]], [[1, 0]], [[2, 0]]], says: '1 5 3 5' },
  waltz: { strikes: [[[0, 0]], [[1, 0], [2, 0]], [[1, 0], [2, 0]]], says: '1 3+5 3+5' },
  stride: { strikes: [[[0, 0]], [[0, 1], [1, 1], [2, 1]], [[2, 0]], [[0, 1], [1, 1], [2, 1]]], says: '1▼ 1+3+5 5▼ 1+3+5' },
  closeVoicing: { strikes: [[[0, 0], [1, 0], [2, 0]]], says: '1 3 5' },
  openVoicing: { strikes: [[[0, 0], [2, 0], [1, 1]]], says: '1 5 10' },
} as const satisfies Partial<Record<MarkKind, { strikes: readonly (readonly (readonly [number, number])[])[]; says: string }>>;
export type PatternKind = keyof typeof PATTERNS;
export const PATTERN_KINDS = Object.keys(PATTERNS) as PatternKind[];
export const isPattern = (kind: MarkKind): kind is PatternKind => kind in PATTERNS;
/** The tones of a melody that are not in its chord. */
export const TONE_KINDS = ['passing', 'neighbour', 'suspension'] as const;
export type ToneKind = (typeof TONE_KINDS)[number];
export const isTone = (kind: MarkKind): kind is ToneKind => (TONE_KINDS as readonly MarkKind[]).includes(kind);
/** How two notes sound together: at rest, or wanting to move on. */
export const HARMONIES = ['consonant', 'dissonant'] as const;
export type Harmony = (typeof HARMONIES)[number];
/** The intervals of white keys that are one or the other. `AX-3 provisional:` no fourth, which is either by what lies under it, and no tritone among them. */
export const HARMONY_NUMBERS = { consonant: [3, 5, 6, 8], dissonant: [2, 7] } as const;
/** The chord of the key each secondary dominant leads to, its sign, and its own three notes by their places in the major key. */
export const SECONDARY = {
  fiveOfTwo: { of: 'two', sign: 'V/ii', tells: '6 1▲½ 3' },
  fiveOfFive: { of: 'five', sign: 'V/V', tells: '2 4▲½ 6' },
  fiveOfSix: { of: 'six', sign: 'V/vi', tells: '3 5▲½ 7' },
} as const satisfies Partial<Record<MarkKind, { of: NumeralKind; sign: string; tells: string }>>;
export type SecondaryKind = keyof typeof SECONDARY;
export const isSecondary = (kind: MarkKind): kind is SecondaryKind => kind in SECONDARY;
/**
 * Chords from outside a major key: the notes by letters and half steps over the key's first one, the sign, and the notes by their places in the key. The
 * first three are borrowed from the minor key on the same note; the others are sixths, which their lowest note names (`stands`: not to be turned).
 */
export const ALTERED = {
  borrowedFour: { notes: [[3, 5], [5, 8], [7, 12]], chord: 'minor', sign: 'iv', tells: '4 6▼½ 1', stands: false },
  borrowedSix: { notes: [[5, 8], [7, 12], [9, 15]], chord: 'major', sign: '♭VI', tells: '6▼½ 1 3▼½', stands: false },
  borrowedSeven: { notes: [[6, 10], [8, 14], [10, 17]], chord: 'major', sign: '♭VII', tells: '7▼½ 2 4', stands: false },
  neapolitan: { notes: [[3, 5], [5, 8], [8, 13]], chord: 'major', sign: '♭II6', tells: '4 6▼½ 2▼½', stands: true },
  italianSixth: { notes: [[5, 8], [7, 12], [10, 18]], chord: null, sign: 'It6', tells: '6▼½ 1 4▲½', stands: true },
  germanSixth: { notes: [[5, 8], [7, 12], [9, 15], [10, 18]], chord: null, sign: 'Ger6', tells: '6▼½ 1 3▼½ 4▲½', stands: true },
} as const satisfies Partial<Record<MarkKind, { notes: readonly (readonly [number, number])[]; chord: 'major' | 'minor' | null; sign: string; tells: string; stands: boolean }>>;
export type AlteredKind = keyof typeof ALTERED;
export const isAltered = (kind: MarkKind): kind is AlteredKind => kind in ALTERED;
/** What a phrase does with a musical idea: states it, takes it on, asks, answers. */
export const IDEA_KINDS = ['motif', 'sequence', 'question', 'reply'] as const;
export type IdeaKind = (typeof IDEA_KINDS)[number];
export const isIdea = (kind: MarkKind): kind is IdeaKind => (IDEA_KINDS as readonly MarkKind[]).includes(kind);
/** What the figures under a bass note say: the numbers of the notes over it, counted from it, and what is written, which leaves out the 3. `AX-3 provisional:` a chord with nothing written is asked as 5/3. */
export const FIGURES = {
  figureFive: { over: [3, 5], sign: '5/3' },
  figureSix: { over: [3, 6], sign: '6' },
  figureSixFour: { over: [4, 6], sign: '6/4' },
} as const satisfies Partial<Record<MarkKind, { over: readonly number[]; sign: string }>>;
export type BassFigure = keyof typeof FIGURES;
export const BASS_FIGURES = Object.keys(FIGURES) as BassFigure[];
export const isBassFigure = (kind: MarkKind): kind is BassFigure => kind in FIGURES;
/** What the thumb's keys are asked in. */
export type ThumbFigure = 'scale' | 'arpeggio';
/** A mark over a figure, a tone out of the chord, a slash chord, a place on the staff or one of the hand. */
export type FigureKind = PatternKind | ToneKind | 'slash' | 'line' | 'space' | 'position' | 'tie' | 'slur' | Harmony | SecondaryKind | 'thumbUnder' | 'crossOver' | AlteredKind | IdeaKind | SignKind | BassFigure;
export const isFigure = (kind: MarkKind): kind is FigureKind => isPattern(kind) || isTone(kind) || ['slash', 'line', 'space', 'position', 'tie', 'slur', 'consonant', 'dissonant', 'thumbUnder', 'crossOver'].includes(kind) || isSecondary(kind) || isAltered(kind) || isIdea(kind) || isSignMark(kind) || isBassFigure(kind);
/** What a chord's symbol writes after its root's letter. */
export const CHORD_SYMBOL: Readonly<Record<ChordKind, string>> = { major: '', minor: 'm', diminished: 'dim', augmented: '+', suspendedFourth: 'sus4', suspendedSecond: 'sus2', dominantSeventh: '7', majorSeventh: 'maj7', minorSeventh: 'm7', halfDiminishedSeventh: 'm7♭5', diminishedSeventh: 'dim7', addedSixth: '6', minorAddedSixth: 'm6', addedNinth: 'add9', dominantNinth: '9', majorNinth: 'maj9', minorNinth: 'm9', dominantEleventh: '11', dominantThirteenth: '13' };

/** The intervals wider than an octave, by their numbers. */
export const COMPOUNDS = { ninth: 9, tenth: 10, eleventh: 11, twelfth: 12 } as const;
export const isCompound = (kind: MarkKind): kind is keyof typeof COMPOUNDS => kind in COMPOUNDS;
/** What a wide interval is made of: an octave and a simple one, whose first note is the octave's last ("9 = 8+2"). */
export const compoundSum = (number: number, way = ''): string => `${number}${way} = 8+${number - 7}`;

/** The number of an interval mark, 2 (a second) to 12 (a twelfth); null for a half or a whole step and for a sign. */
export function intervalOf(kind: MarkKind): number | null {
  if (isCompound(kind)) return COMPOUNDS[kind];
  const number = MARK_KINDS.indexOf(kind);
  return number >= 2 && number <= 8 ? number : null;
}

/** The notes of a phrase written as names, "F#4 Gb4 B4". Throws on a name that is none. */
export const spelledNotes = (names: string): Spelling[] => names.trim().split(/\s+/).map(parseNoteName);

/** Notes written by name, each on the keyboard and written as `noteName` writes it. */
const namesSchema = z.string().refine((names) => {
  try {
    return spelledNotes(names).every((s) => spellingToMidi(s) >= KEY_RANGE.low && spellingToMidi(s) <= KEY_RANGE.high) && spelledNotes(names).map(noteName).join(' ') === names;
  } catch {
    return false;
  }
}, { message: 'not note names on the keyboard' });
/** A key signature: sharps above 0, flats below. */
const fifthsSchema = z.number().int().min(-7).max(7);
/** The notes held on into a second one of the same key, a tie between the two: each is struck once. */
const tiesSchema = z.array(z.number().int().min(0)).min(1);
/** The first and the last note under each slur. */
const slursSchema = z.array(z.tuple([z.number().int().min(0), z.number().int().min(0)])).min(1);
/** What is wrong with ties and slurs over notes struck one by one, or null: a note that is not there, ties beside chords (a chord's other notes would stop short), a slur of one note or from inside another. */
export function wrongArcs(count: number, { ties, slurs, chords, rhythm }: Pick<StaffWriting, 'ties' | 'slurs' | 'chords' | 'rhythm'>): string | null {
  if (!ties && !slurs) return null;
  if (chords || rhythm) return 'ties and slurs go over notes struck one by one';
  if (ties?.some((at) => at >= count) || new Set(ties).size !== (ties?.length ?? 0)) return 'a tie past its notes, or one written twice';
  if (slurs?.some(([from, to], i) => to <= from || to >= count || from <= (slurs[i - 1]?.[1] ?? -1))) return 'a slur that is over no two of its notes, or meets another';
  return null;
}
/** The note a new key signature stands before, the first of its bar, and that signature. */
const changeSchema = z.tuple([z.number().int().min(1), z.number().int().min(-7).max(7)]);
/** What is wrong with a change of key, or null: it is written in 4/4 before the first of four quarters struck one by one, and into another key. */
export function wrongChange(count: number, { change, fifths = 0, chords, ties, rhythm, measure }: Pick<StaffWriting, 'change' | 'fifths' | 'chords' | 'ties' | 'rhythm' | 'measure'>): string | null {
  if (!change) return null;
  if (chords || ties || rhythm || measure) return 'a new key goes over quarters struck one by one';
  return change[0] >= count || change[0] % 4 !== 0 || change[1] === fifths ? 'a new key that is not one at the start of a bar' : null;
}
/** Bars of rhythm as text (`rhythm.ts`): "4 4 2 | r4 4 2.". */
const rhythmSchema = z.string().refine(isRhythm, { message: 'not whole bars of rhythm' });
/** How a step's staff writes its notes: `names` (as many as its notes; without them a black key is a sharp), the key signature, the finger number of each note, `chords`, how many of the notes each strike holds, `rhythm`, the bars its notes are struck in: then a step is tapped or played in time, and `measure`, how the strikes fill the bars where they are no quarters in 4/4: `three` in 3/4, `whole` a strike a bar. `firstBar`, the number of its first bar, where the bars are counted: then each has its number over it. `ties`, the notes held on into a second one, and `slurs`, the first and last note under each. `change`, the note a new key signature stands before, and that signature. `clefs`, the staff its notes stand on: the treble or the bass one alone, or both; without it the notes decide. `beats`, how long each strike lasts (`phrase.ts`), `signs`, the dots, accents, fermatas and loudness on its notes, and `repeats`, the bars played twice. `hairpins`, `words` (of the tempo), `octaves` (8va, 8vb), each along its notes; `road`, the signs that send the player round the piece (D.C., D.S., Fine, the coda); `clefChanges`, the notes a new clef stands before; `graces`, the small notes before a note. `lower`, the notes of the lower of two voices. */
export const staffWriting = {
  names: namesSchema.exactOptional(),
  fifths: fifthsSchema.exactOptional(),
  fingers: z.array(z.number().int().min(1).max(5)).exactOptional(),
  chords: z.array(z.number().int().min(1).max(5)).exactOptional(),
  rhythm: rhythmSchema.exactOptional(),
  measure: z.enum(['three', 'whole']).exactOptional(),
  firstBar: z.number().int().min(1).exactOptional(),
  ties: tiesSchema.exactOptional(),
  slurs: slursSchema.exactOptional(),
  change: changeSchema.exactOptional(),
  clefs: z.enum(['treble', 'bass', 'both']).exactOptional(),
  beats: beatsSchema.exactOptional(),
  signs: signsSchema.exactOptional(),
  repeats: repeatsSchema.exactOptional(),
  hairpins: hairpinsSchema.exactOptional(),
  words: wordsSchema.exactOptional(),
  road: roadSchema.exactOptional(),
  clefChanges: clefChangesSchema.exactOptional(),
  octaves: octavesSchema.exactOptional(),
  graces: gracesSchema(namesSchema).exactOptional(),
  pedals: pedalsSchema.exactOptional(),
  symbols: symbolsSchema.exactOptional(),
  lower: lowerSchema.exactOptional(),
};
/** What `staffWriting` may say, read from a staff. */
export interface StaffWriting {
  names?: string;
  fifths?: number;
  fingers?: number[];
  chords?: number[];
  rhythm?: string;
  measure?: 'three' | 'whole';
  firstBar?: number;
  ties?: number[];
  slurs?: [number, number][];
  change?: [number, number];
  clefs?: 'treble' | 'bass' | 'both';
  beats?: number[];
  signs?: [number, StaffSign][];
  repeats?: BarsTwice[];
  hairpins?: [number, number, Hairpin][];
  words?: [number, string][];
  road?: RoadMark[];
  clefChanges?: [number, 'treble' | 'bass'][];
  octaves?: [number, number, OctaveLine][];
  graces?: [number, string][];
  pedals?: [number, number][];
  symbols?: [number, string][];
  lower?: number[];
}

/** Practising the lesson's topic exercises `to` by `weight` (core_14 rule 1); `from` is always the lesson's own topic. */
export const encompassesSchema = z.object({ from: z.string().min(1), to: z.string().min(1), weight: z.number().min(0).max(1) }).strict();

const strikesHold = ({ notes, chords }: { notes: string; chords?: number[] }): boolean => !chords || chords.reduce((sum, n) => sum + n, 0) === spelledNotes(notes).length;
/** Whether every chord of a phrase is rolled: its notes are then struck one by one. */
const rollsAll = ({ notes, chords, signs = [] }: { notes: string; chords?: number[]; signs?: [number, string][] }): boolean => strikesOf(spelledNotes(notes).length, chords).every(([at, ...more]) => more.length === 0 || signs.some(([on, sign]) => on === at && sign === 'rolled'));
/** A phrase to read, written out. */
const phraseSchema = z.object({ notes: namesSchema, fifths: fifthsSchema.exactOptional(), chords: staffWriting.chords, ties: staffWriting.ties, slurs: staffWriting.slurs, change: staffWriting.change, measure: staffWriting.measure, beats: staffWriting.beats, signs: staffWriting.signs, repeats: staffWriting.repeats, hairpins: staffWriting.hairpins, words: staffWriting.words, road: staffWriting.road, clefChanges: staffWriting.clefChanges, octaves: staffWriting.octaves, graces: staffWriting.graces, symbols: staffWriting.symbols, lower: staffWriting.lower }).strict()
  .refine((phrase) => wrongChange(spelledNotes(phrase.notes).length, phrase) === null, { message: 'its new key does not start a bar' })
  .refine((phrase) => wrongArcs(spelledNotes(phrase.notes).length, phrase) === null, { message: 'its ties or slurs are not over its notes' })
  .refine(strikesHold, { message: 'its chords hold other than its notes' })
  .refine((phrase) => wrongPhrase(spelledNotes(phrase.notes).length, phrase, spelledNotes(phrase.notes).map(spellingToMidi)) === null, { message: 'its lengths, signs, repeats or what goes along them are not over its notes' })
  .refine((phrase) => wrongOrnamentKeys(spelledNotes(phrase.notes), phrase) === null, { message: 'a slide or a trill its notes do not go with' })
  .refine((phrase) => wrongLead(spelledNotes(phrase.notes), phrase) === null, { message: 'a chord symbol with no room for its chord under the tune' });
type Tune = { notes: string; beats: number[]; measure?: 'three' | 'whole'; chords?: number[]; lower?: number[]; parts?: number[]; words?: [number, string][]; pedals?: [number, number][] };
/** The places of what a question names in a tune; none where it is not there. */
export function placesNamed(tune: Tune, asked: AlongAsked | FormAsked | VoiceAsked | Dance): number[] {
  const written = spelledNotes(tune.notes);
  if (isVoiceAsked(asked)) return tune.lower ? voicePlaces(written.length, asked, tune) : [];
  if (isDance(asked)) return (!tune.chords && danceAsked(asked, { written, beats: tune.beats, inBar: beatsInBar(tune.measure) })) || [];
  if (isFormAsked(asked)) return (tune.parts && !tune.chords && partAsked(asked, { written, beats: tune.beats }, tune.parts)) || [];
  return placesAsked(written.length, asked, tune);
}
/** Whether what is asked is some notes of the tune, two at least, and not all of them. */
const isFound = (tune: Tune, asked: AlongAsked | FormAsked | VoiceAsked | Dance): boolean => { const found = placesNamed(tune, asked).length; return found > 1 && found < spelledNotes(tune.notes).length; };
/** A tune with something to find in it: its motif come back, its `second` phrase, the notes a word or the pedal is meant for, one of its `parts`, which start at the notes named, a bar of a dance, or one of its two voices (`asks`). */
const findSchema = z.object({ notes: namesSchema, beats: beatsSchema, fifths: fifthsSchema.exactOptional(), measure: staffWriting.measure, second: z.number().int().min(2).exactOptional(), words: staffWriting.words, pedals: staffWriting.pedals, chords: staffWriting.chords, lower: staffWriting.lower, parts: z.array(z.number().int().min(1)).min(1).exactOptional(), asks: z.enum([...ALONG_ASKED, ...FORM_ASKED, ...VOICE_ASKED, ...DANCE_BARS]).exactOptional() }).strict()
  .refine((tune) => strikesHold(tune) && (tune.chords === undefined) === (tune.lower === undefined), { message: 'chords that are no two voices' })
  .refine((tune) => !tune.parts || wrongParts(tune.parts, tune.beats, tune.measure) === null, { message: 'its parts do not start at bar lines' })
  .refine((tune) => wrongPhrase(spelledNotes(tune.notes).length, tune, spelledNotes(tune.notes).map(spellingToMidi)) === null, { message: 'its lengths do not fill its bars' })
  .refine((tune) => !tune.lower || (tune.asks !== undefined && isVoiceAsked(tune.asks)), { message: 'of two voices one is asked' })
  .refine((tune) => (tune.asks !== undefined ? tune.second === undefined && isFound(tune, tune.asks) : tune.second === undefined ? motifAgain(tune) !== null : tune.second < tune.beats.length), { message: 'what is asked is not in it' });

/** An example to find by ear: its notes, `chords` as in a phrase, and how many of its strikes, from the first, are shown (`given`); the rest is only heard. */
const heardSchema = z.object({ notes: namesSchema, chords: staffWriting.chords, given: z.number().int().min(1), fifths: fifthsSchema.exactOptional() }).strict()
  .refine(strikesHold, { message: 'chords that do not add up to its notes' })
  .refine(({ notes, chords, given }) => given < strikesOf(spelledNotes(notes).length, chords).length, { message: 'nothing is left to be heard' });

export const itemsSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('step'), semitones: z.union([z.literal(1), z.literal(2)]), direction: z.enum(['up', 'down']) }),
  /** A major scale from its tonic: C and four sharp keys, or with `keys` all twelve, a flat key's written in flats. */
  z.object({ kind: z.literal('majorScale'), keys: z.literal('all').exactOptional() }),
  /** A minor scale from its tonic, in five keys of up to three signs; `harmonic` raises its seventh note; `melodic` raises the sixth and seventh on the way up and comes down as the natural one, asked both ways at once. */
  z.object({ kind: z.literal('minorScale'), form: z.enum(['natural', 'harmonic', 'melodic']) }),
  /** The first note of the relative minor, three half steps under the major key's first note, which is shown after its key signature. */
  z.object({ kind: z.literal('relativeMinor') }),
  /** Phrases read from the staff whole, each written out, `chords` how many of the notes each strike holds, with its `ties` and `slurs`, or a `change` of key, its lengths, signs and repeats: the student plays every note shown, in its order. With `inOrder` they are asked one after the other as written, from the first. With `firstSight` none comes twice before all were read, and none is heard before it is played. With `memory` the notes still to come are hidden from the first key on, and a wrong key shows them again from the start. With `touch` how the keys are held and struck is judged too (`touch.ts`), of single notes written once. */
  z.object({ kind: z.literal('read'), touch: z.literal(true).exactOptional(), memory: z.literal(true).exactOptional(), inOrder: z.literal(true).exactOptional(), firstSight: z.literal(true).exactOptional(), of: z.array(phraseSchema).min(2).refine((of) => new Set(of.map((p) => spelledNotes(p.notes).map(spellingToMidi).join(' '))).size > 1, { message: 'two different phrases at least' }) })
    .refine(({ touch, of }) => !touch || !of.some((p) => (p.chords && !rollsAll(p)) || p.ties || p.repeats || p.road), { message: 'touch is judged of single notes and rolled chords written once: no other chords, ties or repeats' })
    .refine(({ touch, of }) => !touch || of.every((p) => untoldTouch(spelledNotes(p.notes).length, p) === null), { message: 'a hairpin or a change of pace over too few notes to tell' })
    .refine(({ touch, memory, of }) => !memory || (!touch && !of.some((p) => p.ties ?? p.repeats ?? p.road ?? p.graces ?? p.lower ?? p.signs?.find(([, sign]) => isOrnamentSign(sign)))), { message: 'from memory are played notes written once: no ties, repeats, ornaments or second voice, and no touch' }),
  /** Four notes, each as loud as the sign under it says ("p", "ff"): played from the softest to the loudest, or back. */
  z.object({ kind: z.literal('dynamics') }),
  /** Four notes, each as fast as the word over it says ("Largo", "Presto"): played from the slowest to the fastest, or back. */
  z.object({ kind: z.literal('tempos') }),
  /** Notes or chords found by ear, after the first ones, which are shown (`heardQuestions.ts`). */
  z.object({ kind: z.literal('heard'), of: z.array(heardSchema).min(2) }),
  /** A place found in a written tune: the bar where its first bar, the motif, comes back as it was, or the second phrase, which begins at the note `second`, or the notes that a word over them or the pedal is meant for, one of its parts or of its two voices (`asks`). */
  z.object({ kind: z.literal('find'), of: z.array(findSchema).min(2) }),
  /** The white key an interval away from the one shown, by its number (2 to 12): the item's sign says which ("5▲"). */
  z.object({ kind: z.literal('interval'), numbers: z.array(z.number().int().min(2).max(12)).min(1), direction: z.enum(['up', 'down', 'both']) }),
  /** The key another finger lies on, the hand resting on five neighbouring white keys: the note shown carries its finger's number, the item's sign the one asked. */
  z.object({ kind: z.literal('finger'), hands: z.array(z.enum(['R', 'L'])).min(1) }),
  /** The major (4 half steps) or minor (3) third over a white key. */
  z.object({ kind: z.literal('third') }),
  /** The perfect fourth (5 half steps) or fifth (7) over a white key: the item's sign is its number. */
  z.object({ kind: z.literal('perfect') }),
  /** The augmented fourth or the diminished fifth, six half steps both, over a white key, and the perfect ones among them: the item's sign says which ("4+▲", "5°▲", "4▲", "5▲"). */
  z.object({ kind: z.literal('tritone') }),
  /** A triad on the white key shown, its three notes in any order, major or minor or of the `kinds` named: the item's sign is the chord's symbol. With `inversions` (0, the root lowest, 1 or 2) the note shown is the chord's lowest, and only chords of white keys are asked. */
  z.object({ kind: z.literal('triad'), kinds: z.array(z.enum(TRIAD_KINDS)).min(1).exactOptional(), inversions: z.array(z.union([z.literal(0), z.literal(1), z.literal(2)])).min(1).exactOptional() })
    .refine((items) => !items.inversions || (items.kinds ?? []).every((kind) => kind === 'major' || kind === 'minor'), { message: 'inversions are asked of major and minor chords only' }),
  /** A seventh chord, or a triad with a sixth or a ninth added, on the key shown, a white one but for some diminished chords, its four notes in any order: the item's sign is the chord's symbol. */
  z.object({ kind: z.literal('seventh'), kinds: z.array(z.enum([...SEVENTH_KINDS, ...ADDED_KINDS])).min(1) }),
  /** A scale by its name from the white key shown, up to its octave: the two pentatonic ones, the blues scale and the modes. */
  z.object({ kind: z.literal('scale'), scales: z.array(z.enum(SCALE_KINDS)).min(1) }),
  /** The note at a place in a major key (2 to 7) over the key's first note, which is shown after its key signature ("G: 5▲"). */
  z.object({ kind: z.literal('place'), places: z.array(z.number().int().min(2).max(7)).min(2) }),
  /** The third or the sixth note of a major or a minor scale over its first note ("Cm: 3▲"), the two in which the minor scale on the same note always differs. */
  z.object({ kind: z.literal('parallel') }),
  /** The circle of fifths, asked two ways: the first note of a major key from its signature ("?→1▲"), the last sharp written (its seventh note) or the last flat (its fourth) shown; and from a key's first note the one of the next key, a sharp or a flat more ("+♯▲", "+♭▼"). */
  z.object({ kind: z.literal('signature') }),
  /** An interval of two white keys (2 to 7) turned over ("3→?▲"): its lower note goes up an octave, and both notes are played. */
  z.object({ kind: z.literal('invert') }),
  /** Where the seventh or the third of a major key's V7 goes in I, by its place in the key ("4→?"): the chord is shown, then the one note asked for. */
  z.object({ kind: z.literal('resolve') }),
  /** The chord I, IV or V of a major key, or the `chords` named, over the key's first note, shown after its key signature ("G: IV▲"), its three notes in any order and any inversion from that note up. */
  z.object({ kind: z.literal('numeral'), chords: z.array(z.enum(NUMERAL_KINDS)).min(2).exactOptional() }),
  /** The two chords of a cadence, asked by its name over the key's first note, shown after its key signature; each in any order and any inversion from that note up. */
  z.object({ kind: z.literal('cadence') }),
  /** A triad's notes in a figure (`PATTERNS`), by the chord's symbol and the figure's name, from the figure's first note, which is shown. */
  z.object({ kind: z.literal('pattern'), patterns: z.array(z.enum(PATTERN_KINDS)).min(1) }),
  /** A chord by the figures of its bass note, which is shown ("6/4"): its three notes, that one the lowest, white keys all. */
  z.object({ kind: z.literal('figured') }),
  /** A chord over a bass note of its own ("F/G"), the chord's root shown; the bass in any octave under the chord, the chord in any inversion from that root up. */
  z.object({ kind: z.literal('slash') }),
  /** The chord of a bar of the twelve-bar blues ("C blues: bar 9") over the key's first note, in any inversion from it up. */
  z.object({ kind: z.literal('blues') }),
  /** The tone of a melody over a chord that is no chord tone, by its kind ("C: passing tone"): chord and melody are shown, that one note is played. */
  z.object({ kind: z.literal('tone') }),
  /** A line or a space of the treble staff by its number from the bottom ("Line 3"), over the lowest line's E, which is shown. */
  z.object({ kind: z.literal('staffPlace') }),
  /** The key of a finger with the hand in a place told by its lowest letter ("G position: 4"), in any octave, over middle C or the C under it. */
  z.object({ kind: z.literal('position'), hands: z.array(z.enum(['R', 'L'])).min(1) }),
  /** A chord on the white key shown, of any of these kinds, by its symbol. */
  z.object({ kind: z.literal('symbol'), kinds: z.array(z.enum(SYMBOL_KINDS)).min(2) }),
  /** The consonant one of two intervals shown over one note, or the dissonant one ("Consonant?"): both its notes are played. */
  z.object({ kind: z.literal('harmony') }),
  /** The major chord a fifth over a chord of the key ("G: V/V▲") over the key's first note, shown after its key signature, in any inversion from it up. */
  z.object({ kind: z.literal('secondary'), of: z.array(z.enum(['fiveOfTwo', 'fiveOfFive', 'fiveOfSix'])).min(2) }),
  /** The next chord ("C→Am") as near as it can lie to the one shown: a note in both stays, the others move as little as they can. */
  z.object({ kind: z.literal('nearest') }),
  /** Past the end of the hand ("3→1→4▲"): from the finger shown the thumb goes under it to the next white key, or that finger over the thumb, and then one more finger in the new place. */
  z.object({ kind: z.literal('crossing'), hands: z.array(z.enum(['R', 'L'])).min(1) }),
  /** A phrase moved to another key ("C→G▲"): four notes and the new key signature are shown, and the notes at the same places of the new key are played. */
  z.object({ kind: z.literal('transpose') }),
  /** A motif and its first copy, a step or a skip higher or lower: the next copy is played ("→?"). */
  z.object({ kind: z.literal('sequence') }),
  /** The answer to a phrase that ends as a question ("= = = 1"): its notes again, but the last one is the key's first note. */
  z.object({ kind: z.literal('reply') }),
  /** The keys the thumb takes after the first note of a major scale or of an arpeggio, going up an octave with the usual fingers. */
  z.object({ kind: z.literal('thumbs'), of: z.enum(['scale', 'arpeggio']), hands: z.array(z.enum(['R', 'L'])).min(1) }),
  /** A chord from outside the major key by its sign ("G: ♭VI"), over the key's first note, shown after its key signature; in any octave, the sixths as they stand, the others in any inversion. */
  z.object({ kind: z.literal('altered'), of: z.array(z.enum(Object.keys(ALTERED) as [AlteredKind, ...AlteredKind[]])).min(2) }),
  /** The one of I, IV and V that goes with the bar of melody shown ("G: I IV V?"), in any inversion and octave. */
  z.object({ kind: z.literal('harmonize') }),
  /** A ninth chord by its symbol over the root shown, in both hands: the root in any octave under the other four notes, those in any inversion. */
  z.object({ kind: z.literal('ninth'), kinds: z.array(z.enum(NINTH_KINDS)).min(2) }),
  /** The chords of a progression one after another, by their numerals over the key's first note, shown after its key signature ("G: I V vi ?"), the last one left out of the sign for the student to know; each in any order and any inversion from that note up. */
  z.object({ kind: z.literal('progression'), of: z.array(z.array(z.enum(NUMERAL_KINDS)).min(2).max(4)).min(1) }),
  /** A bar read and tapped on any key, in time (ft_1_78's judge): each text one bar, or bars between `|` of which one is asked in its turn. */
  z.object({ kind: z.literal('rhythm'), heard: z.literal(true).exactOptional(), bars: z.array(rhythmSchema).min(2).refine((bars) => new Set(bars).size === bars.length, { message: 'a bar twice' }) })
    .refine(({ heard, bars }) => !heard || !bars.some((bar) => /\(|r1\b|r8[td]|(?:^|[|:])\s*r/.test(bar)), { message: 'a rhythm to play back begins with a note, and has no silent click, whole measure of rest or rest in a tuplet' }),
]);

/** Why the pitfall's notes are the classic mistake: a wrong note's reason (CLAUDE.md's music conventions), or a length or a silence not kept. */
export const PITFALL_REASONS = ['wrong-octave', 'neighbour-key', 'wrong-letter', 'length'] as const;
export type PitfallReason = (typeof PITFALL_REASONS)[number];

/**
 * What the keyboard under the staff shows beside the lit keys (ft_1_39 rule 5): `groups`, the black keys numbered by their
 * groups of 2 and 3.
 */
export const keyboardSchema = z.enum(['groups', 'hands']);
/**
 * Whether the notes on the staff carry their letters: `all`, in every step, when the lesson asks where a named key lies and not
 * what the note is called; `taught`, while it is shown, copied and met as the pitfall, and no longer in Try and after.
 */
export const lettersSchema = z.enum(['all', 'taught']);

const notesStep = z.object({ line: z.string().min(1), notes: z.array(keySchema).min(1), marks: z.array(markSchema), ...staffWriting });

/** A lesson in format 1 (`lesson.ts` says what each step is). */
export const lessonSchema = z
  .object({
    schemaVersion: z.literal(1),
    id: z.string().regex(/^[a-z0-9-]+$/),
    topic: z.string().min(1),
    needs: z.array(z.string().min(1)),
    keyboard: keyboardSchema.exactOptional(),
    letters: lettersSchema.exactOptional(),
    encompasses: z.array(encompassesSchema).optional(),
    show: notesStep.extend({ line: z.string().min(1).optional() }),
    pitfall: notesStep.extend({ line: z.string().min(1).exactOptional(), reason: z.enum(PITFALL_REASONS) }),
    try: z.object({ line: z.string().min(1).exactOptional(), items: itemsSchema }),
    playAlong: notesStep,
    check: z.object({ line: z.string().min(1).exactOptional(), items: itemsSchema, count: z.number().int().min(1).max(20) }),
  })
  .strict();
