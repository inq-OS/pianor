import type { HelpColours } from '../../core/help/topics';
import type { Chart } from '../../core/chart';
import type { JudgeEvent, NoteEvent, NoteJudged, WrongNoteJudged } from '../../core/judge';
import { gapSlots } from '../../core/layout/gapSlots';
import { scoreColour } from '../../core/layout/scoreColour';
import { gapCharts, heldFrom } from '../../core/learn/gaps';
import { TRANSPOSE_RULES } from '../../core/transpose';
import { contextOf } from '../context';
import { ClockRun } from '../practice/ClockRun';
import { PlaySession } from '../practice/PlaySession';
import type { Bitmap } from '../ui/pixel/bitmap';
import { TOOL_ICONS } from '../ui/pixel/toolArt';
import { SharpImage } from '../ui/sharp/SharpImage';
import { beatMark } from '../ui/sharp/transposeShapes';
import { STAFF_TOP } from './FourBarsScene';
import { TuneRoundsScene, type TuneRound } from './TuneRoundsScene';

/** A beat counted in, in art pixels: larger than a mark, to be read from the keys. */
const BEAT = 18;

/** What stands on the staff: the written line and then the one with the missing notes, whose first note is note `movedFrom`; the notes asked, by their index in it. */
export interface LinesPage {
  readonly chart: Chart;
  readonly asked: readonly number[];
  readonly movedFrom: number;
}

/** What these rounds read of a step: whether the second line stands, and whose pace it is. */
export interface LineStep<S> {
  readonly id: S;
  readonly line: 'fills' | 'none';
  readonly pace: 'own' | 'clock';
}

/**
 * Rounds in which a known tune stands over the same bars made into something else, with notes missing there: in another key
 * (transposing, ft_1_72) or in the other colour (major and minor, ft_1_76). Which note is asked, by which hand, and where each
 * stands is the same in both. In the last steps the second line stands only once it was played: the student reads the one and
 * plays the other, at their own pace, and at last on the clock, which their right first key starts with a bar counted in.
 */
export abstract class TwoLineRoundsScene<S extends string, Step extends LineStep<S>, Round extends TuneRound & { readonly asked: readonly number[] }> extends TuneRoundsScene<S, Step, Round> {
  protected page!: LinesPage;
  /** Where each note of the page stands in the staff's own order, the missing ones first (`gapCharts`). */
  protected place: readonly number[] = [];
  /** The missing notes that are back, by their place among the asked; on the clock also those that went by. */
  private returned = new Set<number>();
  /** On the clock, those that went by. */
  private lost = new Set<number>();
  /** The chart that sets the staff's size all round long, where that is not the page itself. */
  private widest: Chart | undefined;
  private beatShown: SharpImage | null = null;
  /** The clock of a round in time, once it was started. */
  private run: ClockRun | null = null;

  /** The page with both lines, and its lines: the one read and the one played. */
  protected abstract makePage(): LinesPage;
  protected abstract get written(): Chart;
  protected abstract get played(): Chart;

  /** The round is played off the written line alone. */
  protected get offPage(): boolean {
    return this.step.line === 'none' && this.phase === 'play';
  }

  protected override get emptyPlaces(): boolean {
    return !this.offPage;
  }

  protected override get ownTempo(): boolean {
    return this.step.pace === 'clock';
  }

  protected override get percent(): number {
    return this.ownTempo ? TRANSPOSE_RULES.pace * 100 : super.percent;
  }

  /** A round in time colours no note while it runs. */
  override helpColours(): HelpColours | null {
    return this.inTime ? null : super.helpColours();
  }

  protected override get inTime(): boolean {
    return this.run !== null && this.phase === 'play';
  }

  /** Nothing of the round before is left. */
  protected clearRound(): void {
    this.stopClock();
    this.returned = new Set();
    this.lost = new Set();
    this.widest = undefined;
  }

  /** The staff of the round as it stands, from now on as large as `widest` lets it be. */
  protected showStaff(widest = this.widest): void {
    this.widest = widest;
    const { offPage, inTime, round: { asked } } = this;
    const both = this.makePage();
    this.page = offPage ? { chart: this.written, asked, movedFrom: 0 } : both;
    const { judged, shown, place } = gapCharts(this.page.chart, this.page.asked, offPage ? this.played : undefined);
    this.place = place;
    this.session?.destroy();
    this.session = new PlaySession(this, {
      asWritten: true,
      // one line stands as large as two would, so the second finds its place at the end
      chart: judged, section: { whole: widest ?? (offPage ? both.chart : shown), first: 0 }, shown: { chart: shown, faint: [] }, gaps: true,
      hints: { noteNames: false, fingers: false },
      keyboard: this.judgeKeys,
      awaitedKeys: (step) => contextOf(this).awaited?.(step && { ...step, others: this.rightStarts() }),
      ...(inTime ? { tempo: { percent: this.percent, scoreView: 'off', start: 'anyKey' } } : {}),
      callbacks: {
        onJudged: (event, state) => {
          // read in one key and played in another, a wrong key has no place on the line
          if (!offPage || event.verdict === 'correct') this.session?.feedback(event, state);
          this.answered(event);
        },
        onEvents: (events) => this.wentBy(events),
        onCompleted: () => this.finish(),
      },
    });
  }

  /** Every key that starts the tune right while several do, for the keys of a short piano (ft_1_89 rule 7). */
  protected rightStarts(): number[] {
    return [];
  }

  /** The right first key starts a round in time: it is counted in, and the tune comes from its first note. */
  protected override beforeJudged(event: NoteEvent): void {
    if (this.step.pace === 'own' || this.run || event.kind !== 'on' || event.velocity === 0 || !this.isRight(event.midi)) return;
    this.run = new ClockRun(contextOf(this).audio, (beat) => this.showBeat(beat));
    this.showStaff();
    this.hush(event.midi);
  }

  /** One key may stand for a note of each hand. */
  protected override answered(event: NoteJudged): void {
    if (event.verdict === 'correct') for (const i of this.askedNow) if (this.keyOf(i) === event.midi) this.returned.add(i);
    super.answered(event);
  }

  /** On the clock a note not played in its time went by, and the tune with it. */
  private wentBy(events: readonly JudgeEvent[]): void {
    for (const event of events) {
      if (event.type !== 'NoteMissed') continue;
      const before = this.counts();
      this.returned.add(event.noteIndex);
      this.lost.add(event.noteIndex);
      this.missed.add(event.noteIndex);
      this.slipped.add(event.noteIndex);
      this.keepMiss(before);
    }
  }

  /** The line played off the page stands under the one read, once it was played: the notes that came in their time as played, the others plain. */
  protected override finish(): void {
    const { offPage } = this;
    this.stopClock();
    super.finish();
    // not inside the judge's own call
    if (offPage) this.time.delayedCall(0, () => { if (this.phase === 'over') this.showBoth(); });
  }

  private showBoth(): void {
    this.page = this.makePage();
    const { judged, shown, place } = gapCharts(this.page.chart, this.page.asked);
    this.place = place;
    this.session?.destroy();
    this.session = new PlaySession(this, {
      asWritten: true,
      chart: judged, section: { whole: this.widest ?? shown, first: 0 }, shown: { chart: shown, faint: [] }, noCursor: true,
      done: this.page.asked.map((i, k) => ({ at: place[i]!, k })).filter(({ k }) => !this.lost.has(k)).map(({ at }) => at),
      hints: { noteNames: false, fingers: false }, keyboard: this.judgeKeys, callbacks: { onJudged: () => undefined, onCompleted: () => undefined },
    });
    this.redraw();
  }

  /** The clock runs the tune on, note after note. */
  override update(): void {
    super.update();
    const { run, session } = this;
    if (run && session && this.phase === 'play') run.tick(session);
  }

  /** The beat counted in, over the first note, in place of its `?`. */
  private showBeat(beat: number | null): void {
    this.beatShown?.destroy();
    this.beatShown = null;
    // a new round's notes are not on the staff of the one before
    if (beat === null) return;
    const { session } = this, { scale } = this.px, slot = session?.layout ? gapSlots(session.layout, this.askedNow)[0] : undefined;
    if (!slot) return;
    this.beatShown = new SharpImage(this, (slot.x + slot.w / 2) / scale - BEAT / 2, STAFF_TOP + slot.y / scale - BEAT - 1, beatMark(beat, BEAT), new Map(), this.root.scaleX).setName('beat');
    this.overStaff().add(this.beatShown);
  }

  protected override get stepSign(): Bitmap | null {
    return this.step.pace === 'clock' ? TOOL_ICONS.click : null;
  }

  /** Notes that went by, in the colour of a missed note. */
  protected get lostInks(): Map<number, number> {
    return new Map(this.phase === 'over' ? [...this.lost].map((i) => [i, scoreColour(null, true)!]) : []);
  }

  protected override get allCame(): boolean {
    return this.lost.size === 0;
  }

  private stopClock(): void {
    this.showBeat(null);
    this.run?.stop();
    this.run = null;
  }

  override create(): void {
    // the scene is one object for every visit: a round left on the clock leaves nothing behind
    this.events.once('shutdown', () => this.stopClock());
    super.create();
  }

  /** The key of the missing note `i`. */
  protected keyOf(i: number): number {
    return this.played.notes[this.round.asked[i]!]!.midi;
  }

  protected get missing(): number[] {
    return this.round.asked.map((_, i) => i).filter((i) => !this.returned.has(i));
  }

  protected override get askedNow(): number[] {
    const { missing } = this, { asked } = this.round, at = (i: number) => this.played.notes[asked[i]!]!.tick;
    return missing.filter((i) => at(i) === at(missing[0]!));
  }

  /** Of two hands' notes the one nearest the key; on the clock the one the judge heard it for, which may be the one just played. */
  protected override meantFor(event: WrongNoteJudged): number {
    if (this.inTime) {
      const ticks = this.round.asked.map((i) => this.played.notes[i]!.tick);
      return ticks.indexOf([...new Set(ticks)].sort((a, b) => a - b)[event.stepIndex]!);
    }
    const far = (i: number) => Math.abs(this.keyOf(i) - event.midi);
    return this.askedNow.reduce((a, b) => (far(b) < far(a) ? b : a));
  }

  protected override get unseen(): number[] {
    if (!this.emptyPlaces) return [];
    const { missing } = this;
    return [...missing, ...heldFrom(this.page.chart, missing.map((i) => this.page.asked[i]!)).map((i) => this.place[i]!)];
  }

  protected get lastPlace(): number {
    return this.round.asked.length - 1;
  }

  /** The notes asked that had a wrong key first, by their index in the bars played. */
  protected get missedNotes(): Set<number> {
    return new Set([...this.missed].map((i) => this.round.asked[i]!));
  }
}
