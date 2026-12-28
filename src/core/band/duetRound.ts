/**
 * The fiddler's asking (ft_1_83 rule 1): a second voice held against their tune. The voice is asked whole from the start, for what
 * is new is to keep a line of one's own while another sounds; the bars grow as a haul's do: the first half, the second, then all. Pure.
 */
import { sliceChart, type Chart } from '../chart';
import { haulBars } from './haul.ts';

export interface DuetRound {
  /** What the student plays: a chart of its own, since the asking is no play of the part. */
  readonly second: Chart;
  /** The tune over it, the same bars. */
  readonly tune: Chart;
}

/** The duet as the round after `round` counted ones asks it. */
export function duetRound({ second, tune }: DuetRound, round: number): DuetRound {
  const { from, to } = haulBars(second.bars.length, round);
  return { second: { ...sliceChart(second, from, to), id: `${second.id}#asked-${Math.min(round, 2) + 1}` }, tune: sliceChart(tune, from, to) };
}
