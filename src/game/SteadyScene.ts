import type { Chart } from '../core/chart';
import { haulRound, type HaulRound } from '../core/band/haul';
import { partPieceId } from '../core/band/tune';
import type { JudgeEvent, NoteEvent, NoteJudged } from '../core/judge';
import { defaultLaneLook, laneY, paceColour, type LaneMark } from '../core/layout/beatLane';
import type { StepRow } from '../core/learn/rowQuest';
import { nextSteadyRound, STEADY_RULES, STEADY_STEPS, steadyRun, type ChosenSteady, type SteadyRun, type SteadyStep, type SteadyStepId } from '../core/steady';
import type { RoundFor, TransposeTune } from '../core/transpose';
import { contextOf } from './context';
import { PlaySession } from './practice/PlaySession';
import { TuneRoundsScene, type TrainerKind } from './quests/TuneRoundsScene';

/**
 * A steady beat (ft_1_77): four bars of a tune the student knows sound with a pace that sways; the student reads and plays them
 * evenly at a pace of their own, each note's dot on the beat lane tells how it met the beat, and at the end the tune sounds
 * even at that pace. A musician of the student's band (ft_1_83) asks for them on the bass of its own tune, which then sounds over
 * the student's beat. The rules are in `core/steady/`, the clock is Pulse's.
 */
export class SteadyScene extends TuneRoundsScene<SteadyStepId, SteadyStep, ChosenSteady & Partial<HaulRound>> {
  protected readonly kind: TrainerKind<SteadyStep> = { pay: 'steady', steps: STEADY_STEPS, row: () => STEADY_RULES.row, asked: 'steady.listen', whole: 'steady.whole' };
  private judged: JudgeEvent[] = [];
  /** What was played so far, against its beat. */
  private run!: SteadyRun;
  private marks: ReadonlyMap<number, LaneMark> = new Map();
  /** The student has struck the first note: from then on nothing else sounds. */
  private begun = false;

  constructor() {
    super('steady');
  }

  protected get progress(): StepRow<SteadyStepId> {
    return contextOf(this).profiles.steadyProgress;
  }

  protected keep(progress: StepRow<SteadyStepId>): Promise<boolean> {
    return contextOf(this).profiles.saveSteady(progress);
  }

  protected makeRound(tunes: readonly TransposeTune[], who: RoundFor, step: SteadyStep, seed: string): (ChosenSteady & Partial<HaulRound>) | null {
    const asked = this.askedBeat;
    if (asked) {
      const { pieces } = contextOf(this), bass = pieces.find(partPieceId(asked.tune, 'bass'))?.chart, tune = pieces.find(partPieceId(asked.tune, 'tune'))?.chart;
      const round = bass && tune ? haulRound({ bass, tune }, asked.rounds, step, seed) : null;
      return round && { ...round, piece: bass!.id };
    }
    return nextSteadyRound(tunes, who, step, seed);
  }

  protected showRound(): void {
    const { tune } = this.round;
    this.begun = false;
    this.judged = [];
    this.measure();
    this.session?.destroy();
    this.session = new PlaySession(this, {
      asWritten: true,
      chart: tune,
      hints: { noteNames: false, fingers: false },
      keyboard: this.judgeKeys,
      awaitedKeys: (step) => contextOf(this).awaited?.(step),
      callbacks: {
        onEvents: (events) => this.heardBy(events),
        onJudged: (event, state) => { this.session?.feedback(event, state); this.answered(event); },
        onCompleted: () => this.finish(),
      },
    });
    this.session.setLanes([defaultLaneLook('above')]);
  }

  /** The first right key begins the tune: what sounds stops, and nothing is redrawn under the student's hands. */
  protected override beforeJudged(event: NoteEvent): void {
    if (this.begun || event.kind !== 'on' || event.velocity === 0 || !this.isRight(event.midi)) return;
    this.begun = true;
    this.hush(event.midi);
  }

  /** What was played is measured again after each key; once the round cannot count, leaving it does not save the row. */
  private heardBy(events: readonly JudgeEvent[]): void {
    const before = this.counts();
    this.judged.push(...events);
    this.measure();
    this.keepMiss(before);
  }

  private measure(): void {
    this.run = steadyRun(this.round.tune, this.judged, this.step);
    const { notes } = this.run;
    // the first note is where the beat begins, told once the clock has found it
    this.marks = new Map<number, LaneMark>([...(notes.length > 0 ? [[this.round.tune.notes[0]!.tick, { side: 'even', far: false }] as const] : []), ...notes.map(({ tick, side, far }) => [tick, { side, far, arrow: true }] as const)]);
  }

  /** While the tune is played, whether it still can. */
  protected counts(): boolean {
    return this.run.holds;
  }

  protected override get inTime(): boolean {
    return this.begun && this.phase === 'play';
  }

  /** The student's own pace carries the tune at the end. */
  protected override get percent(): number {
    const { bpm } = this.run;
    return this.phase === 'over' && bpm !== null ? (100 * bpm) / this.round.tune.tempoMap[0]!.bpm : 100;
  }

  protected chartOf(sounds: 'asked' | 'whole'): Chart {
    return sounds === 'asked' ? this.round.swaying : (this.round.together ?? this.round.tune);
  }

  protected placeOf(sounds: 'asked' | 'whole', index: number): number {
    return sounds === 'whole' ? (this.round.beatOf?.[index] ?? index) : index;
  }

  /** Every note stands on the staff, and none is an empty place. */
  protected override get emptyPlaces(): boolean {
    return false;
  }

  protected get missing(): number[] {
    return [];
  }

  protected override get askedNow(): number[] {
    return this.phase === 'play' ? [...(this.session?.controller.getState().awaiting ?? [])] : [];
  }

  protected get lastPlace(): number {
    const { notes } = this.round.tune;
    return notes.reduce((last, n, i) => (n.tick > notes[last]!.tick ? i : last), 0);
  }

  /** The tick is for a tune that stayed on its beat. */
  protected override get allCame(): boolean {
    return this.run.counts;
  }

  /** Each note played, those on their beat the right ones; the spread, so a step's band can be held against real playing. */
  protected override answers(): { of: number; right: number; spread?: number } {
    const { played, off, spread, notes } = this.run;
    return { of: played, right: Math.max(0, played - off), ...(notes.length > 0 ? { spread: Math.round(spread * 100) } : {}) };
  }

  /** At the end the notes off their beat stand out on the staff too, in the colour of their dots. */
  protected override drawUnder(): void {
    if (this.phase !== 'over') return;
    const off = new Map(this.run.notes.filter((n) => n.side !== 'even').map((n) => [n.tick, paceColour(n)]));
    this.session!.staffView?.setPaceColours(new Map(this.round.tune.notes.flatMap((n, i) => { const colour = off.get(n.tick); return colour === undefined ? [] : [[i, colour] as const]; })));
  }

  /** Clear of the beat lane, whose last dot tells of the last note. */
  protected override tickFoot(): number {
    const { layout } = this.session!;
    return laneY(layout!, 0, 'above') - layout!.staffSpace;
  }

  protected isRight(midi: number): boolean {
    return this.askedNow.some((i) => this.round.tune.notes[i]!.midi === midi);
  }

  /** A wrong key shows on the staff as anywhere; there is nothing else it missed. */
  protected missOf(): null {
    return null;
  }

  protected override meantFor(event: NoteJudged): number {
    return event.verdict === 'wrong' ? this.askedNow[0]! : event.noteIndex;
  }

  /** The wave runs on from the last key at the student's own pace. */
  override update(): void {
    super.update();
    this.session?.moveLane(contextOf(this).audio.clock.nowMs(), this.phase === 'play' ? this.run.quarterMs : null, this.marks);
  }
}
