/**
 * The exchange of question and answer (ft_1_21.AC23, program-concepts sections 3 and 5): a visitor plays a question phrase,
 * the student reads and plays the answer, and a token goes to one of them by the answer's wrong keys. The answer is always
 * played to its end (AX-1: a wrong key cracks a token, never ends a phrase). Pure; the screen counts the keys with Learn's
 * judge and hands each finished answer in here.
 */
import { againToday } from '../progression/trainerReward';
import type { Move } from './moveIds';

/** The exchange's numbers (program-concepts section 8, choice 2). */
export interface ExchangeRules {
  /** First to this many tokens wins. */
  tokensToWin: number;
  /** The answer's wrong key that sends the token to the visitor. */
  wrongToLose: number;
  /** At least this share of the questions come from the piece in hand (the week's piece). */
  weekShare: number;
  /** A visitor offers the exchange from this many askable pairs. */
  minPairs: number;
  /** The characters make their own moves after a clean answer (1) or never (0) (ft_1_21.AC37). */
  moves: number;
  /** Every question is asked, whoever is ahead, and more tokens than the visitor win (a character's whole song, `songRules`). */
  toEnd?: boolean;
}

/**
 * The numbers in force: tunables on the System config page (ft_1_63, the exchange group), so they can be tried at the home
 * trial with no build; read at call time, never copied. `AX-3 provisional:` all four (d362 set `minPairs`).
 */
export const EXCHANGE_RULES: ExchangeRules = { tokensToWin: 3, wrongToLose: 2, weekShare: 0.5, minPairs: 3, moves: 1 };

export type Token = 'whole' | 'cracked';

export interface ExchangeTurn {
  readonly pair: string;
  readonly wrong: number;
  /** Notes right at the first key. */
  readonly firstTry: number;
  readonly notes: number;
  readonly token: 'student' | 'visitor';
  readonly cracked: boolean;
  /** Keys pressed while the visitor played this question (ft_1_21.AC36); absent in older records. */
  readonly outOfTurn?: number;
  /** Wrong keys that played the question's key at the awaited place (an echo, ft_1_21.AC36); absent in older records. */
  readonly echoes?: number;
  /** What the answer holds as it was played, every note right (`answerWorth`): a pair of the book pays by it; absent in older records. */
  readonly worth?: number;
  /** A question made for the student (ft_1_52 rule 2), by the ladder and level it was made at (core_22 rule 22); absent for a pair of the book. */
  readonly made?: MadeAt;
  /** The character's move the question was asked with (ft_1_21.AC37); absent when asked plainly and in older records. */
  readonly move?: Move;
}

/** What a made question was made for: a level of a concept ladder. */
export interface MadeAt {
  readonly ladder: string;
  readonly level: number;
  /** How far on the level lies where its ladder is one branch of several (`readingPlace`): what it pays by; absent for any other ladder. */
  readonly place?: number | undefined;
  /** The voice of the character it was drawn in, and how strongly it was mixed in (ft_1_70); absent for a plain draw and in older records. */
  readonly voice?: string | undefined;
  readonly voiceShare?: number | undefined;
}

export interface ExchangeState {
  readonly visitor: string;
  readonly seed: string;
  /** The pairs to ask, in order; the turn number indexes it. */
  readonly questions: readonly string[];
  readonly turns: readonly ExchangeTurn[];
  readonly student: number;
  readonly visitorTokens: number;
  readonly done?: 'won' | 'lost' | 'left';
}

export interface ExchangeRecord {
  /** ISO time the exchange ended. */
  readonly at: string;
  readonly visitor: string;
  /** Left: Esc or Back before the end (ft_1_21.AC36). */
  readonly outcome: 'won' | 'lost' | 'left';
  readonly turns: readonly ExchangeTurn[];
  readonly xp: number;
}

/** The most turns an exchange can take: first to `tokensToWin` is decided by then. */
export const maxTurns = (rules: ExchangeRules): number => rules.tokensToWin * 2 - 1;

/** An exchange about to ask its first question. The questions are distinct and enough for every turn (the picker's job). */
export function startExchange(input: { visitor: string; seed: string; questions: readonly string[] }, rules: ExchangeRules): ExchangeState {
  // a pair comes back at most once, never twice in a row (d362)
  const asked = new Map<string, number>();
  input.questions.forEach((q, i) => {
    asked.set(q, (asked.get(q) ?? 0) + 1);
    if (asked.get(q)! > 2 || input.questions[i - 1] === q) throw new Error('an exchange asks a pair at most twice, never twice in a row');
  });
  if (!rules.toEnd && input.questions.length < maxTurns(rules)) throw new Error(`an exchange needs ${maxTurns(rules)} questions`);
  return { visitor: input.visitor, seed: input.seed, questions: [...input.questions], turns: [], student: 0, visitorTokens: 0 };
}

/** The pair the current turn asks, or null once the exchange is over. */
export const currentQuestion = (state: ExchangeState): string | null => (state.done ? null : state.questions[state.turns.length] ?? null);

/** The token by the cursor while the answer is played, after `wrong` wrong keys. */
export function tokenNow(wrong: number, rules: ExchangeRules): Token | 'visitor' {
  if (wrong >= rules.wrongToLose) return 'visitor';
  return wrong === 0 ? 'whole' : 'cracked';
}

/** How an exchange of `turns` questions played to its end stands: over only after the last one; as many tokens each is not won. */
const atLast = (student: number, visitor: number, turns: number): 'won' | 'lost' | undefined => (student + visitor < turns ? undefined : student > visitor ? 'won' : 'lost');

/** The current turn's answer, played to its end: the token goes, and the exchange ends at `tokensToWin`. */
export function answer(state: ExchangeState, played: { wrong: number; firstTry: number; notes: number; worth?: number; outOfTurn?: number; echoes?: number; move?: Move | undefined }, rules: ExchangeRules): ExchangeState {
  const pair = currentQuestion(state);
  if (pair === null) throw new Error('the exchange is over');
  const toVisitor = played.wrong >= rules.wrongToLose;
  const { outOfTurn, echoes, move, ...counts } = played;
  const turn: ExchangeTurn = {
    pair, ...counts, token: toVisitor ? 'visitor' : 'student', cracked: played.wrong > 0,
    ...(outOfTurn ? { outOfTurn } : {}), ...(echoes ? { echoes } : {}), ...(move ? { move } : {}),
  };
  const student = state.student + (toVisitor ? 0 : 1);
  const visitorTokens = state.visitorTokens + (toVisitor ? 1 : 0);
  const done = rules.toEnd ? atLast(student, visitorTokens, state.questions.length)
    : student >= rules.tokensToWin ? 'won' : visitorTokens >= rules.tokensToWin ? 'lost' : undefined;
  return { ...state, turns: [...state.turns, turn], student, visitorTokens, ...(done ? { done } : {}) };
}

/** Esc or Back: what was played stays played. */
export const leave = (state: ExchangeState): ExchangeState => (state.done ? state : { ...state, done: 'left' });

/**
 * What a made question pays (ft_1_21.AC28, d356: paid for what was hard, never for how many notes): this much and one more for
 * each level of its ladder, all of it for an answer right at the first keys. AX-3 provisional: with 2 an exchange's made
 * questions pay on average over a ladder about what their notes paid at 1 XP each.
 */
export const MADE_PAY = { base: 2, perLevel: 1 } as const;

/** The XP of a made question of `level` with `share` (0 to 1) of its answer's notes right first try; a fraction, rounded once an exchange. */
export const madeXp = (level: number, share: number): number => (MADE_PAY.base + MADE_PAY.perLevel * level) * Math.min(1, Math.max(0, share));

/**
 * What an answer from the book holds for reading it, before its points by the pay ruler (`answerWorth`; ft_1_21.AC28, d356).
 * AX-3 provisional: with `base` an exchange about a first book's pieces pays about what its notes paid at 1 XP each, though the
 * ruler gives their short even answers only 1 to 3 points; with `song`, for each of the many short phrases of a character's
 * whole song (`songRules`), so does the song.
 */
export const BOOK_PAY = { base: 5, song: 2 } as const;

/** The XP of an answer from the book that holds `worth` with `share` (0 to 1) of its notes right first try; a fraction, rounded once an exchange. */
export const bookXp = (worth: number, share: number): number => Math.max(0, worth) * Math.min(1, Math.max(0, share));

/** The exchanges of a day in which a question was answered with a note right, by question (`answersToday`). */
export type AnsweredToday = ReadonlyMap<string, number>;

/**
 * In how many of the exchanges kept on `day` each question was answered with at least one note right (ft_1_21.AC28): an
 * exchange started again the same day asks the same questions, so the pay needs it. A question asked twice in one exchange (a
 * book with few pairs) counts once, so a lost exchange is tried again for full pay whatever the book. `dayOf` is the player's
 * day of a time.
 */
export function answersToday(exchanges: readonly { readonly at: string; readonly turns: readonly Pick<ExchangeTurn, 'pair' | 'firstTry'>[] }[] | undefined, day: string, dayOf: (iso: string) => string): AnsweredToday {
  const answered = new Map<string, number>();
  for (const { at, turns } of exchanges ?? []) {
    if (dayOf(at) !== day) continue;
    for (const pair of new Set(turns.filter((t) => t.firstTry > 0).map((t) => t.pair))) answered.set(pair, (answered.get(pair) ?? 0) + 1);
  }
  return answered;
}

/** What the pay reads of a turn, as played or as saved. */
export type PaidTurn = Pick<ExchangeTurn, 'pair' | 'firstTry' | 'notes'> & { readonly worth?: number | undefined; readonly made?: MadeAt | undefined };

/**
 * What the turns pay, win, lose or left: a pair of the book by how hard its answer was as played (`bookXp`), a made one by its level (`madeXp`);
 * a question answered in two exchanges `today` pays half from then on, each time half the time before (`againToday`); a note
 * right pays at least 1.
 */
export function exchangeXp({ turns }: { readonly turns: readonly PaidTurn[] }, today: AnsweredToday = new Map()): number {
  let xp = 0;
  for (const { pair, made, worth, firstTry, notes } of turns) {
    if (firstTry > 0) xp += (made ? madeXp(made.place ?? made.level, firstTry / notes) : bookXp(worth ?? 0, firstTry / notes)) * againToday(today.get(pair) ?? 0);
  }
  return xp > 0 ? Math.max(1, Math.round(xp)) : 0;
}

/**
 * The profile's record of a finished exchange, a left one too (the trial reads it, ft_1_21.AC36); null while it runs. `made`
 * says which pairs were made, and for what level. Its XP is a first exchange's of the day; the profile prices one played again
 * (`addExchangeRecord`).
 */
export function exchangeRecord(state: ExchangeState, at: string, made: ReadonlyMap<string, MadeAt> = new Map()): ExchangeRecord | null {
  if (state.done === undefined) return null;
  const turns = state.turns.map((turn) => ({ ...turn, ...(made.has(turn.pair) ? { made: made.get(turn.pair)! } : {}) }));
  return { at, visitor: state.visitor, outcome: state.done, turns, xp: exchangeXp({ turns }) };
}

/** An answer's count from the judge's events (Learn's Wait judge): wrong keys, notes right at the first key, notes. */
export function countAnswer(events: readonly { type: string; verdict?: string; firstTry?: boolean }[]): { wrong: number; firstTry: number; notes: number } {
  const judged = events.filter((e) => e.type === 'NoteJudged');
  const right = judged.filter((e) => e.verdict === 'correct');
  return { wrong: judged.length - right.length, firstTry: right.filter((e) => e.firstTry).length, notes: right.length };
}
