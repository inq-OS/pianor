/**
 * The exchange played over a scene (ft_1_21.AC26, AC28): the charts of one turn (the staff shows the question and the answer
 * together; the visitor plays the question, Learn's Wait judge hears only the answer) and what a finished exchange leaves
 * in the world. Pure; the view (`game/adventure/exchangeView.ts`) plays, listens and draws.
 */
import { sliceChart, type Chart } from '../chart';
import type { CharacterId, DayString, ItemId, PieceId } from '../contracts';
import { applyTalkEffects } from '../dialogue/talkWorld';
import { recordExchange } from '../island/presenceRules';
import { handChart, handsOf, type Hand } from '../learn/plan';
import type { WorldState } from '../island/worldState';
import { buildSteps, type JudgeEvent } from '../judge';
import type { BarSpan } from '../phrases';
import type { BarPlay } from '../progression/practiceLog';
import { playMeasure, playXp } from '../progression/playXp';
import { barPlaysFromEvents } from '../progression/recordBars';
import { BOOK_PAY, type ExchangeRules, type ExchangeState } from './answer';
import { characterEnds } from './moveIds';
import { recordAnswers } from './pairBook';

export interface TurnCharts {
  /** The question and the answer as one chart, as the staff draws them. */
  readonly staff: Chart;
  /** What the visitor plays. */
  readonly question: Chart;
  /** What the student plays, judged. */
  readonly answer: Chart;
  /** The answer's bars in the staff chart (0-based, inclusive). */
  readonly answerBars: { readonly from: number; readonly to: number };
  /** By the answer's note index, the same note in the staff chart; and the question's notes there. */
  readonly answerOnStaff: readonly number[];
  readonly questionOnStaff: readonly number[];
  /** The piece and the answer's bars in it (0-based, inclusive): where its bar plays go in the practice log (ft_1_21.AC29). */
  readonly piece: PieceId;
  readonly answerInPiece: { readonly first: number; readonly last: number };
}

/** What an exchange asks: the bars of a question and of its answer in a piece; a found pair (core_18) is one. */
export interface AskedBars {
  readonly piece: PieceId;
  readonly question: { readonly bars: BarSpan };
  readonly answer: { readonly bars: BarSpan };
}

const noteKey = (n: Chart['notes'][number], offset: number) => `${n.track}|${n.voice}|${n.tick - offset}|${n.midi}`;

/** Map each note of `part` (starting at `offset` ticks into `whole`) onto its index in `whole`. */
export function mapOnto(whole: Chart, part: Chart, offset: number): number[] {
  const index = new Map(whole.notes.map((n, i) => [noteKey(n, offset), i]));
  return part.notes.map((n) => {
    const at = index.get(noteKey(n, 0));
    if (at === undefined) throw new Error(`a note of the part is not on the staff: ${noteKey(n, 0)}`);
    return at;
  });
}

/** One turn of a pair: the visitor plays the question, the student the answer. */
export function turnCharts(whole: Chart, pair: AskedBars, hand?: Hand): TurnCharts {
  const { question, answer, piece } = pair;
  return spanCharts(whole, { piece, span: { from: question.bars.from, to: answer.bars.to }, heard: question.bars, played: answer.bars }, hand);
}

/** The charts of the bars `span` on one staff, of which the visitor plays `heard` and the student `played`. */
export function spanCharts(whole: Chart, turn: { readonly piece: PieceId; readonly span: BarSpan; readonly heard: BarSpan; readonly played: BarSpan }, hand?: Hand): TurnCharts {
  const { piece, span, heard, played } = turn;
  // a piece last learned with one hand is answered with that hand (program-concepts section 8, choice 11): the other hand's
  // tracks become accompaniment, heard in the question, never awaited (Learn's `handChart`)
  const chart = hand !== undefined && handsOf(whole).length === 2 ? handChart(whole, hand) : whole;
  const staff = sliceChart(chart, span.from, span.to);
  const question = sliceChart(chart, heard.from, heard.to);
  const answer = sliceChart(chart, played.from, played.to);
  const answerBars = { from: played.from - span.from, to: played.to - span.from };
  const startOf = (bar: number) => staff.bars[bar - span.from]!.startTick;
  return {
    staff, question, answer, answerBars, answerOnStaff: mapOnto(staff, answer, startOf(played.from)), questionOnStaff: mapOnto(staff, question, startOf(heard.from)),
    piece, answerInPiece: { first: played.from, last: played.to },
  };
}

/**
 * Whether the answer only repeats its question (ft_1_21.AC24): its keys, in order, are the question's first ones, or the whole
 * question and at most a pick-up more (a quarter as many steps), so a player who plays back what was heard presses no wrong key and
 * reads next to nothing. So does a question of some, never all, of the keys of the answer's first chord: played back it presses no
 * wrong key, for that chord stays open.
 */
export function echoesQuestion(turn: Pick<TurnCharts, 'question' | 'answer'>): boolean {
  const keys = (chart: Chart) => buildSteps(chart).map((s) => s.noteIndices.map((i) => chart.notes[i]!.midi).sort((a, b) => a - b));
  const question = keys(turn.question);
  const answer = keys(turn.answer);
  const played = question.flat();
  const partOfFirst = played.length > 0 && played.every((key) => answer[0]?.includes(key)) && answer[0]!.some((key) => !played.includes(key));
  const more = answer.length - question.length;
  const repeated = more > 0 && more <= question.length / 4 ? answer.slice(0, -more) : answer;
  return repeated.every((k, i) => question[i]?.join('+') === k.join('+')) || partOfFirst;
}

/**
 * Whether the exchange may ask `pair` of a student who answers with `hand` (ft_1_21.AC26): the answer leaves that hand
 * something to play. In a piece whose hands take turns, a one-hand answer can be all rests: its judge is done before a key
 * and never completes, so the turn would never end. Nor may the answer only repeat its question (`echoesQuestion`): the
 * student is to read it (AX-0, AX-1).
 */
export function answerable(whole: Chart, pair: AskedBars, hand?: Hand): boolean {
  const turn = turnCharts(whole, pair, hand);
  return buildSteps(turn.answer).length > 0 && !echoesQuestion(turn);
}

/** The answer's bar plays for the practice log (ft_1_21.AC29): a section play of the piece in Wait mode at the written tempo. */
export function answerBarPlays(events: readonly JudgeEvent[], turn: TurnCharts, at: string): BarPlay[] {
  return barPlaysFromEvents(events, turn.answer, { at, pieceId: turn.piece, mode: 'wait', tempoPercent: 100, section: turn.answerInPiece });
}

/**
 * What an answer holds as it was played (ft_1_21.AC28, d356): a base for reading it (`BOOK_PAY`: of a whole song's
 * phrase, whose exchange is played `toEnd`, or of a pair) and its points by the pay ruler
 * (ft_0_10.AC14) at the tempo played, times the steadiness of the beat, as a play of a piece (`playXp`) with every note right;
 * in hundredths. Pure.
 */
export function answerWorth(answer: Chart, events: readonly JudgeEvent[], { toEnd }: Pick<ExchangeRules, 'toEnd'> = {}): number {
  const base = toEnd ? BOOK_PAY.song : BOOK_PAY.base;
  const onsets = events.flatMap((e) => (e.type === 'NoteJudged' && e.verdict === 'correct' ? [{ tick: answer.notes[e.noteIndex]!.tick, ms: e.timeMs }] : []));
  return Math.round(100 * (base + playXp(playMeasure(answer, onsets), 1))) / 100;
}

/**
 * A pair played whole from the phrase book (ft_1_22.AC13): the bar plays of its staff chart, a section play of the piece from
 * the question's first bar to the answer's last, in Wait mode at the written tempo.
 */
export function pairBarPlays(events: readonly JudgeEvent[], turn: TurnCharts, at: string): BarPlay[] {
  const first = turn.answerInPiece.first - turn.answerBars.from;
  return barPlaysFromEvents(events, turn.staff, { at, pieceId: turn.piece, mode: 'wait', tempoPercent: 100, section: { first, last: turn.answerInPiece.last } });
}

/**
 * A finished exchange kept in the world: every pair asked is heard, one answered clean on a later day is mine (ft_1_22.AC12);
 * a won one counts with the character and gives the rung of its ladder (`item`, AC18). A lost or left one takes nothing away
 * (AX-1.1): it is only counted. `heardOn` gives the book's heard day of a pair already in it (a taught piece). A `made` pair
 * was read at sight and is not kept in the book (ft_1_52 rule 2). `glow`: the rung was won with no token lost (ft_1_52 rule 5).
 */
export function exchangeAfter(
  world: WorldState,
  input: { character: CharacterId; state: ExchangeState; item: ItemId | undefined; glow?: boolean; day: DayString; heardOn?: (pair: string) => DayString | undefined; made?: ReadonlySet<string> },
): WorldState {
  const { state } = input;
  // the pairs answered; a question left before its answer ended is not kept (the harder reading, AX-1)
  const answered = state.turns.filter((turn) => !input.made?.has(turn.pair)).map((turn) => {
    const heardOn = input.heardOn?.(turn.pair);
    // the character played its answer, or the end of it, or a key lit for a young player was shown: heard, not answered clean
    const wrong = characterEnds(turn.move) || turn.firstTry < turn.notes ? Math.max(1, turn.wrong) : turn.wrong;
    return { pair: turn.pair, wrong, ...(heardOn ? { heardOn } : {}) };
  });
  let next = recordAnswers(world, answered, input.day);
  if (state.done !== 'won' && state.done !== 'lost') return next;
  next = recordExchange(next, input.character, state.done);
  if (state.done !== 'won' || input.item === undefined) return next;
  next = applyTalkEffects(next, [{ give: input.item }]);
  return input.glow && !next.glowing?.includes(input.item) ? { ...next, glowing: [...(next.glowing ?? []), input.item] } : next;
}
