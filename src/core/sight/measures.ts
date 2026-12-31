/**
 * What First sight measures after a passage (ft_1_49 rule 7): true counts from the judge's events, never a grade. Pure.
 */
import { helpBeatTicks, type Chart } from '../chart';
import { buildSteps, type JudgeEvent, type NoteJudged } from '../judge';

export interface BarMeasure {
  /** 0-based, as the judge counts bars. */
  bar: number;
  notes: number;
  rightOnTime: number;
}

export interface SightMeasures {
  /** Notes to play, and those right at the first try inside the on-time window. */
  notes: number;
  rightOnTime: number;
  /** Beats on which a note starts, and those on which a key was pressed in its window, right or wrong (the student played on). */
  beats: number;
  beatsKept: number;
  /** Steps with a wrong key or a missed note, before the last step; and those whose next step was played right. */
  slips: number;
  recovered: number;
  /** Wrong keys after the first step, and those whose direction and distance from the note before were right within a step. */
  wrongKeys: number;
  shapeRead: number;
  /** Each bar's notes and right-on-time notes, for the strip of bars. */
  bars: BarMeasure[];
}

/** A semitone or a whole step: how far a played key may land from the written one and still have read the shape. */
const STEP = 2;

/** The measures of one play of `chart` from the events the judge gave (Tempo mode, the strict clock). */
export function sightMeasures(chart: Chart, events: readonly JudgeEvent[]): SightMeasures {
  const steps = buildSteps(chart);
  const meter = chart.meterMap[0];
  const beatTicks = meter && meter.den === 8 ? helpBeatTicks(meter, chart.ppq) : chart.ppq;
  const beatOf = (stepIndex: number) => Math.floor(steps[stepIndex]!.tick / beatTicks);

  const judged = events.filter((e): e is NoteJudged => e.type === 'NoteJudged');
  const onTime = new Set<number>();
  const wrongSteps = new Set<number>();
  const pressedBeats = new Set<number>();
  for (const e of judged) {
    if (!steps[e.stepIndex]) continue;
    pressedBeats.add(beatOf(e.stepIndex));
    if (e.verdict === 'wrong') wrongSteps.add(e.stepIndex);
    else if (e.firstTry && e.timing?.verdict === 'on-time') onTime.add(e.noteIndex);
  }

  const clean = (i: number) => !wrongSteps.has(i) && steps[i]!.noteIndices.every((n) => onTime.has(n));
  let slips = 0;
  let recovered = 0;
  for (let i = 0; i + 1 < steps.length; i++) {
    const slipped = wrongSteps.has(i) || steps[i]!.noteIndices.some((n) => !judged.some((e) => e.verdict === 'correct' && e.noteIndex === n));
    if (!slipped) continue;
    slips++;
    if (clean(i + 1)) recovered++;
  }

  let wrongKeys = 0;
  let shapeRead = 0;
  for (const e of judged) {
    if (e.verdict !== 'wrong' || e.stepIndex === 0 || !steps[e.stepIndex - 1]) continue;
    wrongKeys++;
    // the note before: the written note of the step before nearest the note awaited (the same hand's, in a two-hand step)
    const before = steps[e.stepIndex - 1]!.noteIndices.map((n) => chart.notes[n]!.midi).sort((a, b) => Math.abs(a - e.expectedMidi) - Math.abs(b - e.expectedMidi))[0]!;
    const written = e.expectedMidi - before;
    const played = e.midi - before;
    if (Math.sign(written) === Math.sign(played) && Math.abs(played - written) <= STEP) shapeRead++;
  }

  const beats = new Set(steps.map((_, i) => beatOf(i)));
  const bars = new Map<number, BarMeasure>();
  for (const step of steps) {
    const bar = bars.get(step.bar) ?? { bar: step.bar, notes: 0, rightOnTime: 0 };
    bar.notes += step.noteIndices.length;
    bar.rightOnTime += step.noteIndices.filter((n) => onTime.has(n)).length;
    bars.set(step.bar, bar);
  }
  return {
    notes: steps.reduce((sum, s) => sum + s.noteIndices.length, 0),
    rightOnTime: onTime.size,
    beats: beats.size,
    beatsKept: [...beats].filter((b) => pressedBeats.has(b)).length,
    slips,
    recovered,
    wrongKeys,
    shapeRead,
    bars: [...bars.values()].sort((a, b) => a.bar - b.bar),
  };
}
