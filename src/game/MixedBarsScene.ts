import type { Chart } from '../core/chart';
import type { Bars } from '../core/learn/fourBars';
import { gapCharts } from '../core/learn/gaps';
import type { MixStep } from '../core/learn/mendProgress';
import { liesNow, mixedChart, mixRound, partHeardMs, partOf, partPlayed, type MixRound } from '../core/learn/mixQuest';
import { partSpan } from '../core/layout/partSpan';
import type { NoteJudged, PlayState } from '../core/judge';
import { contextOf } from './context';
import { MARK, NO_KEYS, type PlaceBox } from './quests/FourBarsScene';
import { MendQuestScene } from './quests/MendQuestScene';
import { SharpImage } from './ui/sharp/SharpImage';
import { slipFrame, slipMark, type SlipMark } from './ui/sharp/slipShapes';

const FRAME_ALPHA = 0.5;
/** A frame goes with the bar just played to its place, and all the `?` blink at a key that begins no bar (ms). */
const MOVE_MS = 450;
const BLINK_MS = 130;
/** A bar left half way waits this long before it is played from its start again (ms). */
const HALF_WAY_MS = 10_000;

/**
 * The Mend quest's other damage, "the bars mixed up" (ft_1_68 rule 6): four bars sound as written and lie on the staff in another
 * order. The student plays them in the order they sounded; each bar played moves to its place, and then the phrase is played as it
 * should be. The rules are in `core/learn/mixQuest.ts` and `mendProgress.ts`; this scene draws and forwards.
 */
export class MixedBarsScene extends MendQuestScene<MixStep, MixRound> {
  /** The parts back in their places, and the notes of the part asked now that were played, by their index in `written`. */
  private placed = 0;
  private played = new Set<number>();
  /** The parts played before their turn, since the last right one. */
  private wrongParts = new Set<number>();
  /** The staff's own order of the notes (`gapCharts`), and the chart it draws. */
  private place: readonly number[] = [];
  private shown!: Chart;
  /** The `?` over the loose parts. */
  private asks: SharpImage[] = [];

  constructor() {
    super('mixedBars');
  }

  protected makeRound(step: MixStep, seed: string, last: string | undefined): MixRound {
    return mixRound(this.piece, step, seed, last)!;
  }

  protected override startFind(): void {
    this.placed = 0;
    this.played = new Set();
    this.wrongParts = new Set();
    // the light where the bars lie tells their order: only the first step has it
    this.lit = this.round.step === 'follow';
    super.startFind();
  }

  /** The staff with its parts as they lie now: the judge waits for the loose ones in the order they sounded, once the keys count. */
  protected showStaff(): void {
    const { written, parts } = this.round;
    const loose = written.notes.flatMap((_, i) => (partOf(this.round, i) >= this.placed ? [i] : [])).sort((a, b) => written.notes[a]!.tick - written.notes[b]!.tick);
    const { judged, shown, place } = gapCharts(written, loose);
    this.place = place;
    this.shown = mixedChart(shown, parts, liesNow(this.round, this.placed));
    this.show({
      chart: judged, section: { whole: this.shown, first: 0 }, shown: { chart: this.shown, faint: [] }, noCursor: true, asWritten: true,
      done: written.notes.flatMap((_, i) => { const part = partOf(this.round, i); return part >= 0 && part < this.placed ? [place[i]!] : []; }),
      keyboard: this.open ? this.heardKeys() : NO_KEYS,
      ...(this.open ? { awaitedKeys: (step) => contextOf(this).awaited?.(step) } : {}),
      callbacks: { onJudged: (event, state) => this.answered(event, state), onCompleted: () => undefined },
    });
  }

  protected firstHeardMs(): number {
    return partHeardMs(this.round, 0);
  }

  protected askedBars(): Bars | null {
    const { written, parts } = this.round, part = parts[this.placed];
    if (!part) return null;
    const bar = written.bars.findIndex((b) => part.from >= b.startTick && part.from < b.endTick);
    return { from: bar, to: bar };
  }

  protected askedUntil(): number {
    return this.round.parts[this.placed]!.to;
  }

  protected rightKeys(): readonly number[] {
    const { notes } = this.round.written;
    const left = notes.flatMap((n, i) => (partOf(this.round, i) === this.placed && !this.played.has(i) ? [n] : []));
    const first = Math.min(...left.map((n) => n.tick));
    return left.filter((n) => n.tick === first).map((n) => n.midi);
  }

  protected override get remindAfterMs(): number {
    return this.played.size > 0 ? HALF_WAY_MS : super.remindAfterMs;
  }

  /** A part left half way sounds again from its start, and so it is played: its notes are open again. */
  protected override beforeSound(): void {
    if (this.played.size === 0) return;
    this.played = new Set();
    this.showStaff();
  }

  /** A bar played too soon may be the next one: its cross goes once the right one was heard again. */
  protected override askedHeard(): void {
    this.wrongParts = new Set();
    this.redraw();
  }

  /** The last part has no choice left. */
  protected get choices(): number {
    return this.round.parts.length - 1;
  }

  protected get answeredNow(): number {
    return Math.min(this.placed, this.choices);
  }

  private answered(event: NoteJudged, state: PlayState): void {
    const { written, parts } = this.round;
    const noteOf = (judged: number) => this.place.indexOf(judged);
    if (event.verdict === 'correct') {
      this.session?.feedback(event, state);
      this.played.add(noteOf(event.noteIndex));
      const whole = written.notes.every((_, i) => partOf(this.round, i) !== this.placed || this.played.has(i));
      if (whole) this.settle(event.midi);
      else this.goOn(event.midi);
      return;
    }
    const note = noteOf(state.awaiting[0]!);
    const other = partPlayed(this.round, this.placed, note, event.midi);
    // nothing marks the bar asked while no key of it was played: that would tell which it is
    if (this.played.size > 0) this.session?.feedback(event, state);
    if (other === null) {
      if (this.played.size > 0) {
        this.goOn(event.midi);
        return;
      }
      this.soundAgain(event.midi);
      this.tweens.add({ targets: this.asks, alpha: 0.2, duration: BLINK_MS, yoyo: true, repeat: 1 });
      return;
    }
    this.wrongParts.add(other);
    if (this.placed < parts.length - 1) this.miss(this.placed, event.midi);
  }

  /** The part asked now was played: it moves to its place, not inside the judge's own call. */
  private settle(midi: number): void {
    const from = this.partBox(liesNow(this.round, this.placed).indexOf(this.placed));
    this.placed += 1;
    this.played = new Set();
    this.wrongParts = new Set();
    this.time.delayedCall(0, () => {
      if (this.phase !== 'find') return;
      if (this.askedBars()) this.showStaff();
      this.goOn(midi);
      this.moveFrame(from, this.partBox(this.placed - 1));
      this.putRight();
    });
  }

  override update(): void {
    // unlit, only what stands in its place is followed: a loose bar that lights up is told
    const now = this.soundingNow()?.filter((i) => this.lit || partOf(this.round, i) < this.placed);
    if (now) this.session?.staffView?.setCursor(now.length > 0 ? now.map((i) => this.place[i]!) : null);
  }

  /** The eye follows the bar just played from where it lay to its place. */
  private moveFrame(from: PlaceBox | null, to: PlaceBox | null): void {
    if (!from || !to || (from.x === to.x && from.y === to.y)) return;
    const frame = new SharpImage(this, from.x + 1, from.y, slipFrame(from.w - 2, from.h, true), new Map(), this.root.scaleX).setName('partMoves');
    this.overStaff().add(frame);
    this.tweens.add({ targets: frame, x: to.x + 1, y: to.y, duration: MOVE_MS, ease: 'Cubic.InOut', onComplete: () => frame.destroy() });
  }

  protected get playBars(): Bars {
    const { written, parts } = this.round, start = parts[0]!.from, end = parts.at(-1)!.to;
    return { from: written.bars.findIndex((b) => b.startTick === start), to: written.bars.findIndex((b) => b.endTick === end) };
  }

  protected override barsEnd(wrong: number): boolean {
    return this.phraseEnds(wrong);
  }

  protected drawMarks(layer: Phaser.GameObjects.Container): void {
    this.asks = [];
    if (this.phase === 'find') liesNow(this.round, this.placed).forEach((part, place) => this.drawPart(part, place, layer));
    this.drawAgain(layer);
  }

  /** What stands over the part lying at `place`: a tick once it is where it belongs, else a frame and its `?`, or a cross when it was played too soon. */
  private drawPart(part: number, place: number, layer: Phaser.GameObjects.Container): void {
    const box = this.partBox(place);
    if (!box) return;
    const loose = part >= this.placed;
    if (loose) layer.add(new SharpImage(this, box.x + 1, box.y, slipFrame(box.w - 2, box.h), new Map(), this.root.scaleX).setAlpha(FRAME_ALPHA).setName(`part:${part}`));
    const mark: SlipMark | null = !loose ? 'tick' : this.wrongParts.has(part) ? 'cross' : this.open ? 'ask' : null;
    if (!mark) return;
    const image = new SharpImage(this, box.x + (box.w - MARK) / 2, box.markY, slipMark(mark, MARK), new Map(), this.root.scaleX).setName(`partMark:${part}:${mark}`);
    layer.add(image);
    if (mark === 'ask') this.asks.push(image);
  }

  /** The `place`th stretch of the staff that parts lie on. */
  private partBox(place: number): PlaceBox | null {
    const layout = this.session?.layout, at = this.round.parts[place]!;
    if (!layout) return null;
    const bar = this.shown.bars.findIndex((b) => at.from >= b.startTick && at.from < b.endTick);
    return this.placeBox({ from: bar, to: bar }, partSpan(layout, this.shown, at.from, at.to));
  }
}
