/**
 * A round of keeping a steady beat (ft_1_77 rule 2): four bars of a tune the student knows, all of them on the staff, and the
 * same bars with a pace that swells and sinks from beat to beat, which is how the tune first sounds. Pure; the same tune, step
 * and seed give the same round.
 */
import { isCompound, meterAt, pulseTicks, sliceChart, tieLinks, type Chart } from '../chart';
import type { BarSpan } from '../phrases/index.ts';
import { Random } from '../random';
import { bothHands, melodyOnly } from '../transpose/round.ts';
import type { SteadyRhythm, SteadyStep } from './steps.ts';

export interface SteadyRound {
  readonly bars: BarSpan;
  /** The bars as they are played, at one pace throughout. */
  readonly tune: Chart;
  /** The same notes, beat after beat now too fast and now too slow. */
  readonly swaying: Chart;
}

/**
 * AX-3 provisional: how much faster and slower than its own pace the tune sways, and the beats from one crest to the next. Between
 * two and three beats, so no bar sways like the one before and nobody can fall in with it.
 */
const SWAY = { depth: 0.5, beats: 2.7 } as const;
/** The longest wait of the first rhythm, in beats. */
const SHORT_WAIT = 2;

/** What `chart` asks to keep even; null where its keys fall between half beats, or for a beat of three parts, between its thirds or never inside a beat. */
export function rhythmOf(chart: Chart): SteadyRhythm | null {
  const meter = meterAt(chart.meterMap, 0);
  if (chart.meterMap.length > 1) return null;
  const beat = pulseTicks(meter, chart.ppq), struck = keysOf(chart);
  if (isCompound(meter)) return struck.every((tick) => tick % (beat / 3) === 0) && struck.some((tick) => tick % beat !== 0) ? 'threes' : null;
  if (struck.some((tick) => tick % (beat / 2) !== 0)) return null;
  if (struck.some((tick) => tick % beat !== 0)) return 'halves';
  const longest = Math.max(...struck.slice(1).map((tick, i) => tick - struck[i]!));
  return longest > SHORT_WAIT * beat || chart.rests.length > 0 ? 'waits' : 'beats';
}

/** When a key is struck, each time once; a note held on by a tie is not struck again. */
function keysOf(chart: Chart): number[] {
  const { continuations } = tieLinks(chart, new Set(chart.tracks.map((t) => t.id)));
  return [...new Set(chart.notes.filter((_, i) => !continuations.has(i)).map((n) => n.tick))].sort((a, b) => a - b);
}

/** The round `step` can make of `bars`; null where they do not serve it. */
export function steadyRoundOf(chart: Chart, bars: BarSpan, step: SteadyStep, seed: string): SteadyRound | null {
  const four = sliceChart(chart, bars.from, bars.to), played = step.hands === 'melody' ? melodyOnly(four) : four;
  if (step.hands === 'both' && !bothHands(played)) return null;
  // time that is the player's own to bend, or notes with no time of theirs, say nothing of the beat
  if (played.notes.some((n) => n.articulations?.includes('fermata')) || (played.graces?.length ?? 0) > 0 || (played.ornaments?.length ?? 0) > 0) return null;
  const rhythm = rhythmOf(played);
  if (rhythm === null || !step.rhythms.includes(rhythm)) return null;
  const tune: Chart = { ...played, tempoMap: [{ ...played.tempoMap[0]!, tick: 0 }] };
  return { bars, tune, swaying: swayed(tune, seed) };
}

/** `tune` with a pace of its own for every beat. */
export function swayed(tune: Chart, seed: string): Chart {
  const beat = pulseTicks(meterAt(tune.meterMap, 0), tune.ppq), { bpm } = tune.tempoMap[0]!;
  const phase = new Random(`sway#${seed}`).next(), end = tune.bars.at(-1)!.endTick;
  const tempoMap = Array.from({ length: Math.ceil(end / beat) }, (_, i) => ({ tick: i * beat, bpm: bpm * (1 + SWAY.depth * Math.sin(2 * Math.PI * (i / SWAY.beats + phase))) }));
  return { ...tune, tempoMap };
}

/** One round of `step` from the bars open in a tune, drawn by `seed`; null when none of them serves it. */
export function steadyRound(chart: Chart, spans: readonly BarSpan[], step: SteadyStep, seed: string): SteadyRound | null {
  for (const bars of new Random(`steady#${seed}`).shuffle(spans)) {
    const round = steadyRoundOf(chart, bars, step, seed);
    if (round) return round;
  }
  return null;
}
