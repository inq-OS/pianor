import { playedMs, type Chart } from '../core/chart';
import type { Bars } from '../core/learn/fourBars';
import { handChart } from '../core/learn/plan';
import { afterMiss, type RowProgress } from '../core/learn/rowQuest';
import { SIDE_QUEST_RULES } from '../core/learn/sideQuests';
import { afterSlipRound, isTimeStep, type SlipStep } from '../core/learn/slipProgress';
import { afterBar, slipLit, slipRound, slipSteps, type SlipRound } from '../core/learn/slipQuest';
import { sliceChart } from '../core/chart/section';
import { shownWithPiece } from '../core/learn/view';
import { t, type StringKey } from '../core/text/strings';
import { exampleRate } from './exampleSpeed';
import { FourBarsScene, LISTEN_AFTER_MS, MARK, NO_KEYS, STAFF_TOP, type QuestKind } from './quests/FourBarsScene';
import { createBitmap } from './ui/pixel/bitmap';
import { C } from './ui/pixel/palette';
import { SharpImage } from './ui/sharp/SharpImage';
import { slipFrame, slipKind, slipLengths, slipMark, type SlipMark } from './ui/sharp/slipShapes';

/** The frame round a bar to press is faint: the notes stay what is read. */
const FRAME_ALPHA = 0.35;
/** The picture of a wrong length under the staff: its height, and how far under the lowest line or note it stands, in staff spaces. */
const LENGTHS = { height: 1.2, under: 1 } as const;
/** The sign of what is wrong, left of the count, in art pixels. */
const KIND = { size: 9, gap: 5 } as const;

/**
 * The Ear quest, "spot the slip" (ft_1_68 rule 4): four bars of the piece sound with one note wrong, its key or its length, while
 * the staff stands as written. The student presses the bar, sees what was heard, and plays the bar as written until every key is
 * right, and the rhythm too where that was the slip. The rules are in `core/learn/slipQuest.ts` and `slipProgress.ts`; this scene draws and forwards.
 */
export class SpotTheSlipScene extends FourBarsScene<SlipStep, SlipRound> {
  protected readonly quest: QuestKind = { id: 'ear', pay: 'slip', listen: 'slip.listen', need: () => SIDE_QUEST_RULES.slipRow };
  /** The places pressed that did not hold the slip. */
  private missed = new Set<number>();
  /** The bars can be pressed: from the end of the first one heard, so a stray press while nothing was heard costs nothing. */
  private open = false;
  /** Times the found bar was played to its end with every key right. */
  private tries = 0;
  /** The latest of them had the wrong rhythm: the sign of a length stands over the bar. */
  private offRhythm = false;
  /** Runs out when the bar as written is to sound by itself. */
  private example: Phaser.Time.TimerEvent | null = null;
  /** Runs out when the first bar was heard. */
  private firstBar: Phaser.Time.TimerEvent | null = null;

  constructor() {
    super('spotTheSlip');
  }

  protected stepsOf(piece: Chart): SlipStep[] {
    return slipSteps(piece);
  }

  protected makeRound(step: SlipStep, seed: string, last: string | undefined): SlipRound {
    return slipRound(this.piece, step, seed, last)!;
  }

  protected startFind(): void {
    const { written, hand, step } = this.round;
    this.missed = new Set();
    this.lit = slipLit(this.steps, step);
    this.open = false;
    this.show({ chart: handChart(written, hand), keyboard: NO_KEYS, callbacks: { onJudged: () => undefined, onCompleted: () => undefined } });
  }

  protected listen(): void {
    if (this.phase === 'play') {
      // from its first key again, or the wait would count as rhythm
      this.fromFirstKey();
      this.playWritten();
      return;
    }
    const { heard } = this.round;
    // a hidden tab stops the timer below, not the sound
    this.playOut(heard, () => this.openBars());
    this.openAfterFirst();
  }

  /** The bars take a press once the first of them was heard. */
  private openAfterFirst(): void {
    const { heard, places } = this.round;
    this.firstBar?.remove();
    this.firstBar = this.open ? null : this.time.delayedCall(playedMs(heard, heard.bars[places[0]!.to]!.endTick) / exampleRate(this), () => this.openBars());
  }

  protected override playAnew(): void {
    super.playAnew();
    if (this.phase === 'find') this.openAfterFirst();
  }

  protected override stopListening(keep?: number): void {
    this.firstBar?.remove();
    this.firstBar = null;
    super.stopListening(keep);
  }

  /** The bars take a press from here on: each gets its frame and its mark. */
  private openBars(): void {
    if (this.open || this.phase !== 'find') return;
    this.open = true;
    this.redraw();
  }

  override update(): void {
    // the bar as written lights its notes, which stand first on the staff while they are played
    const written = this.phase === 'play' && this.listenAlong?.isPlaying ? this.listenAlong.changed() : undefined;
    if (written) this.session?.staffView?.setCursor(written.length > 0 ? [...written] : null);
    const lit = this.phase === 'find' && this.lit ? this.listenAlong?.changed() : undefined;
    if (lit) this.session?.staffView?.setCursor(lit.length > 0 ? lit.map((i) => this.round.lights[i]!) : null);
  }

  /** A press on a place (rule 4): the first one decides whether the round counts, a wrong one lets the bars sound again, lit. */
  private press(place: number): void {
    if (this.phase !== 'find' || !this.open || this.missed.has(place)) return;
    if (place === this.round.place) {
      this.example?.remove();
      this.tries = 0;
      this.offRhythm = false;
      // a wrong length has no wrong key to show: its two lengths stand under the staff (`drawLengths`)
      if (this.round.time) this.startBars();
      else this.startBars(this.round);
      return;
    }
    this.listenAlong?.stop();
    if (this.missed.size === 0) this.keep(afterMiss(this.progress));
    this.missed.add(place);
    this.lit = true;
    this.redraw();
    this.listenSoon(LISTEN_AFTER_MS);
  }

  protected get playBars(): Bars {
    return this.round.places[this.round.place]!;
  }

  /** Every key right, and after a wrong length the written rhythm too, asked `timeTries` times at most so no round stands still. */
  protected override barsEnd(wrong: number): boolean {
    this.offRhythm = false;
    if (!super.barsEnd(wrong)) return false;
    this.tries += 1;
    const { offRhythm, over } = afterBar(this.round.time, this.line.ms, this.tries);
    this.offRhythm = offRhythm;
    return over;
  }

  /** After a wrong rhythm the bar sounds as written, to be copied, once the last key has rung; the student's first key ends it. */
  protected override playedAgain(): void {
    if (!this.offRhythm) return;
    this.example?.remove();
    this.example = this.time.delayedCall(LISTEN_AFTER_MS, () => { if (this.phase === 'play' && this.line.ms.length === 0 && this.line.wrong === 0) this.playWritten(); });
  }

  private playWritten(): void {
    this.example?.remove();
    this.example = null;
    const { written, hand } = this.round, { from, to } = this.playBars;
    this.playOut(handChart(sliceChart(written, from, to), hand));
  }

  protected override get listenLabel(): StringKey {
    if (!this.round.time) return this.quest.listen;
    return this.phase === 'play' ? 'slip.listenWritten' : 'slip.listenTime';
  }

  /** The bar found can be heard as written while its rhythm is asked. */
  protected override get canListen(): boolean {
    return super.canListen || (this.phase === 'play' && this.round.time !== undefined);
  }

  protected override drawKind(x: number, y: number): void {
    const kind = isTimeStep(this.round.step) ? 'time' : 'key';
    this.root.add(new SharpImage(this, x - KIND.gap - KIND.size, y - 1, slipKind(kind, KIND.size), new Map(), this.root.scaleX).setName(`slipKind:${kind}`));
  }

  protected outcome(): { counted: boolean; asked: string } {
    return { counted: this.missed.size === 0, asked: this.round.slip };
  }

  /** One thing to find: its bar. */
  protected answers(): { of: number; right: number; wrong: number } {
    const wrong = this.missed.size, of = this.phase !== 'find' || wrong > 0 ? 1 : 0;
    return { of, right: wrong === 0 ? of : 0, wrong };
  }

  protected afterRound(progress: RowProgress<SlipStep>, counted: boolean, asked: string): RowProgress<SlipStep> {
    return afterSlipRound(progress, this.round.step, counted, asked);
  }

  protected drawMarks(layer: Phaser.GameObjects.Container): void {
    this.round.places.forEach((_, place) => this.drawPlace(place, layer));
    this.drawLengths(layer);
  }

  /** Under the note of a wrong length, once its bar is found: how long it stands as written, and how long it stood. */
  private drawLengths(layer: Phaser.GameObjects.Container): void {
    const { round, session } = this, layout = session?.layout;
    if (!round.time || this.phase === 'find' || !layout) return;
    const { from, to } = this.playBars, { track, tick } = round.written.notes[round.note]!;
    const { notes } = shownWithPiece(round.written, { firstBar: from, lastBar: to, ...(round.hand ? { hand: round.hand } : {}) }).chart;
    const at = notes.findIndex((n) => n.track === track && n.tick === tick);
    const glyph = layout.notes.find((n) => n.index === at), next = layout.notes.find((n) => n.index === at + 1);
    if (!glyph || !next) return;
    const { scale } = this.px, S = layout.staffSpace, bar = layout.bars.find((b) => b.index === glyph.bar)!;
    const written = next.x - glyph.x, heard = Math.min(written * (round.time.heard / round.time.written), bar.x + bar.width - glyph.x);
    const low = Math.max(layout.systems[glyph.system]!.bottomLineY, ...layout.notes.filter((n) => n.bar === glyph.bar).flatMap((n) => [n.y, ...(n.stem ? [n.stem.y1, n.stem.y2] : [])]));
    layer.add(new SharpImage(this, glyph.x / scale, STAFF_TOP + (low + LENGTHS.under * S) / scale, slipLengths(written / scale, heard / scale, (LENGTHS.height * S) / scale), new Map(), this.root.scaleX).setName('slipLengths'));
  }

  /** What stands over a place, and the press on it while the bar is looked for. */
  private drawPlace(place: number, layer: Phaser.GameObjects.Container): void {
    const box = this.placeBox(this.round.places[place]!);
    if (!box) return;
    const here = place === this.round.place && this.phase !== 'find';
    const asked = this.phase === 'find' && this.open && !this.missed.has(place);
    const mark: SlipMark | null = here ? (this.again ? 'again' : 'tick') : this.missed.has(place) ? 'cross' : asked ? 'ask' : null;
    if (asked) {
      layer.add(new SharpImage(this, box.x + 1, box.y, slipFrame(box.w - 2, box.h), new Map(), this.root.scaleX).setAlpha(FRAME_ALPHA).setName(`slipFrame:${place}`));
      const label = t('slip.bar', { n: place + 1 });
      this.button({ x: box.x + box.w / 2, y: box.y + box.h / 2, label, tooltip: label, width: box.w, height: box.h, picture: createBitmap(Math.ceil(box.w), Math.ceil(box.h)), onClick: () => this.press(place) });
    }
    // a length is still wrong: beside the loop, or at the end in the tick's place
    if (here && this.offRhythm) {
      layer.add(new SharpImage(this, box.x + box.w / 2 + (this.again ? MARK * 0.7 : -MARK / 2), box.markY, slipKind('time', MARK, C.umberDark), new Map(), this.root.scaleX).setName(`slipMark:${place}:time`));
      if (!this.again) return;
    }
    if (mark) layer.add(new SharpImage(this, box.x + (box.w - MARK) / 2, box.markY, slipMark(mark, MARK), new Map(), this.root.scaleX).setName(`slipMark:${place}:${mark}`));
  }
}
