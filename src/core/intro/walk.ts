/**
 * The walk through the intro's lesson (ft_1_31 rule 8, AC9): what Kiur says before a run of the lesson's learning, so the
 * student always knows which bar comes, how many there are and how often the whole of it is played. Each new bar he plays
 * once first, counting its beats (`demo`). A run asked again for a wrong key gets his words about it once in the lesson; any
 * other run of the same bars starts with nothing said. Pure.
 */
import type { Intro } from './intro';
import type { Chart } from '../chart';
import type { LearnRun } from '../learn/progress';
import { clickIntervalMs, metronomeFor, type ClickPlan } from '../transport';
import { colourWords } from '../text/colourWords';
import { EFFECTS, type EffectNote } from '../sound/effects';

/** What was said so far in this lesson, carried from one run to the next: the last step spoken of, and whether a wrong key was. */
export interface WalkSaid {
  readonly step?: string;
  readonly wrong?: true;
}

export interface WalkLine {
  readonly line: string;
  /** What fills the line in: the new bar, the bars in all, the plays still to do. */
  readonly params: { readonly bar: number; readonly bars: number; readonly n: number };
  /** The new bar on the staff, the plays' ticks, or the note played wrong. */
  readonly spot: 'bar' | 'plays' | 'note';
  /** Kiur plays the new bar, counting, once the line is read. */
  readonly demo: boolean;
  readonly said: WalkSaid;
}

/** The plays of the lesson's whole step, for its ticks (`done` of `of`). */
export interface Plays {
  readonly done: number;
  readonly of: number;
}

export function walkLine(walk: Intro['walk'], run: Pick<LearnRun, 'kind' | 'firstBar' | 'lastBar' | 'step'>, bars: number, plays: Plays, wrongKey: boolean, said: WalkSaid): WalkLine | null {
  const grows = run.step.kind === 'grow';
  const step = `${run.step.kind}:${run.firstBar}-${run.lastBar}${grows ? '' : `:${plays.done}`}`;
  const params = { bar: run.lastBar + 1, bars, n: plays.of - plays.done };
  if (run.kind !== 'step') return null;
  if (step === said.step) return wrongKey && !said.wrong ? { line: walk.wrong, params: { ...params, ...colourWords() }, spot: 'note', demo: false, said: { ...said, wrong: true } } : null;
  const now = { ...said, step };
  if (!grows) return { line: plays.done === 0 ? walk.whole : walk.more, params, spot: 'plays', demo: false, said: now };
  const line = params.bar >= bars && bars > 1 ? walk.last : params.bar === 1 ? walk.first : walk.next;
  return { line, params, spot: 'bar', demo: true, said: now };
}

/** What he says before a lap of the practising after it: how many plays are left, once for each lap. */
export function lapLine(walk: Intro['walk'], bars: number, plays: Plays, said: WalkSaid): WalkLine | null {
  const step = `lap:${plays.done}`;
  if (step === said.step) return null;
  return { line: walk.more, params: { bar: bars, bars, n: plays.of - plays.done }, spot: 'plays', demo: false, said: { ...said, step } };
}

/** Kiur's own playing of the new bar, the last of the run's `chart`, alone: where it begins in the chart's song time, and its beats. */
export interface BarDemo {
  readonly fromMs: number;
  readonly beats: number;
  /** The clicks of its beats, from its first. */
  readonly click: ClickPlan;
}

export function barDemo(chart: Chart, percent: number): BarDemo {
  const bar = chart.bars.at(-1)!, click = metronomeFor(chart, percent);
  const ms = (ticks: number) => (ticks * 60000) / (click.bpm * chart.ppq);
  return { fromMs: ms(bar.startTick), beats: Math.max(1, Math.round(ms(bar.endTick - bar.startTick) / clickIntervalMs(click))), click };
}

/** The beat counted `elapsedMs` into the demo, from 1; null before its first and after its last. */
export function demoBeat(demo: BarDemo, elapsedMs: number | null): number | null {
  if (elapsedMs === null || elapsedMs < 0) return null;
  const beat = Math.floor(elapsedMs / clickIntervalMs(demo.click));
  return beat < demo.beats ? beat + 1 : null;
}

/** The clicks still to come `elapsedMs` into the demo (below 0 before it begins): the next beat, from 0, its song time, and how many are left from it. */
export function clicksLeft(demo: BarDemo, elapsedMs: number): { firstBeat: number; atMs: number; beats: number } {
  const every = clickIntervalMs(demo.click), firstBeat = Math.max(0, Math.ceil(elapsedMs / every));
  return { firstBeat, atMs: firstBeat * every, beats: Math.max(0, demo.beats - firstBeat) };
}

/** What rings at a run's end, `before` the plays done as it began: the new tick's chime; null when the run added none (a loop's lap, a play asked again). */
export function ringOf(before: number, plays: Plays): readonly EffectNote[] | null {
  return plays.done > before ? playChime(plays.done, plays.of) : null;
}

/** The count of the plays, heard: the `n`th tick rings n times, each a step of the C major chord higher, the last play of `of` the prize's sparkle. */
export function playChime(n: number, of: number): readonly EffectNote[] {
  if (n >= of) return EFFECTS.prize;
  return Array.from({ length: n }, (_, i) => ({ at: i * 0.28, midi: [72, 76, 79, 84][i % 4]!, velocity: 0.5, held: 0.5 }));
}
