import type { Direction } from './directions.ts';
import type { Chart } from './schema.ts';

/** A stretch the sustain pedal is down (core_09.AC100): `from` the tick it goes down to the tick it comes up. */
export interface PedalSpan {
  from: number;
  to: number;
}

export const isPedal = (d: Pick<Direction, 'kind'>): boolean => d.kind === 'pedal';

/** Where the pedal is down, in time order: there is one pedal, so what two staves write at once is one stretch. */
export function pedalSpans(chart: Pick<Chart, 'directions'>): PedalSpan[] {
  const out: PedalSpan[] = [];
  for (const { startTick, endTick } of (chart.directions ?? []).filter(isPedal).sort((a, b) => a.startTick - b.startTick || b.endTick - a.endTick)) {
    const last = out.at(-1);
    // one inside or over another goes on with it; one that starts where another ends is a change of the pedal
    if (last && startTick < last.to) last.to = Math.max(last.to, endTick);
    else out.push({ from: startTick, to: endTick });
  }
  return out;
}

/** When a note whose key comes up at `endTick` stops sounding: where the pedal that is down then comes up; undefined with none down. A key let go as the pedal goes down is not caught by it. */
export const ringsTo = (spans: readonly PedalSpan[], endTick: number): number | undefined => spans.find((s) => endTick > s.from && endTick < s.to)?.to;
