import { mulberry32 } from '../random';
import type { MistakeKind } from './wrongKey';

/**
 * How a player of one ability plays (ft_1_57): the auto-player's presets, and the simulated students of the difficulty
 * programme (program-difficulty phase 4) when they come. AX-3 provisional: the numbers are a first guess at a young beginner
 * in the first week (1) up to a steady, clean player (5); a real student's go into the simulated learner (ft_1_71 rule 10).
 */
export type Grade = 1 | 2 | 3 | 4 | 5;

export interface AbilityGrade {
  grade: Grade;
  /** Share of steps played right first time (accuracy); the rest get a wrong key first. */
  rightShare: number;
  /** Of the steps with a wrong key, the share that get a second wrong key before the right one. */
  secondWrongShare: number;
  /** How the wrong keys split by kind (weights): the judge's kinds and the staff misread a step or a third. */
  mistakeMix: Readonly<Record<MistakeKind, number>>;
  /** Share of steps where a finger slips onto the next key too, pressed with the right one (two keys at once). */
  slipShare: number;
  /** Share of keys let go early, at a third of their written length. */
  earlyReleaseShare: number;
  /** The seed of a player the dice drew inside the grade, to play the same player again; none for the grade itself. */
  seed?: number;
  /** Steadiness: each step lands up to this many ms early or late. */
  spreadMs: number;
  /** Skill: the share of the written tempo the player keeps (1 = the written tempo). */
  tempoScale: number;
  /** Share of steps before which the player stops to think, and how long (ms, from and to). */
  hesitateShare: number;
  hesitateMs: readonly [number, number];
  /**
   * Skill: the steps a second the player keeps up with. Pushed faster (by the clock in Tempo mode), the share of wrong keys
   * grows with the square of the overspeed and the spread with it, as a beginner's playing falls apart at speed.
   */
  comfortStepsPerSecond: number;
  /** Time between the keys of one chord (ms): a beginner's chords are rolled. */
  chordSpreadMs: number;
  /** Loudness, 1 to 127, and how far it strays. */
  velocity: number;
  velocityJitter: number;
}

export const ABILITY_GRADES: readonly AbilityGrade[] = [
  { grade: 1, comfortStepsPerSecond: 1.2, rightShare: 0.7, secondWrongShare: 0.3, mistakeMix: { 'neighbour-key': 5, 'wrong-octave': 2, 'wrong-letter': 3, 'misread-step': 3, 'misread-skip': 2 }, slipShare: 0.08, earlyReleaseShare: 0.15, spreadMs: 250, tempoScale: 0.5, hesitateShare: 0.3, hesitateMs: [600, 1500], chordSpreadMs: 60, velocity: 70, velocityJitter: 30 },
  { grade: 2, comfortStepsPerSecond: 2, rightShare: 0.85, secondWrongShare: 0.15, mistakeMix: { 'neighbour-key': 5, 'wrong-octave': 2, 'wrong-letter': 3, 'misread-step': 3, 'misread-skip': 1 }, slipShare: 0.05, earlyReleaseShare: 0.08, spreadMs: 150, tempoScale: 0.7, hesitateShare: 0.15, hesitateMs: [400, 1000], chordSpreadMs: 40, velocity: 75, velocityJitter: 25 },
  { grade: 3, comfortStepsPerSecond: 3, rightShare: 0.93, secondWrongShare: 0.05, mistakeMix: { 'neighbour-key': 6, 'wrong-octave': 2, 'wrong-letter': 2, 'misread-step': 2, 'misread-skip': 1 }, slipShare: 0.02, earlyReleaseShare: 0.04, spreadMs: 80, tempoScale: 0.85, hesitateShare: 0.06, hesitateMs: [300, 700], chordSpreadMs: 25, velocity: 80, velocityJitter: 20 },
  { grade: 4, comfortStepsPerSecond: 5, rightShare: 0.98, secondWrongShare: 0, mistakeMix: { 'neighbour-key': 7, 'wrong-octave': 2, 'wrong-letter': 1, 'misread-step': 1, 'misread-skip': 0 }, slipShare: 0.01, earlyReleaseShare: 0.01, spreadMs: 35, tempoScale: 1, hesitateShare: 0.02, hesitateMs: [200, 400], chordSpreadMs: 15, velocity: 80, velocityJitter: 12 },
  { grade: 5, comfortStepsPerSecond: 20, rightShare: 1, secondWrongShare: 0, mistakeMix: { 'neighbour-key': 1, 'wrong-octave': 0, 'wrong-letter': 0, 'misread-step': 0, 'misread-skip': 0 }, slipShare: 0, earlyReleaseShare: 0, spreadMs: 0, tempoScale: 1, hesitateShare: 0, hesitateMs: [0, 0], chordSpreadMs: 10, velocity: 80, velocityJitter: 0 },
];

/** The clean, steady player: a fault at this grade is a fault of the rules, not of the player. */
export const TOP_GRADE = 5;

export function abilityGrade(grade: number): AbilityGrade {
  const found = ABILITY_GRADES.find((g) => g.grade === grade);
  if (!found) throw new Error(`No ability grade ${grade}: grades are 1 to 5`);
  return found;
}

/** The numbers a person may tune and the dice draws (ft_1_57 rule 7), with the widest each may go. */
export const TUNABLE = {
  rightShare: [0.3, 1],
  spreadMs: [0, 400],
  tempoScale: [0.2, 1.2],
  hesitateShare: [0, 0.6],
  comfortStepsPerSecond: [0.5, 30],
  slipShare: [0, 0.3],
} as const satisfies Record<string, readonly [number, number]>;

export type Tunable = keyof typeof TUNABLE;
export const TUNABLES = Object.keys(TUNABLE) as Tunable[];

/**
 * How far a player of `grade` may stray on each tunable number: from halfway to the grade below to halfway to the grade
 * above, so the five grades' ranges meet and never overlap (the top and bottom grade as far out as in; a number two grades share stays a point). A player the dice
 * draws for a beginner stays a beginner.
 */
export function gradeRange(grade: number): Record<Tunable, readonly [number, number]> {
  const at = ABILITY_GRADES.findIndex((g) => g.grade === grade);
  if (at < 0) throw new Error(`No ability grade ${grade}: grades are 1 to 5`);
  const me = ABILITY_GRADES[at]!;
  const below = ABILITY_GRADES[at - 1];
  const above = ABILITY_GRADES[at + 1];
  const out = {} as Record<Tunable, readonly [number, number]>;
  for (const key of TUNABLES) {
    const v = me[key];
    // halfway to a neighbour; where a neighbour has the same value the range stops at it (two grades never share a value range)
    const half = (other: AbilityGrade | undefined, mirror: AbilityGrade | undefined) => (other ? (v + other[key]) / 2 : mirror ? v - (mirror[key] - v) / 2 : v);
    const [lo, hi] = [half(below, above), half(above, below)].sort((a, b) => a - b) as [number, number];
    // a value shared with a neighbour: this grade keeps only the point itself on that side
    const shared = (other: AbilityGrade | undefined) => other !== undefined && other[key] === v;
    if (shared(below) || shared(above)) {
      out[key] = [v, v];
      continue;
    }
    out[key] = [Math.max(TUNABLE[key][0], lo), Math.min(TUNABLE[key][1], hi)];
  }
  return out;
}

/**
 * A player the dice draws inside `grade`'s ranges; the same seed always draws the same player. The top grade is the clean
 * player the sweep trusts (rule 9): the dice leaves it as it is, with the seed noted.
 */
export function rollPlayer(grade: number, seed: number): AbilityGrade {
  if (grade === TOP_GRADE) return { ...abilityGrade(grade), seed };
  const draw = mulberry32(seed);
  const range = gradeRange(grade);
  const player: AbilityGrade = { ...abilityGrade(grade), seed };
  for (const key of TUNABLES) player[key] = range[key][0] + draw() * (range[key][1] - range[key][0]);
  return player;
}

/** How far one press of the panel's minus or plus moves each tunable number (ft_1_57 rule 7). */
export const TUNE_STEP: Readonly<Record<Tunable, number>> = { rightShare: 0.01, spreadMs: 10, tempoScale: 0.05, hesitateShare: 0.01, comfortStepsPerSecond: 0.5, slipShare: 0.01 };

/** `player` with `key` one panel step up (+1) or down (-1), landing on a whole step and inside what the model allows. */
export function stepPlayer(player: AbilityGrade, key: Tunable, direction: 1 | -1): AbilityGrade {
  const step = TUNE_STEP[key];
  const onGrid = Math.round(player[key] / step);
  // a drawn number between two steps goes to the next whole step in the pressed direction
  const from = Math.abs(onGrid * step - player[key]) < step / 1000 ? onGrid : direction > 0 ? Math.floor(player[key] / step) : Math.ceil(player[key] / step);
  return tunePlayer(player, { [key]: Number(((from + direction) * step).toFixed(6)) });
}

/** `player` with some numbers set by hand, each kept inside what the model allows (`TUNABLE`). */
export function tunePlayer(player: AbilityGrade, changes: Partial<Record<Tunable, number>>): AbilityGrade {
  const tuned: AbilityGrade = { ...player };
  for (const key of TUNABLES) {
    const value = changes[key];
    if (value !== undefined) tuned[key] = Math.min(TUNABLE[key][1], Math.max(TUNABLE[key][0], value));
  }
  return tuned;
}
