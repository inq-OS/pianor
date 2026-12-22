/**
 * Simulated students in the placing round (ft_1_74): each truly reads every ladder up to a level of their own, so the levels
 * the round gives can be held against them: how far off, how often too high, and how long it took. Pure and seeded.
 *
 * AX-3 provisional: the students (`PLACING_STUDENTS`), and how long one looks at a tune before playing (`LOOK_MS`).
 */
import type { Ladder } from '../concepts';
import { itemDemand, itemOfThing, levelsByThing, thingsByPlace } from '../concepts';
import { buildSteps } from '../judge';
import { noteName, type Chart } from '../chart';
import { mulberry32 } from '../random';
import { afterTune, answersOfTune, nextAsk, pickTune, placedLadders, placedLevels, startPlacing, type PlacingAsk, type PlacingState } from '../placing';
import { abilityGrade, type AbilityGrade } from './grades';
import { playPiece } from './run';
import { UNREAD, type PhraseSource } from './served';

/** Looking at a new tune and turning to the next one (ms). */
export const LOOK_MS = 5000;

/** Tunes made for an ask, to pick the best of. */
const TUNES_MADE = 6;

/** What a student truly reads: the level on each ladder ('top' for all of it; none given is 0), and how they play. */
export interface PlacingStudent {
  readonly name: string;
  readonly reads: Readonly<Record<string, number>>;
  /** Steps read right at once (default `UNREAD.read`'s). */
  readonly rightShare?: number;
  /** Steps not read yet that come out right all the same, by ear, by the shape of the line or by luck. */
  readonly guessShare?: number;
  /** Of the steps not read yet, those the student stops at to work out. */
  readonly thinkShare?: number;
  /** The share of the written tempo the student keeps. */
  readonly tempoScale?: number;
}

/** Per step: whether all its notes and its step are read, and whether the length that ends there is. */
function readsPerStep(chart: Chart, ladders: readonly Ladder[], reads: PlacingStudent['reads']): { keys: boolean; length: boolean }[] {
  const steps = buildSteps(chart);
  const levels = new Map<string, boolean>(ladders.flatMap((l) => [...levelsByThing(l)].map(([thing, level]) => [`${l.kind}|${thing}`, level <= (reads[l.id] ?? 0)] as const)));
  const known = (kind: string, thing: string) => levels.get(`${kind}|${thing}`) ?? true;
  const clefs = new Map(chart.tracks.map((t) => [t.id, t.clef]));
  const intervals = thingsByPlace(chart, 'intervals').notes;
  const values = thingsByPlace(chart, 'values');
  const valuesLadder = ladders.find((l) => l.kind === 'values');
  const lengthRead = (thing: string) => {
    const item = itemOfThing(thing);
    const level = item && valuesLadder ? itemDemand(valuesLadder, item) : null;
    return level === null || level <= (reads[valuesLadder?.id ?? ''] ?? 0);
  };
  return steps.map((step, k) => ({
    keys: step.noteIndices.every((i) => {
      const n = chart.notes[i]!;
      return known('reading', `${clefs.get(n.track)!} ${noteName(n.spelling)}`) && (intervals.get(i) ?? []).every((t) => known('intervals', t));
    }),
    length: [...(steps[k - 1]?.noteIndices ?? []).flatMap((i) => values.notes.get(i) ?? []), ...chart.rests.flatMap((rest, i) => (rest.tick + rest.dur === step.tick ? values.rests.get(i) ?? [] : []))].every(lengthRead),
  }));
}

export interface PlacedRun {
  readonly student: PlacingStudent;
  readonly state: PlacingState;
  readonly placed: Readonly<Record<string, number>>;
  /** Share of steps right at once in each tune. */
  readonly right: readonly number[];
}

/** One student through the round. */
export function placeStudent(source: PhraseSource, ladders: readonly Ladder[], student: PlacingStudent, seed: number, from: Readonly<Record<string, number>> = {}): PlacedRun {
  const press = mulberry32(seed);
  const base = abilityGrade(4);
  const read: AbilityGrade = { ...base, ...UNREAD.read, rightShare: student.rightShare ?? UNREAD.read.rightShare!, tempoScale: student.tempoScale ?? base.tempoScale };
  const keysUnread: AbilityGrade = { ...read, ...UNREAD.unread, rightShare: student.guessShare ?? UNREAD.unread.rightShare!, hesitateShare: student.thinkShare ?? UNREAD.unread.hesitateShare! };
  const lengthUnread: AbilityGrade = { ...keysUnread, rightShare: read.rightShare };
  let state = startPlacing(from);
  let pace: number | null = null;
  const right: number[] = [];
  const tune = (ask: PlacingAsk) => pickTune(source({ ...ask, count: TUNES_MADE, seed: `${seed}:${state.asked.length}` }), ask, ladders);
  for (let ask = nextAsk(state, ladders, (a) => tune(a) !== null); ask; ask = nextAsk(state, ladders, (a) => tune(a) !== null)) {
    const { chart } = tune(ask)!;
    const steps = readsPerStep(chart, ladders, student.reads);
    const run = playPiece(chart, read, { seed: Math.floor(press() * 2 ** 31), mode: 'wait', playerAt: (k) => (steps[k]?.keys === false ? keysUnread : steps[k]?.length === false ? lengthUnread : read) });
    const told = answersOfTune(chart, run.events, ladders, pace);
    if (told.pace !== null) pace = Math.min(pace ?? told.pace, told.pace);
    const keys = told.answers.filter((a) => a.kind === 'step');
    right.push(keys.filter((a) => a.outcome !== 'wrong').length / Math.max(1, keys.length));
    state = afterTune(state, ask, told.answers, LOOK_MS + (run.keys.at(-1)?.timeMs ?? 0), ladders);
  }
  return { student, state, placed: placedLevels(state), right };
}

/** Each ladder's true level beside the placed one (0 where the round never asked). */
export const placedAgainstTruth = (run: PlacedRun, ladders: readonly Ladder[]) => placedLadders(ladders).map((l) => ({ ladder: l.id, reads: Math.min(l.levels.length, run.student.reads[l.id] ?? 0), placed: run.placed[l.id] ?? 0 }));
