import { z } from 'zod';
import { pulseTicks, withoutBarSigns, type Chart } from '../chart';
import { chartSchema } from '../chart/schema';
import { sliceChart } from '../chart/section';
import { buildSteps, type PlayStep } from '../judge/steps';
import { handChart, isLongStep, type LearnStep } from './plan';
import type { LearnProgress, LearnRun, RunOutcome } from './progress';
import type { StepOutcome } from './spots';

/**
 * The loop of a note missed again (ft_1_32 rule 24): after a wrong key at the same note two times in a row that a run of the step came to it, that note is
 * played alone with the note before it, the rest of its beat and the note it lands on, until it comes clean twice in a row;
 * then the step is asked again as before. It earns nothing, moves no step on and ends after `most` laps whatever is played,
 * so it never holds a student: a loop that ended so is not played again for its note until the note came right once. A step whose
 * runs keep failing with the misses moving about has no such note: its hardest bar is looped the same way (rule 26). Pure.
 */

/** AX-3 provisional: tunables of the System config page (ft_1_63). */
export const NOTE_LOOP_RULES = {
  /** Runs of a step in a row that came to a note and had a wrong key there: they bring its loop. */
  after: 2,
  /** Clean laps in a row that end the loop. */
  clean: 2,
  /** The loop ends after this many laps, clean or not. */
  most: 6,
  /** Runs of a step in a row that did not count: they bring the loop of its hardest bar (rule 26). */
  barAfter: 5,
  /** The same for a play of joined chunks or the whole piece, which is long and shows every bar's misses. */
  barAfterLong: 3,
};

/** The loop going on: its notes are the steps of the written piece from tick `from` to tick `to`, both played. */
export interface NoteLoop {
  /** The written tick of the note missed. */
  tick: number;
  from: number;
  to: number;
  /** Clean laps in a row so far, and laps played. */
  clean: number;
  laps: number;
  /** The loop of a whole bar (its written index), not of one note. */
  bar?: number;
}

/** The runs in a row of the current step that did not count since its last bar loop, and in how many of them each bar had a wrong key. */
export interface FailedRuns {
  runs: number;
  bars: { bar: number; runs: number }[];
}

/** A note (its written tick) with a wrong key in the latest `runs` runs of the current step that came to it, since its last loop. */
export interface MissedNote {
  tick: number;
  runs: number;
  /** Its loop ended with no clean laps: no other one until the note comes right (or a new day). */
  looped?: true;
}

const tick = z.int().nonnegative();
/** The saved forms (`LearnProgress.loop` and `.missed`, optional, no version bump: d069.3). */
export const noteLoopSchema = z.object({ tick, from: tick, to: tick, clean: z.int().nonnegative(), laps: z.int().nonnegative(), bar: tick.exactOptional() });
export const failedRunsSchema = z.object({ runs: z.int().positive(), bars: z.array(z.object({ bar: tick, runs: z.int().positive() })) });
export const missedNotesSchema = z.array(z.object({ tick, runs: z.int().positive(), looped: z.literal(true).exactOptional() }));

/** The steps of the written piece that a run of `step` asks. */
const stepsOf = (piece: Chart, step: Pick<LearnStep, 'firstBar' | 'lastBar' | 'hand'>): PlayStep[] =>
  buildSteps(handChart(piece, step.hand)).filter((s) => s.bar >= step.firstBar && s.bar <= step.lastBar);

/**
 * The notes looped for a miss at the written tick `missed` in a run of `step`: from the note before it (the way into it is
 * where a wrong key comes from) or the first of its beat, to the first note after its beat, never outside the run's bars, so
 * no bar shows before its turn. Null when the run has no such note, or nothing would be left out: the step itself is the loop.
 */
export function loopSpan(piece: Chart, step: Pick<LearnStep, 'firstBar' | 'lastBar' | 'hand'>, missed: number): { from: number; to: number } | null {
  const steps = stepsOf(piece, step);
  const at = steps.findIndex((s) => s.tick === missed);
  if (at < 0) return null;
  const bar = piece.bars[steps[at]!.bar]!;
  const meter = piece.meterMap.filter((m) => m.tick <= bar.startTick).at(-1) ?? piece.meterMap[0]!;
  // beats are counted back from the bar's end, so those of a pick-up stand where they are counted
  const beat = pulseTicks(meter, piece.ppq);
  const beatStart = bar.endTick - Math.ceil((bar.endTick - missed) / beat) * beat;
  const first = Math.min(Math.max(0, at - 1), steps.findIndex((s) => s.tick >= beatStart));
  const landing = steps.findIndex((s) => s.tick >= beatStart + beat);
  const last = landing < 0 ? steps.length - 1 : landing;
  return last - first + 1 >= steps.length ? null : { from: steps[first]!.tick, to: steps[last]!.tick };
}

/** The notes looped for the bar `bar` in a run of `step`: all of it and the note it lands on, that one left out where it would make the loop the run itself. Null when the bar is the whole run or holds a single note. */
export function barSpan(piece: Chart, step: Pick<LearnStep, 'firstBar' | 'lastBar' | 'hand'>, bar: number): { from: number; to: number } | null {
  const steps = stepsOf(piece, step), inBar = steps.filter((s) => s.bar === bar);
  if (inBar.length < 2 || inBar.length === steps.length) return null;
  const landing = steps.find((s) => s.bar > bar);
  return { from: inBar[0]!.tick, to: (landing && inBar.length + 1 < steps.length ? landing : inBar.at(-1)!).tick };
}

/** The failed runs with this one, when it failed: a wrong key was played and nothing moved on. */
function failedAfter(before: LearnProgress, after: LearnProgress, outcomes: readonly StepOutcome[]): FailedRuns | undefined {
  const wrong = new Set(outcomes.filter((o) => o.slip !== null).map((o) => o.bar));
  if (wrong.size === 0 || after.wholeStreak !== before.wholeStreak) return before.failed;
  const bars = new Map(before.failed?.bars.map((b) => [b.bar, b.runs]));
  for (const bar of wrong) bars.set(bar, (bars.get(bar) ?? 0) + 1);
  return { runs: (before.failed?.runs ?? 0) + 1, bars: [...bars].map(([bar, runs]) => ({ bar, runs })).sort((a, b) => a.bar - b.bar) };
}

/** The loop of the hardest bar of a step that will not come: the bar with a wrong key in the most of its failed runs, the first of them. */
function barLoop(piece: Chart, { kind, step }: Pick<LearnRun, 'kind' | 'step'>, failed: FailedRuns | undefined): NoteLoop | undefined {
  const { barAfter, barAfterLong } = NOTE_LOOP_RULES;
  if (!failed || failed.runs < (kind === 'step' && isLongStep(step) ? barAfterLong : barAfter)) return undefined;
  return [...failed.bars].sort((a, b) => b.runs - a.runs || a.bar - b.bar).flatMap(({ bar }) => {
    const span = barSpan(piece, step, bar);
    return span ? [{ tick: span.from, ...span, clean: 0, laps: 0, bar }] : [];
  })[0];
}

/**
 * The progress after a run of `run`'s step, `after` being what the run itself made of `before` (`afterRun`): of its `outcomes` (`keyOutcomes`)
 * each note missed has one more run against it and each note right is forgotten (also that its loop did not help), so a slip now and then in a long step loops
 * nothing; when one has `NOTE_LOOP_RULES.after`, the one missed in the most runs (the first of them) is looped next. A step
 * that is done, or a recall check passed, forgets them all. With no note to loop, enough failed runs in a row bring the loop of
 * the step's hardest bar (rule 26). One loop a run at most.
 */
export function afterMisses(piece: Chart, run: Pick<LearnRun, 'kind' | 'step'>, before: LearnProgress, after: LearnProgress, outcomes: readonly StepOutcome[]): LearnProgress {
  const known = after.missed ?? [];
  const rest = withoutLoop(after);
  if (after.step !== before.step || after.recall !== before.recall) return rest;
  const runs = new Map(known.map((m) => [m.tick, m.runs]));
  const looped = new Set(known.filter((m) => m.looped).map((m) => m.tick));
  // a note played twice in a run (a repeat) is missed when either play was wrong
  const missed = new Set(outcomes.filter((o) => o.slip !== null).map((o) => o.tick));
  for (const o of outcomes) if (!missed.has(o.tick)) runs.delete(o.tick);
  for (const t of missed) runs.set(t, (runs.get(t) ?? 0) + 1);
  const due = [...missed].filter((t) => runs.get(t)! >= NOTE_LOOP_RULES.after && !looped.has(t))
    .sort((a, b) => runs.get(b)! - runs.get(a)! || a - b)
    .flatMap((t) => {
      const span = loopSpan(piece, run.step, t);
      return span ? [{ tick: t, ...span, clean: 0, laps: 0 }] : [];
    })[0];
  if (due) runs.delete(due.tick);
  const left = [...runs].map(([t, n]) => ({ tick: t, runs: n, ...(looped.has(t) ? { looped: true as const } : {}) }));
  const failed = failedAfter(before, after, outcomes), hardest = due ? undefined : barLoop(piece, run, failed);
  const loop = due ?? hardest;
  return { ...rest, ...(left.length > 0 ? { missed: left } : {}), ...(failed && !hardest ? { failed } : {}), ...(loop ? { loop } : {}) };
}

/** The progress without a loop and without the notes and runs counted for one: a new day, or the loop switched off. */
export function withoutLoop(progress: LearnProgress): LearnProgress {
  const next = { ...progress };
  delete next.loop;
  delete next.missed;
  delete next.failed;
  return next;
}

/** The progress after a lap of its loop: only a lap right at every key with the note names hidden is clean, and nothing but the loop moves. */
export function afterLap(progress: LearnProgress, outcome: RunOutcome, today: string): LearnProgress {
  const { loop, ...rest } = progress;
  if (!loop) return progress;
  const next = { ...loop, clean: outcome === 'perfect' ? loop.clean + 1 : 0, laps: loop.laps + 1 };
  const helped = next.clean >= NOTE_LOOP_RULES.clean, done = helped || next.laps >= NOTE_LOOP_RULES.most;
  const missed = done && !helped && loop.bar === undefined ? [...(rest.missed ?? []), { tick: loop.tick, runs: 1, looped: true as const }] : rest.missed;
  // note names shown: hidden for the next, as after a run with them (rule 3)
  return { ...rest, ...(missed ? { missed } : {}), lastDay: today, ...(outcome === 'hinted' ? { confirm: true } : {}), ...(done ? {} : { loop: next }) };
}

/**
 * The run with the loop going on in its place: the bars that hold the loop, for the same step. The run itself with no loop,
 * and when the piece no longer has the loop's notes (it was edited since).
 */
export function loopedRun(piece: Chart, run: LearnRun, loop: NoteLoop | undefined): LearnRun {
  if (!loop) return run;
  const steps = stepsOf(piece, run.step);
  const from = steps.find((s) => s.tick === loop.from);
  const to = steps.find((s) => s.tick === loop.to);
  return from && to && from.tick < to.tick ? { ...run, kind: 'loop', firstBar: from.bar, lastBar: to.bar, loop } : run;
}

/** The piece's notes a lap asks, by index: those pressed in the loop, with what is tied from them inside it. */
function loopNotes(piece: Chart, step: LearnStep, loop: NoteLoop): Set<number> {
  const inside = stepsOf(piece, step).filter((s) => s.tick >= loop.from && s.tick <= loop.to);
  return new Set(inside.flatMap((s) => [...s.noteIndices, ...s.unisons.map((u) => u.index), ...s.tiedNoteIndices]).filter((i) => piece.notes[i]!.tick <= loop.to));
}

/** The chart of a lap: the loop's bars with only its notes, each once (a repeat is not played out). */
export function loopChart(piece: Chart, run: LearnRun): Chart {
  const loop = run.loop!;
  const { firstBar, lastBar, step } = run;
  const offset = piece.bars[firstBar]!.startTick;
  const keep = loopNotes(piece, step, loop);
  const section = sliceChart(handChart(piece, step.hand), firstBar, lastBar);
  const from = loop.from - offset, to = loop.to - offset;
  const inside = (t: number) => t >= from && t <= to;
  // the section keeps the piece's notes of its bars in their order
  const kept = piece.notes.flatMap((n, i) => (n.bar >= firstBar && n.bar <= lastBar ? [keep.has(i)] : []));
  const notes = section.notes.filter((_, i) => kept[i]);
  // a grace or a sign goes with its own note: the resting hand's has none here
  const starts = new Set(notes.map((n) => `${n.track} ${n.voice} ${n.tick}`));
  const onNote = (g: { track: string; voice: number; tick: number }) => starts.has(`${g.track} ${g.voice} ${g.tick}`);
  return chartSchema.parse({
    ...withoutBarSigns(section),
    id: `${section.id}#loop`,
    // a tie out of the loop has nothing to go on to
    notes: notes.map((n) => (n.tieNext && n.tick + n.dur > to ? { ...n, tieNext: false } : n)),
    rests: section.rests.filter((r) => inside(r.tick)),
    // what is drawn over several notes may lose one of its ends here; the staff draws the whole piece (`loopShown`)
    repeats: [], roadMap: undefined, slurs: [], tuplets: [],
    ...(section.graces ? { graces: section.graces.filter(onNote) } : {}),
    ...(section.ornaments ? { ornaments: section.ornaments.filter(onNote) } : {}),
  });
}

/** What the staff draws for a lap: the whole piece, the lap's notes first, as `shownWithPiece` does for a run. */
export function loopShown(piece: Chart, run: LearnRun): { chart: Chart; faint: { from: number; to: number }[]; offset: number; only: { from: number; to: number } } {
  const keep = loopNotes(piece, run.step, run.loop!);
  const chart = handChart(piece, run.step.hand);
  const last = piece.bars.length - 1;
  return {
    chart: { ...chart, notes: [...chart.notes.filter((_, i) => keep.has(i)), ...chart.notes.filter((_, i) => !keep.has(i))] },
    faint: [...(run.firstBar > 0 ? [{ from: 0, to: run.firstBar - 1 }] : []), ...(run.lastBar < last ? [{ from: run.lastBar + 1, to: last }] : [])],
    offset: piece.bars[run.firstBar]!.startTick,
    only: { from: run.loop!.from, to: run.loop!.to },
  };
}
