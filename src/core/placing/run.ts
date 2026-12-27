/**
 * One placing round as it is played (ft_1_74 rules 1 to 4): the tune on the page, what to make ahead so the next one is there
 * at once, a page turned unplayed and turned back, and what the round found. The tunes come from the phrase generator, made
 * elsewhere (`source`: undefined while not made yet). Pure: the screen plays and draws.
 */
import type { Chart } from '../chart';
import type { Ladder } from '../concepts';
import type { JudgeEvent } from '../judge';
import { answersOfTune } from './answers';
import type { PlacingAnswer } from './belief';
import { higherOf, type PlacedRound } from './found';
import { afterTune, nextAsk, pickTune, PLACING_RULES, placedLevels, startPlacing, type PlacingAsk, type PlacingState } from './round';

export const PLACING_RUN = {
  /** Tunes made for a level, to pick the best of. */
  made: 6,
  /** A tune counts at most this much of the round's time (ms), so a page left open does not end it. AX-3 provisional. */
  longestMs: 60_000,
  /** A tune came out well with this share of its keys right at once, and a round had more to find with this share of its tunes. AX-3 provisional. */
  well: { keys: 0.9, tunes: 0.75 },
} as const;

/** What the round asks to be made: tunes for a ladder's level. */
export interface TuneRequest extends PlacingAsk {
  readonly count: number;
  readonly seed: string;
}

interface Before {
  readonly state: PlacingState;
  readonly pace: number | null;
  readonly well: readonly boolean[];
  readonly played: number;
}

export class PlacingRun<T extends { readonly chart: Chart }> {
  private now: Before;
  private turned: Before | null = null;

  constructor(
    private readonly ladders: readonly Ladder[],
    private readonly from: Readonly<Record<string, number>>,
    private readonly seed: string,
    private readonly source: (request: TuneRequest) => readonly T[] | undefined,
  ) {
    this.now = { state: startPlacing(from), pace: null, well: [], played: 0 };
  }

  private request(ask: PlacingAsk, state: PlacingState): TuneRequest {
    return { ...ask, count: PLACING_RUN.made, seed: `${this.seed}:${state.asked.length}` };
  }

  private askAfter(state: PlacingState): PlacingAsk | null {
    return nextAsk(state, this.ladders, (ask) => {
      const made = this.source(this.request(ask, state));
      return made === undefined || pickTune(made, ask, this.ladders) !== null;
    });
  }

  /** The tune to play now, `making` while it is not there yet, null when the round is over. */
  tune(): { ask: PlacingAsk; tune: T } | 'making' | null {
    const { state } = this.now;
    const ask = this.askAfter(state);
    if (!ask) return null;
    const made = this.source(this.request(ask, state));
    return made ? { ask, tune: pickTune(made, ask, this.ladders)! } : 'making';
  }

  /** What to make: the tune asked now, and the next one for a tune that comes out well and for one that does not. */
  requests(): TuneRequest[] {
    const { state } = this.now;
    const ask = this.askAfter(state);
    if (!ask) return [];
    const kind = this.ladders.find((l) => l.id === ask.ladder)?.kind === 'values' ? 'length' : 'step';
    const after = (['right', 'wrong'] as const).map((outcome) => {
      const answer: PlacingAnswer = { kind, asked: [{ ...ask, weight: 1 }], outcome };
      return afterTune(state, ask, [answer, answer, answer], 0, this.ladders);
    });
    return [this.request(ask, state), ...after.flatMap((next) => {
      const then = this.askAfter(next);
      return then ? [this.request(then, next)] : [];
    })];
  }

  /** The tune was played to its end in `ms`. */
  finish(tune: { ask: PlacingAsk; tune: T }, events: readonly JudgeEvent[], ms: number): void {
    this.take(tune, events, ms, []);
    this.turned = null;
  }

  /** The page was turned before the tune's end: what was played counts, and what it asked as not read at once. */
  skip(tune: { ask: PlacingAsk; tune: T }, events: readonly JudgeEvent[], ms: number): void {
    const before = this.now;
    this.take(tune, events, ms, [{ kind: 'step', asked: [{ ...tune.ask, weight: 1 }], outcome: 'slow' }]);
    // a few quick keys before the page is turned are no pace the student keeps: every later tune would count as slow
    this.now = { ...this.now, pace: before.pace };
    this.turned = before;
  }

  private take(tune: { ask: PlacingAsk; tune: T }, events: readonly JudgeEvent[], ms: number, more: readonly PlacingAnswer[]): void {
    const { state, pace, well, played } = this.now;
    const told = answersOfTune(tune.tune.chart, events, this.ladders, pace);
    const answers = [...told.answers, ...more];
    const keys = answers.filter((a) => a.kind === 'step');
    this.now = {
      state: afterTune(state, tune.ask, answers, Math.min(ms, PLACING_RUN.longestMs), this.ladders, told.answers),
      pace: told.pace === null ? pace : Math.min(pace ?? told.pace, told.pace),
      well: [...well, keys.filter((a) => a.outcome === 'quick' || a.outcome === 'right').length >= PLACING_RUN.well.keys * keys.length],
      played: played + (events.length > 0 ? 1 : 0),
    };
  }

  /** Whether the last page turned can be turned back. */
  get canTurnBack(): boolean {
    return this.turned !== null;
  }

  /** The page turned last is on the stand again, as if never turned. */
  turnBack(): void {
    if (this.turned) this.now = this.turned;
    this.turned = null;
  }

  /** A right key was pressed in the tune now: the page before it stays turned. */
  begun(): void {
    this.turned = null;
  }

  /** Tunes played so far, those turned unplayed left out. */
  get played(): number {
    return this.now.played;
  }

  /** What the round found, over or left. */
  result(day: string): PlacedRound {
    const { state, well, played } = this.now;
    const levels = Object.fromEntries(Object.entries(higherOf({}, placedLevels(state))).filter(([id, level]) => level > (this.from[id] ?? 0)));
    const over = this.askAfter(state) === null;
    const timeUp = state.ms >= PLACING_RULES.minutes * 60_000;
    return { day, ms: state.ms, tunes: played, over, more: over && timeUp && well.filter(Boolean).length >= PLACING_RUN.well.tunes * well.length, levels };
  }
}
