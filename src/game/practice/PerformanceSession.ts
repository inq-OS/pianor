import type { Chart } from '../../core/chart';
import { unrollRepeats, type PlayChart } from '../../core/chart/repeats';
import type { JudgeEvent, PieceResult } from '../../core/judge';
import type { LearnPace } from '../../core/learn/livePace';
import {
  afterPerformanceRun, goldDays, performancePercent, performanceRewards, performanceRun, runCountsFrom, runMedal, START_PERFORMANCE, type PerformanceProgress, type PerformanceRewards, type PerformanceRun,
} from '../../core/learn/performance';
import type { LearnStep } from '../../core/learn/plan';
import type { LearnRewards, LearnRun, Medal, RunOutcome } from '../../core/learn/progress';
import { LearnRunJudge, type LearnRunVerdict } from '../../core/learn/run';
import { runTempo, type RunTempo } from '../../core/learn/tempo';
import { afterStageRun, performanceOutcomes, withSpots, type Press } from '../../core/learn/spots';
import { settledRun, type JudgedRun, type RunPlayed } from '../../core/learn/steadyOffset';
import type { PrizeFocus } from '../../core/learn/view';
import { PRIZE } from '../../core/layout/learnPrizes';
import type { LearnProfile } from './LearnSession';
import type { PulseMark } from './PulseSession';

/** What a Performance run showed by the staff once it ended (ft_1_67 rule 7), kept until the next run's first key. */
export interface PerformanceShown {
  right: number;
  judged: number;
  recovered: number;
  recoverable: number;
  /** The bars of the piece with a slip: a red bracket under each. */
  bars: number[];
  medal: Medal | null;
}

/**
 * Learn's Performance stage on the practice screen (ft_1_67 slice 2): the whole piece in Tempo mode on the strict clock, one
 * bar counted in and then the click silent, nothing waiting for a wrong key (the screen plays it so; this session keeps the
 * run's events). As `PulseSession` and `AutotrainSession`, it has the members the practice screen reads of a learning layer.
 * After the run the student's own steady offset is taken off it (rule 14), then its numbers and slipped bars stand by the staff, and the run is kept with the piece's learning progress.
 * Rules live in `src/core/learn/performance.ts`.
 */
export class PerformanceSession {
  readonly layer = 'performance' as const;
  private judge: LearnRunJudge | null = null;
  private readonly events: JudgeEvent[] = [];
  private played: Chart | null = null;
  private ended: PerformanceRun | null = null;
  private namesWereShown = false;
  /** The stage's medal before the run just ended, and whether that run won or raised it (rule 8: the barline flies). */
  private medalBefore: Medal | null = null;
  private raised = false;
  /** The piece as played: each played bar's and note's written one (repeats played as written, rule 3). */
  private readonly play: PlayChart;
  private readonly written: number[];
  /** The run's keys on the played chart's own clock, given by the screen before the run ends: a slip's cause (rule 9). */
  presses: Press[] = [];
  /** The run's keys to judge it again by once it is over (rule 14), given with `presses`. */
  keys: Pick<RunPlayed, 'keys' | 'plan'> = { keys: [] };
  /** The run just ended as judged again without the student's steady offset; null when it stands as judged live. */
  settled: JudgedRun | null = null;
  /** The run's tempo, percent of the piece's first tempo mark (rule 2), fixed when the stage opens. */
  readonly percent: number;
  carriedBpm: number | null = null;

  private constructor(
    private readonly profile: LearnProfile,
    readonly piece: Chart,
    private progress: PerformanceProgress,
    private readonly today: string,
  ) {
    this.play = unrollRepeats(piece);
    this.written = this.play.writtenBar;
    this.percent = performancePercent(piece, profile.learnProgressOf(piece.id)).percent;
  }

  /** The Performance stage of `piece` for this player (rule 1: on any piece); null for a piece with nothing to play. */
  static open(profile: LearnProfile, piece: Chart, today: string): PerformanceSession | null {
    if (piece.notes.length === 0) return null;
    return new PerformanceSession(profile, piece, profile.learnProgressOf(piece.id).performance ?? START_PERFORMANCE, today);
  }

  /** The whole piece (rule 3). */
  get chart(): Chart {
    return this.piece;
  }

  get run(): LearnRun {
    const lastBar = this.piece.bars.length - 1;
    const step: LearnStep = { kind: 'whole', firstUnit: 0, lastUnit: 0, firstBar: 0, lastBar, runs: 1 };
    return { kind: 'step', firstBar: 0, lastBar, step, noteNames: 'allowed' };
  }

  get shown(): { chart: Chart; faint: { from: number; to: number }[]; offset: number } {
    return { chart: this.piece, faint: [], offset: 0 };
  }

  /** The staff leaves the prize column's room at the right, as the other stages do, for the final barline (rule 8). */
  get prizeRoom(): number {
    return PRIZE.room;
  }

  /** What Performance has painted on the piece (rule 8): its final double barline in the stage's medal. */
  performanceRewards(): PerformanceRewards {
    return performanceRewards(this.progress);
  }

  /** The clean runs of different days that win gold, for their ticks in the column (rule 8). */
  get days(): ReturnType<typeof goldDays> {
    return goldDays(this.progress, this.today);
  }

  /** The stage's medal the run just ended won or raised from (null: none before), for the barline's flight into the book. */
  get barlineBefore(): Medal | null {
    return this.medalBefore;
  }

  rewards(): LearnRewards {
    return { chunks: [], piece: null };
  }

  prizeFocus(): PrizeFocus {
    return { chunk: 0, bars: [], chunks: [], clef: false };
  }

  get restingTracks(): string[] {
    return [];
  }

  get namesHidden(): boolean {
    return false;
  }

  namesShown(): void {
    this.namesWereShown = true;
  }

  /**
   * A run that won or raised the stage's medal sends the screen on to the book, where the final barline drops onto the piece's
   * card (rule 8); any other run is followed by the next (any number of runs a day, rule 6).
   */
  get learned(): boolean {
    return this.raised;
  }

  /** Every run is a pass of the whole piece. */
  get wholePiece(): boolean {
    return true;
  }

  get halfway(): boolean {
    return false;
  }

  startOver(): Promise<boolean> {
    return Promise.resolve(true);
  }

  /** The run's tempo, quarter notes a minute at the piece's first tempo mark. */
  get startBpm(): number {
    return (this.piece.tempoMap[0]!.bpm * this.percent) / 100;
  }

  /** The tempo shown with the medal (rule 2): only when it is below the written tempo. */
  get shownBpm(): number | null {
    return this.percent < 100 ? Math.round(this.startBpm) : null;
  }

  /** The lowest medal a run must reach to count (rule 5): the teacher's choice over the student's own. */
  get counting(): { medal: Medal; byTeacher: boolean } {
    return runCountsFrom(this.profile.learnSettings);
  }

  /** The run's keys so far: a wrong key never stops the run (rule 3). */
  push(events: readonly JudgeEvent[], played: Chart): LearnRunVerdict {
    this.events.push(...events);
    this.played = played;
    this.judge ??= new LearnRunJudge(undefined, { playOn: true });
    return this.judge.push(events);
  }

  get verdict(): LearnRunVerdict {
    return this.judge?.verdict ?? { state: 'going' };
  }

  /** The run so far, step by step (rule 4); null before its first event. */
  get performance(): PerformanceRun | null {
    return this.played ? performanceRun(this.played, this.events) : null;
  }

  get liveTempo(): RunTempo | null {
    return this.played ? runTempo(this.played, this.events) : null;
  }

  /** No beat lane in a Performance run: the clock keeps the beat and the click is silent. */
  get pace(): LearnPace | null {
    return null;
  }

  get paceToCarry(): number | null {
    return this.carriedBpm;
  }

  marks(): { tick: number; mark: PulseMark }[] {
    return [];
  }

  /** The written bars with a slip in the run just ended (rule 7): a red bracket under each. */
  get unevenBars(): number[] {
    return this.ended ? this.writtenBars(this.ended.slipBars) : [];
  }

  get wrongKeyBars(): number[] {
    return [];
  }

  /** The run's numbers once it ended (rule 7), for the strip and the next run's start; null before. */
  get shownNumbers(): PerformanceShown | null {
    const run = this.ended;
    if (!run) return null;
    return { right: run.right, judged: run.judged, recovered: run.recovered, recoverable: run.recoverable, bars: this.unevenBars, medal: runMedal(run, this.counting.medal) };
  }

  /** How the run counts as a play: not with note names shown, else perfect or flawed by its keys (a pass of the piece, d300). */
  outcomeOf(played: Chart, noteNames: boolean): { outcome: RunOutcome; bpm?: number } {
    this.played = played;
    const live = this.performance;
    const hinted = noteNames || this.namesWereShown;
    // a run with note names shown counts for nothing, so it stands as it was judged
    this.settled = hinted || !live ? null : settledRun({ chart: played, percent: this.percent, ...this.keys }, live, this.presses);
    this.ended = this.settled?.run ?? live;
    if (hinted) return { outcome: 'hinted' };
    return { outcome: this.ended && this.ended.slips === 0 ? 'perfect' : 'flawed' };
  }

  /** The result of the run just ended, a pass of the piece (rule 14): that of the run as judged again, else `live`; the hints shown are the live run's. */
  resultOf(live: PieceResult): PieceResult {
    const done = this.settled?.events.find((e) => e.type === 'PieceCompleted');
    return done ? { ...done.result, hints: live.hints } : live;
  }

  /** The run ended: kept with the piece's learning progress (rule 12), and saved. A run with note names shown changes nothing. */
  finish(outcome: RunOutcome): Promise<boolean> {
    const run = this.ended;
    if (!run || outcome === 'hinted') {
      this.ended = null;
      return Promise.resolve(true);
    }
    const kept = { ...run, slipBars: this.writtenBars(run.slipBars) };
    this.medalBefore = this.progress.medal ?? null;
    this.progress = afterPerformanceRun(this.progress, kept, { countsFrom: this.counting.medal, percent: this.percent, today: this.today });
    this.raised = (this.progress.medal ?? null) !== this.medalBefore;
    const learning = this.profile.learnProgressOf(this.piece.id);
    // each slip counted at its spot under the stage of its cause, each spot played right cleared (rule 9)
    const spots = afterStageRun(learning.spots ?? [], 'performance', performanceOutcomes(this.piece, this.play, this.settled?.events ?? this.events, this.percent, this.settled?.presses ?? this.presses));
    return this.profile.saveLearnProgress(this.piece.id, withSpots({ ...learning, performance: this.progress }, spots)).catch((error: unknown) => {
      console.error('saveLearnProgress failed', error);
      return false;
    });
  }

  /** Where the piece stands in Performance now (tests and the gate). */
  get kept(): PerformanceProgress {
    return this.progress;
  }

  /** Played bars as the piece's written bars, each once, in order. */
  private writtenBars(bars: readonly number[]): number[] {
    return [...new Set(bars.map((b) => this.written[b] ?? b))].sort((a, b) => a - b);
  }
}
