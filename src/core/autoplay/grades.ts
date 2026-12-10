import type { WrongKeyKind } from './wrongKey';

/**
 * How a player of one ability plays (ft_1_57): the auto-player's presets, and the simulated students of the difficulty
 * programme (program-difficulty phase 4) when they come. AX-3 provisional: the numbers are a first guess at a young beginner
 * in the first week (1) up to a steady, clean player (5); no measured student is behind them yet (TODO(R2) in ft_1_57).
 */
export interface AbilityGrade {
  grade: 1 | 2 | 3 | 4 | 5;
  /** Share of steps played right first time (accuracy); the rest get a wrong key first. */
  rightShare: number;
  /** Of the steps with a wrong key, the share that get a second wrong key before the right one. */
  secondWrongShare: number;
  /** How the wrong keys split by kind (weights). */
  mistakeMix: Readonly<Record<WrongKeyKind, number>>;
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
  { grade: 1, comfortStepsPerSecond: 1.2, rightShare: 0.7, secondWrongShare: 0.3, mistakeMix: { 'neighbour-key': 5, 'wrong-octave': 2, 'wrong-letter': 3 }, spreadMs: 250, tempoScale: 0.5, hesitateShare: 0.3, hesitateMs: [600, 1500], chordSpreadMs: 60, velocity: 70, velocityJitter: 30 },
  { grade: 2, comfortStepsPerSecond: 2, rightShare: 0.85, secondWrongShare: 0.15, mistakeMix: { 'neighbour-key': 5, 'wrong-octave': 2, 'wrong-letter': 3 }, spreadMs: 150, tempoScale: 0.7, hesitateShare: 0.15, hesitateMs: [400, 1000], chordSpreadMs: 40, velocity: 75, velocityJitter: 25 },
  { grade: 3, comfortStepsPerSecond: 3, rightShare: 0.93, secondWrongShare: 0.05, mistakeMix: { 'neighbour-key': 6, 'wrong-octave': 2, 'wrong-letter': 2 }, spreadMs: 80, tempoScale: 0.85, hesitateShare: 0.06, hesitateMs: [300, 700], chordSpreadMs: 25, velocity: 80, velocityJitter: 20 },
  { grade: 4, comfortStepsPerSecond: 5, rightShare: 0.98, secondWrongShare: 0, mistakeMix: { 'neighbour-key': 7, 'wrong-octave': 2, 'wrong-letter': 1 }, spreadMs: 35, tempoScale: 1, hesitateShare: 0.02, hesitateMs: [200, 400], chordSpreadMs: 15, velocity: 80, velocityJitter: 12 },
  { grade: 5, comfortStepsPerSecond: 20, rightShare: 1, secondWrongShare: 0, mistakeMix: { 'neighbour-key': 1, 'wrong-octave': 0, 'wrong-letter': 0 }, spreadMs: 0, tempoScale: 1, hesitateShare: 0, hesitateMs: [0, 0], chordSpreadMs: 10, velocity: 80, velocityJitter: 0 },
];

export function abilityGrade(grade: number): AbilityGrade {
  const found = ABILITY_GRADES.find((g) => g.grade === grade);
  if (!found) throw new Error(`No ability grade ${grade}: grades are 1 to 5`);
  return found;
}
