/**
 * What a round played was against its slow pace (ft_1_96 rule 5): the judge of a steady beat, with its clock fixed at the pace of
 * the step instead of the student's own, and then the whole of it, for a pace can be lost by so little a note that no note shows
 * it. Pure.
 */
import { tickToMs, type Chart } from '../chart';
import type { JudgeEvent } from '../judge';
import { median } from '../median.ts';
import { steadyRun, type SteadyRun } from '../steady/judge.ts';
import { settlingFrom, type SlowRound } from './round.ts';
import type { SlowStep } from './steps.ts';

/** AX-3 provisional: how early a note may come, in shares of the time since the one before it, and never held closer than `CLOSEST` of a beat. */
const EARLY = 0.2, CLOSEST = 0.15;
/** AX-3 provisional: how late, in shares of that time, where it is more than the step's band: over a long note a pace a little slower adds up. */
const LATE = 0.15;
/** AX-3 provisional: the least time each half of the round takes, in shares of the time asked. */
const HELD = 0.85;
/** AX-3 provisional: how much of the slowing asked must be there at the end, against the student's own pace before it. */
const SETTLED_ENOUGH = 0.5;

interface Key {
  readonly tick: number;
  readonly timeMs: number;
}

/** The round of `step` from the judge's events so far, played in Wait mode. */
export function slowRun({ tune }: Pick<SlowRound, 'tune'>, events: readonly JudgeEvent[], step: Pick<SlowStep, 'band' | 'off' | 'settles'>): SteadyRun {
  const run = steadyRun(tune, events, step, { bpm: tune.tempoMap[0]!.bpm, early: (beats) => Math.max(CLOSEST, EARLY * beats), late: (beats) => Math.max(step.band, LATE * beats) });
  if (!run.counts) return run;
  const keys = keysOf(tune, events), hurried = hurriedPart(tune, keys, step.settles) ?? (step.settles && !settled(tune, keys) ? { from: settlingFrom(tune), to: Infinity } : null);
  if (!hurried) return run;
  // the notes of the part that was lost are shown early, though each came only a little before its time
  return { ...run, counts: false, holds: false, notes: run.notes.map((n) => (n.tick > hurried.from && n.tick <= hurried.to && n.side === 'even' ? { ...n, side: 'early' } : n)) };
}

/** The first right key of each place in the tune. */
function keysOf(tune: Chart, events: readonly JudgeEvent[]): readonly Key[] {
  const at = new Map<number, number>();
  for (const e of events) {
    if (e.type !== 'NoteJudged' || e.verdict === 'wrong') continue;
    const { tick } = tune.notes[e.noteIndex]!;
    at.set(tick, Math.min(at.get(tick) ?? Infinity, e.timeMs));
  }
  return [...at].map(([tick, timeMs]) => ({ tick, timeMs })).sort((a, b) => a.tick - b.tick);
}

/** The time from `a` to `b` as asked, or at the first pace of `tune` all the way. */
const askedMs = ({ tempoMap, ppq }: Chart, a: Key, b: Key): number => tickToMs(tempoMap, b.tick, ppq) - tickToMs(tempoMap, a.tick, ppq);
const flatMs = ({ tempoMap, ppq }: Chart, a: Key, b: Key): number => tickToMs(tempoMap.slice(0, 1), b.tick - a.tick, ppq);

/** The half that went faster than the pace allows, or, in a round without a slowing to compare it with, than the half before it does; null where both held it. */
function hurriedPart(tune: Chart, keys: readonly Key[], settles: boolean): { from: number; to: number } | null {
  const first = keys[0], last = keys.at(-1);
  if (!first || !last) return null;
  const middle = keys.find((k) => 2 * askedMs(tune, first, k) >= askedMs(tune, first, last)) ?? last;
  const share = (a: Key, b: Key): number => (b.tick > a.tick ? (b.timeMs - a.timeMs) / askedMs(tune, a, b) : 1);
  const before = share(first, middle), after = share(middle, last);
  if (before < HELD) return { from: first.tick, to: middle.tick };
  return after < HELD || (!settles && after < HELD * before) ? { from: middle.tick, to: last.tick } : null;
}

/** Whether the last bars slowed down by enough of what is asked, against the student's own pace before them: all of them together, and most of their notes, for one late key is no slowing. */
function settled(tune: Chart, keys: readonly Key[]): boolean {
  const from = settlingFrom(tune), at = keys.findIndex((k) => k.tick >= from), first = keys[0], start = keys[at], last = keys.at(-1);
  if (!first || !start || !last || at === 0 || last === start) return false;
  const own = (start.timeMs - first.timeMs) / flatMs(tune, first, start);
  const enough = (took: number, wanted: number) => took / own - 1 >= SETTLED_ENOUGH * (wanted - 1);
  const played = (a: Key, b: Key): number => (b.timeMs - a.timeMs) / flatMs(tune, a, b), asked = (a: Key, b: Key): number => askedMs(tune, a, b) / flatMs(tune, a, b);
  const gaps = keys.slice(at + 1).map((k, i) => [keys[at + i]!, k] as const);
  return enough(played(start, last), asked(start, last)) && enough(median(gaps.map(([a, b]) => played(a, b)))!, median(gaps.map(([a, b]) => asked(a, b)))!);
}
