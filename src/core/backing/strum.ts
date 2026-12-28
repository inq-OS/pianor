/**
 * The chords of a backing as a guitarist's hand plays them (ft_1_81 rule 5): the pick crosses the strings one after another,
 * the fretting hand lifts to stop them, and no two strokes are alike. Without it every string sounds at one instant and ends
 * at one instant, which the ear takes for a machine however good the recording. Pure, and the same for the same round.
 */
import { Random } from '../random.ts';
import type { RoundNote } from './round.ts';

/**
 * How a stroke falls: down on a beat of the pump, back on its second and fourth beat, the light one up between them, or a
 * chord by itself, short, held lightly or left to ring.
 */
export type Stroke = 'down' | 'back' | 'up' | 'short' | 'light' | 'ring';

/** Times in ms, shares of 1. `AX-3 provisional:` set by ear on one swing track. */
const HAND = {
  /** From one string to the next, and how much later at most. */
  cross: { down: [11, 5], back: [11, 5], up: [7, 0], short: [12, 5], light: [14, 5], ring: [38, 8] },
  /** How long a stroke of the pump sounds before the hand lifts, and how much longer at most; never over this share of its written beat. */
  damped: { down: [240, 50], back: [150, 30], up: [70, 0] },
  beatShare: 0.8,
  /** The last string is struck within this share of the stroke's written time: at a quick tempo the hand crosses faster. */
  crossShare: 0.35,
  /** A stroke comes this much late at most: never early, for the first of a round has nothing before it. */
  late: 8,
  /** Loudness: one stroke against another, one string against the next, and each string after the first. */
  stroke: 0.1, string: 0.04, after: 0.045,
} as const;

/** One chord's notes, struck together as written, as a stroke of the pick. `beatMs` is the time it has until the next. */
function struck(chord: readonly RoundNote[], stroke: Stroke, beatMs: number, random: Random): RoundNote[] {
  const between = ([from, spread]: readonly [number, number]) => from + random.next() * spread;
  const damped = stroke === 'short' || stroke === 'light' || stroke === 'ring' ? null : between(HAND.damped[stroke]);
  const reach = random.next() * HAND.late;
  const step = between(HAND.cross[stroke]);
  const time = Math.min(beatMs, ...chord.map((n) => n.endMs - n.startMs)) * HAND.crossShare;
  const fit = Math.min(1, time / (reach + (chord.length - 1) * step));
  const [late, cross] = [reach * fit, step * fit];
  const loud = 1 + (random.next() - 0.5) * HAND.stroke;
  const strings = [...chord].sort((a, b) => (stroke === 'up' ? b.midi - a.midi : a.midi - b.midi));
  return strings.map((n, i) => {
    const startMs = n.startMs + late + i * cross;
    const lift = damped === null ? n.endMs : n.startMs + late + Math.min(damped, beatMs * HAND.beatShare);
    const velocity = Math.round(n.velocity * loud * (1 - HAND.after * i + random.next() * HAND.string));
    return { ...n, startMs, endMs: Math.max(startMs + 20, lift), velocity: Math.min(127, Math.max(1, velocity)) };
  });
}

/** The chords of a round, played by hand; `strokeOf` tells how each falls. Every note stays inside `lengthMs`. */
export function strum(notes: readonly RoundNote[], strokeOf: (note: RoundNote) => Stroke, lengthMs: number, seed: string): RoundNote[] {
  const chords = new Map<number, RoundNote[]>();
  for (const n of notes) chords.set(n.startMs, [...(chords.get(n.startMs) ?? []), n]);
  const starts = [...chords.keys()].sort((a, b) => a - b);
  return starts.flatMap((start, i) => {
    const own = chords.get(start)!;
    return struck(own, strokeOf(own[0]!), (starts[i + 1] ?? lengthMs) - start, Random.derive(seed, i)).map((n) => ({ ...n, endMs: Math.min(lengthMs, n.endMs) }));
  });
}
