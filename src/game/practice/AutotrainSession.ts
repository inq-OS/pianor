import { afterTempoRun, barHardness, fixLapsAfter, nextTempoRun, startTempo, tempoRunEarns, tempoSitDown, tempoStop, type TempoContext, type TempoRun, type TempoStop } from '../../core/autotrain/director';
import { tempoRewards, type TempoRewards } from '../../core/autotrain/prizes';
import type { TempoProgress } from '../../core/autotrain/progress';
import { autotrainRulesFor } from '../../core/autotrain/rules';
import { soreBars, stoppedBarsRead, tempoRunOutcomes } from '../../core/autotrain/spots';
import { playedBars, type PlayedBar } from '../../core/autotrain/verdict';
import type { Chart } from '../../core/chart';
import { difficultyOf } from '../../core/difficulty/estimator';
import type { JudgeEvent } from '../../core/judge';
import type { LearnProgress, RunOutcome } from '../../core/learn/progress';
import type { LearnRunVerdict } from '../../core/learn/run';
import { afterStageRun, withSpots } from '../../core/learn/spots';
import type { TempoFocus } from '../../core/layout/tempoPrizes';
import { measuredDifficulty } from '../../core/progression/measuredDifficulty';
import { LapSession } from './LapSession';
import type { LearnProfile } from './LearnSession';

/**
 * Learn's Tempo layer on the practice screen (ft_1_35 slices 2 and 3): the director's run played now, as `PulseSession` is for
 * Pulse, with the members the practice screen reads of both. One session is one run (a pass, a fix lap, a walk lap or the final
 * pass): the screen asks `stop` after each batch of keys of a pass, ends a stopped pass with `finishStop` and a run played to
 * its end with `finish`, then starts again for the next run. The director's whole state is saved with the piece's learning
 * progress after every run, so a restart loses nothing. Rules live in `src/core/autotrain/`.
 */
export class AutotrainSession extends LapSession<TempoRun> {
  readonly layer = 'tempo' as const;
  /** Bars of the played chart finished so far: the bar awaited now. */
  private finishedBars = 0;
  /** The director stopped this pass (rules 4, 6, 8), with the bars as they stood. */
  private stopped: { stop: TempoStop; bars: PlayedBar[] } | null = null;
  /** The bars of the run once it ended, by verdict, for the marks under the staff. */
  private ended: PlayedBar[] | null = null;
  /** The clean laps in a row the fix that just ended came to: all it asks, or fewer when its laps ran out. */
  private fixEnded = 0;
  private won = false;
  private plateau = false;
  /** The piece's sore bars once the run ended: the bars with a Tempo mistake in the shared record (rule 10). */
  private sore: number[] = [];
  /** The next run is a walk lap one step faster than this one (the ramp's ▲). */
  private ramped = false;

  private constructor(
    private readonly profile: LearnProfile,
    piece: Chart,
    private readonly ctx: TempoContext,
    private progress: TempoProgress,
    tempoRun: TempoRun,
    private readonly today: string,
  ) {
    super(piece, tempoRun);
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

  /** The pass tempo of the piece now, quarter notes a minute at its first tempo mark (rule 15's ♩ = N). */
  get passBpm(): number {
    return (this.piece.tempoMap[0]!.bpm * Math.min(this.progress.pass, this.progress.target ?? 100)) / 100;
  }

  /** A fix's clean laps in a row, of those that end it (rule 6): the ticks on its mark (rule 15). */
  get fixLaps(): { clean: number; of: number } {
    return { clean: this.progress.fix?.clean ?? this.fixEnded, of: this.ctx.rules.fixLaps };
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

  /**
   * The run's keys so far. In a pass the director may stop it (`stop`): at a wrong key once the right key is played (rule 6),
   * at the end of a rushing bar (rule 4), at the end of the bar where the student clearly struggles (rule 8). A run with note
   * names shown is never stopped and changes nothing.
   */
  override push(events: readonly JudgeEvent[], played: Chart): LearnRunVerdict {
    const verdict = super.push(events, played);
    this.finishedBars += events.filter((e) => e.type === 'BarCompleted').length;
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

  /** The played bars as the director reads them; `over` once the run has ended. */
  private bars(over: boolean): PlayedBar[] {
    const run = this.pulse;
    if (!run || !this.played) return [];
    return playedBars(this.played, run, this.tempoRun.percent, this.written, this.ctx.rules, over ? null : this.finishedBars);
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
    this.fixEnded = before.fix && !next.fix ? fixLapsAfter(before.fix.clean, this.tempoRun, { bars, lit: this.lit }) : 0;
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
    const saved: LearnProgress = withSpots({ ...kept, tempo: next }, spots);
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
