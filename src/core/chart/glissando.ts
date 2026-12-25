import type { Chart } from './schema.ts';

/** A slide over the keys between one note and the next of its voice (core_09.AC98), by chart index. */
export interface Glissando {
  from: number;
  to: number;
  /** The white keys between the two, in the order the hand meets them. */
  keys: number[];
}

/** Computer playback runs over each key of a glissando this long (ms) at most; the first note is held until the run has to start. */
export const GLISS_KEY_MS = 60;

const isWhite = (midi: number) => ![1, 3, 6, 8, 10].includes(((midi % 12) + 12) % 12);

/** Whether the note at `midi` is the one the glissando from `n` goes to. */
export const slidesTo = (n: { midi: number; gliss?: number | undefined }, midi: number): boolean =>
  n.gliss !== undefined && Math.sign(midi - n.midi) === Math.sign(n.gliss) && Math.abs(midi - n.midi - n.gliss) <= 2;

/**
 * The glissandos of a chart: from a single note marked `gliss` to the single note that follows it at once in its voice, with
 * at least one white key between them. The next note must be the one meant, `gliss` half steps away give or take a step (a tune
 * moved within its key): a jump of a repeat, a joined part or a quest may put another one there.
 */
export function glissandosOf(chart: Pick<Chart, 'notes'>): Glissando[] {
  return chart.notes.flatMap((n, from): Glissando[] => {
    if (n.gliss === undefined || n.tieNext) return [];
    const at = (tick: number) => chart.notes.flatMap((o, k) => (o.track === n.track && o.voice === n.voice && o.tick === tick ? [k] : []));
    const ends = at(n.tick + n.dur);
    if (at(n.tick).length !== 1 || ends.length !== 1) return [];
    const to = ends[0]!, end = chart.notes[to]!.midi, way = Math.sign(end - n.midi);
    if (!slidesTo(n, end)) return [];
    const keys = Array.from({ length: Math.max(0, Math.abs(end - n.midi) - 1) }, (_, k) => n.midi + way * (k + 1)).filter(isWhite);
    return keys.length > 0 ? [{ from, to, keys }] : [];
  });
}
