import type { Chart } from '../core/chart';
import { haulRound, type HaulRound } from '../core/band/haul';
import { partPieceId } from '../core/band/tune';
import { defaultLaneLook, laneY, paceColour, type LaneMark } from '../core/layout/beatLane';
import type { StepRow } from '../core/learn/rowQuest';
import { nextSteadyRound, STEADY_RULES, STEADY_STEPS, steadyRun, type ChosenSteady, type SteadyRun, type SteadyStep, type SteadyStepId } from '../core/steady';
import type { RoundFor, TransposeTune } from '../core/transpose';
import { contextOf } from './context';
import type { TrainerKind } from './quests/TuneRoundsScene';
import { WholeTuneScene } from './quests/WholeTuneScene';

/**
 * A steady beat (ft_1_77): four bars of a tune the student knows sound with a pace that sways; the student reads and plays them
 * evenly at a pace of their own, each note's dot on the beat lane tells how it met the beat, and at the end the tune sounds
 * even at that pace. A musician of the student's band (ft_1_83) asks for them on the bass of its own tune, which then sounds over
 * the student's beat. The rules are in `core/steady/`, the clock is Pulse's.
 */
export class SteadyScene extends WholeTuneScene<SteadyStepId, SteadyStep, ChosenSteady & Partial<HaulRound>> {
  protected readonly kind: TrainerKind<SteadyStep> = { pay: 'steady', steps: STEADY_STEPS, row: () => STEADY_RULES.row, asked: 'steady.listen', whole: 'steady.whole' };
  /** What was played so far, against its beat. */
  protected run!: SteadyRun;
  private marks: ReadonlyMap<number, LaneMark> = new Map();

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
    const asked = this.askedBand;
    if (asked) {
      const { pieces } = contextOf(this), bass = pieces.find(partPieceId(asked.tune, 'bass'))?.chart, tune = pieces.find(partPieceId(asked.tune, 'tune'))?.chart;
      const round = bass && tune ? haulRound({ bass, tune }, asked.rounds, step, seed) : null;
      return round && { ...round, piece: bass!.id };
    }
    return nextSteadyRound(tunes, who, step, seed);
  }

  protected showRound(): void {
    this.openStaff().setLanes([defaultLaneLook('above')]);
  }

  protected measure(): void {
    this.run = steadyRun(this.round.tune, this.judged, this.step);
    const { notes } = this.run;
    // the first note is where the beat begins, told once the clock has found it
    this.marks = new Map<number, LaneMark>([...(notes.length > 0 ? [[this.round.tune.notes[0]!.tick, { side: 'even', far: false }] as const] : []), ...notes.map(({ tick, side, far }) => [tick, { side, far, arrow: true }] as const)]);
  }

  /** The student's own pace carries the tune at the end. */
  protected override get percent(): number {
    const { bpm } = this.run;
    return this.phase === 'over' && bpm !== null ? (100 * bpm) / this.round.tune.tempoMap[0]!.bpm : 100;
  }

  protected chartOf(sounds: 'asked' | 'whole'): Chart {
    return sounds === 'asked' ? this.round.swaying : (this.round.together ?? this.round.tune);
  }

  protected override placeOf(sounds: 'asked' | 'whole', index: number): number {
    return sounds === 'whole' ? (this.round.beatOf?.[index] ?? index) : index;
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

  /** The wave runs on from the last key at the student's own pace. */
  override update(): void {
    super.update();
    this.session?.moveLane(contextOf(this).audio.clock.nowMs(), this.phase === 'play' ? this.run.quarterMs : null, this.marks);
  }
}
