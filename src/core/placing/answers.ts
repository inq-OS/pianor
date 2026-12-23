/**
 * What a tune of the placing round tells (ft_1_74 rule 3): each step played in Wait mode, with the things it asked on the
 * ladders: its notes as written on their staff and the step or leap that lands on it; and each gap between two steps, with the
 * lengths written in it.
 * Judge events in, answers out; pure.
 */
import { buildSteps, type JudgeEvent } from '../judge';
import { noteName, type Chart } from '../chart';
import { itemDemand, thingsByPlace, thingsOf, type Ladder } from '../concepts';
import { PieceLadderTally } from '../trainer/ladderTally';
import type { Asked, PlacingAnswer } from './belief';

export const ANSWER_RULES = {
  /** A key that came this many times later than the student's own pace was worked out, not read. AX-3 provisional. */
  slowFactor: 2,
  /** ... and at least this much later (ms), so a short note is not slow by a hair. AX-3 provisional. */
  slowMs: 600,
  /** The student's own pace is that of their quicker steps: this share of the steps is quicker. AX-3 provisional. */
  paceShare: 0.3,
  /** Fewer timed steps than this tell no pace: two quick keys before a page is turned are no tempo the student keeps. AX-3 provisional. */
  paceSteps: 4,
  /** A harder tune may go this much slower than the student's quickest before it counts against its keys. AX-3 provisional. */
  paceSlack: 1.2,
  /** The slowest pace that is still reading (ms a quarter note, 40 a minute): slower throughout is worked out note by note. AX-3 provisional. */
  slowestBeatMs: 1500,
  /** One thing met more often than this in a tune counts as this many answers: the same key ten times is not ten proofs. AX-3 provisional. */
  fullTimes: 3,
} as const;

/** Per thing, the ladder and level that add it. */
function levelsOfThings(ladders: readonly Ladder[], kind: Ladder['kind']): Map<string, { ladder: string; level: number }> {
  const at = new Map<string, { ladder: string; level: number }>();
  for (const ladder of ladders) if (ladder.kind === kind) for (const { level, rule } of ladder.levels) for (const thing of thingsOf(rule)) if (!at.has(thing)) at.set(thing, { ladder: ladder.id, level });
  return at;
}

/** Per step of the tune: the reading and interval things it asks. */
function thingsPerStep(chart: Chart): { reading: string[]; intervals: string[] }[] {
  const clefs = new Map(chart.tracks.map((t) => [t.id, t.clef]));
  const intervals = thingsByPlace(chart, 'intervals').notes;
  let before: string | null = null;
  return buildSteps(chart).map((step) => {
    const notes = step.noteIndices.map((i) => chart.notes[i]!);
    const staves = [...new Set(notes.map((n) => clefs.get(n.track)!))];
    const moved = staves.length > 1 || (before !== null && staves[0] !== before);
    before = staves.at(-1) ?? before;
    return {
      reading: [...notes.map((n) => `${clefs.get(n.track)!} ${noteName(n.spelling)}`), ...(moved ? ['both staves'] : [])],
      intervals: step.noteIndices.flatMap((i) => intervals.get(i) ?? []),
    };
  });
}

/** How often a tune asks what a level adds, where its play can answer it: its notes, its step, or its length. */
export function timesAsked(chart: Chart, ladders: readonly Ladder[], ask: { readonly ladder: string; readonly level: number }): number {
  const ladder = ladders.find((l) => l.id === ask.ladder);
  const rule = ladder?.levels.find((l) => l.level === ask.level)?.rule;
  if (!ladder || !rule) return 0;
  const added = new Set(thingsOf(rule));
  const count = (things: Iterable<readonly string[]>) => [...things].flat().filter((thing) => added.has(thing)).length;
  if (ladder.kind === 'values') return new PieceLadderTally(chart).gapsAsked().filter((items) => items.some((item) => itemDemand(ladder, item) === ask.level)).length;
  return ladder.kind === 'reading' || ladder.kind === 'intervals' ? count(thingsPerStep(chart).map((step) => step[ladder.kind as 'reading' | 'intervals'])) : 0;
}

/** The time of each step's right key (its last, in a chord) and whether a wrong one came; a step left unfinished with no wrong key is left out. */
function stepPlays(events: readonly JudgeEvent[], steps: ReturnType<typeof buildSteps>): Map<number, { atMs: number; wrong: boolean }> {
  const pressed = new Map<number, number[]>();
  const missed = new Set<number>();
  for (const event of events) {
    if (event.type !== 'NoteJudged') continue;
    if (event.verdict === 'wrong') missed.add(event.stepIndex);
    else pressed.set(event.stepIndex, [...(pressed.get(event.stepIndex) ?? []), event.timeMs]);
  }
  return new Map(steps.flatMap((step, k) => {
    const times = pressed.get(k) ?? [];
    const done = times.length >= step.noteIndices.length;
    return done || missed.has(k) ? [[k, { atMs: done ? times.at(-1)! : NaN, wrong: missed.has(k) }] as const] : [];
  }));
}

export interface TuneAnswers {
  readonly answers: readonly PlacingAnswer[];
  /** The student's own pace in the tune, in ms a tick; null with too little played. */
  readonly pace: number | null;
}

/**
 * The answers of one tune, played to its end or left before it. `ownPace` is the quickest pace the student kept in an earlier
 * tune, so a tune worked out note by note is slow throughout and does not pass as read.
 */
export function answersOfTune(chart: Chart, events: readonly JudgeEvent[], ladders: readonly Ladder[], ownPace: number | null = null): TuneAnswers {
  const steps = buildSteps(chart);
  const plays = stepPlays(events, steps);
  const gaps = steps.map((step, k) => {
    const now = plays.get(k), then = plays.get(k - 1);
    const ticks = k === 0 ? 0 : step.tick - steps[k - 1]!.tick;
    return now && then && ticks > 0 && Number.isFinite(now.atMs - then.atMs) ? { ticks, ms: now.atMs - then.atMs } : null;
  });
  const paces = gaps.flatMap((g, k) => (g && !plays.get(k)!.wrong ? [g.ms / g.ticks] : [])).sort((a, b) => a - b);
  const pace = paces.length < ANSWER_RULES.paceSteps ? null : paces[Math.floor(paces.length * ANSWER_RULES.paceShare)]!;
  const own = Math.min(ANSWER_RULES.slowestBeatMs / chart.ppq, pace ?? Infinity, (ownPace ?? Infinity) * ANSWER_RULES.paceSlack);
  // late by more than the time of `allowed` ticks: of the gap itself against the student's pace, of a quarter against this tune's (a stop)
  const lateBy = (gap: { ticks: number; ms: number }, msPerTick: number, allowed: number) => gap.ms - gap.ticks * msPerTick > Math.max(ANSWER_RULES.slowMs, (ANSWER_RULES.slowFactor - 1) * allowed * msPerTick);
  const things = thingsPerStep(chart);
  const at = { reading: levelsOfThings(ladders, 'reading'), intervals: levelsOfThings(ladders, 'intervals') };
  const times = new Map<string, number>();
  for (const [k] of plays) for (const thing of [...(things[k]?.reading ?? []), ...(things[k]?.intervals ?? [])]) times.set(thing, (times.get(thing) ?? 0) + 1);
  const weightOf = (n: number) => Math.min(1, ANSWER_RULES.fullTimes / n);
  const answers: PlacingAnswer[] = [];
  for (const [k, play] of plays) {
    const asked = (['reading', 'intervals'] as const).flatMap((kind): Asked[] => things[k]![kind].flatMap((thing) => {
      const place = at[kind].get(thing);
      return place ? [{ ...place, weight: weightOf(times.get(thing)!) }] : [];
    }));
    if (asked.length === 0) continue;
    const gap = gaps[k];
    // a key with no gap before it (the first one, after a look at the page) is right with nothing to time it by
    const slow = gap !== null && gap !== undefined && (lateBy(gap, own, gap.ticks) || lateBy(gap, Math.max(own, pace ?? 0), chart.ppq));
    answers.push({ kind: 'step', asked, outcome: play.wrong ? 'wrong' : !gap ? 'right' : slow ? 'slow' : 'quick' });
  }
  const values = ladders.find((l) => l.kind === 'values');
  if (values) {
    const tally = new PieceLadderTally(chart);
    for (const event of events) if (event.type !== 'PieceCompleted') tally.judged(event);
    const played = tally.gapsPlayed();
    const met = new Map<string, number>();
    for (const item of played.flatMap((g) => g.items)) met.set(item, (met.get(item) ?? 0) + 1);
    for (const { items, right } of played) {
      const asked = items.flatMap((item): Asked[] => {
        const level = itemDemand(values, item);
        return level === null ? [] : [{ ladder: values.id, level, weight: weightOf(met.get(item)!) }];
      });
      if (asked.length > 0) answers.push({ kind: 'length', asked, outcome: right ? 'right' : 'wrong' });
    }
  }
  return { answers, pace };
}
