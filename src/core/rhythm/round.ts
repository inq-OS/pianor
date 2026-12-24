/**
 * A round of the rhythm trainer (ft_1_78 rules 1, 2, 8 and 10): two bars to hear and tap back, two to read and tap, two to play
 * with their notes, each a bar or some in a row (`phrase.ts`), and at its end each that did not count, once more. Pure; the same seed, level and hand give the same round.
 */
import type { Chart } from '../chart';
import type { ExerciseAnswer } from '../progression/exercisePay.ts';
import { EXERCISE_PAY } from '../progression/exercisePay.ts';
import type { Round } from '../progression/roundLog.ts';
import { Random } from '../random';
import type { ItemAnswer, NoteAnswer } from '../trainer/noteBook';
import { barsIn, levelBefore, type RhythmBar } from './bars.ts';
import { askBoth, partnerOf, runOf, type BarRun } from './hands.ts';
import type { RhythmMeter } from './meters.ts';
import { pieceHands, pieceQuestions } from './piece.ts';
import { drawnMeter, lengthsOf, phraseOf } from './phrase.ts';
import { handsWays, RHYTHM_TRAINER, roundStep, type HandsWay, type RhythmBars, type RhythmHands } from './progress.ts';
import { askBar, atTempo, RHYTHM_STEPS, type BarHand, type RhythmQuestion } from './question.ts';

/** Bars of each step in a round. */
const EACH = 2;
export const ROUND_BARS = EACH * RHYTHM_STEPS.length;
const PHRASE_TRIES = 20;

export interface RhythmAsk {
  readonly level: number;
  readonly hands: RhythmHands;
  readonly bpm: number;
  readonly seed: string;
  /** The piece in hand, for a round of its own rhythms (rule 14); the level and the meter then tell nothing. */
  readonly piece?: Chart | undefined;
  /** How many bars a rhythm has, and the meter, as the student chose; left out: by the level. */
  readonly bars?: RhythmBars | undefined;
  readonly meter?: RhythmMeter | undefined;
  /** With both hands: how they go together in the first rhythm of a step and in the second (rule 13); left out: as at the start. */
  readonly ways?: readonly [HandsWay, HandsWay];
  /** The five-finger places the student reads, for each hand (`placesFor`). */
  readonly places: Readonly<Record<BarHand, readonly (readonly number[])[]>>;
}

/** `count` bars drawn by their weight, none twice. */
function draw(from: readonly RhythmBar[], count: number, random: Random): RhythmBar[] {
  const left = [...from], out: RhythmBar[] = [];
  while (out.length < count && left.length > 0) {
    const bar = random.weighted(left.map((b) => [b, b.weight] as const));
    out.push(bar);
    left.splice(left.indexOf(bar), 1);
  }
  return out;
}

/**
 * The six rhythms of a round, in their order, all in one meter; the second of a step's two is the longer one. Every one holds a value new at the level, or at one just below it no round asks alone,
 * where there are bars enough; where there are not, `read` gets them first, bars of the levels below fill in, and a played bar may
 * take a tapped one's rhythm, its notes new.
 */
export function roundBars(all: readonly RhythmBar[], ask: RhythmAsk): RhythmQuestion[] {
  const random = new Random(`rhythm#${ask.seed}#${ask.level}`), taps = 2 * EACH, since = levelBefore(all, ask.level);
  const bars = barsIn(all, drawnMeter(all, ask.level, ask.meter, random)).filter((b) => b.level <= ask.level), long = lengthsOf(ask.level, bars[0]!.meter, ask.bars);
  const own = draw(bars.filter((b) => b.level > since), ROUND_BARS, random);
  const lower = [...new Set(bars.filter((b) => b.level <= since).map((b) => b.level))].sort((a, b) => b - a);
  const fill = lower.flatMap((level) => (own.length >= taps ? [] : draw(bars.filter((b) => b.level === level), taps, random)));
  const tapped = [...own, ...fill].slice(0, taps);
  const rest = own.slice(taps), again = draw(own.slice(0, taps), EACH, random);
  const played = [...rest, ...again, ...draw(tapped.filter((b) => !again.includes(b)), EACH, random)].slice(0, EACH);
  const read = tapped.slice(0, EACH), heard = tapped.slice(EACH);
  const both = ask.hands === 'both', ways = ask.ways ?? handsWays({});
  const first: BarHand = ask.hands === 'turns' || ask.hands === 'both' ? random.pick(['RH', 'LH'] as const) : ask.hands;
  const other: BarHand = first === 'RH' ? 'LH' : 'RH';
  const asked = new Set<string>();
  /** The rhythm around `bar`: another than those asked before, where its meter has so many. */
  const longer = (bar: RhythmBar, count: RhythmBars): RhythmBar => {
    let phrase = phraseOf(bar, count, bars, random);
    for (let tries = 0; asked.has(phrase.id) && tries < PHRASE_TRIES; tries++) phrase = phraseOf(bar, count, bars, random);
    asked.add(phrase.id);
    return phrase;
  };
  return [heard, read, played].flatMap((two, s) => two.map((bar, i) => {
    const hand = (both || ask.hands === 'turns') && i % 2 === 1 ? other : first;
    if (both) {
      const lead = longer(bar, long[i]!);
      return askBoth(RHYTHM_STEPS[s]!, lead, partnerOf(lead, ways[i]!, bars, random), hand, ask.bpm, ask.places, random);
    }
    return askBar(RHYTHM_STEPS[s]!, longer(bar, long[i]!), hand, ask.bpm, random.pick(ask.places[hand]), random);
  }));
}

/** A bar's box over the screen: to come, being asked, right at the first try, missed and coming back, right on its return, missed again. */
export type RhythmBox = 'open' | 'now' | 'right' | 'back' | 'returned' | 'lost';

interface Result {
  readonly first: boolean;
  again?: boolean;
}

export class RhythmRound {
  readonly questions: readonly RhythmQuestion[];
  private readonly results: (Result | null)[];
  /** The bars still to ask, by their place in the round; a bar that comes back stands at the end. */
  private queue: number[];
  private runNow: BarRun;
  private readonly heardAnswers: ItemAnswer[] = [];
  private readonly readNotes: NoteAnswer[] = [];
  private readonly told: string[] = [];
  private readonly sums = { of: 0, right: 0, wrong: 0 };

  constructor(bars: readonly RhythmBar[], readonly ask: RhythmAsk) {
    this.questions = ask.piece ? pieceQuestions(ask.piece, ask, new Random(`rhythm-piece#${ask.seed}#${ask.piece.id}`)) : roundBars(bars, ask);
    if (this.questions.length === 0) throw new Error(`no rhythms to ask in ${ask.piece?.id ?? `level ${ask.level}`}`);
    this.results = this.questions.map(() => null);
    this.queue = this.questions.map((_, i) => i);
    this.runNow = runOf(this.questions[0]!);
  }

  get run(): BarRun {
    return this.runNow;
  }

  /** Every bar was asked, and those that came back too. */
  get over(): boolean {
    return this.queue.length === 0;
  }

  /** The bar on screen has come back. */
  get returned(): boolean {
    return this.queue.length > 0 && this.results[this.queue[0]!] !== null;
  }

  /** The bar being asked, by its place in the round; null once the round is over. */
  get at(): number | null {
    return this.queue[0] ?? null;
  }

  /**
   * The bar on screen is over: keep what it told. Only the first tries of `read` and `play` are answers (rule 9): a bar heard can
   * be tapped by ear, one that comes back was just practised, and a piece's own is half known by heart.
   */
  keep(): void {
    const at = this.queue.shift();
    if (at === undefined) return;
    const run = this.runNow, before = this.results[at], counts = run.counts;
    this.told.push(run.told());
    if (before) before.again = counts;
    else {
      this.results[at] = { first: counts };
      if (!counts) this.queue.push(at);
      if (run.question.step !== 'hear' && !this.ask.piece) this.heardAnswers.push(...run.answers());
      this.readNotes.push(...run.notesRead());
      const { of, right, wrong } = run.tally();
      this.sums.of += of;
      this.sums.right += right;
      this.sums.wrong += wrong;
    }
  }

  /** The next bar on the screen, at `bpm`; also the same one afresh. */
  next(bpm: number): void {
    const at = this.queue[0];
    if (at !== undefined) this.runNow = runOf(atTempo(this.questions[at]!, bpm));
  }

  boxes(): RhythmBox[] {
    return this.results.map((result, i) => {
      if (i === this.queue[0]) return 'now';
      if (!result) return 'open';
      if (result.first) return 'right';
      return result.again === undefined ? 'back' : result.again ? 'returned' : 'lost';
    });
  }

  private get firstTries(): number {
    return this.results.filter((r) => r?.first).length;
  }

  /** No bar was missed. */
  get clean(): boolean {
    return this.over && this.firstTries === this.results.length;
  }

  /** The round counts for its pay: every bar right in the end, and few of them on their return. */
  get counted(): boolean {
    return this.over && this.results.every((r) => r && (r.first || r.again)) && this.results.length - this.firstTries <= RHYTHM_TRAINER.mayReturn;
  }

  /** The answers of the bars so far to the student's level (rule 9), taken out, each kept once. */
  takeAnswers(): ItemAnswer[] {
    return this.heardAnswers.splice(0);
  }

  /** The notes read in `play` so far, at the first try, of both hands and of a piece too; taken out, each kept once. */
  takeNotes(): NoteAnswer[] {
    return this.readNotes.splice(0);
  }

  /**
   * The round as an answer to its level, the item that pays (rule 10, ft_0_10.AC17): a bar right at the first try is worth a whole
   * one, one right on its return a half, and a round with none right still half a bar.
   */
  payAnswer(again: boolean): ExerciseAnswer {
    const worth = this.results.reduce((sum, r) => sum + (r?.first ? 1 : r?.again ? 0.5 : 0), 0);
    return { how: this.counted ? 'right' : 'missed', full: EXERCISE_PAY.step, share: Math.max(0.5, worth) / this.results.length, counts: again && this.clean ? EXERCISE_PAY.run.length - 1 : 1 };
  }

  /** The round for the round log (core_24 rule 6). */
  logged(): Pick<Round, 'kind' | 'step' | 'piece' | 'asked' | 'of' | 'right' | 'wrong' | 'counted'> {
    return { kind: 'rhythm', step: roundStep(this.ask), ...(this.ask.piece ? { piece: this.ask.piece.id } : {}), asked: this.told.join('; '), ...this.sums, counted: this.counted };
  }

  /** Something was played in it, so one left is kept as left. */
  get begun(): boolean {
    return this.told.length > 0;
  }
}

/** What a round is paid and recorded by; both hands at once are an exercise of their own, where a piece has both. */
export const rhythmItem = (ask: Pick<RhythmAsk, 'level' | 'hands' | 'piece'>): string => `rhythm:${roundStep(ask)}${(ask.piece ? pieceHands(ask.piece, ask.hands) : ask.hands) === 'both' ? ':both' : ''}`;
