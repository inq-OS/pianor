/**
 * Simulated students in the placing round (ft_1_74): each truly reads every ladder up to a level of their own, so the levels
 * the round gives can be held against them: how far off, how often too high, and how long it took. Pure and seeded.
 *
 * AX-3 provisional: the students (`PLACING_STUDENTS`), and how long one looks at a tune before playing (`LOOK_MS`).
 */
import type { Ladder } from '../concepts';
import { itemDemand, itemOfThing, levelsByThing, readingBranches, riseLevel, spelledToMidi, thingsByPlace } from '../concepts';
import { buildSteps } from '../judge';
import { asPrinted, clefsOf, noteName, spellingToMidi, type Chart, type ChartNote } from '../chart';
import { mulberry32 } from '../random';
import { afterTune, answersOfTune, nextAsk, pickTune, placedLadders, placedLevels, readsAbove, startPlacing, type PlacingAsk, type PlacingState } from '../placing';
import type { PracticeRecord } from '../trainer/noteBook';
import { keepAnswers } from '../trainer/practiceRecord';
import { abilityGrade, type AbilityGrade } from './grades';
import { playPiece } from './run';
import { answersOf, UNREAD, type PhraseSource } from './served';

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
  // a note no ladder adds as it is spelled (E flat, where the ladder has D sharp) is read by who reads that key, one no ladder adds at all by who reads every branch
  const keys = new Map<string, boolean>();
  for (const l of readingBranches(ladders)) for (const [thing, level] of levelsByThing(l)) {
    const [clef, name] = thing.split(' ') as [string, string];
    if (/\d$/.test(name)) keys.set(`${clef} ${spelledToMidi(name)}`, level <= (reads[l.id] ?? 0));
  }
  const all = readingBranches(ladders).every((l) => (reads[l.id] ?? 0) >= l.levels.length);
  const noteRead = (clef: string, n: ChartNote) => levels.get(`reading|${clef} ${noteName(n.spelling)}`) ?? keys.get(`${clef} ${spellingToMidi(n.spelling)}`) ?? all;
  const clefs = clefsOf(chart);
  const intervals = thingsByPlace(chart, 'intervals').notes;
  const values = thingsByPlace(chart, 'values');
  const valuesLadder = ladders.find((l) => l.kind === 'values');
  const lengthRead = (thing: string) => {
    const item = itemOfThing(thing);
    const level = item && valuesLadder ? itemDemand(valuesLadder, item) : null;
    return level === null || level <= (reads[valuesLadder?.id ?? ''] ?? 0);
  };
  const printed = asPrinted(chart).notes;
  return steps.map((step, k) => ({
    keys: step.noteIndices.every((i) => {
      const n = printed[i]!;
      return noteRead(clefs(n.track, n.tick), n) && (intervals.get(i) ?? []).every((t) => known('intervals', t));
    }),
    length: [...(steps[k - 1]?.noteIndices ?? []).flatMap((i) => values.notes.get(i) ?? []), ...chart.rests.flatMap((rest, i) => (rest.tick + rest.dur === step.tick ? values.rests.get(i) ?? [] : []))].every(lengthRead),
  }));
}

/** The student playing a tune once in Wait mode: at ease where all is read, guessing or working it out where not. */
function playerOf(ladders: readonly Ladder[], student: PlacingStudent): (chart: Chart, seed: number) => ReturnType<typeof playPiece> {
  const base = abilityGrade(4);
  const read: AbilityGrade = { ...base, ...UNREAD.read, rightShare: student.rightShare ?? UNREAD.read.rightShare!, tempoScale: student.tempoScale ?? base.tempoScale };
  const keysUnread: AbilityGrade = { ...read, ...UNREAD.unread, rightShare: student.guessShare ?? UNREAD.unread.rightShare!, hesitateShare: student.thinkShare ?? UNREAD.unread.hesitateShare! };
  const lengthUnread: AbilityGrade = { ...keysUnread, rightShare: read.rightShare };
  return (chart, seed) => {
    const steps = readsPerStep(chart, ladders, student.reads);
    return playPiece(chart, read, { seed, mode: 'wait', playerAt: (k) => (steps[k]?.keys === false ? keysUnread : steps[k]?.length === false ? lengthUnread : read) });
  };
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
  const plays = playerOf(ladders, student);
  let state = startPlacing(from);
  let pace: number | null = null;
  const right: number[] = [];
  const tune = (ask: PlacingAsk) => pickTune(source({ ...ask, count: TUNES_MADE, seed: `${seed}:${state.asked.length}` }), ask, ladders);
  for (let ask = nextAsk(state, ladders, (a) => tune(a) !== null); ask; ask = nextAsk(state, ladders, (a) => tune(a) !== null)) {
    const { chart } = tune(ask)!;
    const run = plays(chart, Math.floor(press() * 2 ** 31));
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

/**
 * The day (1 on) on which Kiur would offer the round to a student who plays `perDay` of the pieces a day, in order and each
 * twice, from no levels at all (ft_1_74 rule 7); null when never within them.
 */
export function offeredOn(pieces: readonly Chart[], ladders: readonly Ladder[], student: PlacingStudent, seed: number, perDay = 3): number | null {
  const press = mulberry32(seed), plays = playerOf(ladders, student);
  let record: PracticeRecord = { items: {}, drill: [] };
  let levels: Record<string, number> = {};
  for (let n = 0; n < pieces.length; n++) {
    const day = Math.floor(n / perDay);
    const at = new Date(Date.UTC(2000, 0, 1 + day, 12)).toISOString();
    for (let pass = 0; pass < 2; pass++) {
      record = keepAnswers(record, answersOf(pieces[n]!, plays(pieces[n]!, Math.floor(press() * 2 ** 31))), at, (iso) => iso.slice(0, 10));
    }
    levels = Object.fromEntries(ladders.map((l) => [l.id, riseLevel(l, record, levels[l.id] ?? 0, ladders)]));
    if (readsAbove(record, ladders, levels)) return day + 1;
  }
  return null;
}
