/**
 * The accordionist's asking (ft_1_83 rule 1): the chords kept going under a dance. The left hand grows into them, a key more
 * each round: the lowest of every chord under the first half, its two outer ones under the second, then all of it under all of the
 * tune. Pure.
 */
import { chartSchema, sliceChart, type Chart } from '../chart';
import { haulBars } from './haul.ts';

export interface DanceRound {
  /** What the student plays: a chart of its own, for a thinned part is no play of the piece. */
  readonly chords: Chart;
  /** The tune over it, the same bars. */
  readonly tune: Chart;
}

/** The dance as the round after `round` counted ones asks it. */
export function danceRound({ chords, tune }: DanceRound, round: number): DanceRound {
  const { from, to } = haulBars(chords.bars.length, round), part = sliceChart(chords, from, to), at = new Map<number, number[]>();
  for (const { tick, midi } of part.notes) at.set(tick, [...(at.get(tick) ?? []), midi]);
  const asked = (tick: number, midi: number) => {
    const all = at.get(tick) ?? [];
    return round >= 2 ? all.includes(midi) : midi === Math.min(...all) || (round === 1 && midi === Math.max(...all));
  };
  const notes = part.notes.filter((n) => asked(n.tick, n.midi)).map((n) => {
    const { tieNext, ...rest } = n;
    return tieNext === true && asked(n.tick + n.dur, n.midi) ? { ...rest, tieNext } : rest;
  });
  const midis = notes.map((n) => n.midi);
  return {
    chords: chartSchema.parse({ ...part, id: `${part.id}#asked-${Math.min(round, 2) + 1}`, notes, range: { low: Math.min(...midis), high: Math.max(...midis) } }),
    tune: sliceChart(tune, from, to),
  };
}
