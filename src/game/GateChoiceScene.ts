import type Phaser from 'phaser';
import type { SpotStage } from '../core/learn/spots';
import { t } from '../core/text/strings';
import { contextOf } from './context';
import { closeOverlay, settleOverlay, CANCELLED, type OverlayOutcome } from './scenes';
import { createBitmap } from './ui/pixel/bitmap';
import { C, PALETTE } from './ui/pixel/palette';
import type { PianoTarget } from './ui/piano/PianoNavigator';
import { PixelScene } from './ui/pixel/PixelScene';
import { grindShape, playShape } from './ui/sharp/grindShapes';
import type { SharpIcon } from './ui/sharp/shapes';
import { SharpImage } from './ui/sharp/SharpImage';

/** How dark the paused screen under the choice gets: it stays in sight, as the choice is about its gate. */
const DIM_ALPHA = 0.45;
/** The two choices' sizes across, the grind the bigger, and the room between them and to the screen's edges (art pixels). */
const PLAY = 30;
const GRIND = 42;
const GAP = 12;
const EDGE = 6;

export interface GateChoiceData {
  /** The gate's stage and the mistakes counted under it. */
  stage: SpotStage;
  count: number;
  /** The gate's middle on the screen under it (art pixels): the choice stands over it. */
  at: { x: number; y: number };
}

/**
 * A press on a gate with counted mistakes (ft_1_67 rule 10): two round choices over the gate and no words (d312), play the
 * stage again, or grind the mistakes, the lit, bigger one that a key on the piano or Enter picks. A press beside them, or Esc,
 * goes back. The overlay only returns the choice.
 */
export class GateChoiceScene extends PixelScene {
  protected override sharpText = true;
  protected override framed = false;
  protected override keyboardNavigation = true;
  /** The lowest key puts the choice away, as Esc does (ft_1_90 rule 12). */
  protected override pianoHome(): boolean {
    return false;
  }
  private choice!: GateChoiceData;

  constructor() {
    super('gateChoice');
  }

  init(data: GateChoiceData): void {
    this.choice = data;
  }

  override create(): void {
    this.scene.bringToTop();
    const offKey = contextOf(this).keyboard.onNote((e) => {
      if (e.kind === 'on' && e.velocity > 0) this.close('grind');
    });
    // a press beside the choices puts them away
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (!this.pointerOnButton(p)) this.close(CANCELLED);
    });
    this.events.once('shutdown', () => {
      offKey();
      settleOverlay('gateChoice', CANCELLED, this);
    });
    // any key picks the grind, so the notes are called and shown as on a screen that plays
    this.playsPiano({});
    super.create();
    // the grind has the focus from the start, so Enter picks it
    this.focusOn(this.buttons.find((b) => b.labelText === t('grind.start')));
  }

  protected override back(): void {
    this.close(CANCELLED);
  }

  /** Small tags on the lower rims, off the pictures that tell the two apart. */
  protected override pianoTargets(): PianoTarget[] {
    return super.pianoTargets().map((target) => ({ ...target, smallTagAt: { x: target.rect.x + target.rect.width / 2, y: target.rect.y + target.rect.height } }));
  }

  private close(result: OverlayOutcome<'gateChoice'>): void {
    closeOverlay(this, 'gateChoice', result);
  }

  protected draw(): void {
    const { width, height, scale } = this.px;
    this.root.add(this.add.rectangle(0, -this.mainTop / scale, width, height + this.mainTop / scale, PALETTE[C.duskDeep], DIM_ALPHA).setOrigin(0, 0));
    const { stage, count, at } = this.choice;
    const whole = PLAY + GAP + GRIND;
    const left = Math.round(Math.min(width - EDGE - whole, Math.max(EDGE, at.x - whole / 2)));
    const y = Math.round(Math.min(height - EDGE - GRIND / 2, Math.max(EDGE + GRIND / 2, at.y)));
    const place = (icon: SharpIcon, x: number, label: string, result: 'play' | 'grind') => {
      const image = new SharpImage(this, x, y - icon.height / 2, icon, new Map(), this.root.scaleX);
      this.root.add(image.setName(`choice:${result}`));
      this.button({ x: x + icon.width / 2, y, width: icon.width, height: icon.height, label, tooltip: label, picture: createBitmap(icon.width, icon.height), onClick: () => this.close(result) });
    };
    place(playShape(PLAY, false), left, t('grind.playAgain'), 'play');
    place(grindShape(GRIND, count, stage), left + PLAY + GAP, t('grind.start'), 'grind');
  }
}
