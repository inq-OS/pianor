import type { Chart, ChartNote } from '../chart';
import { learnUnits } from './plan';

/**
 * What the side quests that play four bars of a piece share (ft_1_68 rules 4 and 6): the four bars a round can take, one hand of
 * them alone, and a note's own mark. Pure.
 */

/** The bars a round plays, a pick-up counted with the bar after it. */
export const ROUND_BARS = 4;

/** A stretch of chart bars, both ends in it. */
export interface Bars {
  readonly from: number;
  readonly to: number;
}

/** Every four bars of `chart` that follow each other: the first and last chart bar, and the four places, each its chart bars. */
export function fourBars(chart: Chart): { readonly bars: Bars; readonly places: readonly Bars[] }[] {
  const units = learnUnits(chart);
  return units.slice(0, Math.max(0, units.length - ROUND_BARS + 1)).map((unit, first) => {
    const places = units.slice(first, first + ROUND_BARS).map((u) => ({ from: u.first, to: u.last }));
    return { bars: { from: unit.first, to: places.at(-1)!.to }, places };
  });
}

/** Whether both hands have notes to play in the piece. */
export const hasTwoHands = (chart: Chart): boolean => new Set(chart.tracks.filter((t) => t.role === 'play' && chart.notes.some((n) => n.track === t.id)).map((t) => t.hand)).size > 1;

export const handOf = (chart: Chart, note: ChartNote): 'RH' | 'LH' => (chart.tracks.find((t) => t.id === note.track)!.hand === 'LH' ? 'LH' : 'RH');

/** `chart` with only what `hand` plays, the staves and bars as they are. */
export function oneHand(chart: Chart, hand: 'RH' | 'LH'): Chart {
  const tracks = new Set(chart.tracks.filter((t) => t.role === 'play' && (t.hand === 'LH' ? 'LH' : 'RH') === hand).map((t) => t.id));
  const its = <T extends { track: string }>(list: readonly T[]) => list.filter((n) => tracks.has(n.track));
  return {
    ...chart, notes: its(chart.notes), rests: its(chart.rests),
    ...(chart.slurs ? { slurs: its(chart.slurs) } : {}), ...(chart.tuplets ? { tuplets: its(chart.tuplets) } : {}),
    ...(chart.graces ? { graces: its(chart.graces) } : {}), ...(chart.ornaments ? { ornaments: its(chart.ornaments) } : {}),
  };
}

/** The bars played once through: a repeat inside them would ask the same place twice. */
export function once(chart: Chart): Chart {
  return { ...chart, repeats: undefined };
}

export const noteMark = (note: ChartNote) => `${note.track}@${note.tick}`;
