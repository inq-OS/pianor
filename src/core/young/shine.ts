/**
 * Sounds and colours for the young player (ft_1_61 rule 11): a student who does not read ticks and circles is told by light
 * and sound. A note played right at first try shines and sounds the game's sparkle (ft_1_42); a note right after a wrong key only fills with its colour;
 * a wrong key shows its colour faintly and is otherwise quiet (its own sound on the piano is the answer, AX-2: nothing
 * harsher); a note missed loses its colour. A clean tune of the colour row ends with a step up that comes to rest. Pure.
 */
import type { EffectId } from '../sound/effects';
import { youngHelpOn, type YoungPlayer } from './youngPlayer';

/** How a young player's notes answer, by the teacher's switches. */
export interface YoungFeedback {
  /** A note right at first try shines. */
  readonly shine: boolean;
  /** A note right at first try sounds the sparkle. */
  readonly shimmer: boolean;
  /** Ticks, rings, crosses and counts, for a student who reads them. */
  readonly marks: boolean;
}

/** The feedback of a young player (a player not young who opens the colour row gets a young player's defaults). */
export function youngFeedbackOf(young: YoungPlayer | undefined): YoungFeedback {
  const of = young ?? { lightAfterS: 0 };
  return { shine: youngHelpOn(of, 'shine'), shimmer: youngHelpOn(of, 'shimmer'), marks: youngHelpOn(of, 'marks') };
}

/**
 * The shimmer of a note right at first try: the game's own sparkle (ft_1_42's `prize`, the maintainer's pick: the effects the
 * game already has), so the same sound means "well done" wherever it is heard.
 */
export const SHIMMER: EffectId = 'prize';
/** A clean tune of the colour row ends with a step up that comes to rest (ft_1_42's `cashInPaid`). `AX-3 provisional.` TODO(R2) in ft_1_61. */
export const CLEAN_TUNE: EffectId = 'cashInPaid';

/** `AX-3 provisional:` how long a shine's burst of light lasts (ms); after it the note keeps a small glint. TODO(R2) in ft_1_61. */
export const SHINE_MS = 700;

/** How far a shine's burst has gone, 0 to 1, `sinceMs` after the note shone; null before it shone, 1 once over (the glint stays). */
export function shinePhase(sinceMs: number | null): number | null {
  if (sinceMs === null || sinceMs < 0) return null;
  return Math.min(1, sinceMs / SHINE_MS);
}

/** A note's look once played, in the colour language (no marks): shone (right at first try), lit (right after a wrong key), faded (missed). */
export type NoteGlow = 'shone' | 'lit' | 'faded' | null;

/** The glow of a played note from how it was judged: `correct` shone, `retried` lit, `wrong` (missed) faded; null while not played. */
export function glowOf(state: 'pending' | 'correct' | 'retried' | 'wrong'): NoteGlow {
  return state === 'correct' ? 'shone' : state === 'retried' ? 'lit' : state === 'wrong' ? 'faded' : null;
}

/**
 * `AX-3 provisional:` a chord's notes are judged one by one, a few ms apart: one shimmer for them all, the first, and no
 * other within this many ms. TODO(R2) in ft_1_61.
 */
export const SHIMMER_GAP_MS = 150;

/** Whether a shimmer is due at `nowMs`, after the last one at `lastMs` (null: none yet). */
export const shimmerDue = (lastMs: number | null, nowMs: number): boolean => lastMs === null || nowMs - lastMs >= SHIMMER_GAP_MS;

/** `AX-3 provisional:` a clean tune of the colour row shines once more, dot after dot, this many ms apart. TODO(R2) in ft_1_61. */
export const SWEEP_STEP_MS = 110;

/** The shine of dot `index` in the sweep of a clean tune that ended `sinceMs` ago: as `shinePhase`, the dot's turn delayed by its place. */
export const sweepPhase = (sinceMs: number, index: number): number | null => shinePhase(sinceMs - index * SWEEP_STEP_MS);

/** Whether a judged note of the staff shines (rule 11): right, and no wrong key was played for it first (Wait mode's `retried`). */
export const shinesOnStaff = (verdict: string, noteIndex: number, retried: readonly boolean[] | undefined): boolean => verdict === 'correct' && retried?.[noteIndex] !== true;
