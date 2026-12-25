/**
 * A round of holding a slow pace (ft_1_96 rule 2): four bars of a tune the student knows, all of them on the staff at the step's
 * slow pace, and the same bars running away: they begin at that pace and get faster from beat to beat, which is how the tune
 * first sounds. Pure; the same tune, step and seed give the same round.
 */
import { meterAt, pulseTicks, sliceChart, type Chart } from '../chart';
import type { BarSpan } from '../phrases/index.ts';
import { Random } from '../random';
import { rhythmOf } from '../steady/round.ts';
import { bothHands, melodyOnly } from '../transpose/round.ts';
import type { SlowStep } from './steps.ts';

export interface SlowRound {
  readonly bars: BarSpan;
  /** The bars as they are to be played: at the slow pace, and with a step that settles, slowing down over the last two. */
  readonly tune: Chart;
  /** The same notes as they first sound: running away; for a step that settles, as they are to be played, for a slowing must be heard once. */
  readonly running: Chart;
}

/** AX-3 provisional: how many times its first pace the running tune has reached at its end, and the bars that settle. */
const RUN = 2.6;
const SETTLING_BARS = 2;
/** What is left of the pace when the settling ends; between, its square falls evenly, as a runner stops (Friberg, Sundberg 1999). */
const SETTLED = 0.5;
/** The fewest times a key is struck after the settling began. */
const SETTLING_KEYS = 5;
/** A tune written hardly faster than the step's pace is no slower for it. */
const LEAST_SLOWER = 1.25;

/** Where the settling begins: `SETTLING_BARS` before the end. */
export const settlingFrom = (chart: Chart): number => chart.bars[Math.max(0, chart.bars.length - SETTLING_BARS)]!.startTick;

/** The round `step` can make of `bars`; null where they do not serve it. */
export function slowRoundOf(chart: Chart, bars: BarSpan, step: SlowStep): SlowRound | null {
  const four = sliceChart(chart, bars.from, bars.to), played = step.hands === 'melody' ? melodyOnly(four) : four;
  if (step.hands === 'both' && !bothHands(played)) return null;
  // time that is the player's own to bend, or notes with no time of theirs, say nothing of a pace
  if (played.notes.some((n) => n.articulations?.includes('fermata')) || (played.graces?.length ?? 0) > 0 || (played.ornaments?.length ?? 0) > 0) return null;
  const rhythm = rhythmOf(played);
  if (rhythm === null || !step.rhythms.includes(rhythm)) return null;
  const beat = pulseTicks(meterAt(played.meterMap, 0), played.ppq), slow = (step.pace * beat) / played.ppq;
  if (played.tempoMap[0]!.bpm < slow * LEAST_SLOWER) return null;
  const end = played.bars.at(-1)!.endTick, settling = settlingFrom(played), runs = played.bars[0]!.endTick;
  const paced = (paceAt: (tick: number) => number): Chart => ({ ...played, tempoMap: Array.from({ length: Math.ceil(end / beat) }, (_, i) => ({ tick: i * beat, bpm: slow * paceAt(i * beat) })) });
  // nothing to hear or to judge of a slowing whose bars have hardly a key
  if (step.settles && new Set(played.notes.filter((n) => n.tick > settling).map((n) => n.tick)).size < SETTLING_KEYS) return null;
  const tune = step.settles ? paced((tick) => Math.sqrt(1 - (1 - SETTLED ** 2) * (Math.max(0, tick - settling) / (end - settling)))) : paced(() => 1);
  return { bars, tune, running: step.settles ? tune : paced((tick) => 1 + (RUN - 1) * (Math.max(0, tick - runs) / (end - runs))) };
}

/** One round of `step` from the bars open in a tune, drawn by `seed`; null when none of them serves it. */
export function slowRound(chart: Chart, spans: readonly BarSpan[], step: SlowStep, seed: string): SlowRound | null {
  for (const bars of new Random(`slow#${seed}`).shuffle(spans)) {
    const round = slowRoundOf(chart, bars, step);
    if (round) return round;
  }
  return null;
}
