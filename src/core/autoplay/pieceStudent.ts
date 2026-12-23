/**
 * A simulated learner at a piece (ft_1_71 rule 8): what it remembers of each written step, how fast it can go, and the runs it
 * plays, written down as the game's own practice record. The stages' journeys (`pieceTrial.ts`, `stageTrial.ts`) ask it for
 * the runs the game asks for. Pure and seeded; time is days, with fractions inside a day.
 */
import { heardMs, sliceChart, type Chart } from '../chart';
import { unrollRepeats } from '../chart/repeats';
import { buildSteps, type JudgeEvent } from '../judge';
import { loopChart } from '../learn/noteLoop';
import { handChart, type LearnStep } from '../learn/plan';
import type { LearnRun } from '../learn/progress';
import { stoppedBarPlay, type LearnRunJudge } from '../learn/run';
import type { BarPlay } from '../progression/practiceLog';
import { barPlaysFromEvents } from '../progression/recordBars';
import { mulberry32 } from '../random';
import { abilityGrade, type AbilityGrade } from './grades';
import type { Habits } from './habits';
import { Learner, numbersOf, type LearnerNumbers, type LearnerTheory } from './learner';
import { playPiece } from './run';

export interface PieceStudentOptions {
  readonly pieceId: string;
  readonly numbers: LearnerNumbers;
  readonly theory: LearnerTheory;
  readonly seed: number;
  /** The share of the piece that comes right at first sight, the middle learner's: low is a piece above their level. */
  readonly firstSight: number;
  /** Per written bar, how much less often it comes right when new (`LearnerOptions.harder`): planted, never read off the game's own difficulty score. */
  readonly harder?: readonly number[];
  /** What the learner does beside learning (rule 13); none comes every day, never tires and never gives up. */
  readonly habits?: Habits;
}

/** The bars of one run as played, repeats played out, and what the learner remembers of them: one item per written step, the same each time round. */
export interface Section {
  readonly chart: Chart;
  readonly items: readonly string[];
  /** The written bar of the piece behind each bar played. */
  readonly written: readonly number[];
  /** The shortest time between two steps at the written tempo (ms): what the learner's pace has to allow for. */
  readonly shortestMs: number;
}

/** The part of a day a quarter of an hour of practice spans, breaks included. */
export const SITTING_DAYS = 0.05;
/** Steps of music in that quarter of an hour. AX-3 provisional. */
export const SITTING_STEPS = 600;
const FIRST_DAY = Date.UTC(2000, 0, 1, 12);
export const isoOf = (day: number) => new Date(FIRST_DAY + day * 86_400_000).toISOString();
export const dayOf = (day: number) => isoOf(Math.floor(day)).slice(0, 10);
export const mean = (values: readonly number[]) => values.reduce((sum, v) => sum + v, 0) / Math.max(1, values.length);

const itemOf = (tick: number) => `step:${tick}`;
/** No learner goes slower than this share of the written tempo, percent. */
const SLOWEST_PERCENT = 20;

export class PieceStudent {
  /** Every bar played, uncut, as the game records it, marked as the auto-player's. */
  readonly log: BarPlay[] = [];
  private readonly learner: Learner;
  private readonly press: () => number;
  private readonly items: readonly string[];
  private readonly sections = new Map<string, Section>();

  constructor(private readonly piece: Chart, readonly options: PieceStudentOptions) {
    const steps = buildSteps(piece);
    this.items = steps.map((s) => itemOf(s.tick));
    const barOfItem = new Map(steps.map((s) => [itemOf(s.tick), s.bar]));
    // the crowd differs about its middle learner as the numbers say; a piece's middle is its own
    const atSight = numbersOf(options.numbers, 'fingers', options.theory).startRight.value - options.firstSight;
    this.learner = new Learner(options.numbers, { theory: options.theory, seed: options.seed, skill: 'fingers', harder: (item) => atSight + (options.harder?.[barOfItem.get(item) ?? -1] ?? 0) });
    this.press = mulberry32(options.seed * 131 + 7);
  }

  seed(): number {
    return Math.floor(this.press() * 2 ** 31);
  }

  /** The bars of a step of a plan, by its hand. */
  sectionOf({ firstBar, lastBar, hand }: Pick<LearnStep, 'firstBar' | 'lastBar' | 'hand'>): Section {
    const key = `${firstBar}-${lastBar}-${hand ?? ''}`;
    const known = this.sections.get(key);
    if (known) return known;
    const { chart, writtenBar } = unrollRepeats(handChart(sliceChart(this.piece, firstBar, lastBar), hand));
    const made = this.sectionPlayed(chart, writtenBar.map((bar) => bar + firstBar));
    this.sections.set(key, made);
    return made;
  }

  /** What a run asks: the bars of its step, or the notes of a missed note's loop (ft_1_32 rule 24). */
  runSection(run: LearnRun): Section {
    if (!run.loop) return this.sectionOf(run.step);
    const chart = loopChart(this.piece, run);
    return this.sectionPlayed(chart, chart.bars.map((_, i) => i + run.firstBar));
  }

  /** A chart as played, with the written bar behind each of its bars. */
  sectionPlayed(chart: Chart, written: readonly number[]): Section {
    const steps = buildSteps(chart);
    const at = steps.map((s) => heardMs(chart, s.tick));
    return {
      chart, written, shortestMs: Math.min(Infinity, ...at.slice(1).map((ms, i) => ms - at[i]!)),
      items: steps.map((s) => itemOf(s.tick - chart.bars[s.bar]!.startTick + this.piece.bars[written[s.bar]!]!.startTick)),
    };
  }

  /** The steps a second the learner keeps up with in these bars, as steady as it is in them on the whole. */
  private comfort(items: readonly string[], at: number): number {
    const { comfortNew, comfortKnown } = this.options.numbers.numbers;
    return comfortNew.value + (comfortKnown.value - comfortNew.value) * mean(items.map((item) => this.learner.steadiness(item, at)));
  }

  /** The player at each step of a section: right, steady and quick as the learner is in it. */
  playerAt(section: Section, at: number): (step: number) => AbilityGrade {
    const comfortStepsPerSecond = this.comfort(section.items, at);
    const { tiredAfter = Infinity, tiredSlips = 0 } = this.options.habits ?? {};
    const tired = ((at % 1) / SITTING_DAYS) * SITTING_STEPS >= tiredAfter ? 1 - tiredSlips : 1;
    return (step) => {
      const player = this.learner.player([section.items[step]!], at);
      return { ...player, rightShare: player.rightShare * tired, comfortStepsPerSecond };
    };
  }

  /** The tempo the learner takes when nothing sets one, percent of the written: what the quickest place allows, never above it. */
  ownPercent(section: Section, at: number): number {
    return Math.max(SLOWEST_PERCENT, Math.min(100, Math.floor((this.comfort(section.items, at) * section.shortestMs) / 10)));
  }

  /** The first `steps` steps of a section were played. */
  practise(section: Section, steps: number, at: number): void {
    this.learner.practise(section.items.slice(0, steps), at);
  }

  /** A run in Wait mode at the learner's own pace, ended where `judge` ends it: played, practised and, `logged`, written down. */
  play(section: Section, bars: { first: number; last: number }, at: number, judge: LearnRunJudge, logged = true): { events: readonly JudgeEvent[]; reached: number; slips: number } {
    const { events } = playPiece(section.chart, abilityGrade(4), {
      seed: this.seed(), mode: 'wait', tempoPercent: this.ownPercent(section, at), playerAt: this.playerAt(section, at),
      endsAt: (judged) => ['stopped', 'rushed'].includes(judge.push(judged).state),
    });
    const wrong = new Set<number>();
    let reached = 0;
    for (const e of events) {
      if (e.type !== 'NoteJudged') continue;
      reached = Math.max(reached, e.stepIndex + 1);
      if (e.verdict === 'wrong') wrong.add(e.stepIndex);
    }
    this.practise(section, reached, at);
    if (!logged) return { events, reached, slips: wrong.size };
    const whole = bars.first === 0 && bars.last === this.piece.bars.length - 1;
    // Wait mode has no tempo of its own: the record says 100, as the screen's does
    const info = { at: isoOf(at), pieceId: this.options.pieceId, mode: 'wait' as const, tempoPercent: 100, section: whole ? null : bars };
    const ended = judge.verdict;
    const cut = ended.state === 'stopped' ? stoppedBarPlay(section.chart, sinceLastBar(events), ended.wrong, info) : null;
    this.log.push(...[...barPlaysFromEvents(events, section.chart, info), ...(cut ? [cut] : [])].map((p) => ({ ...p, bar: section.written[p.bar - bars.first]!, auto: true as const })));
    return { events, reached, slips: wrong.size };
  }

  /** The share of the piece's steps that come right at the first try at `at`. */
  rightOn(at: number): number {
    return mean(this.items.map((item) => this.learner.right(item, at)));
  }

  /** The share that comes right and with no stop to think before it. */
  inTimeOn(at: number): number {
    return mean(this.items.map((item) => this.learner.right(item, at) * (1 - this.learner.player([item], at).hesitateShare)));
  }
}

/** The judge's events since the last finished bar, which `stoppedBarPlay` reads. */
function sinceLastBar(events: readonly JudgeEvent[]): JudgeEvent[] {
  return events.slice(events.map((e) => e.type).lastIndexOf('BarCompleted') + 1);
}
