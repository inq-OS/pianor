import type { AbilityGrade } from './grades';
import { EZ220_RANGE, MISTAKE_KINDS, mistakeKey, PUPIL_MISTAKES, wrongKey, type KeyRange, type MistakeKind } from './wrongKey';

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
  /** Notes that would be right as well, where a screen takes any of several: the short piano's keys stand in for them too (ft_1_89 rule 7). */
  others?: readonly number[];
  /** The rest of the chord where a screen tells its keys one by one: any of them may come first. */
  strike?: readonly number[];
  /**
   * The hand of each key (same order as `keys`), where the screen knows it: each hand rolls its own chord, the two hands
   * land together. Without it every key is one hand's. Found by the check on a fast Scarlatti sonata: a melody note over a
   * four-key chord came last in one roll across both hands, 40 ms late, past a sixteenth's window.
   */
  keyHands?: readonly (string | null | undefined)[];
  /** The written time from the step before to this one at the piece's tempo (ms), where the screen knows it. */
  gapMs?: number;
  /**
   * The written time from this step to the next (ms), where the screen knows it: a chord is rolled within a quarter of the
   * nearer gap, since the judge's window on each side is half its gap. Found on Czerny Op. 599 No. 59: a four-key chord under
   * thirty-second notes, rolled at the full spread, landed its top key at the window's edge.
   */
  nextGapMs?: number;
  /**
   * The written time since the last step a hand of this one played (ms), where the screen knows the hands: the hand's pace,
   * which speed (rule 6) is judged on. Without it the gap from the step before is the pace.
   */
  paceMs?: number;
  /** How long the step's longest note is written to sound at the piece's tempo (ms), where the screen knows it: the player holds it that long. */
  holdMs?: number;
  /** How long each key is written to sound (same order as `keys`), where the hands hold theirs for different times; `holdMs` is then the longest. */
  keyHoldMs?: readonly number[];
  /** When the step is due on the song clock (ms), where a clock sets the pace (Tempo mode); the player aims at it. */
  dueAtMs?: number;
  /** The game goes on without the key (Tempo mode's judge): a player may leave it out. A click or a clock that follows the player does not make it so: the game still waits. */
  movesOn?: boolean;
  /** The step's id where the screen has one (its step index): a repeated note is a new step, a chord half played the same one. */
  id?: string | number;
}

/** The keys a player struck last after `move` at a step of `keys`: the step's own, or those before where it was left out or never put right. */
export function lastKeysAfter(move: AutoMove, keys: readonly number[], before: readonly number[]): readonly number[] {
  return move.keys.some((k) => k.kind === 'on' && keys.includes(k.midi)) ? keys : before;
}

/** One move of the auto-player: the keys in time order, and what it did, for a log or a test. */
export interface AutoMove {
  keys: AutoKey[];
  wrongKeys: number;
  hesitatedMs: number;
}

export interface MoveOptions {
  /** The keys the player may press: the EZ-220's by default. */
  range?: KeyRange;
  /** The song clock now (ms), with a step's `dueAtMs`. */
  nowMs?: number;
  /** The keys of the step played before, where there was one: a player who looks for the next note strikes one again, and a misread note tends to lie on the right side of it. */
  lastKeys?: readonly number[];
}

/** The most wrong keys a player pushed past their speed makes: some steps still go right. */
const MAX_WRONG_SHARE = 0.9;

/**
 * Accuracy and steadiness at a pace of one step each `slotMs`: as the grade says up to its comfortable speed, then worse
 * (rule 6): the share of wrong keys times the overspeed squared, the spread times the overspeed.
 */
export function atSpeed(grade: AbilityGrade, slotMs: number): { rightShare: number; spreadMs: number } {
  const over = Math.max(1, 1000 / Math.max(1, slotMs) / grade.comfortStepsPerSecond);
  const wrong = Math.min(MAX_WRONG_SHARE, Math.max(1 - grade.rightShare, over > 1 ? 0.02 : 0) * over * over);
  return { rightShare: over === 1 ? grade.rightShare : 1 - wrong, spreadMs: grade.spreadMs * over };
}

/** The share of steps a player plays with no wrong key at all at their own pace: right first time and no slip. */
export function cleanShare(player: AbilityGrade): number {
  return player.rightShare * (1 - player.slipShare);
}

/** Where a screen gives no written time (a trainer's next question), the player takes this long. */
export const DEFAULT_GAP_MS = 600;

/**
 * A step still awaited this long after the move's last key went down: the move did not land (a chord tone let go too early,
 * a chord tone misread as another), and the player tries the step again, as a person would. Without it a chord could wait
 * for ever (found by the trainer sweep).
 */
export const RETRY_AFTER_MS = 800;
/** Nobody presses sooner than this after the step appears (ms). */
export const MIN_REACTION_MS = 80;
/** A wrong key is let go after this long, and the next key comes this long after it (ms). */
const WRONG_HOLD_MS = 120;
const RECOVER_MS = 250;
/**
 * A right key is held for its written length (`holdMs`, else the time to this step): this share of it, or it less a finger's
 * lift, whichever is longer, at least `MIN_HOLD_MS`. The Tempo judge counts a hold of 85% of the value (or the value less
 * 80 ms) as full, so only a player who lets go early (`earlyReleaseShare`) holds short. Found by the laps sweep: a hold of 80%
 * of the gap before the step made the clean grade's every Tempo lap short, so no ramp ever climbed.
 */
const HOLD_SHARE = 0.9;
const LIFT_MS = 40;
const MIN_HOLD_MS = 60;
/** A slipped key goes down this long before the right one (ms). */
const SLIP_GAP_MS = 8;
/** A key let go early is held this share of its time. */
const EARLY_SHARE = 1 / 3;

const pickKind = (mix: AbilityGrade['mistakeMix'], r: number): MistakeKind[] => {
  const kinds = MISTAKE_KINDS.filter((k) => mix[k] > 0);
  const total = kinds.reduce((sum, k) => sum + mix[k], 0);
  let x = r * total;
  const first = kinds.find((k) => (x -= mix[k]) < 0) ?? kinds[0] ?? 'neighbour-key';
  // the chosen kind first, then the others, for a note with no key of that kind near it
  return [first, ...MISTAKE_KINDS.filter((k) => k !== first)];
};

/** How many of a kind's candidates `mistakeKey` tells apart. */
const CANDIDATES = 4;

/**
 * The wrong key of the first of `kinds` that has one near the note. With a note before it, the key keeps the tune's shape
 * (it lies on the side of the last note where the right one does) as often as a young pupil's does (`PUPIL_MISTAKES`).
 */
function wrongKeyFor(kinds: readonly MistakeKind[], keys: readonly number[], from: number, range: KeyRange, last: number | undefined, random: () => number, tried: readonly number[]): number | undefined {
  const keep = random() < PUPIL_MISTAKES.shapeKept;
  for (const kind of kinds) {
    const near = [...new Set(Array.from({ length: CANDIDATES }, (_, i) => mistakeKey(kind, keys, from + i, range)).filter((m): m is number => m !== null && m !== last && !tried.includes(m)))];
    if (near.length === 0) continue;
    if (last === undefined) return near[0];
    const kept = (midi: number) => Math.sign(midi - last) === Math.sign(keys[0]! - last);
    return near.find((midi) => kept(midi) === keep) ?? near[0];
  }
  return undefined;
}

/**
 * What a player presses at a step that goes wrong: one or two wrong keys, or the last note again, and whether they play on
 * without the right one. A step with a written gap follows the last one in a piece; a trainer's next question follows nothing.
 */
function goWrong(step: AwaitedStep, grade: AbilityGrade, random: () => number, range: KeyRange, lastKeys: readonly number[] = []): { keys: number[]; playsOn: boolean } {
  const last = step.gapMs !== undefined && lastKeys.length > 0 ? Math.max(...lastKeys) : undefined;
  const how = random();
  if (step.movesOn && how >= 1 - PUPIL_MISTAKES.leftOut) return { keys: [], playsOn: true };
  const again = how < PUPIL_MISTAKES.repeated && last !== undefined && !step.keys.includes(last) && last >= range.low && last <= range.high;
  const count = random() < grade.secondWrongShare ? 2 : 1;
  const kinds = pickKind(grade.mistakeMix, random());
  const keys: number[] = [];
  for (let k = 0; k < count; k++) {
    const midi = again ? last : wrongKeyFor(kinds, step.keys, k, range, last, random, keys);
    if (midi === undefined) break;
    keys.push(midi);
  }
  return { keys, playsOn: step.movesOn === true && !again && keys.length > 0 && random() >= PUPIL_MISTAKES.putRight };
}

/**
 * The auto-player's move for one awaited step (ft_1_57): pure, so the same `random` gives the same move. A player of
 * `grade` waits the step's written time at their own tempo, strays by their spread, sometimes stops to think, sometimes
 * presses one or two wrong keys of a kind a beginner makes or strikes the last note again, then presses the step's keys (a
 * chord rolled by their spread). Where the game does not wait they also leave a
 * note out, and play on after most wrong ones.
 */
export function planMove(step: AwaitedStep, grade: AbilityGrade, random: () => number, options: MoveOptions = {}): AutoMove {
  if (step.keys.length === 0) return { keys: [], wrongKeys: 0, hesitatedMs: 0 };
  const range = options.range ?? EZ220_RANGE;
  // a clock sets the pace: the step is due when it is due, at the clock's speed; else the player waits its written time at their own tempo
  const clocked = step.dueAtMs !== undefined && options.nowMs !== undefined;
  // with no clock the player slows to a pace they keep up with
  const slot = clocked ? (step.gapMs ?? DEFAULT_GAP_MS) : Math.max((step.gapMs ?? DEFAULT_GAP_MS) / grade.tempoScale, 1000 / grade.comfortStepsPerSecond);
  // the hand's own pace: two hands in crossing rhythms leave short gaps between steps that no hand plays that fast
  const pace = step.paceMs === undefined ? slot : Math.max(slot, clocked ? step.paceMs : step.paceMs / grade.tempoScale);
  const { rightShare, spreadMs } = atSpeed(grade, pace);
  const hesitatedMs = random() < grade.hesitateShare ? grade.hesitateMs[0] + random() * (grade.hesitateMs[1] - grade.hesitateMs[0]) : 0;
  const aim = clocked ? step.dueAtMs! - options.nowMs! : slot;
  let at = Math.max(clocked ? 0 : MIN_REACTION_MS, aim + (random() * 2 - 1) * spreadMs) + hesitatedMs;
  const velocity = () => Math.max(1, Math.min(127, Math.round(grade.velocity + (random() * 2 - 1) * grade.velocityJitter)));
  const keys: AutoKey[] = [];
  const press = (midi: number, from: number, hold: number) => {
    keys.push({ atMs: from, kind: 'on', midi, velocity: velocity() }, { atMs: from + hold, kind: 'off', midi, velocity: 0 });
  };

  let wrongKeys = 0;
  if (random() >= rightShare) {
    const wrong = goWrong(step, grade, random, range, options.lastKeys);
    for (const midi of wrong.keys) {
      press(midi, at, WRONG_HOLD_MS);
      at += WRONG_HOLD_MS + RECOVER_MS;
      wrongKeys++;
    }
    if (wrong.playsOn) return { keys, wrongKeys, hesitatedMs };
  }

  // a finger slips onto the next key too: pressed just before the right one, as one hand lands
  if (random() < grade.slipShare) {
    const slip = wrongKey('neighbour-key', step.keys, Math.floor(random() * 4), range);
    if (slip !== null) {
      press(slip, at, Math.min(WRONG_HOLD_MS, slot * HOLD_SHARE));
      at += SLIP_GAP_MS;
      wrongKeys++;
    }
  }
  // the note's own written length where the screen tells it (at the player's tempo with no clock), else the time to this step
  const holdFor = (written: number | undefined) => {
    const length = written === undefined ? slot : clocked ? written : written / grade.tempoScale;
    return Math.max(MIN_HOLD_MS, length * HOLD_SHARE, length - LIFT_MS);
  };
  // each hand rolls its own keys from the bottom up; the hands start together
  const handOf = (k: number) => step.keyHands?.[k] ?? '';
  const order = step.keys.map((midi, k) => ({ midi, hand: handOf(k), hold: holdFor(step.keyHoldMs?.[k] ?? step.holdMs) })).sort((a, b) => a.midi - b.midi);
  const inHand = new Map<string, number>();
  const widest = Math.max(1, ...[...new Set(order.map((o) => o.hand))].map((h) => order.filter((o) => o.hand === h).length));
  const nearest = Math.min(step.gapMs ?? Infinity, step.nextGapMs ?? Infinity);
  const roll = widest > 1 && Number.isFinite(nearest) ? Math.min(grade.chordSpreadMs, nearest / 4 / (widest - 1)) : grade.chordSpreadMs;
  for (const { midi, hand, hold } of order) {
    const k = inHand.get(hand) ?? 0;
    inHand.set(hand, k + 1);
    press(midi, at + k * roll, random() < grade.earlyReleaseShare ? Math.max(MIN_HOLD_MS, hold * EARLY_SHARE) : hold);
  }
  keys.sort((a, b) => a.atMs - b.atMs || (a.kind === b.kind ? 0 : a.kind === 'off' ? -1 : 1));
  return { keys, wrongKeys, hesitatedMs };
}
