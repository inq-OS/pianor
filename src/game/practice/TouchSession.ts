import type { Chart } from '../../core/chart';
import { performancePercent } from '../../core/learn/performance';
import type { RunOutcome } from '../../core/learn/progress';
import { SIDE_QUEST_RULES } from '../../core/learn/sideQuests';
import { afterTouchRun, askTouch, inBand, questTouches, START_TOUCH, touchChunks, touchesMarked, touchQuestWon, touchRun, type TouchChunk, type TouchProgress, type TouchRun } from '../../core/learn/touchQuest';
import type { NoteTouch, Touch } from '../../core/trainer/touch';
import type { TrainerTouch } from '../../core/trainer/touchTrainer';
import { LapSession, type LapRun } from './LapSession';
import type { LearnProfile } from './LearnSession';

/** A run of the quest: the whole piece, or one chunk of the help with the landing note after it. */
export type TouchLap = Omit<LapRun, 'kind'> & { kind: 'touch' };

/**
 * Learn's Touch side quest on the practice screen (ft_1_68 rule 3): the whole piece in Wait mode at the student's own pace,
 * the hold bars of ft_1_60 over the notes asked a touch; after `touchHelpAfter` runs that did not count, a chunk at a time.
 * Rules live in `src/core/learn/touchQuest.ts`.
 */
export class TouchSession extends LapSession<TouchLap> {
  readonly layer = 'touch' as const;
  /** The touch asked of each note of the run's chart as written, the landing note none. */
  readonly asked: readonly (Touch | null)[];
  /** Whether this screen's run is the whole piece, not a chunk of the help. */
  readonly ranWhole: boolean;
  /** Each played note's touch, by its note as written, given by the screen before the run ends. */
  notes: { written: number; touch: NoteTouch | null }[] = [];
  private ended: TouchRun | null = null;
  private wonNow = false;

  private constructor(private readonly profile: LearnProfile, piece: Chart, private progress: TouchProgress, private readonly today: string) {
    const chunk = progress.chunks?.[0];
    super(piece, touchLap(piece, chunk, performancePercent(piece, profile.learnProgressOf(piece.id)).percent));
    this.ranWhole = chunk === undefined;
    const { firstBar, lastBar } = this.tempoRun;
    const whole = questTouches(piece, progress.asked);
    const offset = piece.bars[firstBar]!.startTick;
    const end = Math.max(...this.chart.notes.map((n) => n.tick)) + offset;
    // the run's notes are the piece's in the same order; one that sounds past the run's last keys is let go after it
    this.asked = piece.notes.flatMap((n, i) => (n.bar >= firstBar && n.bar <= lastBar ? [n.tick + n.dur <= end ? whole[i]! : null] : []));
  }

  /** The quest on `piece` for this player; null for a piece with nothing to play. */
  static open(profile: LearnProfile, piece: Chart, today: string): TouchSession | null {
    if (piece.notes.length === 0) return null;
    const kept = profile.learnProgressOf(piece.id).touch ?? START_TOUCH;
    // a piece that marks nothing is asked something: portato, the teacher's usual ask, until another touch is chosen
    return new TouchSession(profile, piece, kept.asked || touchesMarked(piece) ? kept : askTouch(kept, 'portato'), today);
  }

  /** The touch chosen for every note, or null as the piece marks it; and whether it marks any. */
  get every(): TrainerTouch | null {
    return this.progress.asked ?? null;
  }

  get marked(): boolean {
    return touchesMarked(this.piece);
  }

  /** The student's or teacher's choice for the piece, saved; the next run asks it. */
  ask(touch: TrainerTouch | null): Promise<boolean> {
    return this.save(askTouch(this.progress, touch));
  }

  /** The runs counted, of those that win the quest. */
  get counted(): { done: number; of: number } {
    const of = SIDE_QUEST_RULES.touchWins;
    return { done: Math.min(this.progress.counted, of), of };
  }

  /** The run just ended, its asked notes in band. */
  get result(): TouchRun | null {
    return this.ended;
  }

  /** The hold bars need no room beside the staff: the quest's mark is on the map and the card. */
  override get prizeRoom(): number {
    return 0;
  }

  /** The student's own pace: no clock to start from. */
  override get startBpm(): number | null {
    return null;
  }

  /** The run that won the quest: the screen goes back to the map after it. */
  get learned(): boolean {
    return this.wonNow;
  }

  get wholePiece(): boolean {
    return this.progress.chunks === undefined && this.tempoRun.firstBar === 0 && this.tempoRun.lastBar === this.piece.bars.length - 1;
  }

  get rampsUp(): boolean {
    return false;
  }

  /** The hold bars show each note's touch, so no bracket stands under a bar. */
  get unevenBars(): number[] {
    return [];
  }

  get wrongKeyBars(): number[] {
    return this.ended ? this.wrongBars() : [];
  }

  private wrongBars(): number[] {
    return [...new Set(this.events.flatMap((e) => (e.type === 'NoteJudged' && e.verdict !== 'correct' ? [this.written[e.bar]!] : [])))];
  }

  finish(outcome: RunOutcome): Promise<boolean> {
    if (outcome !== 'perfect' && outcome !== 'flawed') return Promise.resolve(true);
    const { firstBar } = this.tempoRun;
    const run = touchRun(this.notes.map((p) => this.asked[p.written] ?? null), this.notes.map((p) => p.touch), outcome === 'perfect' && !this.lit);
    const out = this.notes.filter((p) => this.asked[p.written] && !inBand(p.touch)).map((p) => this.chart.notes[p.written]!.bar + firstBar);
    this.ended = run;
    const wasWon = touchQuestWon(this.progress);
    const next = afterTouchRun(this.progress, run, { chunks: touchChunks(this.piece), weak: [...out, ...this.wrongBars()] });
    this.wonNow = !wasWon && touchQuestWon(next);
    this.logRun(run);
    return this.save(next);
  }

  /** The run kept for real play to be held against the quest's numbers (core_24 rule 6). */
  private logRun(run: TouchRun): void {
    const judged = this.events.flatMap((e) => (e.type === 'NoteJudged' ? [e] : []));
    const { firstBar, lastBar } = this.tempoRun;
    void this.profile.logRound?.({
      kind: 'touch', step: this.progress.asked ?? 'written', piece: this.piece.id, asked: `${firstBar}-${lastBar}`, of: run.asked, right: run.right,
      wrong: judged.filter((e) => e.verdict !== 'correct').length, counted: run.counts, ms: Math.max(0, Math.round((judged.at(-1)?.timeMs ?? 0) - (judged[0]?.timeMs ?? 0))),
    });
  }

  private save(progress: TouchProgress): Promise<boolean> {
    this.progress = progress;
    const kept = this.profile.learnProgressOf(this.piece.id);
    // a quest won stays won, by its first day (ft_1_68 rule 1)
    const quests = this.wonNow && kept.quests?.touch === undefined ? { quests: { ...kept.quests, touch: this.today } } : {};
    return this.profile.saveLearnProgress(this.piece.id, { ...kept, ...quests, touch: progress }).catch((error: unknown) => {
      console.error('saveLearnProgress failed', error);
      return false;
    });
  }
}

function touchLap(piece: Chart, chunk: TouchChunk | undefined, percent: number): TouchLap {
  const last = piece.bars.length - 1;
  const { firstBar, lastBar } = chunk && chunk.lastBar <= last ? chunk : { firstBar: 0, lastBar: last };
  return { kind: 'touch', firstBar, lastBar, landing: lastBar < last, percent, click: false, countIn: false, timed: false, clock: 'lock', lane: false, lap: 0 };
}
