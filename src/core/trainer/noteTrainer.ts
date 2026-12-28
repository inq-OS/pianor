/**
 * Note-name trainer rules (ft_0_17). Pure: no DOM, no Phaser, no io.
 * The student names the shown note on the keyboard. A wrong press costs one life and says why (classifyWrongNote);
 * the third lost life ends the round. XP already earned is kept. Keys pressed together are one press (AC8), and a note
 * whose name was shown after a wrong press earns no XP when it is then found (AC9). A right name pays out of the XP
 * its note holds, by what the student has shown of that note (`ExercisePay`, ft_0_10.AC11).
 */
import { TRAINER_LIVES } from './lives';
import { PIECE_HIGH, PIECE_LOW, isWhiteKey } from '../chart/pitch';
import { classifyWrongNote } from '../judge/classify';
import type { WrongReason } from '../judge/types';
import { EXERCISE_PAY, flatExercisePay, QUICK_MS, type ExercisePay, type ExerciseWorth } from '../progression/exercisePay';
import { Random } from '../random';
import type { AskByNeed } from './askByNeed';
import { nextInDrill, type DrillQueue } from './noteDrill';

/** `AX-3 provisional:` the numbers of the note trainer's round (ft_0_17). */
export const NOTE_ROUND_RULES = {
  /** Keys pressed within this many ms of a press's first key are one press (a slipped finger, a chord): right if any key is right, else one miss (ft_0_17.AC8). */
  togetherMs: 40,
  /** How often a reading level's round asks one of its new keys: one in so many, the share the level-rise rule wants (core_22.AC14). */
  newKeyEvery: 3,
  /** While fewer notes than this are unsure, the round brings in the next level's (AC15). */
  openNotes: 3,
};

export interface TrainerRange {
  /** Lowest MIDI key of the step, inclusive. */
  low: number;
  /** Highest MIDI key of the step, inclusive. */
  high: number;
  /** Only the white keys of the range are asked (a beginner's first steps, ft_0_17.AC10). */
  whiteKeys?: boolean;
  /** The keys asked, when not every key of the range (a reading level's notes, ft_0_17.AC14); each inside low..high. */
  keys?: readonly number[];
  /** The keys new at the level, asked one time in three (`NOTE_ROUND_RULES.newKeyEvery`), so the round climbs the reading ladder (core_22.AC14). */
  newKeys?: readonly number[];
}

/** The press being made: when its first key came, and the round before it when that key was wrong (so a right key with it can stand instead). */
interface OpenPress {
  readonly atMs: number;
  readonly before: TrainerRound | null;
}

export interface TrainerRound {
  readonly range: TrainerRange;
  /** Gives the range again after each note found, for a round that brings in new notes as it goes (AC15); none for a step's. */
  readonly growing: (() => TrainerRange) | undefined;
  readonly seed: string;
  /** How many targets have been answered right (the notes found); keys the seeded stream of the next target. */
  readonly step: number;
  /** The notes found in this round, the same as `step`: the round's result line reads it. */
  readonly found: number;
  readonly target: number;
  readonly lives: number;
  readonly xp: number;
  readonly over: boolean;
  /** The shown note was given away, its name by a wrong press or its key by the key light (`giveKey`): finding it now earns no XP (AC9). */
  readonly named: boolean;
  /** The last press's first key, for joining keys pressed together (AC8); null when presses carry no time. */
  readonly press: OpenPress | null;
  /** Pays an answered name by what the student has shown of that note (ft_0_17.AC13). */
  readonly pay: ExercisePay;
  /** Chooses the next note by the student's need (AC15); without it every note is as likely. */
  readonly needs: AskByNeed | undefined;
  /**
   * A drill (ft_1_51 rule 5): the targets come from its queue, not the seed; a wrong press costs no life, and the round is over
   * when the queue is empty. Absent in the plain trainer.
   */
  readonly drill?: DrillQueue;
}

/** `joined`: a key pressed together with the last press, which was already judged; it changes nothing. */
export type PressVerdict = 'correct' | 'wrong' | 'over' | 'joined';

export interface PressResult {
  verdict: PressVerdict;
  /** Set on a wrong press: why the key was wrong. */
  reason?: WrongReason;
  /** Set on a wrong press: whether the key played is higher or lower than the shown note. */
  direction?: 'higher' | 'lower';
  /** The XP this press earned: a right name read without help, else 0. */
  earned: number;
  /** A right name read without help (none given away): the knowledge record's first try, whatever the pay (core_14). */
  firstTry: boolean;
  round: TrainerRound;
}

const noteItem = (key: number): string => `note:${key}`;

/** The keys a target is drawn from. */
function keysOf(range: TrainerRange): number[] {
  if (range.keys) return range.keys.filter((k) => k >= range.low && k <= range.high && (!range.whiteKeys || isWhiteKey(k)));
  const keys: number[] = [];
  for (let k = range.low; k <= range.high; k++) if (!range.whiteKeys || isWhiteKey(k)) keys.push(k);
  return keys;
}

/** What the notes of a range hold (ft_0_10.AC11): each the same. */
export const noteWorth = (range: TrainerRange): ExerciseWorth => Object.fromEntries(keysOf(range).map((k) => [noteItem(k), EXERCISE_PAY.full]));

function checkRange(range: TrainerRange): void {
  const { low, high } = range;
  if (!Number.isInteger(low) || !Number.isInteger(high)) throw new RangeError('range must be whole MIDI keys');
  if (low < PIECE_LOW || high > PIECE_HIGH || low > high) {
    throw new RangeError(`range ${low}..${high} is outside ${PIECE_LOW}..${PIECE_HIGH}`);
  }
  if (keysOf(range).length === 0) throw new RangeError(`range ${low}..${high} has no white key`);
}

/**
 * A seeded target from the range's keys; it never repeats `previous` when the range has another key. With `needs`, a missed
 * note due back comes first, and the needier notes come more often (AC15).
 */
export function pickTarget(random: Random, range: TrainerRange, previous: number | null, needs?: AskByNeed): number {
  const all = keysOf(range);
  const keys = all.length > 1 ? all.filter((k) => k !== previous) : all;
  const back = needs?.due((item) => keys.some((k) => noteItem(k) === item));
  if (back) return keys.find((k) => noteItem(k) === back)!;
  // a new key, one time in three
  const fresh = (range.newKeys ?? []).filter((k) => keys.includes(k));
  const from = fresh.length > 0 && random.int(0, NOTE_ROUND_RULES.newKeyEvery - 1) === 0 ? fresh : keys;
  return needs ? needs.draw(random, from, noteItem) : random.pick(from);
}

function targetFor(range: TrainerRange, seed: string, step: number, previous: number | null, needs?: AskByNeed): number {
  return pickTarget(Random.derive(seed, step), range, previous, needs);
}

/** A new round with three lives, no XP and the first target. The same seed gives the same targets, for the same `needs`. A `from` that is a function is asked for the range again after each note found (AC15). */
export function createRound(from: TrainerRange | (() => TrainerRange), seed: string, pay: ExercisePay = flatExercisePay, needs?: AskByNeed): TrainerRound {
  const growing = typeof from === 'function' ? from : undefined;
  const range = typeof from === 'function' ? from() : from;
  checkRange(range);
  return {
    range,
    growing,
    seed,
    step: 0,
    found: 0,
    target: targetFor(range, seed, 0, null, needs),
    lives: TRAINER_LIVES.note,
    xp: 0,
    over: false,
    named: false,
    press: null,
    pay,
    needs,
  };
}

/**
 * The round with its range asked again, its shown note kept: for the student's record, read just after the round began, so
 * the notes asked and the XP they hold are whole before the first answer (ft_0_17.AC15). A step's round is as it was.
 */
export const regrown = (round: TrainerRound): TrainerRound => (round.growing ? { ...round, range: round.growing() } : round);

/**
 * A drill's round (ft_1_51 rule 5): the queue's notes in its order, shown on `range`'s staff, no lives lost. The queue must
 * hold a note.
 */
export function createDrillRound(range: TrainerRange, drill: DrillQueue, pay: ExercisePay = flatExercisePay): TrainerRound {
  checkRange(range);
  const target = drill.queue[0];
  if (target === undefined) throw new RangeError('a drill needs a note');
  return { ...createRound(range, 'drill', pay), target, drill };
}

/** The shown note as it is answered now: one whose name was given away is worth nothing. */
const answerTo = ({ named }: TrainerRound) => ({ how: named ? 'missed' : 'right', full: EXERCISE_PAY.full, share: named ? 0 : 1, quickMs: QUICK_MS.note }) as const;

/**
 * Tell the pay of the note that ended a lost round, which is never found: when the next round starts or the trainer is left, not
 * with the wrong key, since the right key pressed with it still takes that press back (AC8).
 */
export function tellLost(round: TrainerRound): void {
  if (round.over && round.named && !round.drill) round.pay(noteItem(round.target), answerTo(round));
}

/** The shown note's key was lit (ft_1_61 rule 20): given away as by its name, with no life lost. */
export const giveKey = (round: TrainerRound): TrainerRound => (round.over || round.named ? round : { ...round, named: true });

/** The shown note is found: the next one comes; XP only when its name was not given away. */
function found(round: TrainerRound, press: OpenPress | null): PressResult {
  const step = round.step + 1;
  const earned = round.pay(noteItem(round.target), answerTo(round));
  const next = { ...round, step, found: step, xp: round.xp + earned, named: false, press };
  if (round.drill) {
    // a drill's next note is its queue's head: a note named right at once leaves, a missed one comes back later (ft_1_51.AC4)
    const drill = nextInDrill(round.drill, !round.named);
    return { verdict: 'correct', earned, firstTry: !round.named, round: { ...next, drill, target: drill.queue[0] ?? round.target, over: drill.queue.length === 0 } };
  }
  const range = round.growing?.() ?? round.range;
  return { verdict: 'correct', earned, firstTry: !round.named, round: { ...next, range, target: targetFor(range, round.seed, step, round.target, round.needs) } };
}

/**
 * Judge one key press against the shown note. `atMs` is the key's time (the note event's clock): a key within
 * `NOTE_ROUND_RULES.togetherMs` of the last press's first key, either way (the audio clock reads two keys of one moment a few ms apart), joins that press (AC8), so a right key in it makes the press
 * right and a second wrong key costs nothing more. Without a time every key is a press of its own. A press after the round
 * is over changes nothing.
 */
export function pressKey(round: TrainerRound, midi: number, atMs?: number): PressResult {
  const open = round.press;
  if (atMs !== undefined && open && Math.abs(atMs - open.atMs) <= NOTE_ROUND_RULES.togetherMs) {
    // the press was wrong and this key is the right one: the press is right, as if the wrong key had not been played
    if (open.before && midi === open.before.target) return found(open.before, { atMs: open.atMs, before: null });
    return { verdict: 'joined', earned: 0, firstTry: false, round };
  }
  if (round.over) return { verdict: 'over', earned: 0, firstTry: false, round };
  if (midi === round.target) return found(round, atMs === undefined ? null : { atMs, before: null });
  const { reason, direction } = classifyWrongNote(midi, [round.target]);
  // a drill has no lives: a wrong press shows the name and the note comes back later (ft_1_51 rule 5)
  const lives = round.drill ? round.lives : round.lives - 1;
  const press = atMs === undefined ? null : { atMs, before: { ...round, press: null } };
  const next = { ...round, lives, over: lives === 0, named: true, press };
  return { verdict: 'wrong', reason, direction, earned: 0, firstTry: false, round: next };
}
