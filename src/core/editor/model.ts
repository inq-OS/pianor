/**
 * The piece editor's model: a piece of one or two hands with notes placed by bar and sixteenth, edited only through
 * these functions, which refuse anything the staff cannot draw. Pure and immutable: every edit returns a new piece or a
 * reason it was refused. Natural letters with a sharp, flat or natural each (`alter`), in a key of the piece (`fifths`, `mode`); whole, dotted half, half, dotted quarter, quarter, dotted eighth, eighth and sixteenth notes. Several pitches of one hand can share a start
 * and a length (a chord); any other overlap is refused. Empty time is
 * rest (`restsFor`), so a piece is always made of whole bars.
 */
import { z } from 'zod';
import { keyAlters, type Alter } from '../chart/key.ts';
import { PIECE_HIGH, PIECE_LOW, STEPS, STEP_SEMITONES, type Step } from '../chart/pitch.ts';
import { NOTE_TICKS, PIECE_BPM, PPQ } from '../chart/time.ts';
import { DYNAMICS, type Dynamic } from '../chart/dynamics.ts';
import { isStaffWord } from '../chart/words.ts';
import { ARTICULATIONS } from '../chart/articulations.ts';
import { HAIRPINS } from '../chart/directions.ts';
import { OCTAVE_LINES } from '../chart/octaveLines.ts';
import { ORNAMENT_KINDS } from '../chart/ornaments.ts';
import { keyAtBar, keyChanges, keysPerBar, setKeyFrom, meterAtBar, meterChanges, meterTicks, metersPerBar, wholeBarAt, withKeysPerBar, withMetersPerBar } from './changes.ts';
import type { KeyMode } from './key.ts';
import { clefsPerBar, withClefsPerBar } from './handClefs.ts';
import { fittedLines, withOctaves, withWedges } from './handLines.ts';
import { lastBarOf } from './repeats.ts';
import { lastRoadBar } from './road.ts';
import { fittedSlurs, slurShapeProblem, sortSlurs } from './slurRules.ts';

export type EditorHand = 'RH' | 'LH';
export type EditorHands = EditorHand | 'both';
/** Every length the piece maker writes (the sixteenth and the dotted quarter and eighth since core_09.AC55). */
export const EDITOR_LENGTHS = ['whole', 'dottedHalf', 'half', 'dottedQuarter', 'quarter', 'dottedEighth', 'eighth', 'sixteenth'] as const;
export type EditorLength = (typeof EDITOR_LENGTHS)[number];

export const LENGTH_TICKS: Readonly<Record<EditorLength, number>> = {
  whole: NOTE_TICKS.whole, dottedHalf: NOTE_TICKS.dottedHalf, half: NOTE_TICKS.half, dottedQuarter: NOTE_TICKS.dottedQuarter,
  quarter: NOTE_TICKS.quarter, dottedEighth: NOTE_TICKS.dottedEighth, eighth: NOTE_TICKS.eighth, sixteenth: NOTE_TICKS.sixteenth,
};
/** Shortest first: lengthening goes up this list, shortening down. */
export const LENGTHS: readonly EditorLength[] = [...EDITOR_LENGTHS].reverse();
/** The lengths the mouse wheel cycles over an empty place, longest first (the wheel skips the dotted lengths). */
export const WHEEL_LENGTHS: readonly EditorLength[] = ['whole', 'half', 'quarter', 'eighth', 'sixteenth'];
/** Notes start on sixteenths (core_09.AC55). */
export const GRID = PPQ / 4;
/** The keys a piece may use (`PIECE_LOW` to `PIECE_HIGH`). */
/** Longest piece title, in characters. */
export const TITLE_MAX = 60;
export const KEY_LOW = PIECE_LOW;
export const KEY_HIGH = PIECE_HIGH;
export const MAX_BARS = 32;
/** The bar buttons add or take away this many bars, a phrase at a time. */
export const BARS_STEP = 4;
/** The fewest bars the bar buttons go down to. */
export const BARS_MIN = 4;
/** A new blank piece starts with this many bars. */
export const BARS_DEFAULT = 8;

/** Beats per minute (quarter notes) of an editor piece: the default, the range and the step of the BPM buttons. */
export const BPM_DEFAULT = 80;
export const BPM_MIN = PIECE_BPM.min;
export const BPM_MAX = PIECE_BPM.max;
export const BPM_STEP = 5;

/** The most grace notes the piece maker writes before one note (core_09.AC105); a piece in ABC may have more (`MAX_GRACE_GROUP`). */
export const MAX_EDITOR_GRACES = 4;

export const editorNoteSchema = z.object({
  hand: z.enum(['RH', 'LH']),
  bar: z.int().min(0),
  /** Ticks from the start of the bar (480 a quarter). */
  start: z.int().min(0),
  length: z.enum(EDITOR_LENGTHS),
  step: z.enum(STEPS),
  octave: z.int().min(-1).max(9),
  /** The sharp (1), flat (-1) or natural (0) of this note; a note placed in the key takes the key's alter. */
  alter: z.union([z.literal(-1), z.literal(0), z.literal(1)]),
  /** Tied to the next note of the same pitch (core_09.AC13): one press for the chain; absent or false when untied. */
  tieNext: z.boolean().optional(),
  /** The finger the author set on this note, 1 (thumb) to 5 (little finger); absent when none (ft_1_02d.AC4). */
  finger: z.int().min(1).max(5).optional(),
  /**
   * The finger was written by AUTO, not by the author (ft_1_02d.AC23): AUTO may fit it again around the author's fingers.
   * Absent when the author set the finger, or there is none; a piece from before reads as all its fingers the author's.
   */
  fingerAuto: z.literal(true).optional(),
  /** A dynamic mark written on this note; it holds from here on (core_09.AC14, AC16). */
  dynamic: z.enum(DYNAMICS).optional(),
  /** A word along the staff from this note (core_09.AC119), such as "rit." or "dolce": one the game knows, but no tempo word. Absent when none. */
  word: z.string().refine(isStaffWord).optional(),
  /**
   * A pre-note (grace note, eelnoot) written small before this note (core_09.AC35, d121): its letter, octave and alter, and
   * whether it has the slash (an acciaccatura). Absent when none; an own piece from before reads as before.
   */
  grace: z.object({
    step: z.enum(STEPS),
    octave: z.int().min(-1).max(9),
    alter: z.union([z.literal(-1), z.literal(0), z.literal(1)]),
    slash: z.boolean(),
  }).optional(),
  /**
   * The rest of a group of grace notes (core_09.AC105), played after `grace` and before the note; the group shares the first
   * one's slash. Absent when there is one grace or none.
   */
  moreGraces: z.array(z.object({
    step: z.enum(STEPS),
    octave: z.int().min(-1).max(9),
    alter: z.union([z.literal(-1), z.literal(0), z.literal(1)]),
  })).min(1).max(MAX_EDITOR_GRACES - 1).optional(),
  /** An ornament sign over this note (core_09.AC106): a trill, a mordent or a turn. Absent when none. */
  ornament: z.enum(ORNAMENT_KINDS).optional(),
  /** The marks of how the note is played (core_09.AC112): staccato, accent, fermata and the like. Its whole chord has them. Absent when none. */
  marks: z.array(z.enum(ARTICULATIONS)).min(1).optional(),
});

/** The rests without a dot, longest first: what free time is filled with, and what a rest that had to be shortened becomes. */
export const PLAIN_RESTS = ['whole', 'half', 'quarter', 'eighth', 'sixteenth'] as const satisfies readonly EditorLength[];

/**
 * The length a placed rest gets (ft_1_02d rule 1): the length the author `picked` where it fits, dotted ones too. A pick cut
 * to the room there is (`fitted`) never becomes a dotted rest nobody asked for, but the plain one inside it.
 */
export function restLengthFor(fitted: EditorLength, picked: EditorLength): EditorLength {
  if (fitted === picked) return fitted;
  return PLAIN_RESTS.find((l) => LENGTH_TICKS[l] <= LENGTH_TICKS[fitted]) ?? 'sixteenth';
}

/** A rest the author placed: it takes its time like a note, and the next note goes after it. */
export const placedRestSchema = z.object({
  hand: z.enum(['RH', 'LH']),
  bar: z.int().min(0),
  start: z.int().min(0),
  /** Any note length; before the dotted rests (ft_1_02d.AC59) only the plain ones were written, which still read. */
  length: z.enum(EDITOR_LENGTHS),
});

/** An onset of a hand: a bar and a start inside it (ticks). A chord has one onset (core_09.AC30). */
const beatsSchema = z.union([z.literal(2), z.literal(3), z.literal(4), z.literal(6), z.literal(9), z.literal(12)]);
const unitSchema = z.union([z.literal(8), z.literal(2)]).optional();
const TIMES = 'a time the piece maker writes: 2/4, 3/4, 4/4, 2/2, 3/8, 6/8, 9/8 or 12/8';

const slurOnsetSchema = z.object({ bar: z.int().min(0), start: z.int().min(0) });

/**
 * A slur (core_09.AC30, d120): a curve over the notes of one hand, from its first onset to a later one of the same hand.
 */
export const editorSlurSchema = z.object({
  hand: z.enum(['RH', 'LH']),
  from: slurOnsetSchema,
  to: slurOnsetSchema,
});

/** An octave line (core_09.AC110): 8va, 8vb, 15ma or 15mb over the notes of one hand, from its first onset to its last; the notes are kept as they sound. */
const editorOctaveSchema = z.object({ hand: z.enum(['RH', 'LH']), kind: z.enum(OCTAVE_LINES), from: slurOnsetSchema, to: slurOnsetSchema });

/** A wedge (core_09.AC111): the notes of one hand get louder or softer from its first onset to its last. */
const editorWedgeSchema = z.object({ hand: z.enum(['RH', 'LH']), kind: z.enum(HAIRPINS), from: slurOnsetSchema, to: slurOnsetSchema });

/** A clef change (core_09.AC114): from this place on the hand's staff is in `clef`; the notes are kept as they sound. */
const editorClefSchema = z.object({ hand: z.enum(['RH', 'LH']), bar: z.int().min(0), start: z.int().min(0), clef: z.enum(['treble', 'bass']) });

const barSpan = { startBar: z.int().min(0), endBar: z.int().min(0) };

export const editorPieceSchema = z.object({
  title: z.string().max(TITLE_MAX),
  hands: z.enum(['RH', 'LH', 'both']),
  /**
   * Beats of the meter's note in a bar, the time signature's upper number: 2, 3 or 4 quarters (2/4, 3/4, 4/4); 3, 6, 9 or 12
   * eighths with `unit` 8 (3/8 and the compound 6/8, 9/8, 12/8, d332); 2 halves with `unit` 2 (2/2).
   */
  beats: beatsSchema,
  /** The time signature's lower number when it is not 4: 8 or 2 (core_09.AC77). Absent means quarters, as every piece before. */
  unit: unitSchema,
  bars: z.int().min(1).max(MAX_BARS),
  /** Beats per minute; absent means BPM_DEFAULT (older pieces and piece files have none). */
  bpm: z.int().min(BPM_MIN).max(BPM_MAX).optional(),
  /** The key: sharps (positive) or flats (negative) in the signature, -7 to 7, and whether the piece is in major or minor. */
  fifths: z.int().min(-7).max(7),
  mode: z.enum(['major', 'minor']),
  notes: z.array(editorNoteSchema),
  /**
   * Rests the author placed; absent in pieces and piece files from before, which read as before. Time that no note
   * and no placed rest takes is rest as well (`restsFor`), so a placed rest only matters where the next note goes.
   */
  rests: z.array(placedRestSchema).optional(),
  /** Repeats (core_09.AC20), written bars played twice, with first and second endings where they have them (core_09.AC117); absent in pieces from before, which read as before. */
  repeats: z.array(z.object({ ...barSpan, endings: z.object({ first: z.object(barSpan), second: z.object(barSpan) }).optional() })).optional(),
  /** The way back of a D.C. or D.S. (core_09.AC118): the bars its signs stand at, none for a plain D.C. (`road.ts`); absent in a piece without one. */
  road: z.object({ segno: z.int().min(0), fine: z.int().min(0), toCoda: z.int().min(0), coda: z.int().min(0) }).partial().optional(),
  /** Slurs (core_09.AC30); absent in pieces from before, which read as before. Kept fitted to the notes (`settleSlurs`). */
  slurs: z.array(editorSlurSchema).optional(),
  /** Octave lines (core_09.AC110); absent in pieces from before, which read as before. Kept fitted to the notes. */
  octaves: z.array(editorOctaveSchema).optional(),
  /** Loudness wedges (core_09.AC111); absent in pieces from before, which read as before. Kept fitted to the notes. */
  wedges: z.array(editorWedgeSchema).optional(),
  /** Clef changes (core_09.AC114); absent in pieces from before, whose right hand is in the treble clef and left hand in the bass clef. */
  clefs: z.array(editorClefSchema).optional(),
  /**
   * A pick-up (core_09.AC30): bar 0 holds only this many beats (fewer than the meter's) and the last bar the rest, so the
   * two make one whole bar. A note's `start` counts from the start of its own bar, a short one too. Absent means none, so
   * a piece from before reads as before.
   */
  pickup: z.int().min(1).max(11).optional(),
  /** Changes of key at a bar line (core_09.AC107), each from its bar to the next one; absent in a piece in one key. */
  keys: z.array(z.object({ bar: z.int().min(1), fifths: z.int().min(-7).max(7), mode: z.enum(['major', 'minor']) })).optional(),
  /** Changes of time at a bar line (core_09.AC108), each from its bar to the next one; absent in a piece in one time. */
  meters: z.array(z.object({ bar: z.int().min(1), beats: beatsSchema, unit: unitSchema }).refine(isMeter, { message: TIMES })).optional(),
}).refine((p) => isMeter({ beats: p.beats, unit: p.unit }), { message: TIMES });

/** A time the piece maker writes: beats of the meter's note, and that note (4 for quarters, also when absent). */
export interface EditorMeter {
  readonly beats: EditorPiece['beats'];
  readonly unit?: 8 | 2 | undefined;
}

/**
 * Every time the piece maker writes, in the order the time panel steps them: 2/2, 2/4, 3/4, 4/4, then the eighths' times
 * (A, the first bar sets it, stays one step up from 4/4 on an empty piece, so 6/8 is two steps past it). `AX-3 provisional:`
 * the order, from an ergonomics review.
 */
export const EDITOR_METERS: readonly EditorMeter[] = [
  { beats: 2, unit: 2 }, { beats: 2 }, { beats: 3 }, { beats: 4 }, { beats: 3, unit: 8 }, { beats: 6, unit: 8 }, { beats: 9, unit: 8 }, { beats: 12, unit: 8 },
];

export function isMeter(m: { beats: number; unit?: number | undefined }): boolean {
  return EDITOR_METERS.some((x) => x.beats === m.beats && x.unit === m.unit);
}

export function sameMeter(a: EditorMeter, b: EditorMeter): boolean {
  return a.beats === b.beats && a.unit === b.unit;
}

/** The piece's time signature as numbers, `6/8` as { num: 6, den: 8 }. */
export function meterOf(piece: EditorMeter): { num: number; den: number } {
  return { num: piece.beats, den: piece.unit ?? 4 };
}

/** The ticks of one beat of the meter's note: 480 a quarter, 240 an eighth, 960 a half. */
export function unitTicks(piece: Pick<EditorMeter, 'unit'>): number {
  return (4 * PPQ) / (piece.unit ?? 4);
}

export type EditorNote = z.infer<typeof editorNoteSchema>;
export type EditorGrace = NonNullable<EditorNote['grace']>;
export type PlacedRest = z.infer<typeof placedRestSchema>;
export type EditorSlur = z.infer<typeof editorSlurSchema>;
export type EditorOctave = z.infer<typeof editorOctaveSchema>;
export type EditorWedge = z.infer<typeof editorWedgeSchema>;
export type EditorClef = z.infer<typeof editorClefSchema>;
export type SlurOnset = z.infer<typeof slurOnsetSchema>;
/** Which placed rest: rests of a hand never overlap, so hand, bar and start name it. */
export type RestRef = Pick<PlacedRest, 'hand' | 'bar' | 'start'>;
export type EditorPiece = z.infer<typeof editorPieceSchema>;
/** A note as the editor places it: its alter is the key's when left out. */
export type NoteInput = Omit<EditorNote, 'alter'> & { alter?: Alter | undefined };
/** Which note: notes of one hand overlap only as a chord (same start and length, other pitches), so hand, bar, start and pitch name it. */
export type NoteRef = Pick<EditorNote, 'hand' | 'bar' | 'start' | 'step' | 'octave'>;

export type Refusal =
  | 'bar-line' // it would run past the end of its bar (the staff draws no ties)
  | 'bar-cross' // a note that moves would lie over a repeat sign, where no tie is written (ft_1_02g.AC14)
  | 'piece-start' // a note would move to before the piece (ft_1_02g.AC8)
  | 'line-over' // a slur or line that moves would go over a note that stays (ft_1_02g.AC7)
  | 'line-way' // a slur or line that moves would meet another one there (ft_1_02g.AC7)
  | 'no-room' // another note of the same hand is in the way (a different start or length)
  | 'duplicate' // the same pitch is already there at that start
  | 'range' // not a key a piece may use
  | 'hand' // the piece is not for that hand
  | 'bar' // there is no such bar
  | 'grid' // not on a sixteenth
  | 'no-note' // nothing there to change
  | 'longest' // it is already the longest length this meter allows
  | 'no-length' // at half or twice its length it has no written length or no place on the sixteenths (ft_1_02g.AC11)
  | 'shortest' // it is already a sixteenth
  | 'not-empty' // the meter can change only before any note is written
  | 'bars-full' // the piece would go past MAX_BARS
  | 'pickup' // a pick-up needs a free first and last bar, a length shorter than the bar and two bars at least (core_09.AC30)
  | 'tie-none' // no note of the same pitch follows to tie into, for every head of the chord (core_09.AC13)
  | 'slur-none' // no slur holds that note, so there is none to take away (core_09.AC30)
  | 'slur-pitch' // a curve over notes of one pitch is a tie, not a slur (core_09.AC30)
  | 'slur-target' // a slur needs a note of its hand to start on and a later one to end on (core_09.AC30)
  | 'slur-overlap' // it would share a stretch of time with, or nest, another slur of its hand (core_09.AC30)
  | 'slur-repeat' // a repeat sign falls inside it: the ABC has no slur across one (d120)
  | 'octave-target' // an octave line needs notes of one hand to stand over (core_09.AC110)
  | 'octave-range' // under it a note would sound off the keyboard (core_09.AC110)
  | 'wedge-target' // a wedge needs notes of one hand to stand over (core_09.AC111)
  | 'mark-tie' // the second note of a tie is not struck, so it takes no staccato, accent or the like (core_09.AC112)
  | 'grace-pitch' // a pre-note of the note's own pitch is a repeated note, not an ornament (d121)
  | 'grace-chord' // a chord takes no pre-note (d121)
  | 'grace-tie' // the second note of a tie takes no pre-note: it is not struck again (d121)
  | 'grace-none' // the note has no pre-note to take away (d121)
  | 'grace-full' // the note has as many grace notes as it takes (core_09.AC105)
  | 'ornament-chord' // an ornament sign goes on a single note (core_09.AC106)
  | 'ornament-tie' // the second note of a tie is not struck, so it takes no ornament sign (core_09.AC106)
  | 'ornament-pitch'; // the letter beside the note is the same key here (F flat over E), so the sign cannot be played (core_09.AC106)

export type Edit = { ok: true; piece: EditorPiece } | { ok: false; reason: Refusal };

const refuse = (reason: Refusal): Edit => ({ ok: false, reason });

export function emptyPiece(options: { title: string; hands: EditorHands; beats: EditorPiece['beats']; unit?: 8 | 2; bars: number }): EditorPiece {
  return withMeter({ title: options.title, hands: options.hands, beats: options.beats, bars: clampBars(options.bars), fifths: 0, mode: 'major', notes: [] }, { beats: options.beats, unit: options.unit });
}

/** The ticks of a whole bar of the piece's first time (`wholeBarAt` for a later bar). A pick-up and the last bar after it are shorter (`barLength`). */
export function barTicks(piece: EditorMeter): number {
  return meterTicks(piece);
}

export type BarShape = Pick<EditorPiece, 'beats' | 'unit' | 'meters' | 'bars' | 'pickup'>;

/** The ticks of the pick-up, 0 for none (core_09.AC30): its beats of the meter's note. */
export function pickupTicks(piece: Pick<EditorPiece, 'pickup' | 'unit'>): number {
  return (piece.pickup ?? 0) * unitTicks(piece);
}

/** The ticks bar `bar` holds: a whole bar of its time, or with a pick-up, the pick-up's beats in bar 0 and the rest in the last bar. */
export function barLength(piece: BarShape, bar: number): number {
  const pickup = pickupTicks(piece);
  if (pickup > 0 && bar === 0) return pickup;
  return wholeBarAt(piece, bar) - (pickup > 0 && bar === piece.bars - 1 ? pickup : 0);
}

/** How far into a whole bar a bar's first tick falls: a pick-up holds a whole bar's last beats (0 for any other bar). */
export function barOffset(piece: BarShape, bar: number): number {
  return bar === 0 && pickupTicks(piece) > 0 ? barTicks(piece) - pickupTicks(piece) : 0;
}

/** Where bar `bar` starts in the piece, in ticks: after the pick-up and the whole bars before it. */
export function barStartTick(piece: BarShape, bar: number): number {
  let tick = 0;
  for (let b = 0; b < bar; b++) tick += b === 0 && piece.pickup ? pickupTicks(piece) : wholeBarAt(piece, b);
  return tick;
}

/** The tick in the piece of `start` ticks into `bar`. */
export function tickOf(piece: BarShape, bar: number, start: number): number {
  return barStartTick(piece, bar) + start;
}

/** The place `end` ticks into `bar`: the next bar's start when it reaches the bar line (it may be past the last bar). */
export function placeAfter(piece: BarShape, bar: number, end: number): { bar: number; start: number } {
  return end >= barLength(piece, bar) ? { bar: bar + 1, start: end - barLength(piece, bar) } : { bar, start: end };
}

/** The lengths a bar of this meter can hold, shortest first. */
export function lengthsFor(piece: EditorMeter): EditorLength[] {
  return LENGTHS.filter((l) => LENGTH_TICKS[l] <= barTicks(piece));
}

export function midiOf(step: Step, octave: number): number {
  return (octave + 1) * 12 + STEP_SEMITONES[step];
}

/** The key of a bar: the alter each letter has in the signature it is in (C in G is natural, F is sharp). */
export function keyAlterOf(piece: Pick<EditorPiece, 'fifths' | 'mode' | 'keys'>, step: Step, bar: number): Alter {
  return keyAlters(keyAtBar(piece, bar).fifths)[step];
}

/** The pitch a note sounds at, MIDI: its letter and octave, and its alter. */
export function soundingMidi(note: Pick<EditorNote, 'step' | 'octave' | 'alter'>): number {
  return midiOf(note.step, note.octave) + note.alter;
}

export function handsOf(piece: Pick<EditorPiece, 'hands'>): EditorHand[] {
  return piece.hands === 'both' ? ['RH', 'LH'] : [piece.hands];
}

const sameRef = (n: NoteRef, ref: NoteRef) => n.hand === ref.hand && n.bar === ref.bar && n.start === ref.start && n.step === ref.step && n.octave === ref.octave;
/** Which note it is, without what else is written on it. */
export const refOf = ({ hand, bar, start, step, octave }: NoteRef): NoteRef => ({ hand, bar, start, step, octave });
/** The same as one word, to look up many notes at once. */
export const refKey = (n: NoteRef): string => `${n.hand}|${n.bar}|${n.start}|${n.step}|${n.octave}`;
const sameChord = (n: NoteRef, ref: Pick<NoteRef, 'hand' | 'bar' | 'start'>) => n.hand === ref.hand && n.bar === ref.bar && n.start === ref.start;
export const ordered = (notes: EditorNote[]) => [...notes].sort((a, b) => a.bar - b.bar || a.start - b.start || (a.hand === b.hand ? 0 : a.hand === 'RH' ? -1 : 1) || soundingMidi(a) - soundingMidi(b));
const clampBars = (bars: number) => Math.max(1, Math.min(MAX_BARS, Math.round(bars)));

/** The rests the author placed (none in an older piece). */
export function placedRests(piece: Pick<EditorPiece, 'rests'>): PlacedRest[] {
  return piece.rests ?? [];
}

const sameRest = (r: RestRef, ref: RestRef) => r.hand === ref.hand && r.bar === ref.bar && r.start === ref.start;
const orderedRests = (rests: PlacedRest[]) => [...rests].sort((a, b) => a.bar - b.bar || a.start - b.start || (a.hand === b.hand ? 0 : a.hand === 'RH' ? -1 : 1));

/** What takes time in one bar of a hand: every note and every placed rest, as start and end ticks. */
function spansIn(piece: EditorPiece, hand: EditorHand, bar: number): { start: number; end: number }[] {
  return [
    ...piece.notes.filter((n) => n.hand === hand && n.bar === bar),
    ...placedRests(piece).filter((r) => r.hand === hand && r.bar === bar),
  ].map((e) => ({ start: e.start, end: e.start + LENGTH_TICKS[e.length] }));
}

/** The note of `hand` sounding at `tick` of `bar` (start included, end excluded), or null; of a chord the one with `pitch`, else the first. */
export function noteAt(piece: EditorPiece, hand: EditorHand, bar: number, tick: number, pitch?: Pick<EditorNote, 'step' | 'octave'>): EditorNote | null {
  return piece.notes.find((n) => n.hand === hand && n.bar === bar && n.start <= tick && tick < n.start + LENGTH_TICKS[n.length]
    && (!pitch || (n.step === pitch.step && n.octave === pitch.octave))) ?? null;
}

export function findNote(piece: EditorPiece, ref: NoteRef): EditorNote | null {
  return piece.notes.find((n) => sameRef(n, ref)) ?? null;
}

type GracePitch = Pick<EditorGrace, 'step' | 'octave' | 'alter'>;

/** The grace notes of a note in the order they are played, the pre-note first (core_09.AC105); none for a note without. */
export function gracesOf(note: Pick<EditorNote, 'grace' | 'moreGraces'>): GracePitch[] {
  return note.grace ? [note.grace, ...(note.moreGraces ?? [])] : [];
}

/** The note with these grace notes (none takes them all away), the fields absent where there is nothing in them. */
export function withGraces(note: EditorNote, graces: readonly GracePitch[], slash: boolean): EditorNote {
  const out = { ...note };
  delete out.grace;
  delete out.moreGraces;
  const [first, ...more] = graces.map(({ step, octave, alter }) => ({ step, octave, alter }));
  if (!first) return out;
  return { ...out, grace: { ...first, slash }, ...(more.length > 0 ? { moreGraces: more } : {}) };
}

/** The note with each of its grace notes changed by `change`. */
export function mapGraces(note: EditorNote, change: (pitch: GracePitch) => GracePitch): EditorNote {
  return note.grace ? withGraces(note, gracesOf(note).map(change), note.grace.slash) : note;
}

/** Whether `candidate` can stand in `piece` (ignoring the note `replacing`, when it replaces that one). */
export function noteProblem(piece: EditorPiece, candidate: EditorNote, replacing: NoteRef | null): Refusal | null {
  if (!handsOf(piece).includes(candidate.hand)) return 'hand';
  if (candidate.bar < 0 || candidate.bar >= piece.bars) return 'bar';
  if (candidate.start < 0 || candidate.start % GRID !== 0 || candidate.start >= barLength(piece, candidate.bar)) return 'grid';
  const midi = soundingMidi(candidate);
  if (midi < KEY_LOW || midi > KEY_HIGH) return 'range';
  const end = candidate.start + LENGTH_TICKS[candidate.length];
  if (end > barLength(piece, candidate.bar)) return 'bar-line';
  // its pre-note is a key of the EZ-220 too, and another key than the note's own (d121)
  const graces = gracesOf(candidate).map(soundingMidi);
  if (graces.some((g) => g < KEY_LOW || g > KEY_HIGH)) return 'range';
  // in a group each is another key than the next, the last another than the note (core_09.AC105)
  if (graces.some((g, i) => g === (graces[i + 1] ?? midi))) return 'grace-pitch';
  let problem: Refusal | null = null;
  for (const n of piece.notes) {
    if (n.hand !== candidate.hand || n.bar !== candidate.bar || (replacing && sameRef(n, replacing))) continue;
    // the same letter, or the same sounding pitch (E sharp and F), at the same start is one note twice
    if (n.start === candidate.start && (soundingMidi(n) === midi || (n.step === candidate.step && n.octave === candidate.octave))) return 'duplicate';
    // a chord: the same start and length, another pitch; any other overlap is in the way
    const chord = n.start === candidate.start && n.length === candidate.length;
    if (!chord && n.start < end && candidate.start < n.start + LENGTH_TICKS[n.length]) problem = 'no-room';
  }
  // a placed rest is never part of a chord
  if (placedRests(piece).some((r) => r.hand === candidate.hand && r.bar === candidate.bar && r.start < end && candidate.start < r.start + LENGTH_TICKS[r.length])) return 'no-room';
  return problem;
}

/** Whether a placed rest can stand in `piece`: the hand, the bar, the grid, the bar line, and no note or rest in its time. */
function checkRest(piece: EditorPiece, rest: PlacedRest, replacing: RestRef | null): Refusal | null {
  if (!handsOf(piece).includes(rest.hand)) return 'hand';
  if (rest.bar < 0 || rest.bar >= piece.bars) return 'bar';
  if (rest.start < 0 || rest.start % GRID !== 0 || rest.start >= barLength(piece, rest.bar)) return 'grid';
  const end = rest.start + LENGTH_TICKS[rest.length];
  if (end > barLength(piece, rest.bar)) return 'bar-line';
  const others = { ...piece, rests: placedRests(piece).filter((r) => !(replacing && sameRest(r, replacing))) };
  return spansIn(others, rest.hand, rest.bar).some((e) => e.start < end && rest.start < e.end) ? 'no-room' : null;
}

/**
 * Whether a whole piece, as read from outside (an imported file), obeys every rule the editor enforces note by note:
 * a hand the piece has, a bar of the piece, the grid, the keyboard's range, inside the bar line, no two notes at once in a hand unless they are a chord.
 * Returns the first problem or null.
 */
export function pieceProblem(piece: EditorPiece): Refusal | null {
  if (piece.pickup !== undefined && (piece.pickup >= piece.beats || piece.bars < 2 || barLength(piece, piece.bars - 1) <= 0)) return 'pickup';
  for (const [i, note] of piece.notes.entries()) {
    const others = { ...piece, notes: piece.notes.filter((_, j) => j !== i) };
    const problem = noteProblem(others, note, null);
    if (problem) return problem;
  }
  for (const [i, rest] of placedRests(piece).entries()) {
    const problem = checkRest({ ...piece, rests: placedRests(piece).filter((_, j) => j !== i) }, rest, null);
    if (problem) return problem;
  }
  // a slur's ends are notes of its hand and it does not share time with another slur of the hand. A repeat sign is not an
  // import problem: the output leaves such a slur out, and a piece may get a repeat after its slur was drawn.
  const slurs = piece.slurs ?? [];
  for (const [i, slur] of slurs.entries()) {
    const problem = slurShapeProblem({ ...piece, slurs: slurs.filter((_, j) => j !== i) }, slur);
    if (problem) return problem;
  }
  return null;
}

function replace(piece: EditorPiece, ref: NoteRef, change: (n: EditorNote) => EditorNote): Edit {
  const old = findNote(piece, ref);
  if (!old) return refuse('no-note');
  const next = change(old);
  const problem = noteProblem(piece, next, ref);
  if (problem) return refuse(problem);
  return { ok: true, piece: { ...piece, notes: ordered(piece.notes.map((n) => (sameRef(n, ref) ? next : n))) } };
}

/** Place a note. Without an alter it takes the key's spelling of its letter (core_09.AC8). */
export function placeNote(piece: EditorPiece, input: NoteInput): Edit {
  const note: EditorNote = { ...input, alter: input.alter ?? keyAlterOf(piece, input.step, input.bar) };
  const problem = noteProblem(piece, note, null);
  if (problem) return refuse(problem);
  // a chord has its marks on every note, so they stay when any of them is taken away (core_09.AC112)
  const marks = chordOf(piece, note).find((n) => n.marks)?.marks;
  return { ok: true, piece: { ...piece, notes: ordered([...piece.notes, marks && !note.marks ? { ...note, marks } : note]) } };
}

/**
 * The length a note gets when it is placed at `start` of `bar`: the `selected` length when it fits, otherwise the longest
 * length that fits from there to the next note of the hand (or the bar line). The selected length is never exceeded, in
 * an empty bar too. A place with no room (inside a note) returns `selected`, so placing it is refused as before.
 */
export function autoLength(piece: EditorPiece, hand: EditorHand, bar: number, start: number, selected: EditorLength): EditorLength {
  // a note added to a chord shares the chord's length
  const chord = piece.notes.find((n) => n.hand === hand && n.bar === bar && n.start === start);
  if (chord) return chord.length;
  // notes and placed rests both take time
  const spans = spansIn(piece, hand, bar);
  const next = spans.filter((e) => e.start > start).reduce((least, e) => Math.min(least, e.start), barLength(piece, bar));
  const room = next - start;
  if (spans.some((e) => e.start <= start && start < e.end)) return selected;
  const fits = lengthsFor(meterAtBar(piece, bar)).filter((l) => LENGTH_TICKS[l] <= room && LENGTH_TICKS[l] <= LENGTH_TICKS[selected]);
  return fits[fits.length - 1] ?? 'sixteenth';
}

/** A sharp (1), flat (-1) or natural (0) on one note: the others, and the key, stay as they are. */
export function setAlter(piece: EditorPiece, ref: NoteRef, alter: Alter): Edit {
  return replace(piece, ref, (n) => ({ ...n, alter }));
}

/** The accidental item's next sign: sharp, then flat, then natural, then sharp again. */
export function nextAlter(alter: Alter): Alter {
  return alter === 1 ? -1 : alter === -1 ? 0 : 1;
}

/** Sets or clears (undefined) the dynamic mark of the selected note only (core_09.AC16). */
export function setDynamic(piece: EditorPiece, ref: NoteRef, dynamic: Dynamic | undefined): Edit {
  return replace(piece, ref, (n) => {
    const rest: EditorNote = { ...n };
    delete rest.dynamic;
    return dynamic === undefined ? rest : { ...rest, dynamic };
  });
}

/**
 * Sets the grace notes of one note, in the order they are played (none takes them away), checked by the note rules
 * (keyboard range, no key twice in a row). Where they may go at all (not on a chord or a tie's second note) is decided in
 * `graces.ts` (core_09.AC35, AC105, d121).
 */
export function replaceGraces(piece: EditorPiece, ref: NoteRef, graces: readonly GracePitch[], slash: boolean): Edit {
  return replace(piece, ref, (n) => withGraces(n, graces, slash));
}

/** Sets or clears (undefined) the ornament sign of one note; where it may go is decided in `ornaments.ts` (core_09.AC106). */
export function replaceOrnament(piece: EditorPiece, ref: NoteRef, ornament: EditorNote['ornament']): Edit {
  return replace(piece, ref, (n) => {
    const rest: EditorNote = { ...n };
    delete rest.ornament;
    return ornament === undefined ? rest : { ...rest, ornament };
  });
}

/** Sets or clears (none) the marks of one note; where they may go is decided in `marks.ts` (core_09.AC112). */
export function withMarks(note: EditorNote, marks: NonNullable<EditorNote['marks']>): EditorNote {
  const rest: EditorNote = { ...note };
  delete rest.marks;
  return marks.length === 0 ? rest : { ...rest, marks };
}

/** The next mark in the order pp, p, mp, mf, f, ff, then none (for the one-button cycle in the editor). */
export function nextDynamic(current: Dynamic | undefined): Dynamic | undefined {
  const i = current === undefined ? -1 : DYNAMICS.indexOf(current);
  return DYNAMICS[i + 1];
}

/** The key the piece starts in, up to its first change of key. The notes keep their own alters: a key change only changes what the signature shows. */
export function setKey(piece: EditorPiece, fifths: number, mode: KeyMode): EditorPiece {
  return setKeyFrom(piece, 0, { fifths, mode });
}

export function setPitch(piece: EditorPiece, ref: NoteRef, step: Step, octave: number): Edit {
  return replace(piece, ref, (n) => ({ ...n, step, octave }));
}

/**
 * One staff position up or down: the next letter, B to C going up with the octave. The key signature decides the
 * sharp or flat, so the note's letter is all that changes.
 */
export function stepPitch(piece: EditorPiece, ref: NoteRef, direction: 1 | -1): Edit {
  const note = findNote(piece, ref);
  if (!note) return refuse('no-note');
  const { step, octave } = stepped(note, direction);
  return replace(piece, ref, (n) => ({ ...n, step, octave, alter: keyAlterOf(piece, step, ref.bar) }));
}

export function stepped(note: Pick<EditorNote, 'step' | 'octave'>, direction: 1 | -1): Pick<EditorNote, 'step' | 'octave'> {
  const index = STEPS.indexOf(note.step) + direction;
  return { step: STEPS[(index + STEPS.length) % STEPS.length]!, octave: note.octave + Math.floor(index / STEPS.length) };
}

/**
 * The note a step above or below the note at `ref`, sounding with it as a chord (ft_1_02d.AC64): as long as it is, in the
 * key's spelling. Refused where that note already stands or the keyboard ends.
 */
export function placeBeside(piece: EditorPiece, ref: NoteRef, direction: 1 | -1): Edit {
  const note = findNote(piece, ref);
  if (!note) return refuse('no-note');
  return placeNote(piece, { hand: note.hand, bar: note.bar, start: note.start, length: note.length, ...stepped(note, direction) });
}

/** The notes of the chord at `ref`: the notes of its hand and bar that start there, lowest first (one note is a chord of one). */
export function chordOf(piece: EditorPiece, ref: Pick<NoteRef, 'hand' | 'bar' | 'start'>): EditorNote[] {
  return piece.notes.filter((n) => sameChord(n, ref));
}

/** Every note of the chord `ref` is in, one staff position up or down as `stepPitch` does: all of them move, or none. */
export function stepChord(piece: EditorPiece, ref: NoteRef, direction: 1 | -1): Edit {
  if (!findNote(piece, ref)) return refuse('no-note');
  let next: EditorPiece = { ...piece, notes: piece.notes.filter((n) => !sameChord(n, ref)) };
  for (const member of chordOf(piece, ref)) {
    // the new letter takes the key's sharp or flat (ft_1_02d.AC7), as a note placed there would
    const edit = placeNote(next, { ...member, ...stepped(member, direction), alter: undefined });
    if (!edit.ok) return edit;
    next = edit.piece;
  }
  return { ok: true, piece: next };
}

/** Sets the finger of one note (ft_1_02d.AC4), or clears it with null; it becomes the author's (ft_1_02d.AC23). Only this note changes: each head of a chord has its own. */
export function setFinger(piece: EditorPiece, ref: NoteRef, finger: 1 | 2 | 3 | 4 | 5 | null): Edit {
  return replace(piece, ref, (n) => {
    const next: EditorNote = { ...n };
    delete next.fingerAuto;
    if (finger === null) delete next.finger;
    else next.finger = finger;
    return next;
  });
}

/** Sets the length of the note, and of every other note of its chord, which share one length. */
export function setLength(piece: EditorPiece, ref: NoteRef, length: EditorLength): Edit {
  if (!findNote(piece, ref)) return refuse('no-note');
  const members = piece.notes.filter((n) => sameChord(n, ref));
  let rest: EditorPiece = { ...piece, notes: piece.notes.filter((n) => !sameChord(n, ref)) };
  for (const member of members) {
    const edit = placeNote(rest, { ...member, length });
    if (!edit.ok) return edit;
    rest = edit.piece;
  }
  return { ok: true, piece: rest };
}

/** A dotted length and the plain lengths either side of it on the wheel: longer is the next plain length up, shorter its own plain value. */
const DOTTED_NEIGHBOURS: Partial<Record<EditorLength, { longer: EditorLength; shorter: EditorLength }>> = {
  dottedHalf: { longer: 'whole', shorter: 'half' },
  dottedQuarter: { longer: 'half', shorter: 'quarter' },
  dottedEighth: { longer: 'quarter', shorter: 'eighth' },
};

/**
 * One step along WHEEL_LENGTHS from `length`, longer or shorter; it stops at the ends (no wrap). The dotted lengths are not
 * on the wheel, but a note that has one still steps to its neighbours: the dotted half to the whole or the half.
 */
export function cycleLength(length: EditorLength, toward: 'longer' | 'shorter'): EditorLength {
  const dotted = DOTTED_NEIGHBOURS[length];
  if (dotted) return dotted[toward];
  const index = WHEEL_LENGTHS.indexOf(length);
  const next = toward === 'longer' ? index - 1 : index + 1;
  return WHEEL_LENGTHS[Math.min(WHEEL_LENGTHS.length - 1, Math.max(0, next))]!;
}

/**
 * The lengths lengthening and shortening step through: the plain ones and the dotted half, as before core_09.AC55, so a
 * middle click or Shift + right still takes a quarter to a half. A dotted quarter or eighth steps to the next one along.
 */
export const STEP_LENGTHS: readonly EditorLength[] = ['sixteenth', 'eighth', 'quarter', 'half', 'dottedHalf', 'whole'];

/** One step longer along STEP_LENGTHS, if the bar and the next note leave room. */
export function lengthen(piece: EditorPiece, ref: NoteRef): Edit {
  const note = findNote(piece, ref);
  if (!note) return refuse('no-note');
  const allowed = lengthsFor(meterAtBar(piece, ref.bar));
  const next = STEP_LENGTHS.find((l) => allowed.includes(l) && LENGTH_TICKS[l] > LENGTH_TICKS[note.length]);
  return next ? setLength(piece, ref, next) : refuse('longest');
}

/** Alt + Enter on a note: the longest length it can have, up to the next note or the bar line. */
export function longestFit(piece: EditorPiece, ref: NoteRef): Edit {
  const note = findNote(piece, ref);
  if (!note) return refuse('no-note');
  for (const l of lengthsFor(meterAtBar(piece, ref.bar)).filter((x) => LENGTH_TICKS[x] > LENGTH_TICKS[note.length]).reverse()) {
    const edit = setLength(piece, ref, l);
    if (edit.ok) return edit;
  }
  return refuse('longest');
}

/** One step shorter along STEP_LENGTHS, down to the sixteenth. */
export function shorten(piece: EditorPiece, ref: NoteRef): Edit {
  const note = findNote(piece, ref);
  if (!note) return refuse('no-note');
  const next = [...STEP_LENGTHS].reverse().find((l) => LENGTH_TICKS[l] < LENGTH_TICKS[note.length]);
  return next ? setLength(piece, ref, next) : refuse('shortest');
}

/** The notes without those `gone`; a chord's word stays while any note of it does (core_09.AC119). */
export function notesWithout(piece: EditorPiece, gone: (note: EditorNote) => boolean): EditorNote[] {
  const left = piece.notes.filter((n) => !gone(n)), heirs = new Map<EditorNote, string>();
  for (const { word, ...n } of piece.notes.filter((x) => x.word !== undefined && gone(x))) {
    const heir = left.find((x) => sameChord(x, n));
    if (heir) heirs.set(heir, heir.word ?? word!);
  }
  return left.map((n) => (heirs.has(n) ? { ...n, word: heirs.get(n)! } : n));
}

export function removeNote(piece: EditorPiece, ref: NoteRef): Edit {
  if (!findNote(piece, ref)) return refuse('no-note');
  return { ok: true, piece: settleSlurs({ ...piece, notes: notesWithout(piece, (n) => sameRef(n, ref)) }) };
}

/** Place a rest of its own: the next note of the hand goes after it. */
export function placeRest(piece: EditorPiece, rest: PlacedRest): Edit {
  const problem = checkRest(piece, rest, null);
  if (problem) return refuse(problem);
  return { ok: true, piece: { ...piece, rests: orderedRests([...placedRests(piece), rest]) } };
}

export function removeRest(piece: EditorPiece, ref: RestRef): Edit {
  if (!placedRests(piece).some((r) => sameRest(r, ref))) return refuse('no-note');
  return { ok: true, piece: { ...piece, rests: placedRests(piece).filter((r) => !sameRest(r, ref)) } };
}

/** Sets the length of a placed rest, if the bar and the next note or rest leave room. */
function setRestLength(piece: EditorPiece, ref: RestRef, length: EditorLength): Edit {
  const rest = placedRests(piece).find((r) => sameRest(r, ref));
  if (!rest) return refuse('no-note');
  const next = { ...rest, length };
  const problem = checkRest(piece, next, ref);
  if (problem) return refuse(problem);
  return { ok: true, piece: { ...piece, rests: orderedRests([...placedRests(piece).filter((r) => !sameRest(r, ref)), next]) } };
}

/** Ctrl + wheel on a placed rest, as `lengthen` on a note: the next of the same steps, if the meter and the room allow. */
export function lengthenRest(piece: EditorPiece, ref: RestRef): Edit {
  const rest = placedRests(piece).find((r) => sameRest(r, ref));
  if (!rest) return refuse('no-note');
  const bar = wholeBarAt(piece, ref.bar);
  const next = STEP_LENGTHS.find((l) => LENGTH_TICKS[l] <= bar && LENGTH_TICKS[l] > LENGTH_TICKS[rest.length]);
  return next ? setRestLength(piece, ref, next) : refuse('longest');
}

/** One length shorter, down to the sixteenth, as `shorten` on a note. */
export function shortenRest(piece: EditorPiece, ref: RestRef): Edit {
  const rest = placedRests(piece).find((r) => sameRest(r, ref));
  if (!rest) return refuse('no-note');
  const next = [...STEP_LENGTHS].reverse().find((l) => LENGTH_TICKS[l] < LENGTH_TICKS[rest.length]);
  return next ? setRestLength(piece, ref, next) : refuse('shortest');
}

/**
 * The places a note (or rest) of `hand` can go in `bar`, in ticks: the start of every stretch of time that no note
 * and no placed rest takes. That is the start of an empty bar, the end of the last note or rest when the bar is not full,
 * and the start of a gap between them. The author writes in order: one place per gap, not every eighth of it.
 */
export function slotsFor(piece: EditorPiece, hand: EditorHand, bar: number): number[] {
  const spans = spansIn(piece, hand, bar).sort((a, b) => a.start - b.start);
  const slots: number[] = [];
  let at = 0;
  for (const span of spans) {
    if (span.start > at) slots.push(at);
    at = Math.max(at, span.end);
  }
  if (at < barLength(piece, bar)) slots.push(at);
  return slots;
}

/**
 * More bars keep every note; fewer bars drop the notes and rests in the bars that go (undo brings them back). With a
 * pick-up the last bar is short, so what a new last bar cannot hold goes too; a piece of one bar has no pick-up. A change of
 * key, time or clef in a bar that goes, goes with it (core_09.AC107, AC108, AC114): more bars later do not bring it back.
 */
export function setBars(piece: EditorPiece, bars: number): EditorPiece {
  const count = clampBars(bars);
  // a last bar in a time shorter than the pick-up has no room for its rest of the bar
  if (count >= 2 && piece.pickup && barLength({ ...piece, bars: count }, count - 1) <= 0) return setBars(wholeFirstBar(piece), bars);
  const shaped = count < 2 ? withoutPickup(piece) : piece;
  const fits = (e: { bar: number; start: number; length: EditorLength }) => e.bar < count && e.start + LENGTH_TICKS[e.length] <= barLength({ ...shaped, bars: count }, e.bar);
  const timed = withMetersPerBar(withKeysPerBar({ ...shaped, bars: count }, keysPerBar(piece).slice(0, count)), metersPerBar(piece).slice(0, count));
  const clefed = withClefsPerBar(timed, clefsPerBar(piece).slice(0, count));
  return settleSlurs(withRests({ ...clefed, notes: piece.notes.filter(fits) }, placedRests(piece).filter(fits)));
}

/**
 * The bars follow the writing (ft_1_02a.AC18): one free bar after the last bar that holds a note, a placed rest or a
 * repeat's end, never fewer than `floor` (one line, BARS_MIN; a song's blank part its song's bars), never more than
 * MAX_BARS. A bar where the key, the time or a clef changes stays, so the change waits there for its music. Only empty bars at the end
 * come or go, so nothing written is lost. The same piece when it already fits.
 */
export function fitBars(piece: EditorPiece, floor = BARS_MIN): EditorPiece {
  const target = Math.min(MAX_BARS, Math.max(floor, lastWrittenBar(piece) + 2, ...[...keyChanges(piece), ...meterChanges(piece), ...(piece.clefs ?? [])].map((c) => c.bar + 1)));
  return target === piece.bars ? piece : setBars(piece, target);
}

/**
 * The piece as it is kept and played (ft_1_02a.AC18): without the empty bars after its last written one, never fewer than
 * `keep` (a song's blank part keeps its song's bars). Where a pick-up's short last bar could not hold what the last
 * written bar holds, the piece stays as it is: nothing written is lost.
 */
export function trimBars(piece: EditorPiece, keep = 1): EditorPiece {
  const last = lastWrittenBar(piece);
  const target = Math.min(piece.bars, Math.max(keep, last + 1, piece.pickup ? 2 : 1));
  if (target === piece.bars) return piece;
  const out = setBars(piece, target);
  return out.notes.length === piece.notes.length && placedRests(out).length === placedRests(piece).length ? out : piece;
}

/** The last bar that holds a note, a placed rest, a repeat's end or what a sign of the way back needs; -1 for none. */
function lastWrittenBar(piece: EditorPiece): number {
  let last = -1;
  for (const e of [...piece.notes, ...placedRests(piece)]) last = Math.max(last, e.bar);
  for (const r of piece.repeats ?? []) last = Math.max(last, lastBarOf(r));
  return piece.road ? Math.max(last, lastRoadBar(piece.road)) : last;
}

/** The piece with no pick-up field (a piece from before has none). */
function withoutPickup(piece: EditorPiece): EditorPiece {
  const rest = { ...piece };
  delete rest.pickup;
  return rest;
}

/**
 * The pick-up of the piece (core_09.AC30): `beats` of the meter's (1 to one less than the meter), or 0 for none. What
 * the first bar holds stays where it sounds, at the end of a whole bar: a written first bar whose notes start only in its
 * last beats becomes a pick-up of those beats. Refused when a note
 * of the first bar would start before the pick-up or the last bar holds more than its share; a piece needs two bars.
 */
export function setPickup(piece: EditorPiece, beats: number): Edit {
  if (beats === (piece.pickup ?? 0)) return { ok: true, piece };
  if (!Number.isInteger(beats) || beats < 0 || beats >= piece.beats || (beats > 0 && piece.bars < 2)) return refuse('pickup');
  const target = beats === 0 ? withoutPickup(piece) : { ...piece, pickup: beats };
  const by = barOffset(piece, 0) - barOffset(target, 0);
  const moved = <T extends { bar: number; start: number }>(e: T): T => (e.bar === 0 ? { ...e, start: e.start + by } : e);
  if ([...piece.notes, ...placedRests(piece)].some((e) => moved(e).start < 0)) return refuse('pickup');
  const out = withRests({ ...target, notes: piece.notes.map(moved) }, placedRests(piece).map(moved));
  const next = movedLines(out, moved);
  return insideBars(next) ? { ok: true, piece: next } : refuse('pickup');
}

/** The piece with the ends of its slurs, octave lines and wedges moved, and its clefs; the clef a hand starts in stays at the start. */
export function movedLines(piece: EditorPiece, moved: (at: SlurOnset) => SlurOnset): EditorPiece {
  const ends = <T extends { from: SlurOnset; to: SlurOnset }>(line: T): T => ({ ...line, from: moved(line.from), to: moved(line.to) });
  const clefs = piece.clefs?.map((c) => (c.bar === 0 && c.start === 0 ? c : { ...c, ...moved({ bar: c.bar, start: c.start }) })).map((c) => ({ ...c, start: Math.max(0, c.start) }));
  return { ...piece, ...(clefs ? { clefs } : {}), ...(piece.slurs ? { slurs: piece.slurs.map(ends) } : {}), ...(piece.octaves ? { octaves: piece.octaves.map(ends) } : {}), ...(piece.wedges ? { wedges: piece.wedges.map(ends) } : {}) };
}

/** Whether every note and placed rest is inside its bar, a short pick-up or last bar too (core_09.AC30). */
function insideBars(piece: EditorPiece): boolean {
  return barLength(piece, piece.bars - 1) > 0 && [...piece.notes, ...placedRests(piece)].every((e) => e.bar < piece.bars && e.start + LENGTH_TICKS[e.length] <= barLength(piece, e.bar));
}

/**
 * The piece without its pick-up, the pick-up's notes and rests kept where they sound: at the end of a whole bar 0, as
 * `fromChart` puts an unpaired short first bar (core_09.AC30). Bars that go before the pick-up make it a whole bar.
 */
export function wholeFirstBar(piece: EditorPiece): EditorPiece {
  if (piece.pickup === undefined) return piece;
  const offset = barTicks(piece) - pickupTicks(piece);
  const moved = <T extends { bar: number; start: number }>(e: T): T => (e.bar === 0 ? { ...e, start: e.start + offset } : e);
  const out = withRests({ ...withoutPickup(piece), notes: piece.notes.map(moved) }, placedRests(piece).map(moved));
  return movedLines(out, moved);
}

/**
 * The piece after bars moved behind its pick-up (a cut, an insert, a paste), so that every note stays inside its bar
 * (core_09.AC30): as it is while its last bar still holds only what it may; else with one more, empty, short last bar;
 * else, at MAX_BARS, without its pick-up (`wholeFirstBar`). Nothing is lost; the parent can clear a bar.
 */
export function keepInBars(piece: EditorPiece): EditorPiece {
  if (piece.pickup === undefined || (piece.bars >= 2 && insideBars(piece))) return piece;
  const longer = { ...piece, bars: piece.bars + 1 };
  if (piece.bars >= 2 && longer.bars <= MAX_BARS && insideBars(longer)) return longer;
  return wholeFirstBar(piece);
}

/** The piece with these placed rests, leaving a piece without any as it was (no empty list on an older piece). */
export function withRests(piece: EditorPiece, rests: PlacedRest[]): EditorPiece {
  return piece.rests === undefined && rests.length === 0 ? piece : { ...piece, rests };
}

/** The piece with these slurs in time order; a piece with none has no slurs field (as `repeats`), so it reads as before. */
export function withSlurs(piece: EditorPiece, slurs: EditorSlur[]): EditorPiece {
  const rest = { ...piece };
  delete rest.slurs;
  return slurs.length > 0 ? { ...rest, slurs: sortSlurs(piece, slurs) } : rest;
}

/** The piece with its slurs, octave lines and wedges fitted to the notes it has now, after notes or bars went (core_09.AC30, AC110, AC111). */
export function settleSlurs(piece: EditorPiece): EditorPiece {
  const slurred = withSlurs(piece, fittedSlurs(piece));
  const lined = piece.octaves ? withOctaves(slurred, fittedLines(piece, piece.octaves)) : slurred;
  return piece.wedges ? withWedges(lined, fittedLines(piece, piece.wedges)) : lined;
}

/**
 * The piece as the editor opens it: always on both staves. The editor has no hand choice; an own piece saved for
 * one hand keeps all its notes, which are in that hand, and the other staff is empty. Saving still keeps only the hands
 * that have notes (`playedPiece`).
 */
export function onBothStaves(piece: EditorPiece): EditorPiece {
  return piece.hands === 'both' ? piece : { ...piece, hands: 'both' };
}

/**
 * The piece as it is played and saved: only the hands that have notes. The editor shows every hand of the piece (both
 * staves of a new piece), but a hand left empty is not part of the piece: it does not make the piece two-handed for the
 * level check, and the player is not shown an empty staff. The editor piece itself keeps its hands, to edit again.
 */
export function playedPiece(piece: EditorPiece): EditorPiece {
  const withNotes = handsOf(piece).filter((h) => piece.notes.some((n) => n.hand === h));
  if (withNotes.length === 0) return piece;
  return { ...piece, hands: withNotes.length === 2 ? 'both' : withNotes[0]! };
}

/** The meter of an empty piece; a written piece changes its meter by `rebar` (ft_1_02d.AC56), tried before it is taken. */
export function setMeter(piece: EditorPiece, meter: EditorMeter): Edit {
  if ((piece.notes.length > 0 || placedRests(piece).length > 0) && !sameMeter(meter, piece)) return refuse('not-empty');
  // a pick-up is shorter than its bar: one as long as the new bar, or in another note of the meter, goes (core_09.AC30)
  const keep = (piece.pickup ?? 0) < meter.beats && (meter.unit ?? 4) === (piece.unit ?? 4);
  const timed = keep ? piece : withoutPickup(piece);
  // the later changes of time stay at their bars (core_09.AC108)
  const until = Math.min(piece.bars, ...(piece.meters ?? []).map((m) => m.bar));
  const out = withMetersPerBar(timed, metersPerBar(piece).map((m, bar) => (bar < until ? meter : m)));
  return { ok: true, piece: out.pickup && barLength(out, out.bars - 1) <= 0 ? withoutPickup(out) : out };
}

/** The piece with this time, `unit` left out for quarters as in every piece before (core_09.AC77). */
export function withMeter<P extends Pick<EditorPiece, 'beats' | 'unit'>>(piece: P, meter: EditorMeter): P {
  const out = { ...piece, beats: meter.beats };
  delete out.unit;
  return meter.unit === undefined ? out : { ...out, unit: meter.unit };
}

/** The tempo of the piece: its own, or the default when it has none. */
export function bpmOf(piece: Pick<EditorPiece, 'bpm'>): number {
  return piece.bpm ?? BPM_DEFAULT;
}

/** Sets the tempo, rounded and clamped to BPM_MIN..BPM_MAX. */
export function setBpm(piece: EditorPiece, bpm: number): EditorPiece {
  return { ...piece, bpm: Math.max(BPM_MIN, Math.min(BPM_MAX, Math.round(bpm))) };
}

/** One press of a BPM button: BPM_STEP up or down, stopping at the ends; the same piece when it cannot move. */
export function stepBpm(piece: EditorPiece, direction: 1 | -1): EditorPiece {
  const next = Math.max(BPM_MIN, Math.min(BPM_MAX, bpmOf(piece) + direction * BPM_STEP));
  return next === bpmOf(piece) ? piece : setBpm(piece, next);
}

export function setTitle(piece: EditorPiece, title: string): EditorPiece {
  return { ...piece, title: title.slice(0, TITLE_MAX) };
}

export interface EditorRest {
  bar: number;
  start: number;
  /** "bar" is a whole-bar rest, whatever the meter. */
  length: EditorLength | 'bar';
}

/**
 * The rests of one hand: a whole bar with no note of the hand is one whole-bar rest; otherwise each gap is filled with
 * the longest plain rest that starts on a multiple of its own length and fits (a sixteenth or an eighth up to the next
 * beat). In 6/8, 9/8 and 12/8 a whole silent beat is one dotted quarter rest, and no rest crosses into the next beat. A pick-up and the short last bar after it get no whole-bar rest (the compiler refuses one there), and a pick-up
 * counts its multiples from the start of the whole bar it ends (core_09.AC30).
 */
export function restsFor(piece: EditorPiece, hand: EditorHand): EditorRest[] {
  const rests: EditorRest[] = [];
  for (let b = 0; b < piece.bars; b++) {
    const time = meterAtBar(piece, b);
    const inThrees = time.unit === 8 && time.beats > 3;
    const bar = barLength(piece, b);
    const offset = barOffset(piece, b);
    // in time order: the edit functions keep notes sorted, but an imported piece file may list them in any order
    const notes = piece.notes.filter((n) => n.hand === hand && n.bar === b).sort((x, y) => x.start - y.start);
    const placed = placedRests(piece).filter((r) => r.hand === hand && r.bar === b);
    if (notes.length === 0 && placed.length === 0 && bar === wholeBarAt(piece, b)) {
      rests.push({ bar: b, start: 0, length: 'bar' });
      continue;
    }
    let at = 0;
    const fill = (until: number) => {
      while (at < until) {
        // in quarters no dotted rests are written: the plain ones read more easily
        const into = (at + offset) % LENGTH_TICKS.dottedQuarter;
        const beatEnd = inThrees ? at + LENGTH_TICKS.dottedQuarter - into : until;
        const length = inThrees && into === 0 && beatEnd <= until
          ? 'dottedQuarter'
          : PLAIN_RESTS.find((l) => (inThrees ? into : at + offset) % LENGTH_TICKS[l] === 0 && at + LENGTH_TICKS[l] <= Math.min(until, beatEnd)) ?? 'sixteenth';
        rests.push({ bar: b, start: at, length });
        at += LENGTH_TICKS[length];
      }
    };
    // a placed rest is written as it was placed; a chord's notes share one span
    const events = [...notes.map((n) => ({ ...n, rest: false })), ...placed.map((r) => ({ ...r, rest: true }))].sort((x, y) => x.start - y.start);
    for (const e of events) {
      fill(e.start);
      if (e.rest) rests.push({ bar: b, start: e.start, length: e.length });
      at = Math.max(at, e.start + LENGTH_TICKS[e.length]);
    }
    fill(bar);
  }
  return rests;
}
