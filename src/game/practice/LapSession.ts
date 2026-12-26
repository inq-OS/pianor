import type { TempoRun } from '../../core/autotrain/director';
import { tempoRunChart } from '../../core/autotrain/spots';
import { MS_PER_MINUTE, type Chart } from '../../core/chart';
import { unrollRepeats } from '../../core/chart/repeats';
import type { JudgeEvent } from '../../core/judge';
import type { GrindLap } from '../../core/learn/grind';
import { learnPace, type LearnPace } from '../../core/learn/livePace';
import type { LearnStep } from '../../core/learn/plan';
import type { LearnRewards, LearnRun, RunOutcome } from '../../core/learn/progress';
import { PULSE_RULES, pulseRun, type PulseRun } from '../../core/learn/pulse';
import { LearnRunJudge, type LearnRunVerdict } from '../../core/learn/run';
import { runTempo, type RunTempo } from '../../core/learn/tempo';
import type { PrizeFocus } from '../../core/learn/view';
import { PRIZE } from '../../core/layout/learnPrizes';
import type { PaceSide } from '../../core/layout/beat';
import type { PulseMark } from './PulseSession';

/** What every such run says of itself: a Tempo run's shape, of whichever layer. */
export type LapRun = Omit<TempoRun, 'kind'> & { kind: TempoRun['kind'] | GrindLap['kind'] | 'touch' };

/**
 * A run a director chose, played on the practice screen (ft_1_35, ft_1_67 rule 11): its bars of the piece in Wait mode, with or
 * without the click, measured on the Pulse clock. What the Tempo layer (`AutotrainSession`), the grind of the mistakes
 * (`GrindSession`) and the Touch quest (`TouchSession`) share of what the practice screen reads of a learning layer; what the run was for is theirs.
 */
export abstract class LapSession<Run extends LapRun = LapRun> {
  private judge: LearnRunJudge | null = null;
  protected readonly events: JudgeEvent[] = [];
  protected played: Chart | null = null;
  private measuredAt: { events: number; run: PulseRun } | null = null;
  protected namesWereShown = false;
  /** A key was lit for the student in this run (ft_Y_06), so a lap does not count (ft_1_35 rule 7). Set by the screen. */
  lit = false;
  /** The pace carried over from the runs before this one in the sitting (BPM a quarter), as `PulseSession.carriedBpm`. */
  carriedBpm: number | null = null;
  /** The run's chart as written (a section, the landing note of a lap with it); the screen plays it with repeats unrolled. */
  readonly chart: Chart;
  /** Each played bar's written bar of the piece. */
  protected readonly written: number[];

  protected constructor(readonly piece: Chart, readonly tempoRun: Run) {
    this.chart = tempoRunChart(piece, tempoRun);
    this.written = unrollRepeats(this.chart).writtenBar.map((b) => b + tempoRun.firstBar);
  }

  /** The run's written bars, as a learning run names them; the step is the run's bars for the faint rest of the piece. */
  get run(): LearnRun {
    const { firstBar, lastBar } = this.tempoRun;
    const step: LearnStep = { kind: 'whole', firstUnit: 0, lastUnit: 0, firstBar, lastBar, runs: 1 };
    return { kind: 'step', firstBar, lastBar, step, noteNames: 'allowed' };
  }

  /** The run's tempo, percent of the piece's first tempo mark (rule 3): it overrides the piece's tempo percent while the layer runs. */
  get percent(): number {
    return this.tempoRun.percent;
  }

  /** The click's tempo and the fixed clock's, quarter notes a minute: the run's share of the chart's first tempo mark. */
  get clickBpm(): number {
    return (this.chart.tempoMap[0]!.bpm * this.tempoRun.percent) / 100;
  }

  /** The click only counts the run in: the final pass with the click silent after its count-in (rule 5). */
  get countInOnly(): boolean {
    return this.tempoRun.countIn && !this.tempoRun.click;
  }

  /**
   * The whole piece with the bars outside the run faint (ft_1_32 rule 20); a lap's landing note is awaited in the bar after the
   * run: the run's frame goes round it too (`only`), and the rest of that bar is faint. The judge's notes come first in the same order, so a note's index is the same in both.
   */
  get shown(): { chart: Chart; faint: { from: number; to: number }[]; offset: number; look: 'dim'; only?: { from: number; to: number } } {
    const { firstBar, lastBar } = this.tempoRun;
    const offset = this.piece.bars[firstBar]!.startTick;
    const landingTicks = new Set(this.chart.notes.filter((n) => n.bar > lastBar - firstBar).map((n) => n.tick + offset));
    const inRun = (n: Chart['notes'][number]) => (n.bar >= firstBar && n.bar <= lastBar) || (n.bar === lastBar + 1 && landingTicks.has(n.tick));
    const notes = [...this.piece.notes.filter(inRun), ...this.piece.notes.filter((n) => !inRun(n))];
    const last = this.piece.bars.length - 1;
    const end = landingTicks.size > 0 ? lastBar + 1 : lastBar;
    const faint = [...(firstBar > 0 ? [{ from: 0, to: firstBar - 1 }] : []), ...(end < last ? [{ from: end + 1, to: last }] : [])];
    // the bars outside the run only lightly dimmed, the looped bars framed (the run's mark, ft_1_35 rule 15)
    const only = landingTicks.size > 0 ? { only: { from: offset, to: Math.max(...landingTicks) } } : {};
    return { chart: { ...this.piece, notes }, faint, offset, look: 'dim', ...only };
  }

  /** The staff leaves the prize column's room at the right, as the other layers do (rule 13). */
  get prizeRoom(): number {
    return PRIZE.room;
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

  get halfway(): boolean {
    return false;
  }

  startOver(): Promise<boolean> {
    return Promise.resolve(true);
  }

  /** The pace the clock starts at: the run's tempo (fixed under the click, else locked on from it); null, the first gap sets it. */
  get startBpm(): number | null {
    return this.clickBpm;
  }

  /** The run's keys so far: a wrong key never stops it, the right one is waited for. */
  push(events: readonly JudgeEvent[], played: Chart): LearnRunVerdict {
    this.events.push(...events);
    this.played = played;
    this.judge ??= new LearnRunJudge(undefined, { playOn: true });
    return this.judge.push(events);
  }

  get verdict(): LearnRunVerdict {
    return this.judge?.verdict ?? { state: 'going' };
  }

  /** The run measured so far on the Pulse clock: fixed at the click's tempo under the click, else locked on from it (rule 4). */
  get pulse(): PulseRun | null {
    if (!this.played) return null;
    if (this.measuredAt?.events !== this.events.length) {
      const fixed = this.tempoRun.clock === 'fixed' ? { fixedBpm: this.clickBpm } : {};
      this.measuredAt = { events: this.events.length, run: pulseRun(this.played, this.events, this.startBpm, fixed) };
    }
    return this.measuredAt.run;
  }

  get liveTempo(): RunTempo | null {
    return this.played ? runTempo(this.played, this.events) : null;
  }

  /** The lane's pace: the latest key's place, with the wave at the clock's beat (the click's under the click), as in Pulse. */
  get pace(): LearnPace | null {
    if (!this.played) return null;
    const base = learnPace(this.played, this.events, this.carriedBpm ?? this.startBpm);
    const quarterMs = this.pulse?.quarterMs ?? base.beatMs;
    return { ...base, beatMs: quarterMs, press: base.press ? { ...base.press, mark: null } : null };
  }

  get paceToCarry(): number | null {
    const quarterMs = this.pulse?.quarterMs ?? null;
    return quarterMs !== null && quarterMs > 0 ? Math.round((MS_PER_MINUTE / quarterMs) * 100) / 100 : this.carriedBpm;
  }

  /** Each key judged so far, coloured on the beat lane as Pulse colours it (ft_1_64 rule 12). */
  marks(): { tick: number; mark: PulseMark }[] {
    const run = this.pulse;
    if (!run || !this.tempoRun.timed) return [];
    return run.notes.flatMap((n) => {
      if (n.band === null || n.band === 'pending' || n.deviation === null) return [];
      const inTime = n.band === 'gold' || n.band === 'silver' || n.band === 'bronze';
      const side: PaceSide = inTime ? 'even' : n.deviation < 0 ? 'early' : 'late';
      const far = n.band === 'stop' || Math.abs(n.deviation) > 2 * PULSE_RULES.bandBronze;
      return [{ tick: n.tick, mark: { side, far, arrow: true } }];
    });
  }

  /** How the run counts as a play: not at all with note names shown, else perfect or flawed by its keys (rule 16, d300). */
  outcomeOf(played: Chart, noteNames: boolean): { outcome: RunOutcome; bpm?: number } {
    this.played = played;
    this.measuredAt = null;
    if (noteNames || this.namesWereShown) return { outcome: 'hinted' };
    return { outcome: this.verdict.state === 'flawed' ? 'flawed' : 'perfect' };
  }
}
