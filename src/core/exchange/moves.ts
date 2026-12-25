/**
 * A character's own move in the exchange (ft_1_21.AC37, d351): after an answer with no wrong key the character asks its next
 * question in its own way, and after a wrong key plainly again. The token's rules never change with it. Pure; the exchange's
 * view plays and draws it.
 */
import type { Chart } from '../chart';
import { buildSteps, type NoteProgress } from '../judge';
import type { Hand } from '../learn/plan';
import type { Pair } from '../phrases';
import { Random } from '../random';
import type { ExchangeTurn } from './answer';
import type { Move } from './moveIds';
import { answerable, echoesQuestion, spanCharts, turnCharts, type TurnCharts } from './exchangePlay';

export { characterEnds, MOVES, type Move } from './moveIds';

/** Whether the student begins the turn and the character plays after them. */
export const studentFirst = (move: Move | undefined): boolean => move === 'lead' || move === 'whole' || move === 'closing';

/** Whether the character makes its move in the turn after `turns`: the answer before had no wrong key. */
export const moveDue = (turns: readonly Pick<ExchangeTurn, 'wrong'>[]): boolean => turns.at(-1)?.wrong === 0;

/** Where two written answers part: the step (from 0), and the keys there that only the one or only the other has. */
export interface Fork {
  readonly step: number;
  readonly right: readonly number[];
  readonly other: readonly number[];
}

/** The answers part within this many steps, so the choice is made at the beginning. */
export const FORK_WITHIN = 2;

const keysOf = (chart: Chart): number[][] => buildSteps(chart).map((s) => s.noteIndices.map((i) => chart.notes[i]!.midi));

const sameKeys = (a: Chart, b: Chart): boolean => JSON.stringify(keysOf(a)) === JSON.stringify(keysOf(b));

/** Where `right` and `other` part; null when they do not within `FORK_WITHIN` steps, or no key there tells them apart. */
export function forkOf(right: Chart, other: Chart): Fork | null {
  const [a, b] = [keysOf(right), keysOf(other)];
  for (let step = 0; step < Math.min(FORK_WITHIN, a.length, b.length); step++) {
    const mine = a[step]!.filter((k) => !b[step]!.includes(k)), theirs = b[step]!.filter((k) => !a[step]!.includes(k));
    if (mine.length === 0 && theirs.length === 0) continue;
    return mine.length > 0 && theirs.length > 0 ? { step, right: mine, other: theirs } : null;
  }
  return null;
}

/** What a key says about the choice while the answer's step `step` is awaited: the right answer, the other one, or nothing yet. */
export function choiceOf(fork: Fork, step: number, midi: number): 'right' | 'other' | null {
  if (step > fork.step) return 'right';
  if (step < fork.step) return null;
  return fork.right.includes(midi) ? 'right' : fork.other.includes(midi) ? 'other' : null;
}

/** How the notes of one of two written answers show: each note's state, those a wrong key came before, and the notes waited for. */
export interface AnswerShown {
  readonly progress: readonly NoteProgress[];
  readonly retried: readonly boolean[];
  readonly awaiting: readonly number[];
}

/**
 * Both written answers while the choice is open and the right one waits at `step`: the steps before it are the same in both
 * and show alike, and a chord begun shows on neither, so nothing on the staves says which answer is the right one.
 */
export function openAnswers(right: Chart, other: Chart, step: number, played: Pick<AnswerShown, 'progress' | 'retried'>): { right: AnswerShown; other: AnswerShown } {
  const steps = buildSteps(right), done = steps.slice(0, step).map((s) => new Map(s.noteIndices.map((i) => [right.notes[i]!.midi, i])));
  const shown = (chart: Chart): AnswerShown => {
    const progress: NoteProgress[] = chart.notes.map(() => 'pending'), retried = chart.notes.map(() => false), its = buildSteps(chart);
    done.forEach((keys, at) => its[at]?.noteIndices.forEach((i) => {
      const as = keys.get(chart.notes[i]!.midi);
      if (as === undefined) return;
      progress[i] = played.progress[as] ?? 'pending';
      retried[i] = played.retried[as] ?? false;
    }));
    return { progress, retried, awaiting: its[step]?.noteIndices ?? [] };
  };
  return { right: shown(right), other: shown(other) };
}

/** A pair with its piece's chart, and the hand the student answers it with when it is one. */
export interface MovePair {
  readonly pair: Pick<Pair, 'id' | 'piece' | 'question' | 'answer'>;
  readonly chart: Chart;
  readonly hand?: Hand | undefined;
}

export interface MoveTurn {
  readonly move: Move;
  /** What the student plays (`answer`) and what the character plays (`question`), on one staff. */
  readonly turn: TurnCharts;
  /** The second written answer, and where the two part; only of `known` and `heard`. */
  readonly other?: { readonly chart: Chart; readonly fork: Fork; /** It is written on the left. */ readonly left: boolean };
}

const playedHands = (chart: Chart): string => chart.tracks.filter((t) => t.role === 'play').map((t) => t.hand).sort().join('+');
const signs = (chart: Chart): string => JSON.stringify([chart.meterMap[0], chart.keyMap[0]]);

/**
 * The second answer for `asked`: another pair's of the book, as long, for the same hands, that parts from the right one at
 * the beginning; one in the same meter and key before the others, as those are harder to tell apart (AX-1). None when the
 * book has none. A question that is `known` may not be the other pair's too: both answers would belong to it.
 */
function otherAnswer(move: Move, { answer: right, question }: TurnCharts, asked: MovePair, book: readonly MovePair[], random: Random): { chart: Chart; fork: Fork } | null {
  const bars = ({ pair }: MovePair) => pair.answer.bars.to - pair.answer.bars.from;
  let farther: { chart: Chart; fork: Fork } | null = null;
  for (const p of random.shuffle(book.filter((b) => b.pair.id !== asked.pair.id && bars(b) === bars(asked)))) {
    const turn = turnCharts(p.chart, p.pair, p.hand), chart = turn.answer, near = signs(chart) === signs(right);
    if ((farther && !near) || playedHands(chart) !== playedHands(right)) continue;
    if (move === 'known' && sameKeys(turn.question, question)) continue;
    const fork = forkOf(right, chart);
    if (fork && near) return { chart, fork };
    if (fork) farther = { chart, fork };
  }
  return farther;
}

/** `asked` as the character's move asks it, or null when this pair cannot be asked so (it is asked plainly then). */
export function moveTurn(move: Move, asked: MovePair, book: readonly MovePair[], seed: string): MoveTurn | null {
  const { pair, chart, hand } = asked;
  const span = { from: pair.question.bars.from, to: pair.answer.bars.to };
  if (move === 'lead') {
    const turn = spanCharts(chart, { piece: pair.piece, span, heard: pair.answer.bars, played: pair.question.bars }, hand);
    // a hand that rests in the question would leave the student nothing to play
    return buildSteps(turn.answer).length > 0 ? { move, turn } : null;
  }
  if (move === 'closing') {
    if (span.to - span.from < 2) return null;
    const turn = spanCharts(chart, { piece: pair.piece, span, heard: { from: span.to, to: span.to }, played: { from: span.from, to: span.to - 1 } }, hand);
    // a last bar of rests would leave the character nothing to say
    return buildSteps(turn.answer).length > 0 && buildSteps(turn.question).length > 0 ? { move, turn } : null;
  }
  if (move === 'whole') return { move, turn: spanCharts(chart, { piece: pair.piece, span, heard: span, played: span }, hand) };
  if (move === 'onward') {
    const first = pair.question.bars.from;
    if (pair.question.bars.to === first) return null;
    const turn = spanCharts(chart, { piece: pair.piece, span, heard: { from: first, to: first }, played: { from: first + 1, to: span.to } }, hand);
    return buildSteps(turn.answer).length > 0 && !echoesQuestion(turn) ? { move, turn } : null;
  }
  if (!answerable(chart, pair, hand)) return null;
  const turn = turnCharts(chart, pair, hand);
  if (move === 'ahead') return { move, turn };
  const random = new Random(`exchange-move#${seed}#${pair.id}`);
  const other = otherAnswer(move, turn, asked, book, random);
  return other ? { move, turn, other: { ...other, left: random.chance(0.5) } } : null;
}

/** The world flag set once Kiur has shown a move (ft_1_21.AC27: each rule once, as its character first brings it). */
export const moveFlag = (move: Move): string => `exchange-shown-${move}`;
