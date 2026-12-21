import { afterTempoRun, barHardness, nextTempoRun, startTempo, tempoRunEarns, tempoSitDown, tempoStop, type TempoContext, type TempoRun, type TempoStop } from '../../core/autotrain/director';
import { tempoRewards, type TempoRewards } from '../../core/autotrain/prizes';
import type { TempoProgress } from '../../core/autotrain/progress';
import { autotrainRulesFor } from '../../core/autotrain/rules';
import { soreBars, stoppedBarsRead, tempoRunChart, tempoRunOutcomes } from '../../core/autotrain/spots';
import { playedBars, type PlayedBar } from '../../core/autotrain/verdict';
import { MS_PER_MINUTE, type Chart } from '../../core/chart';
import { unrollRepeats } from '../../core/chart/repeats';
import { difficultyOf } from '../../core/difficulty/estimator';
import type { JudgeEvent } from '../../core/judge';
import { learnPace, type LearnPace } from '../../core/learn/livePace';
import type { LearnStep } from '../../core/learn/plan';
import type { LearnProgress, LearnRewards, LearnRun, RunOutcome } from '../../core/learn/progress';
import { PULSE_RULES, pulseRun, type PulseRun } from '../../core/learn/pulse';
import { LearnRunJudge, type LearnRunVerdict } from '../../core/learn/run';
import { afterStageRun } from '../../core/learn/spots';
import { runTempo, type RunTempo } from '../../core/learn/tempo';
import type { PrizeFocus } from '../../core/learn/view';
import { PRIZE } from '../../core/layout/learnPrizes';
import type { TempoFocus } from '../../core/layout/tempoPrizes';
import type { PaceSide } from '../../core/layout/beat';
import { measuredDifficulty } from '../../core/progression/measuredDifficulty';
import type { LearnProfile } from './LearnSession';
import type { PulseMark } from './PulseSession';

/**
 * Learn's Tempo layer on the practice screen (ft_1_35 slices 2 and 3): the director's run played now, as `PulseSession` is for
 * Pulse, with the members the practice screen reads of both. One session is one run (a pass, a fix lap, a walk lap or the final
 * pass): the screen asks `stop` after each batch of keys of a pass, ends a stopped pass with `finishStop` and a run played to
 * its end with `finish`, then starts again for the next run. The director's whole state is saved with the piece's learning
 * progress after every run, so a restart loses nothing. Rules live in `src/core/autotrain/`.
 */
export class AutotrainSession {
  readonly layer = 'tempo' as const;
  private judge: LearnRunJudge | null = null;
  private readonly events: JudgeEvent[] = [];
  private played: Chart | null = null;
  private measuredAt: { events: number; run: PulseRun } | null = null;
  /** Bars of the played chart finished so far: the bar awaited now. */
  private finishedBars = 0;
  /** The director stopped this pass (rules 4, 6, 8), with the bars as they stood. */
  private stopped: { stop: TempoStop; bars: PlayedBar[] } | null = null;
  /** The bars of the run once it ended, by verdict, for the marks under the staff. */
  private ended: PlayedBar[] | null = null;
  private namesWereShown = false;
  private won = false;
  private plateau = false;
  /** The piece's sore bars once the run ended: the bars with a Tempo mistake in the shared record (rule 10). */
  private sore: number[] = [];
  /** The next run is a walk lap one step faster than this one (the ramp's ▲). */
  private ramped = false;
  /** A key was lit for the student in this run (ft_Y_06): a fix lap with one does not count (rule 7). Set by the screen. */
  lit = false;
  /** The pace carried over from the runs before this one in the sitting (BPM a quarter), as `PulseSession.carriedBpm`. */
  carriedBpm: number | null = null;
  /** The run's chart as written (a section, the landing note of a lap with it); the screen plays it with repeats unrolled. */
  readonly chart: Chart;
  /** Each played bar's written bar of the piece. */
  private readonly written: number[];

  private constructor(
    private readonly profile: LearnProfile,
    readonly piece: Chart,
    private readonly ctx: TempoContext,
    private progress: TempoProgress,
    readonly tempoRun: TempoRun,
    private readonly today: string,
  ) {
    this.chart = tempoRunChart(piece, tempoRun);
    this.written = unrollRepeats(this.chart).writtenBar.map((b) => b + tempoRun.firstBar);
  }

  /**
   * The Tempo layer of `piece` for this player on `today` (rule 1: on any piece); null only for a piece with nothing to play.
   * `sitDown` when the layer was just opened from its gate (recall, a won piece's
   * final pass, the step after a plateau, rules 10 and 14); a restart between runs goes on where the progress stands.
   * `lastPercent` is the piece's last tempo percent (core_04), for a first opening with no Pulse or Notes tempo.
   */
  static open(profile: LearnProfile, piece: Chart, today: string, options: { lastPercent: number | null; sitDown: boolean }): AutotrainSession | null {
    if (piece.notes.length === 0) return null;
    const kept = profile.learnProgressOf(piece.id);
    const measured = measuredDifficulty(profile.practiceFor(piece.id), piece.id, difficultyOf(piece));
    const ctx: TempoContext = { piece, rules: autotrainRulesFor(profile.learnSettings), hardness: barHardness(measured) };
    const begun = kept.tempo ?? startTempo(piece, kept, options.lastPercent);
    let progress = options.sitDown || !kept.tempo ? tempoSitDown(ctx, begun, today) : begun;
    // a restart after the session stopped at a plateau (the settings left while the screen waited for a key) sits down as the
    // gate would, one step slower (rule 10): the screen never falls back to plain practice
    let run = nextTempoRun(ctx, progress);
    if (!run) {
      progress = tempoSitDown(ctx, progress, today);
      run = nextTempoRun(ctx, progress);
    }
    return run ? new AutotrainSession(profile, piece, ctx, progress, run, today) : null;
  }

  /**
   * Whether a start of the practice screen sits the layer down (rules 10, 14): only the start the gate opened, never a restart
   * after it (the next run carries `learnNext`; a return from the settings or a toggle carries `tempoOpened`).
   */
  static sitsDown(data: { learnNext?: true; tempoOpened?: true }): boolean {
    return data.learnNext !== true && data.tempoOpened !== true;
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

  /** The pass tempo of the piece now, quarter notes a minute at its first tempo mark (rule 15's ♩ = N). */
  get passBpm(): number {
    return (this.piece.tempoMap[0]!.bpm * Math.min(this.progress.pass, this.progress.target ?? 100)) / 100;
  }

  /** The click only counts the run in: the final pass with the click silent after its count-in (rule 5). */
  get countInOnly(): boolean {
    return this.tempoRun.countIn && !this.tempoRun.click;
  }

  /**
   * The whole piece with the bars outside the run faint (ft_1_32 rule 20); a lap's landing note is awaited in the bar after the
   * run, which stays in full ink. The judge's notes come first in the same order, so a note's index is the same in both.
   */
  get shown(): { chart: Chart; faint: { from: number; to: number }[]; offset: number; look: 'dim' } {
    const { firstBar, lastBar } = this.tempoRun;
    const offset = this.piece.bars[firstBar]!.startTick;
    const landingTicks = new Set(this.chart.notes.filter((n) => n.bar > lastBar - firstBar).map((n) => n.tick + offset));
    const inRun = (n: Chart['notes'][number]) => (n.bar >= firstBar && n.bar <= lastBar) || (n.bar === lastBar + 1 && landingTicks.has(n.tick));
    const notes = [...this.piece.notes.filter(inRun), ...this.piece.notes.filter((n) => !inRun(n))];
    const last = this.piece.bars.length - 1;
    const end = landingTicks.size > 0 ? lastBar + 1 : lastBar;
    const faint = [...(firstBar > 0 ? [{ from: 0, to: firstBar - 1 }] : []), ...(end < last ? [{ from: end + 1, to: last }] : [])];
    // the bars outside the run only lightly dimmed, the looped bars framed (the run's mark, ft_1_35 rule 15)
    return { chart: { ...this.piece, notes }, faint, offset, look: 'dim' };
  }

  /** The staff leaves the prize column's room at the right, as the other layers do (rule 13). */
  get prizeRoom(): number {
    return PRIZE.room;
  }

  /** What the layer has painted on the piece (rule 13): the metronome mark and each written bar's share of the target. */
  tempoRewards(): TempoRewards {
    return tempoRewards(this.piece, this.progress, this.ctx.rules);
  }

  /** What the run on the staff is for, lit in the column: the mark in the final pass, else the run's written bars. */
  get tempoFocus(): TempoFocus {
    const { kind, firstBar, lastBar } = this.tempoRun;
    if (kind === 'final') return { mark: true, bars: [] };
    return { mark: false, bars: Array.from({ length: lastBar - firstBar + 1 }, (_, i) => firstBar + i) };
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

  /** The run just ended was a counted final pass: it won the layer or could raise its medal (rule 13). */
  get counted(): boolean {
    return this.won;
  }

  /** The run just ended was a counted final pass (it won the layer or could raise its medal), or stopped the session at a plateau: the screen goes back. */
  get learned(): boolean {
    return this.won || this.plateau;
  }

  /** The run earns XP as a pass of the piece (rule 16): an unbroken pass or final pass from the first bar to the end. */
  get wholePiece(): boolean {
    return this.stopped === null && tempoRunEarns(this.tempoRun, { complete: true });
  }

  /** The next run is a walk lap at a raised tempo (rule 8), for the ramp's ▲. */
  get rampsUp(): boolean {
    return this.ramped;
  }

  get halfway(): boolean {
    return false;
  }

  startOver(): Promise<boolean> {
    return Promise.resolve(true);
  }

  /** The clock's start: the run's tempo (fixed under the click, else locked on from it). */
  get startBpm(): number {
    return this.clickBpm;
  }

  /**
   * The run's keys so far. In a pass the director may stop it (`stop`): at a wrong key once the right key is played (rule 6),
   * at the end of a rushing bar (rule 4), at the end of the bar where the student clearly struggles (rule 8). A run with note
   * names shown is never stopped and changes nothing.
   */
  push(events: readonly JudgeEvent[], played: Chart): LearnRunVerdict {
    this.events.push(...events);
    this.played = played;
    this.finishedBars += events.filter((e) => e.type === 'BarCompleted').length;
    this.judge ??= new LearnRunJudge(undefined, { playOn: true });
    const verdict = this.judge.push(events);
    const moved = events.some((e) => (e.type === 'NoteJudged' && e.verdict === 'correct') || e.type === 'BarCompleted');
    if (moved && !this.stopped && !this.namesWereShown && this.tempoRun.kind === 'pass') {
      const bars = this.bars(false);
      const stop = tempoStop(this.ctx, this.progress, this.tempoRun, bars);
      if (stop) this.stopped = { stop, bars };
    }
    return verdict;
  }

  /** Where the director stopped this pass; null while it goes on. */
  get stop(): TempoStop | null {
    return this.stopped?.stop ?? null;
  }

  get verdict(): LearnRunVerdict {
    return this.judge?.verdict ?? { state: 'going' };
  }

  /** The run measured so far on the Pulse clock: fixed at the click's tempo under the click, else locked on from it (rule 4). */
  get pulse(): PulseRun | null {
    if (!this.played) return null;
    if (this.measuredAt?.events !== this.events.length) {
      const fixed = this.tempoRun.clock === 'fixed' ? { fixedBpm: this.clickBpm } : {};
      this.measuredAt = { events: this.events.length, run: pulseRun(this.played, this.events, this.clickBpm, fixed) };
    }
    return this.measuredAt.run;
  }

  /** The played bars as the director reads them; `over` once the run has ended. */
  private bars(over: boolean): PlayedBar[] {
    const run = this.pulse;
    if (!run || !this.played) return [];
    return playedBars(this.played, run, this.tempoRun.percent, this.written, this.ctx.rules, over ? null : this.finishedBars);
  }

  get liveTempo(): RunTempo | null {
    return this.played ? runTempo(this.played, this.events) : null;
  }

  /** The lane's pace: the latest key's place, with the wave at the clock's beat (the click's under the click), as in Pulse. */
  get pace(): LearnPace | null {
    if (!this.played) return null;
    const base = learnPace(this.played, this.events, this.carriedBpm ?? this.clickBpm);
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

  /**
   * The bars marked under the staff once the run ended, by the piece's bars: at a plateau the sore bars (rule 10), else the run's
   * bars that were not clean, even and at tempo, a bar with a wrong key apart (`wrongKeyBars`), as Pulse's red bracket.
   */
  get unevenBars(): number[] {
    if (this.plateau) return [...this.sore];
    return [...new Set((this.ended ?? []).filter((b) => b.verdict !== null && b.verdict !== 'clean' && b.verdict !== 'wrong').map((b) => b.bar))];
  }

  get wrongKeyBars(): number[] {
    if (this.plateau) return [];
    return [...new Set((this.ended ?? []).filter((b) => b.verdict === 'wrong').map((b) => b.bar))];
  }

  /** How the run counts as a play: not at all with note names shown, else perfect or flawed by its keys (rule 16, d300). */
  outcomeOf(played: Chart, noteNames: boolean): { outcome: RunOutcome; bpm?: number } {
    this.played = played;
    this.measuredAt = null;
    if (noteNames || this.namesWereShown) return { outcome: 'hinted' };
    return { outcome: this.verdict.state === 'flawed' ? 'flawed' : 'perfect' };
  }

  /** The run played to its end: the director moves on (rules 5 to 10, 13) and the progress is saved. With note names shown, nothing. */
  finish(outcome: RunOutcome): Promise<boolean> {
    if (outcome === 'hinted') return Promise.resolve(true);
    const bars = this.bars(true);
    return this.keep(bars, afterTempoRun(this.ctx, this.progress, this.tempoRun, { bars, complete: true, lit: this.lit }, this.today));
  }

  /** The pass the director stopped (`stop`): into a fix, a walk or the rushed bar asked again, and saved. */
  finishStop(): Promise<boolean> {
    const stopped = this.stopped;
    if (!stopped) return Promise.resolve(true);
    const bars = stopped.bars.slice(0, stopped.stop.at + 1);
    return this.keep(bars, afterTempoRun(this.ctx, this.progress, this.tempoRun, { bars: stopped.bars, complete: false, lit: this.lit }, this.today), stoppedBarsRead(stopped.bars, stopped.stop));
  }

  private keep(bars: PlayedBar[], next: TempoProgress, read: readonly PlayedBar[] = bars): Promise<boolean> {
    this.ended = bars;
    const before = this.progress;
    this.progress = next;
    // a counted final pass wins the layer or raises its medal (rule 13); the screen then goes back, as a won layer does
    this.won = this.tempoRun.kind === 'final' && next.tests?.at(-1)?.counts === true;
    this.plateau = next.state === 'plateau';
    const after = nextTempoRun(this.ctx, next);
    this.ramped = this.tempoRun.kind === 'walk' && after?.kind === 'walk' && after.percent > this.tempoRun.percent;
    const kept = this.profile.learnProgressOf(this.piece.id);
    // the run's mistakes at their spots in the shared record, a step played right clearing its own (rules 10 and 17)
    const { stage, outcomes } = tempoRunOutcomes(this.piece, this.tempoRun, this.pulse, read, before, next);
    const spots = afterStageRun(kept.spots ?? [], stage, outcomes);
    this.sore = soreBars(spots);
    const saved: LearnProgress = { ...kept, tempo: next, spots };
    if (spots.length === 0) delete saved.spots;
    return this.profile.saveLearnProgress(this.piece.id, saved).catch((error: unknown) => {
      console.error('saveLearnProgress failed', error);
      return false;
    });
  }

  /** Where the piece stands in the Tempo layer now (tests and the gate). */
  get kept(): TempoProgress {
    return this.progress;
  }
}
