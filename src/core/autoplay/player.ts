import type { AbilityGrade } from './grades';
import { EZ220_RANGE, wrongKey, type KeyRange, type WrongKeyKind } from './wrongKey';

/** One key the auto-player presses or lets go, `atMs` after the move was planned. */
export interface AutoKey {
  atMs: number;
  kind: 'on' | 'off';
  midi: number;
  velocity: number;
}

/** What the game awaits now. */
export interface AwaitedStep {
  /** The keys to press together (a note, a chord, both hands). */
  keys: readonly number[];
  /** The written time from the step before to this one at the piece's tempo (ms), where the screen knows it. */
  gapMs?: number;
  /** The step's id where the screen has one (its step index): a repeated note is a new step, a chord half played the same one. */
  id?: string | number;
}

/** One move of the auto-player: the keys in time order, and what it did, for a log or a test. */
export interface AutoMove {
  keys: AutoKey[];
  wrongKeys: number;
  hesitatedMs: number;
}

/** Where a screen gives no written time (a trainer's next question), the player takes this long. */
export const DEFAULT_GAP_MS = 600;
/** Nobody presses sooner than this after the step appears (ms). */
export const MIN_REACTION_MS = 80;
/** A wrong key is let go after this long, and the next key comes this long after it (ms). */
const WRONG_HOLD_MS = 120;
const RECOVER_MS = 250;
/** A right key is held this share of the time to the next step, at least this long (ms). */
const HOLD_SHARE = 0.8;
const MIN_HOLD_MS = 60;

const pickKind = (mix: AbilityGrade['mistakeMix'], r: number): WrongKeyKind[] => {
  const kinds = (Object.keys(mix) as WrongKeyKind[]).filter((k) => mix[k] > 0);
  const total = kinds.reduce((s, k) => s + mix[k], 0);
  let x = r * total;
  const first = kinds.find((k) => (x -= mix[k]) < 0) ?? kinds[0]!;
  // the chosen kind first, then the others, for a note with no key of that kind near it
  return [first, ...(['neighbour-key', 'wrong-octave', 'wrong-letter'] as WrongKeyKind[]).filter((k) => k !== first)];
};

/**
 * The auto-player's move for one awaited step (ft_1_57): pure, so the same `random` gives the same move. A player of
 * `grade` waits the step's written time at their own tempo, strays by their spread, sometimes stops to think, sometimes
 * presses one or two wrong keys of a kind a beginner makes, then presses the step's keys (a chord rolled by their spread).
 */
export function planMove(step: AwaitedStep, grade: AbilityGrade, random: () => number, range: KeyRange = EZ220_RANGE): AutoMove {
  if (step.keys.length === 0) return { keys: [], wrongKeys: 0, hesitatedMs: 0 };
  const slot = (step.gapMs ?? DEFAULT_GAP_MS) / grade.tempoScale;
  const hesitatedMs = random() < grade.hesitateShare ? grade.hesitateMs[0] + random() * (grade.hesitateMs[1] - grade.hesitateMs[0]) : 0;
  let at = Math.max(MIN_REACTION_MS, slot + (random() * 2 - 1) * grade.spreadMs) + hesitatedMs;
  const velocity = () => Math.max(1, Math.min(127, Math.round(grade.velocity + (random() * 2 - 1) * grade.velocityJitter)));
  const keys: AutoKey[] = [];
  const press = (midi: number, from: number, hold: number) => {
    keys.push({ atMs: from, kind: 'on', midi, velocity: velocity() }, { atMs: from + hold, kind: 'off', midi, velocity: 0 });
  };

  let wrongKeys = 0;
  if (random() >= grade.rightShare) {
    const count = random() < grade.secondWrongShare ? 2 : 1;
    const kinds = pickKind(grade.mistakeMix, random());
    for (let k = 0; k < count; k++) {
      const midi = kinds.map((kind) => wrongKey(kind, step.keys, k, range)).find((m) => m !== null);
      if (midi === undefined || midi === null) break;
      press(midi, at, WRONG_HOLD_MS);
      at += WRONG_HOLD_MS + RECOVER_MS;
      wrongKeys++;
    }
  }

  const hold = Math.max(MIN_HOLD_MS, slot * HOLD_SHARE);
  [...step.keys].sort((a, b) => a - b).forEach((midi, k) => press(midi, at + k * grade.chordSpreadMs, hold));
  keys.sort((a, b) => a.atMs - b.atMs || (a.kind === b.kind ? 0 : a.kind === 'off' ? -1 : 1));
  return { keys, wrongKeys, hesitatedMs };
}
