import type { Chart } from '../core/chart';
import { JOINED_RULES, JOINED_STEPS, joinedRun, nextJoinedRound, type ChosenJoined, type JoinedRun, type JoinedStep, type JoinedStepId } from '../core/joined';
import { touchRoomAbove } from '../core/layout/touchMarks';
import type { StepRow } from '../core/learn/rowQuest';
import type { RoundFor, TransposeTune } from '../core/transpose';
import { contextOf } from './context';
import type { TrainerKind } from './quests/TuneRoundsScene';
import { WholeTuneScene } from './quests/WholeTuneScene';

/**
 * Joining notes (ft_1_91): four bars of a tune the student knows sound chopped; the student reads and plays them under slurs and
 * dots at any pace, a bar over each note fills as its key is held, and at the end the tune sounds as it is written. The rules are
 * in `core/joined/`, how a hold is judged is the touch trainer's (ft_1_60).
 */
export class JoinedScene extends WholeTuneScene<JoinedStepId, JoinedStep, ChosenJoined> {
  protected readonly kind: TrainerKind<JoinedStep> = { pay: 'joined', steps: JOINED_STEPS, row: () => JOINED_RULES.row, asked: 'joined.listen', whole: 'joined.whole' };
  protected run!: JoinedRun;
  /** The notes of the chopped tune heard so far, and how much of each was left. */
  private readonly heardHolds = new Map<number, number>();

  constructor() {
    super('joined');
  }

  protected get progress(): StepRow<JoinedStepId> {
    return contextOf(this).profiles.joinedProgress;
  }

  protected keep(progress: StepRow<JoinedStepId>): Promise<boolean> {
    return contextOf(this).profiles.saveJoined(progress);
  }

  protected makeRound(tunes: readonly TransposeTune[], who: RoundFor, step: JoinedStep, seed: string): ChosenJoined | null {
    return nextJoinedRound(tunes, who, step, seed);
  }

  protected showRound(): void {
    this.openStaff({ askedTouches: this.round.asked }).setTouch('written');
  }

  protected measure(): void {
    const touches = this.session!.playedTouches().map(({ touch }) => touch), over = this.judged.some((e) => e.type === 'PieceCompleted');
    this.run = joinedRun(this.round, touches, this.slipped, over, this.step);
  }

  /** A key let go tells how long its note was held. */
  protected override afterJudged(): void {
    if (this.phase === 'play') this.measureAgain();
  }

  protected chartOf(sounds: 'asked' | 'whole'): Chart {
    return sounds === 'asked' ? this.round.chopped : this.round.tune;
  }

  /** The notes asked a touch, and those that had it. */
  protected override answers(): { of: number; right: number } {
    const { of, right } = this.run;
    return { of, right };
  }

  /** Clear of the bars over the last note, and of the staff above where two stand together. */
  protected override tickFoot(): number {
    const { layout } = this.session!, { system } = layout!.notes.find((n) => n.index === this.lastPlace)!;
    const heads = layout!.notes.filter((n) => n.system === system && n.staff === 0);
    const top = Math.min(layout!.systems[system]!.staves[0]!.topLineY, ...heads.flatMap((n) => [n.y - n.headRy, ...(n.stem ? [n.stem.y1, n.stem.y2] : [])]));
    return top - touchRoomAbove(1) * layout!.staffSpace;
  }

  /** While the chopped tune sounds, the bar over each note fills as far as the note was held. */
  protected override sounded(sounds: 'asked' | 'whole', lit: readonly number[]): void {
    if (sounds !== 'asked' || lit.length === 0) return;
    const { tune, chopped } = this.round;
    // from its first note again
    if (lit.includes(0)) this.heardHolds.clear();
    for (const i of lit) this.heardHolds.set(i, chopped.notes[i]!.dur / tune.notes[i]!.dur);
    this.session?.showHolds(this.heardHolds);
  }

  /** The bar over a held note fills while its key is down. */
  override update(): void {
    super.update();
    if (this.phase === 'play' && !this.listening) this.session?.tickTouch(contextOf(this).audio.clock.nowMs(), null);
  }
}
