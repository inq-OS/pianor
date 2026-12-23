import { tickToMs, type Chart } from '../core/chart';
import type { Bars } from '../core/learn/fourBars';
import { handChart } from '../core/learn/plan';
import { afterMiss, type RowProgress } from '../core/learn/rowQuest';
import { SIDE_QUEST_RULES } from '../core/learn/sideQuests';
import { afterSlipRound, type SlipStep } from '../core/learn/slipProgress';
import { slipLit, slipRound, slipSteps, type SlipRound } from '../core/learn/slipQuest';
import { t } from '../core/text/strings';
import { FourBarsScene, LISTEN_AFTER_MS, MARK, NO_KEYS, type QuestKind } from './quests/FourBarsScene';
import { createBitmap } from './ui/pixel/bitmap';
import { SharpImage } from './ui/sharp/SharpImage';
import { slipFrame, slipMark, type SlipMark } from './ui/sharp/slipShapes';

/** The frame round a bar to press is faint: the notes stay what is read. */
const FRAME_ALPHA = 0.35;

/**
 * The Ear quest, "spot the slip" (ft_1_68 rule 4): four bars of the piece sound with one note wrong while the staff stands as
 * written. The student presses the bar, sees the key that was heard, and plays the bar as written until every key is right. The
 * rules are in `core/learn/slipQuest.ts` and `slipProgress.ts`; this scene draws and forwards.
 */
export class SpotTheSlipScene extends FourBarsScene<SlipStep, SlipRound> {
  protected readonly quest: QuestKind = { id: 'ear', pay: 'slip', listen: 'slip.listen', need: () => SIDE_QUEST_RULES.slipRow };
  /** The places pressed that did not hold the slip. */
  private missed = new Set<number>();
  /** The bars can be pressed: from the end of the first one heard, so a stray press while nothing was heard costs nothing. */
  private open = false;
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
    const { heard, places } = this.round;
    // a hidden tab stops the timer below, not the sound
    this.playOut(heard, () => this.openBars());
    this.firstBar?.remove();
    this.firstBar = this.open ? null : this.time.delayedCall(tickToMs(heard.tempoMap, heard.bars[places[0]!.to]!.endTick, heard.ppq), () => this.openBars());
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
    const lit = this.phase === 'find' && this.lit ? this.listenAlong?.changed() : undefined;
    if (lit) this.session?.staffView?.setCursor(lit.length > 0 ? lit.map((i) => this.round.lights[i]!) : null);
  }

  /** A press on a place (rule 4): the first one decides whether the round counts, a wrong one lets the bars sound again, lit. */
  private press(place: number): void {
    if (this.phase !== 'find' || !this.open || this.missed.has(place)) return;
    if (place === this.round.place) {
      this.startBars(this.round);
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
    if (mark) layer.add(new SharpImage(this, box.x + (box.w - MARK) / 2, box.markY, slipMark(mark, MARK), new Map(), this.root.scaleX).setName(`slipMark:${place}:${mark}`));
  }
}
