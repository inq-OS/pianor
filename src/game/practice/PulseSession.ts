import { MS_PER_MINUTE, type Chart } from '../../core/chart';
import { unrollRepeats } from '../../core/chart/repeats';
import { sliceChart } from '../../core/chart/section';
import type { JudgeEvent } from '../../core/judge';
import { learnPace, type LearnPace } from '../../core/learn/livePace';
import { loopShown } from '../../core/learn/noteLoop';
import { learnPulseHelp, learnPulseLoop, type LearnProgress, type LearnRewards, type LearnRun, type RunOutcome } from '../../core/learn/progress';
import {
  afterPulseRun, currentPulseRun, measuredPaces, PULSE_RULES, pulseHelpDue, pulsePlan, pulsePrizeFocus, pulseRewards, pulseRun, pulseRunAsWritten, pulseSitDown, pulseStartBpm, pulseWon, START_PULSE,
  type PulseFocus, type PulseProgress, type PulseRewards, type PulseRun,
} from '../../core/learn/pulse';
import { afterPulseLap, afterUnevenRun, evenLap, loopedPulseRun, PULSE_LOOP_RULES, withoutPulseLoop } from '../../core/learn/pulseLoop';
import { PRIZE } from '../../core/layout/learnPrizes';
import { afterStageRun, measuredOutcomes, withSpots } from '../../core/learn/spots';
import { layerAfterRun } from '../../core/learn/stageOrder';
import { LearnRunJudge, type LearnRunVerdict } from '../../core/learn/run';
import { runTempo, type RunTempo } from '../../core/learn/tempo';
import { shownWithPiece, type PrizeFocus } from '../../core/learn/view';
import { LEARN_RULES, type LearnStep } from '../../core/learn/plan';
import type { PaceSide } from '../../core/layout/beat';
import type { LearnProfile } from './LearnSession';

/** A key's colour on the beat lane in a Pulse run (ft_1_64 rule 12): in time, beyond the band, beyond twice the band, early or late. */
export interface PulseMark {
  side: PaceSide;
  far: boolean;
  arrow: true;
}

/**
 * Learn's Pulse layer on the practice screen (ft_1_64 slice 2): the steps, where the player is and the run played now, as
 * `LearnSession` is for Notes, with the members the practice screen reads of both. A run is played in Wait mode to its end
 * (a wrong key is waited for; only a long run may still count, `pulseByLine`); its keys are measured by the Pulse clock (`pulseRun`), whose beat
 * runs the lane's wave and whose verdict colours each key's dot. Rules live in `src/core/learn/pulse.ts`.
 */
export class PulseSession {
  readonly layer = 'pulse' as const;
  private judge: LearnRunJudge | null = null;
  private readonly events: JudgeEvent[] = [];
  private played: Chart | null = null;
  /** The run so far, measured again at each new event. */
  private measuredAt: { events: number; run: PulseRun } | null = null;
  /** The run once ended, and the piece's bar it began at, kept with the progress by `finish`. */
  private ended: PulseRun | null = null;
  private endedFrom = 0;
  /** This run won the layer: the piece's time signature is painted. */
  private won = false;
  private namesWereShown = false;
  /**
   * The run has the help click (rule 10): the step was uneven `helpAfter` times and the teacher left the help on. Fixed when
   * the run opens; the run counts at bronze at most.
   */
  readonly helped: boolean;
  /** The pace carried over from the runs before this one in the sitting (BPM a quarter), as `LearnSession.carriedBpm`. */
  carriedBpm: number | null = null;

  private constructor(
    private readonly profile: LearnProfile,
    readonly piece: Chart,
    private readonly plan: readonly LearnStep[],
    private progress: PulseProgress,
    private readonly today: string,
  ) {
    this.helped = pulseHelpDue(progress, learnPulseHelp(profile.learnSettings));
  }

  /** The help click's pace (BPM a quarter): the middle of the paces of this step's runs so far that measured one, else the run's start. */
  get helpBpm(): number | null {
    const step = this.plan.indexOf(currentPulseRun(this.plan, this.progress).step);
    const paces = measuredPaces((this.progress.tests ?? []).filter((t) => t.step === step)).sort((a, b) => a - b);
    return paces.length > 0 ? paces[Math.floor(paces.length / 2)]! : this.startBpm;
  }

  /** The Pulse layer of `piece` for this player on `today`; null for a piece with nothing to play. It opens on any piece (rule 1). */
  static open(profile: LearnProfile, piece: Chart, today: string): PulseSession | null {
    const plan = pulsePlan(piece);
    if (plan.length === 0) return null;
    const kept = pulseSitDown(plan, profile.learnProgressOf(piece.id).pulse ?? START_PULSE, today);
    return new PulseSession(profile, piece, plan, learnPulseLoop(profile.learnSettings) ? kept : withoutPulseLoop(kept), today);
  }

  get run(): LearnRun {
    const at = loopedPulseRun(currentPulseRun(this.plan, this.progress), this.progress.loop);
    if (at.loop) {
      const { clean, laps, firstBar, lastBar } = at.loop;
      const from = this.piece.bars[firstBar]!.startTick, to = this.piece.bars[lastBar]!.endTick - 1;
      return { kind: 'loop', firstBar, lastBar, step: at.step, noteNames: 'allowed', loop: { tick: from, from, to, clean, laps, bar: firstBar } };
    }
    return { kind: at.kind, firstBar: at.firstBar, lastBar: at.lastBar, step: at.step, noteNames: 'allowed' };
  }

  /** The run's bars of the piece, both hands (rule 3). */
  get chart(): Chart {
    return sliceChart(this.piece, this.run.firstBar, this.run.lastBar);
  }

  /** The whole piece with the bars outside the run faint (rule 3, ft_1_32 rule 20). */
  get shown(): { chart: Chart; faint: { from: number; to: number }[]; offset: number } {
    if (this.run.loop) return loopShown(this.piece, this.run);
    return shownWithPiece(this.piece, this.run.step);
  }

  /** The staff leaves the prize column's room at the right, as for Notes (rule 9). */
  get prizeRoom(): number {
    return PRIZE.room;
  }

  /** What Pulse has painted on the piece (rule 9). */
  pulseRewards(): PulseRewards {
    return pulseRewards(this.piece, this.plan, this.progress);
  }

  /** The prizes the run on the staff is for. */
  pulseFocus(rewards: PulseRewards): PulseFocus {
    // back to Notes next (rule 17): the chunk just played keeps its rests in view, nothing is lit
    if (this.leftAt) return { chunk: Math.floor(this.leftAt.lastUnit / LEARN_RULES.chunkUnits), units: [], chunks: [], signature: false };
    const focus = pulsePrizeFocus(this.plan, currentPulseRun(this.plan, this.progress).step, rewards);
    // a lap of the hardest bars paints nothing (rule 19)
    return this.run.loop ? { ...focus, units: [], chunks: [], signature: false } : focus;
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

  /**
   * The note names stay off for this run: the one before had them shown, as in Notes (rule 17), so a student who puts them on
   * every time still plays runs that count as tries and is never held here.
   */
  namesHidden = false;

  /** The run just ended had note names shown: the next is played without. */
  hidesNamesNext = false;

  namesShown(): void {
    this.namesWereShown = true;
  }

  /** The run just ended won the layer; the screen then goes back where the layer was opened from. */
  get learned(): boolean {
    return this.won;
  }

  /** A run of every bar: a pass of the piece, kept as Notes' whole runs are. */
  get wholePiece(): boolean {
    return this.run.firstBar === 0 && this.run.lastBar === this.piece.bars.length - 1;
  }

  /** Pulse never asks to go on or start over. */
  get halfway(): boolean {
    return false;
  }

  startOver(): Promise<boolean> {
    return Promise.resolve(true);
  }

  /** The pace the clock starts at (rule 4): the last counted Pulse run's, else the Notes baseline, else the first gap. */
  get startBpm(): number | null {
    return pulseStartBpm(this.progress, this.profile.learnProgressOf(this.piece.id).bpm ?? []);
  }

  push(events: readonly JudgeEvent[], played: Chart): LearnRunVerdict {
    this.events.push(...events);
    this.played = played;
    // a wrong key never stops a Pulse run (rule 7): Wait mode waits for the right key, and the run ends flawed
    this.judge ??= new LearnRunJudge(undefined, { playOn: true });
    return this.judge.push(events);
  }

  get verdict(): LearnRunVerdict {
    return this.judge?.verdict ?? { state: 'going' };
  }

  /** The run measured so far on the Pulse clock; null before its first event. */
  get pulse(): PulseRun | null {
    if (!this.played) return null;
    if (this.measuredAt?.events !== this.events.length) this.measuredAt = { events: this.events.length, run: pulseRun(this.played, this.events, this.startBpm) };
    return this.measuredAt.run;
  }

  /** The slim strip's pace and spread (rule 12, ft_1_32 rule 18), as in Notes. */
  get liveTempo(): RunTempo | null {
    return this.played ? runTempo(this.played, this.events) : null;
  }

  /**
   * The lane's pace: the latest key's place, with the wave at the Pulse clock's beat (so what moves is what judges), else the
   * pace carried from the runs before or the clock's start; null before the run's first events.
   */
  get pace(): LearnPace | null {
    if (!this.played) return null;
    const run = this.pulse;
    const carried = this.carriedBpm ?? this.startBpm;
    const base = learnPace(this.played, this.events, carried);
    const quarterMs = run?.quarterMs ?? base.beatMs;
    return { ...base, beatMs: quarterMs, press: base.press ? { ...base.press, mark: null } : null };
  }

  get paceToCarry(): number | null {
    const quarterMs = this.pulse?.quarterMs ?? null;
    return quarterMs !== null && quarterMs > 0 ? Math.round((MS_PER_MINUTE / quarterMs) * 100) / 100 : this.carriedBpm;
  }

  /**
   * Each key judged so far by its tick in the chart played (rule 12): green in time, amber beyond the bronze band, red beyond
   * twice it or a stop, with an arrow early or late. A note of the lock-on gets its colour once the clock has locked on.
   */
  marks(): { tick: number; mark: PulseMark }[] {
    const run = this.pulse;
    if (!run) return [];
    return run.notes.flatMap((n) => {
      if (n.band === null || n.band === 'pending' || n.deviation === null) return [];
      const inTime = n.band === 'gold' || n.band === 'silver' || n.band === 'bronze';
      const side: PaceSide = inTime ? 'even' : n.deviation < 0 ? 'early' : 'late';
      const far = n.band === 'stop' || Math.abs(n.deviation) > 2 * PULSE_RULES.bandBronze;
      return [{ tick: n.tick, mark: { side, far, arrow: true } }];
    });
  }

  /** The bars of the piece the run just ended left uneven (rule 12): a red bar under each. */
  get unevenBars(): number[] {
    const run = this.ended;
    if (!run) return [];
    return run.bars.flatMap((b, i) => (b !== null && !b.even ? [this.endedFrom + i] : []));
  }

  /** The bars of the piece the run just ended played a wrong key in (rule 12): marked with a cross beside the uneven bracket. */
  get wrongKeyBars(): number[] {
    const run = this.ended;
    if (!run) return [];
    return run.bars.flatMap((b, i) => (b?.wrong ? [this.endedFrom + i] : []));
  }

  /**
   * How the run counts: not at all with note names shown (`hinted`), else as Notes' play to the end, `perfect` with every
   * key right, `flawed` with a wrong one (the screen keeps a pass of the whole piece either way, d300). The Pulse verdict is
   * kept for `finish`.
   */
  outcomeOf(played: Chart, noteNames: boolean): { outcome: RunOutcome; bpm?: number } {
    this.played = played;
    this.measuredAt = null;
    // a repeat is played out: its bars are read where they are written
    this.ended = this.pulse && pulseRunAsWritten(this.pulse, unrollRepeats(this.chart).writtenBar);
    this.endedFrom = this.run.firstBar;
    if (noteNames || this.namesWereShown) return { outcome: 'hinted' };
    return { outcome: this.verdict.state === 'flawed' ? 'flawed' : 'perfect' };
  }

  /** The run ended: keep it with the piece's learning progress, and save. A run with note names shown changes nothing. */
  finish(outcome: RunOutcome): Promise<boolean> {
    const run = this.ended;
    this.ended = outcome === 'hinted' ? null : run;
    this.hidesNamesNext = outcome === 'hinted';
    if (!run || outcome === 'hinted') return Promise.resolve(true);
    if (this.run.loop) return this.finishLap(run);
    // the bars played, before the run moves the progress on
    const section = this.chart, firstBar = this.endedFrom, { step } = this.run;
    const wasWon = pulseWon(this.plan, this.progress), before = this.progress, at = currentPulseRun(this.plan, before);
    this.progress = afterPulseRun(this.plan, before, run, this.today, { helped: this.helped });
    if (learnPulseLoop(this.profile.learnSettings)) this.progress = afterUnevenRun(this.plan, at, before, this.progress, run);
    this.won = !wasWon && pulseWon(this.plan, this.progress);
    const kept = this.profile.learnProgressOf(this.piece.id);
    // a wrong key counted under Notes and an uneven one under Pulse, each spot played right cleared (ft_1_67 rule 9)
    const spots = run.complete ? afterStageRun(kept.spots ?? [], 'pulse', measuredOutcomes(this.piece, section, firstBar, run)) : kept.spots ?? [];
    const next = withSpots({ ...kept, pulse: this.progress }, spots);
    this.nextLayer = layerAfterRun('pulse', this.piece, kept, next, this.profile.learnSettings, this.today);
    if (this.nextLayer === 'notes') this.leftAt = step;
    this.gaveWay = this.nextLayer === 'notes' && this.progress.step === (kept.pulse?.step ?? 0);
    return this.save(next);
  }

  /** A lap of the step's hardest bars ended (rule 19): it moves nothing but its loop, whose end leaves one record for real play to be read by (core_24 rule 6). */
  private finishLap(run: PulseRun): Promise<boolean> {
    const loop = this.progress.loop!;
    this.progress = afterPulseLap(this.progress, run, this.today);
    if (!this.progress.loop && run.complete) {
      const laps = loop.laps + 1, right = evenLap(run) ? loop.clean + 1 : 0;
      void this.profile.logRound?.({ kind: 'pulse-loop', step: this.run.step.kind, piece: this.piece.id, asked: String(loop.firstBar), of: laps, right, wrong: laps - right, counted: right >= PULSE_LOOP_RULES.clean });
    }
    return this.save({ ...this.profile.learnProgressOf(this.piece.id), pulse: this.progress });
  }

  private save(next: LearnProgress): Promise<boolean> {
    return this.profile.saveLearnProgress(this.piece.id, next).catch((error: unknown) => {
      console.error('saveLearnProgress failed', error);
      return false;
    });
  }

  /** The layer the sitting goes on in once the run ended (`finish`): Notes when the Pulse steps that were due are done or gave way (rule 17). */
  nextLayer: 'notes' | 'pulse' = 'pulse';

  /** The sitting goes back to Notes with the Pulse step not done: it is due again the next day (rule 17). */
  gaveWay = false;

  /** The step played last before the sitting goes back to Notes; null while Pulse goes on. */
  private leftAt: LearnStep | null = null;

  /** Where the piece stands in Pulse now (tests and the gate). */
  get kept(): PulseProgress {
    return this.progress;
  }
}
