import { autotrainRulesFor } from '../../core/autotrain/rules';
import { playedBars } from '../../core/autotrain/verdict';
import type { Chart } from '../../core/chart';
import { afterGrindLap, chipCleared, grindLap, grindOutcomes, grindRings, openGrind, pickChip, grindTempoRange, setGrindLoop, setGrindTempo, type GrindChip, type GrindContext, type GrindLap, type GrindState } from '../../core/learn/grind';
import { performancePercent } from '../../core/learn/performance';
import type { RunOutcome } from '../../core/learn/progress';
import { pulseStartBpm, START_PULSE } from '../../core/learn/pulse';
import { withSpots, type Spot, type SpotStage, type StepOutcome } from '../../core/learn/spots';
import { LapSession } from './LapSession';
import type { LearnProfile } from './LearnSession';

/** A chip as the grind screen shows it. */
export interface ShownChip extends GrindChip {
  cleared: boolean;
  /** The chip worked on now. */
  current: boolean;
}

/**
 * Grind the mistakes on the practice screen (ft_1_67 rule 11): one lap of the chip worked on now. The visit's state comes from
 * the lap before and goes to the next through the screen's restart; the director is `src/core/learn/grind.ts`. A cleared chip
 * is saved to the piece's mistake record at once, so a visit left halfway keeps what it cleared.
 */
export class GrindSession extends LapSession<GrindLap> {
  readonly layer = 'grind' as const;
  private spots: readonly Spot[];
  private outcomes: StepOutcome[] = [];
  private moved: { state: GrindState; cleared: boolean; over: boolean } | null = null;

  private constructor(private readonly profile: LearnProfile, readonly context: GrindContext, readonly state: GrindState) {
    super(context.piece, grindLap(context, state));
    this.spots = profile.learnProgressOf(context.piece.id).spots ?? [];
  }

  /** The visit goes on where `state` stands, or opens at the chips of the gate of `from`; null with no mistake left to work on. */
  static open(profile: LearnProfile, piece: Chart, at: { state?: GrindState | undefined; from?: SpotStage | undefined }): GrindSession | null {
    const kept = profile.learnProgressOf(piece.id);
    const state = at.state ?? openGrind(piece, kept.spots ?? [], at.from);
    if (!state || state.chips.every((chip) => chipCleared(kept.spots ?? [], chip))) return null;
    return new GrindSession(profile, { piece, target: performancePercent(piece, kept).percent, tempoStep: autotrainRulesFor(profile.learnSettings).tempoStep }, state);
  }

  /** The stage the lap trains. */
  get stage(): SpotStage {
    return this.state.chips[this.state.at]!.stage;
  }

  /** The chips in their order, each as it stands now: after the lap ended, with what it cleared. */
  get chips(): ShownChip[] {
    return this.state.chips.map((chip, i) => ({ ...chip, cleared: chipCleared(this.spots, chip), current: i === this.state.at }));
  }

  /** The laps held in a row of those the chip needs, the lap just ended counted. */
  get rings(): { held: number; of: number } {
    const { of } = grindRings(this.context, this.state);
    if (!this.moved) return { held: this.state.held, of };
    if (this.moved.cleared) return { held: of, of };
    return grindRings(this.context, this.moved.state);
  }

  /** The state the next lap starts from. */
  get next(): GrindState {
    return this.moved?.state ?? this.state;
  }

  /** The lap waits for the student's start: its click would run before they are ready. The laps after it follow on. */
  get waits(): boolean {
    return this.tempoRun.countIn && this.state.laps === 0;
  }

  /** The visit with another chip, tempo or loop, as the student sets it. */
  withChip(at: number): GrindState {
    return pickChip(this.state, at);
  }

  withTempo(percent: number): GrindState {
    return setGrindTempo(this.context, this.state, percent);
  }

  /** What the tempo of a Tempo mistake's laps can be set to, in percent. */
  get tempoRange(): { min: number; max: number; step: number } {
    return { ...grindTempoRange(this.context), step: this.context.tempoStep };
  }

  withLoop(first: number, last: number): GrindState {
    return setGrindLoop(this.context, this.state, first, last);
  }

  /** The staff takes the whole width: the grind has no prize column. */
  override get prizeRoom(): number {
    return 0;
  }

  /** Pulse is judged at the student's own pace, from the one kept (ft_1_64 rule 4). */
  override get startBpm(): number | null {
    if (this.tempoRun.clock === 'fixed') return this.clickBpm;
    const kept = this.profile.learnProgressOf(this.piece.id);
    return pulseStartBpm(kept.pulse ?? START_PULSE, kept.bpm ?? []);
  }

  /** Every mistake is cleared: the screen goes back to the gate it was opened from. */
  get learned(): boolean {
    return this.moved?.over === true;
  }

  /** A lap is practice, never a pass of the piece. */
  get wholePiece(): boolean {
    return false;
  }

  /** The tempo rises with the next lap. */
  get rampsUp(): boolean {
    return this.moved !== null && !this.moved.cleared && grindLap(this.context, this.moved.state).percent > this.tempoRun.percent;
  }

  /** The bars of the lap just ended with a step off the beat, and those with a wrong key. */
  get unevenBars(): number[] {
    return this.barsOf('pulse');
  }

  get wrongKeyBars(): number[] {
    return this.barsOf('notes');
  }

  private barsOf(slip: SpotStage): number[] {
    return [...new Set(this.outcomes.filter((o) => o.slip === slip).map((o) => o.bar))];
  }

  /** The lap was played to its end: the director moves on (rule 11). One with note names shown or a key lit counts for nothing. */
  finish(outcome: RunOutcome): Promise<boolean> {
    const run = this.pulse;
    if (outcome === 'hinted' || this.lit || !run || !this.played) return Promise.resolve(true);
    const bars = playedBars(this.played, run, this.tempoRun.percent, this.written, autotrainRulesFor(this.profile.learnSettings), null);
    this.outcomes = grindOutcomes(this.piece, this.tempoRun, run, bars);
    const kept = this.profile.learnProgressOf(this.piece.id);
    const { spots, ...move } = afterGrindLap(this.context, this.state, kept.spots ?? [], this.outcomes, run.complete);
    this.moved = move;
    this.spots = spots;
    if (!move.cleared) return Promise.resolve(true);
    return this.profile.saveLearnProgress(this.piece.id, withSpots({ ...kept }, spots)).catch((error: unknown) => {
      console.error('saveLearnProgress failed', error);
      return false;
    });
  }
}
