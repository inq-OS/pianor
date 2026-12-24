/**
 * A piece of the book as a first sight (ft_1_49 rule 9): the first play of a piece ever, whole and with no help, counts once.
 * Here is what makes a piece unseen, and the record of its first play. On the strict clock the record has the measures of
 * rule 7; where the music waited for the student it has only the notes right at the first key, since a pulse that nothing
 * kept cannot be measured. Pure.
 */
import { z } from 'zod';
import type { Chart } from '../chart';
import type { JudgeEvent } from '../judge';
import { storedDaySchema, storedPercentSchema } from '../contracts';
import { sightMeasures } from './measures';

const count = z.int().nonnegative();

export const pieceSightSchema = z.object({
  piece: z.string().min(1),
  /** When it was played (ISO), and the player's local day. */
  at: z.string().min(1),
  day: storedDaySchema,
  tempoPercent: storedPercentSchema,
  notes: count,
  /** The notes right at the first key; on the strict clock those of them on time. */
  right: count,
  /** What only the strict clock measures (rule 7): the beats kept and the slips recovered from. Absent where the music waited. */
  kept: z.object({ beats: count, beatsKept: count, slips: count, recovered: count }).exactOptional(),
});

export type PieceSight = z.infer<typeof pieceSightSchema>;

/** What a save tells of the pieces played and heard. */
export interface PlayedBefore {
  readonly attempts: readonly { readonly pieceId: string }[];
  readonly practice: {
    readonly bars: readonly { readonly pieceId: string }[];
    readonly coldBars?: readonly { readonly pieceId: string }[];
    readonly wholePlays?: readonly { readonly pieceId: string }[];
  };
  readonly learning?: Readonly<Record<string, { readonly lastDay: string | null }>> | undefined;
  /** The pieces the game played to the student before they learned them (ft_1_32 rule 25). */
  readonly heardFirst?: readonly string[] | undefined;
  readonly sight?: { readonly pieces?: readonly PieceSight[] | undefined; readonly heard?: readonly string[] | undefined } | undefined;
}

/**
 * Whether the student never met the piece: no bar of it played, not learned, not played to them, no first sight kept.
 * `AX-3 provisional:` a piece heard first is no first sight, as the ear then helps the eye.
 */
export function unseenPiece(id: string, save: PlayedBefore): boolean {
  const of = (list: readonly { readonly pieceId: string }[] | undefined) => list?.some((x) => x.pieceId === id) ?? false;
  const { practice, learning, heardFirst, sight } = save;
  return !of(save.attempts) && !of(practice.bars) && !of(practice.coldBars) && !of(practice.wholePlays)
    && (learning?.[id]?.lastDay ?? null) === null && !(heardFirst?.includes(id) ?? false) && !(sight?.heard?.includes(id) ?? false)
    && !(sight?.pieces?.some((p) => p.piece === id) ?? false);
}

/** What a play starts as. */
export interface PlayStart {
  /** The student never met the piece (`unseenPiece`), or the play picked up began so. */
  unseen: boolean;
  /** A piece of the book, not a draft being tried. */
  inBook: boolean;
  /** Learning or the intro, which give the piece in their own way. */
  asGiven: boolean;
  section: boolean;
  /** The one hand played, or none for the whole piece. */
  hand: string | undefined;
}

/** Whether a play from here may be the piece's first sight (rule 9): the whole of an unseen piece of the book. */
export const startsFirstSight = (p: PlayStart): boolean => p.unseen && p.inBook && !p.asGiven && !p.section && p.hand === undefined;

/** How a play ended, and the helps it had. */
export interface PlayEnd {
  whole: boolean;
  autoPlayed: boolean;
  /** On a young player's staff with its colours. */
  young: boolean;
  /** Notes shown by name, and whether any key was lit. */
  noteNames: number;
  keyLight: boolean;
}

/** `AX-3 provisional:` whether the play counts as one: to the end, by the student, with no help that says which key it is. */
export const endsFirstSight = (p: PlayEnd): boolean => p.whole && !p.autoPlayed && !p.young && p.noteNames === 0 && !p.keyLight;

/** A first play that reached the piece's end. */
export interface FirstPlay {
  at: Date;
  day: string;
  tempoPercent: number;
  chart: Chart;
  /** The notes asked and those right at the first key, as the judge counted them. */
  result: { readonly notes: number; readonly firstTryCorrect: number };
  /** The judge's events on the strict clock, from the first to the last bar; null where the music waited (Wait mode, the following clock). */
  strict: readonly JudgeEvent[] | null;
}

/** The record of a piece's first play. */
export function pieceSight({ at, day, tempoPercent, chart, result, strict }: FirstPlay): PieceSight {
  const head = { piece: chart.id, at: at.toISOString(), day, tempoPercent };
  if (strict === null) return { ...head, notes: result.notes, right: Math.min(result.notes, result.firstTryCorrect) };
  const { notes, rightOnTime, beats, beatsKept, slips, recovered } = sightMeasures(chart, strict);
  return { ...head, notes, right: rightOnTime, kept: { beats, beatsKept, slips, recovered } };
}
