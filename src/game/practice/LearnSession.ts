import { MS_PER_MINUTE, type Chart } from '../../core/chart';
import { sliceChart } from '../../core/chart/section';
import { buildSteps, type JudgeEvent } from '../../core/judge';
import { markersByNote, mistakeMarkers } from '../../core/learn/markers';
import { PRIZE } from '../../core/layout/learnPrizes';
import { handChart, LEARN_RULES, learnPlan, type LearnStep } from '../../core/learn/plan';
import {
  afterRun, best, currentRun, halfLearned, isLearned, isMeasured, learnHands, learnNoteLoop, learnRewards, learnStepBars, measuredOutcome, playsOn, relearn, shiningBars, sitDown, slipsAllowed, startOver, withTest, type LearnProgress, type LearnRewards, type LearnRun, type LearnSettings, type RunOutcome,
} from '../../core/learn/progress';
import { askedAgain, type AskedAgain } from '../../core/learn/askedAgain';
import { afterLap, afterMisses, loopChart, loopedRun, loopShown, NOTE_LOOP_RULES, withoutLoop, type NoteLoop } from '../../core/learn/noteLoop';
import { learnedPart } from '../../core/progression/learnPay';
import type { Round } from '../../core/progression/roundLog';
import { LearnRunJudge, type LearnRunVerdict } from '../../core/learn/run';
import type { Plays } from '../../core/intro/walk';
import { layerAfterRun } from '../../core/learn/stageOrder';
import { clearedSpots, keyOutcomes, withSpots } from '../../core/learn/spots';
import { prizeFocus, shownWithPiece, type PrizeFocus } from '../../core/learn/view';
import { baselineBpm, runTempo, TEMPO_RULES, type RunTempo } from '../../core/learn/tempo';
import { learnPace, type LearnPace } from '../../core/learn/livePace';
import type { BarPlay } from '../../core/progression/practiceLog';

/** What the practice screen needs of the player's profile to learn a piece. */
export interface LearnProfile {
  readonly learnSettings: LearnSettings;
  learnProgressOf(pieceId: string): LearnProgress;
  saveLearnProgress(pieceId: string, progress: LearnProgress, xp?: number): Promise<boolean>;
  practiceFor(pieceId: string): BarPlay[];
  recordFor(pieceId: string): { completions: number } | undefined;
  /** Keep a round that no other list keeps (core_24 rule 6). */
  logRound?(round: Omit<Round, 'at' | 'auto'>): Promise<boolean>;
}

/**
 * AX-3 provisional (TODO in ft_1_32): a piece played to the end this many times before learning came counts as
 * learned, so a student who already plays it is not sent back to bar 1.
 */
export const KNOWN_COMPLETIONS = 3;

/**
 * Learning one piece bar by bar on the practice screen (ft_1_32 slice 2): the plan, where the player is in it and the run
 * being played now. The scene shows `chart` (only the run's bars), feeds the judge's events to `push`, and on the run's end
 * calls `finish`, which keeps the progress; the next start of the scene opens the next run. Rules live in `src/core/learn`.
 */
export class LearnSession {
  /** The verdict of this run; made at its first events, with the chart the judge plays (`push`). */
  private judge: LearnRunJudge | null = null;
  /** The judge's events of this run, for the tempo of a measured run. */
  private readonly events: JudgeEvent[] = [];
  /** The chart the judge plays, from the run's first events (`push`). */
  private played: Chart | null = null;
  /** The measures of this run once it was played to its end, when it is a measured one: kept with the progress (ft_1_32.AC8). */
  private measured: RunTempo | null = null;

  private constructor(
    private readonly profile: LearnProfile,
    readonly piece: Chart,
    private readonly plan: readonly LearnStep[],
    private progress: LearnProgress,
    private readonly today: string,
    private readonly now: () => Date,
  ) {}

  /**
   * The learning of `piece` for this player on `today`, or null when there is nothing to learn: the piece is learned, has
   * no notes to play, or was played to the end `KNOWN_COMPLETIONS` times before its learning began (unless the player
   * `asked` for its learning, from Kiur). A piece in progress keeps the step size its learning began with (`learnStepBars`).
   */
  static open(profile: LearnProfile, piece: Chart, today: string, now: () => Date = () => new Date(), asked = false): LearnSession | null {
    let kept = profile.learnProgressOf(piece.id);
    const learnedPlan = learnPlan(piece, learnStepBars(kept, profile.learnSettings), learnHands(kept, profile.learnSettings));
    if (learnedPlan.length > 0 && isLearned(learnedPlan, kept)) {
      // a learned piece Kiur is asked for is learned again from the first step, and stays learned (ft_1_32.AC24)
      if (!asked) return null;
      const clef = learnRewards(learnedPlan, kept, piece, shiningBars(learnedPlan, kept, piece.id, profile.practiceFor(piece.id))).piece ?? 'bronze';
      kept = relearn(kept, clef, profile.learnSettings, today);
    }
    const stepBars = learnStepBars(kept, profile.learnSettings);
    const hands = learnHands(kept, profile.learnSettings);
    const plan = learnPlan(piece, stepBars, hands);
    // the teacher may have switched the loop off while one went on (rule 24)
    const saved = { ...(learnNoteLoop(profile.learnSettings) ? kept : withoutLoop(kept)), stepBars, hands };
    if (plan.length === 0 || isLearned(plan, saved)) return null;
    const started = saved.lastDay !== null;
    if (!asked && !started && (profile.recordFor(piece.id)?.completions ?? 0) >= KNOWN_COMPLETIONS) return null;
    return new LearnSession(profile, piece, plan, sitDown(plan, saved, today), today, now);
  }

  /**
   * The run being played now: a lap of a missed note's loop while one goes on (rule 24). Once the piece is learned there is no
   * next run, and it stays the one that learned it: the screen is drawn again under its end.
   */
  get run(): LearnRun {
    // read many times a frame, and the loop is looked up in the piece's notes: made again only when the progress moved
    if (this.runAt?.progress !== this.progress) {
      const next = currentRun(this.plan, this.progress);
      this.runAt = { progress: this.progress, run: next ? loopedRun(this.piece, next, this.progress.loop) : this.runAt!.run };
    }
    return this.runAt.run;
  }
  private runAt: { progress: LearnProgress; run: LearnRun } | null = null;

  /** The run's bars of the piece, only its hand's notes for a hand step: what the staff shows and the judge waits for. */
  get chart(): Chart {
    if (this.run.loop) return loopChart(this.piece, this.run);
    return handChart(sliceChart(this.piece, this.run.firstBar, this.run.lastBar), this.run.step.hand);
  }

  /**
   * What the staff draws (ft_1_32.AC20): the whole piece, the bars outside the run very faint; the run's notes come first, so
   * the judge's note indexes are the staff's.
   */
  get shown(): { chart: Chart; faint: { from: number; to: number }[]; offset: number; only?: { from: number; to: number } } {
    if (this.run.loop) return loopShown(this.piece, this.run);
    return shownWithPiece(this.piece, this.run.step);
  }

  /** Which prizes the run on the staff is for (ft_1_32.AC19). */
  prizeFocus(rewards: LearnRewards): PrizeFocus {
    // the piece just learned: nothing is aimed at, and the last chunk's quarters stay with the clef earned
    if (this.learned) return { chunk: Math.max(0, rewards.chunks.length - 1), bars: [], chunks: [], clef: false };
    // over to Pulse next (ft_1_64 rule 17): the chunk just confirmed keeps its note, no prize of Notes is lit
    if (this.confirmed) return { chunk: Math.floor(this.confirmed.lastUnit / LEARN_RULES.chunkUnits), bars: [], chunks: [], clef: false };
    // a lap of a missed note's loop earns nothing (rule 24): no prize is lit
    if (this.run.loop) return { ...prizeFocus(this.run.step, this.plan, rewards), bars: [], chunks: [], clef: false };
    return prizeFocus(this.run.step, this.plan, rewards);
  }

  /** The staff spaces the column of the prizes takes at the staff's right (ft_1_32.AC19). */
  get prizeRoom(): number {
    return PRIZE.room;
  }

  /**
   * The tracks of the hand that rests in a hand step (ft_1_32.AC18): drawn grey on their own staff, so both hands are read,
   * and never awaited. None outside a hand step.
   */
  get restingTracks(): string[] {
    const hand = this.run.step.hand;
    return hand === undefined ? [] : this.piece.tracks.filter((t) => t.role === 'play' && t.hand !== hand).map((t) => t.id);
  }

  /** Whether the note names must stay off for this run (the run after one with names shown). */
  get namesHidden(): boolean {
    return this.run.noteNames === 'hidden';
  }

  get learned(): boolean {
    return isLearned(this.plan, this.progress);
  }

  /** The plays of the whole piece that end the learning: how many are done, of how many (its last step's runs). */
  get plays(): Plays {
    const of = this.plan.at(-1)!.runs;
    return { done: this.learned ? of : this.progress.step === this.plan.length - 1 ? this.progress.wholeStreak : 0, of };
  }

  /** The learning is at its last step, the plays of the whole piece (`plays`), or over. */
  get atPlays(): boolean {
    return this.learned || this.progress.step === this.plan.length - 1;
  }

  /** The run is a measured play of the whole piece (the whole step, or a one-chunk piece's confirmation play): a pass of the piece. */
  get wholePiece(): boolean {
    const run = this.run;
    return isMeasured(run) && run.firstBar === 0 && run.lastBar === this.piece.bars.length - 1;
  }

  /** The piece's baseline tempo so far (BPM): the middle of the measured runs, rounded down to 5; null before the first. */
  get baseline(): number | null {
    return baselineBpm(this.progress.bpm ?? []);
  }

  /**
   * Read the judge's events (`played` is the chart the judge plays); the verdict of the run so far. A step run is stopped
   * when it speeds up beyond the piece's baseline tempo (the rushing stop, ft_1_32.AC11) while the step may still be asked
   * again (`rushStops`).
   */
  push(events: readonly JudgeEvent[], played: Chart): LearnRunVerdict {
    this.events.push(...events);
    this.played = played;
    // a join and the whole piece are played to their end past a wrong key (d300)
    this.judge ??= new LearnRunJudge(this.rushStops ? { chart: played, baselineBpm: this.baseline } : undefined, { playOn: slipsAllowed(this.run, this.progress, buildSteps(played).length) > 0 });
    return this.judge.push(events);
  }

  /**
   * Whether this run is stopped for speed: a step run (never the recall check, which is never asked again), with a baseline
   * tempo, while the step has been asked again fewer than `TEMPO_RULES.asks` times; then a run counts at any speed, so a
   * student who keeps rushing is never held at a step.
   */
  get rushStops(): boolean {
    return this.run.kind === 'step' && this.baseline !== null && (this.progress.unsteady ?? 0) < TEMPO_RULES.asks;
  }

  /**
   * The run measured so far, for the stats pane while it is played (ft_1_32.AC17): the pace, spread and wobble of the
   * notes played up to now; null before three steps are played.
   */
  get liveTempo(): RunTempo | null {
    return this.played ? runTempo(this.played, this.events) : null;
  }

  /**
   * The live pace (core_13.AC5): the latest key against the student's own pace so far, or the pace carried from the runs
   * before it in this sitting, or the piece's baseline before the run has one; null before the run's first events.
   */
  get pace(): LearnPace | null {
    if (!this.played) return null;
    // read every frame by the beat lane: measured again only when a new event came
    if (this.paceAt?.events !== this.events.length) this.paceAt = { events: this.events.length, pace: learnPace(this.played, this.events, this.carriedBpm ?? this.baseline) };
    return this.paceAt.pace;
  }
  private paceAt: { events: number; pace: LearnPace } | null = null;

  /**
   * The student's pace carried over from the runs before this one in the same sitting (BPM a quarter; core_13 rule 9), so the
   * lane's wave runs from the first key of every step, not only once a short step has three keys; before the baseline.
   */
  carriedBpm: number | null = null;

  /** The pace to carry to the next run: this run's own, else what it was carried, else none (BPM a quarter). */
  get paceToCarry(): number | null {
    const beatMs = this.pace?.beatMs ?? null;
    return beatMs !== null && beatMs > 0 ? Math.round((MS_PER_MINUTE / beatMs) * 100) / 100 : this.carriedBpm;
  }

  get verdict(): LearnRunVerdict {
    return this.judge?.verdict ?? { state: 'going' };
  }

  /**
   * How a run played to its end counts (`played` is the chart the judge played, `noteNames` whether names were shown): not
   * at all with note names; an early play of the whole piece with its wrong keys, unmeasured (d300); a measured run (a confirmation play, a whole run) only when its pace was kept evenly, and then
   * with the tempo the student chose (ft_1_32.AC7). A run too short to measure counts, and so does an uneven one once it
   * has been asked again `TEMPO_RULES.asks` times.
   */
  outcomeOf(played: Chart, noteNames: boolean): { outcome: RunOutcome; bpm?: number } {
    this.measured = null;
    if (noteNames || this.namesWereShown) return { outcome: 'hinted' };
    const slips = this.verdict.state === 'flawed' ? this.verdict.slips : 0;
    if (slips > 0 && playsOn(this.run.step, this.progress)) return { outcome: 'flawed' };
    // more slips than its accuracy line: asked again, as a run a wrong key stopped (d300)
    if (slips > slipsAllowed(this.run, this.progress, buildSteps(played).length)) return { outcome: 'stopped' };
    this.measured = isMeasured(this.run) ? runTempo(played, this.events) : null;
    return measuredOutcome(this.progress, this.measured, slips > 0);
  }

  /** The note names were shown during this run (ft_1_32.AC3): it counts nothing, even when they were turned off before its end. */
  namesShown(): void {
    this.namesWereShown = true;
  }
  private namesWereShown = false;

  /** The learning has begun and is past its first step: opening it asks to go on or start over (ft_1_32.AC16). */
  get halfway(): boolean {
    return halfLearned(this.progress);
  }

  /** Start the learning over from the first step, on the player's settings now, and keep it (ft_1_32.AC16). */
  startOver(): Promise<boolean> {
    this.progress = startOver(this.progress, this.profile.learnSettings, this.today);
    return this.save();
  }

  /** The run ended: keep where the student is now, and save it (a failed save resolves false; the screen puts up the lost-save sign). */
  finish(outcome: RunOutcome, bpm?: number): Promise<boolean> {
    // a spot played right with both hands clears its Notes mistakes, also in a run a wrong key stopped (ft_1_67 rule 9); a run
    // with note names shown, or of one hand, clears none
    const { step, firstBar, lastBar, loop } = this.run;
    const before = this.progress;
    const allowed = this.played ? slipsAllowed(this.run, before, buildSteps(this.played).length) : 0;
    const why = () => askedAgain({ outcome, verdict: this.verdict, allowed, startsLoop: !loop && this.progress.loop !== undefined });
    if (loop) {
      // a lap moves nothing but its loop: no step, no medal, no mistake cleared (rule 24)
      this.progress = afterLap(this.progress, outcome, this.today);
      this.askedAgain = why();
      if (!this.progress.loop) this.logLoop(loop, outcome === 'perfect');
      return this.save();
    }
    const outcomes = keyOutcomes(this.piece, handChart(sliceChart(this.piece, firstBar, lastBar), step.hand), firstBar, this.events);
    if (this.progress.spots && outcome !== 'hinted' && !this.namesWereShown && step.hand === undefined) {
      this.progress = withSpots(this.progress, clearedSpots(this.progress.spots, 'notes', outcomes));
    }
    const kept = this.measured ? withTest(this.progress, this.measured, this.today, { kind: this.run.step.kind, firstBar: this.run.firstBar }) : this.progress;
    // a play that counts though uneven gives the step no tempo (`bpm`), but the pace it was played at still prices its part
    const { xp, progress: after } = learnedPart(this.piece, this.plan, kept, afterRun(this.plan, kept, outcome, this.today, bpm, this.now().toISOString()), this.measured?.bpm ?? bpm);
    this.earned = Math.round(xp);
    this.progress = learnNoteLoop(this.profile.learnSettings) ? afterMisses(this.piece, this.run, kept, after, outcomes) : withoutLoop(after);
    this.askedAgain = why();
    this.measured = null;
    if (this.takesTurns) this.nextLayer = layerAfterRun('notes', this.piece, before, this.progress, this.profile.learnSettings, this.today);
    if (this.nextLayer === 'pulse') this.confirmed = step;
    return this.save(xp);
  }

  /** The loop that ended with this lap, by its tick and the hand when one played alone, for real play to say whether its numbers do what they should (core_24 rule 6). */
  private logLoop(loop: NoteLoop, clean: boolean): void {
    const laps = loop.laps + 1, right = clean ? loop.clean + 1 : 0;
    void this.profile.logRound?.({ kind: loop.bar === undefined ? 'note-loop' : 'bar-loop', step: this.run.step.kind, piece: this.piece.id, asked: this.run.step.hand ? `${loop.tick} ${this.run.step.hand}` : String(loop.tick), of: laps, right, wrong: laps - right, counted: right >= NOTE_LOOP_RULES.clean });
  }

  /** Why the run just ended is asked again, for the next run's sign (rule 22); null when it counted or its wrong key shows it. */
  askedAgain: AskedAgain | null = null;

  /** The XP the part this run secured paid (ft_0_10.AC16); 0 for any other run. */
  earned = 0;

  /** Notes and Pulse take turns, chunk by chunk: only for the piece in hand, whose map has both gates (ft_1_64 rule 17). */
  takesTurns = false;

  /** The step that ended the Notes run before Pulse comes; null while Notes goes on. */
  private confirmed: LearnStep | null = null;

  /** The layer the sitting goes on in once the run ended (`finish`): Pulse when the bars just confirmed are due in it (ft_1_64 rule 17). */
  nextLayer: 'notes' | 'pulse' = 'notes';

  /** Keep the progress; a failed save resolves false. */
  private save(xp = 0): Promise<boolean> {
    return this.profile.saveLearnProgress(this.piece.id, this.progress, xp).catch((error: unknown) => {
      console.error('saveLearnProgress failed', error);
      return false;
    });
  }

  /** The notes earned so far, each in its medal (ft_1_32.AC4). */
  rewards(): LearnRewards {
    // the profile keeps a bar won in this sitting; the session's own copy is from its start
    const { gold = [] } = this.profile.learnProgressOf(this.piece.id);
    const rewards = learnRewards(this.plan, this.progress, this.piece, shiningBars(this.plan, { ...this.progress, gold }, this.piece.id, this.profile.practiceFor(this.piece.id)));
    // a piece learned again shows the clef it had won the whole time, and keeps the better of its clefs, as the book does (ft_1_32.AC24)
    const kept = this.progress.clef;
    return kept ? { ...rewards, piece: rewards.piece ? best(rewards.piece, kept) : kept } : rewards;
  }
}

/**
 * The mistake markers of the chart shown (the piece, or its bars from `firstBar`) by note index, when the player has them on
 * (ft_1_32.AC5): from the practice log, at the player's threshold.
 */
export function markersFor(profile: Pick<LearnProfile, 'learnSettings' | 'practiceFor'>, pieceId: string, shown: Chart, firstBar: number): Map<number, number> {
  const settings = profile.learnSettings;
  if (!settings.markers) return new Map();
  return markersByNote(shown, mistakeMarkers(profile.practiceFor(pieceId), pieceId, { from: settings.markersFrom }), firstBar);
}
