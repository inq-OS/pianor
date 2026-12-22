/**
 * Snippet missions (ft_Y_21): a few bars of a piece the teacher sends with a clear goal, as one more kind of errand. The
 * tempo starts at `startBpm`, rises by `stepBpm` on each clean lap (core_03's clean lap) up to `goalBpm`, and the goal is
 * `goalLaps` clean laps in a row at the goal tempo. A lap that is not clean takes nothing away: below the goal it keeps the
 * tempo, at the goal it starts the count again (AX-1). Pure.
 * AX-3 provisional: one clean lap per step, the count in a row.
 */
import { z } from 'zod';
import { sliceChart, type Chart } from '../chart/index.ts';
import { pieceIdSchema } from '../contracts.ts';
import { handChart } from '../learn/plan.ts';
import { tempoMark } from '../text/marks.ts';

export const SNIPPET_RULES = {
  /** The teacher's "at most this many BPM a step". */
  maxStepBpm: 5,
  maxGoalLaps: 20,
  minBpm: 20,
  maxBpm: 300,
} as const;

const bpmSchema = z.int().min(SNIPPET_RULES.minBpm).max(SNIPPET_RULES.maxBpm);

export const snippetSchema = z
  .strictObject({
    piece: pieceIdSchema,
    /** The first and last bar, counted from 1. */
    from: z.int().min(1),
    to: z.int().min(1),
    startBpm: bpmSchema,
    stepBpm: z.int().min(1).max(SNIPPET_RULES.maxStepBpm),
    goalBpm: bpmSchema,
    goalLaps: z.int().min(1).max(SNIPPET_RULES.maxGoalLaps),
    /** One hand only; none means both. */
    hand: z.exactOptional(z.enum(['left', 'right'])),
  })
  .refine((s) => s.to >= s.from, 'the last bar is not before the first')
  .refine((s) => s.goalBpm >= s.startBpm, 'the goal tempo is not below the start');
export type Snippet = z.infer<typeof snippetSchema>;
/** The bars and the hand of a snippet; a teacher's helper (ft_1_55) plays its bars the same way. */
export type SnippetBars = Pick<Snippet, 'from' | 'to' | 'hand'>;

/** Where the student is: the tempo of the next lap, and the clean laps in a row at the goal tempo. */
export const snippetProgressSchema = z.strictObject({ bpm: bpmSchema, streak: z.int().min(0) });
export type SnippetProgress = z.infer<typeof snippetProgressSchema>;

export function parseSnippet(value: unknown): Snippet | undefined {
  const parsed = snippetSchema.safeParse(value);
  return parsed.success ? parsed.data : undefined;
}

/** Whether the snippet's bars are in a piece of `barCount` bars. */
export function snippetFits(snippet: Snippet, barCount: number): boolean {
  return snippet.to <= barCount;
}

export function startProgress(snippet: Snippet): SnippetProgress {
  return { bpm: snippet.startBpm, streak: 0 };
}

export function goalReached(snippet: Snippet, progress: SnippetProgress): boolean {
  return progress.bpm >= snippet.goalBpm && progress.streak >= snippet.goalLaps;
}

/** After a lap: below the goal tempo a clean lap steps up; at it a clean lap counts and any other starts the count again. */
export function snippetAfterLap(snippet: Snippet, progress: SnippetProgress, clean: boolean): SnippetProgress {
  if (goalReached(snippet, progress)) return progress;
  if (progress.bpm < snippet.goalBpm) return clean ? { bpm: Math.min(snippet.goalBpm, progress.bpm + snippet.stepBpm), streak: 0 } : progress;
  return { bpm: progress.bpm, streak: clean ? progress.streak + 1 : 0 };
}

/** Where the practice screen opens a snippet: its bars as a section (0-based, as the staff counts) and the tempo as a percent of the piece's own. */
export function snippetPractice(snippet: Snippet, progress: SnippetProgress, pieceBpm: number): { section: { first: number; last: number }; percent: number } {
  return { section: { first: snippet.from - 1, last: snippet.to - 1 }, percent: (progress.bpm / pieceBpm) * 100 };
}

/**
 * The hand the snippet's bars are played with: the teacher's pick, or none (both hands, as written) when the bars of `piece`
 * hold no note of that hand, so a snippet always has notes to play.
 */
function handIn(piece: Chart, snippet: SnippetBars): 'RH' | 'LH' | undefined {
  if (snippet.hand === undefined) return undefined;
  const hand = snippet.hand === 'right' ? 'RH' : 'LH';
  const tracks = new Set(piece.tracks.filter((t) => t.role === 'play' && t.hand === hand).map((t) => t.id));
  const bars = sliceChart(piece, snippet.from - 1, snippet.to - 1);
  return bars.notes.some((n) => tracks.has(n.track)) ? hand : undefined;
}

/** The hand that plays the snippet's bars of `piece`: the teacher's pick when the bars hold its notes, else none (both, as written). */
export function snippetHand(piece: Chart, snippet: SnippetBars): 'left' | 'right' | undefined {
  const hand = handIn(piece, snippet);
  return hand === undefined ? undefined : hand === 'RH' ? 'right' : 'left';
}

/** The snippet's bars of `piece`, only its hand's notes to play when the teacher picked one (as learning plays one hand, ft_1_32). */
export function snippetChart(piece: Chart, snippet: SnippetBars): Chart {
  return handChart(sliceChart(piece, snippet.from - 1, snippet.to - 1), handIn(piece, snippet));
}

/** The tracks of the hand that rests while the snippet is played with one hand: drawn grey on their own staff and never awaited. */
export function snippetResting(piece: Chart, snippet: SnippetBars): string[] {
  const hand = handIn(piece, snippet);
  return hand === undefined ? [] : piece.tracks.filter((t) => t.role === 'play' && t.hand !== hand).map((t) => t.id);
}

/**
 * The goal beside the A mark while it is played, in symbols only (d312): below the goal tempo the goal still ahead
 * ("→♩144 ✓8"), at it the clean laps in a row of the goal ("✓3/8"). The tempo is counted in the piece's beat, one beat being
 * `beatQuarters` quarters ("→♩·96" in 6/8, core_09.AC74).
 */
export function snippetGoalMark(snippet: Snippet, progress: SnippetProgress, beatQuarters = 1): string {
  if (progress.bpm < snippet.goalBpm) return `→${tempoMark(snippet.goalBpm, false, beatQuarters)} ✓${snippet.goalLaps}`;
  return `✓${Math.min(progress.streak, snippet.goalLaps)}/${snippet.goalLaps}`;
}
