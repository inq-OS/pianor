import type { Chart } from '../../core/chart';
import { defaultLaneLook, laneY, paceColour, type LaneMark } from '../../core/layout/beatLane';
import type { SteadyRun } from '../../core/steady';
import { contextOf } from '../context';
import type { TuneRound } from './TuneRoundsScene';
import { WholeTuneScene } from './WholeTuneScene';

/**
 * Rounds judged by the time of each key (a steady beat, ft_1_77; a slow pace, ft_1_96): each note's dot on the beat lane tells how
 * it met the beat, and at the end the notes off it stand out on the staff too.
 */
export abstract class PacedTuneScene<S extends string, Step extends { readonly id: S }, Round extends TuneRound & { readonly tune: Chart }> extends WholeTuneScene<S, Step, Round> {
  /** What was played so far, against its beat. */
  protected run!: SteadyRun;
  private marks: ReadonlyMap<number, LaneMark> = new Map();

  protected abstract runNow(): SteadyRun;
  /** Whether the wave runs on over the lane from the last key. */
  protected abstract get waves(): boolean;
  /** The pace the wave shows while the student has yet to begin (a quarter note in ms), where one is asked. */
  protected get leadMs(): number | null {
    return null;
  }
  /** Since when the student may begin, the tune having sounded. */
  private leadSince: number | null = null;

  protected showRound(): void {
    this.openStaff().setLanes([defaultLaneLook('above')]);
  }

  protected measure(): void {
    this.run = this.runNow();
    const { notes } = this.run;
    // the first note is where the beat begins, told once there is another to hold against it
    this.marks = new Map<number, LaneMark>([...(notes.length > 0 ? [[this.round.tune.notes[0]!.tick, { side: 'even', far: false }] as const] : []), ...notes.map(({ tick, side, far }) => [tick, { side, far, arrow: true }] as const)]);
  }

  /** Each note played, those on their beat the right ones; the spread, so a step's band can be held against real playing. */
  protected override answers(): { of: number; right: number; spread?: number } {
    const { played, off, spread, notes } = this.run;
    return { of: played, right: Math.max(0, played - off), ...(notes.length > 0 ? { spread: Math.round(spread * 100) } : {}) };
  }

  /** At the end the notes off their beat stand out on the staff too, in the colour of their dots. */
  protected colourOff(): void {
    if (this.phase !== 'over') return;
    const off = new Map(this.run.notes.filter((n) => n.side !== 'even').map((n) => [n.tick, paceColour(n)]));
    this.session!.staffView?.setPaceColours(new Map(this.round.tune.notes.flatMap((n, i) => { const colour = off.get(n.tick); return colour === undefined ? [] : [[i, colour] as const]; })));
  }

  /** Clear of the beat lane, whose last dot tells of the last note. */
  protected override tickFoot(): number {
    const { layout } = this.session!;
    return laneY(layout!, 0, 'above') - layout!.staffSpace;
  }

  /** The wave runs on from the last key at the pace of the run; before the first key, at the pace asked. */
  override update(): void {
    super.update();
    const now = contextOf(this).audio.clock.nowMs(), { leadMs } = this;
    if (leadMs !== null && this.phase === 'play' && this.run.played === 0 && this.listenAlong?.isPlaying !== true) {
      this.leadSince ??= now;
      this.session?.leadLane(now, this.leadSince, leadMs);
      return;
    }
    this.leadSince = null;
    this.session?.moveLane(now, this.phase === 'play' && this.waves ? this.run.quarterMs : null, this.marks);
  }
}
