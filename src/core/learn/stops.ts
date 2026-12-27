import type { Chart } from '../chart';
import type { JudgeEvent } from '../judge/types';
import { gapsOf, median, onsetsOf, TEMPO_RULES, wrongTimes } from './tempo';

/**
 * Where the student stopped before a note and then played it right (core_10 rule 5): a gap `TEMPO_RULES.haltFactor` times its
 * written length at the pace of the play so far, as Learn counts a stop. Pure. A gap with a wrong key in it is a slip, no stop. Only
 * for a play that waits for the student (Wait mode, the following clock).
 */

/** Fewer gaps than this say no pace, so nothing is a stop yet; a gap this long (ms) is the student gone, not thinking. */
export const STOP_RULES = { minGaps: 3, awayMs: 60_000 } as const;

/**
 * The stops in bar `bar` of the chart played, each as the tick in the bar of the note that was waited for, in order. `events` are
 * all of the play so far. A step that has no time against the one before (Wait mode after Kiur's door) follows no gap.
 */
export function stopsInBar(chart: Chart, events: readonly JudgeEvent[], bar: number): number[] {
  const start = chart.bars[bar]?.startTick;
  if (start === undefined) return [];
  const firstKeys = new Map<number, JudgeEvent>();
  for (const e of events) if (e.type === 'NoteJudged' && !firstKeys.has(e.stepIndex)) firstKeys.set(e.stepIndex, e);
  // a step stands at its last key: a chord whose other hand is still looked for is itself what the student stopped at
  const lastKeys = new Map<number, JudgeEvent>();
  for (const e of events) if (e.type === 'NoteJudged' && e.verdict === 'correct') lastKeys.set(e.stepIndex, e);
  const points = onsetsOf(chart, [...lastKeys.values()]);
  const unmeasured = new Set([...firstKeys].flatMap(([step, e]) => (e.type === 'NoteJudged' && e.verdict === 'correct' && e.intervalErrorMs === null ? [lastKeys.get(step)!.timeMs] : [])));
  const before = new Map(points.slice(1).map((point, i) => [point, points[i]!]));
  // a note under a fermata is held as long as the student likes
  const held = chart.notes.filter((n) => n.articulations?.includes('fermata')).map((n) => n.tick);
  const gaps = gapsOf(points, wrongTimes(events)).filter(({ to }) => {
    const from = before.get(to)!;
    return !unmeasured.has(to.timeMs) && to.timeMs - from.timeMs < STOP_RULES.awayMs && !held.some((tick) => tick >= from.tick && tick < to.tick);
  });
  if (gaps.length < STOP_RULES.minGaps) return [];
  const usual = median(gaps.map((gap) => gap.pace));
  return gaps.filter(({ pace, to }) => to.bar === bar && pace >= usual * TEMPO_RULES.haltFactor).map(({ to }) => to.tick - start);
}
