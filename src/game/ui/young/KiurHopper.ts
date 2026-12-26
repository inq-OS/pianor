import type Phaser from 'phaser';
import type { KeyPointer } from '../../../core/layout/colourRow';
import { contextOf } from '../../context';
import { hex } from './colourDraw';
import { PixelImage } from '../pixel/PixelObjects';
import { KIUR_POINTING } from '../pixel/kiur/kiurFrames';
import { MASCOT, type MascotFrame } from '../pixel/sprites';

/** A hop from one bubble to the next: how long it takes (ms) and how high it goes, in bubble radii. */
const HOP = { ms: 280, height: 0.6 } as const;
/** Kiur stands about this many bubble radii tall. */
const TALL = 1.1;
/** The least size of one of his pixels on the screen, so he is seen from the piano stool where the bubbles are small. */
const LEAST_PIXEL = 2;

/**
 * Kiur on the colour row (ft_1_61 rule 9): he stands on the awaited bubble in place of the arrow and hops on to the next one
 * when it is played, so the youngest student follows him along the row. In screen pixels like the row, on a layer of his own
 * that the screen's redraws leave in place, so a hop runs on through them; his fine pixels are a whole number of screen pixels
 * each. The scene says where to stand; Kiur decides nothing.
 */
export class KiurHopper {
  private readonly image: PixelImage;
  private hop: Phaser.Tweens.Tween | null = null;
  private moodTimer: Phaser.Time.TimerEvent | null = null;
  /** The dot he stands on (index in the tune), and the page and place it was drawn at; null while hidden. */
  private place: { dot: number; page: number; x: number; y: number } | null = null;
  /** His pointers down to the keys asked for, while the on-screen keys show; what it was drawn from, to skip a redraw. */
  private readonly pointer: Phaser.GameObjects.Graphics;
  private pointed: { keys: readonly number[]; drawn: string } | null = null;

  constructor(private readonly scene: Phaser.Scene) {
    this.image = new PixelImage(scene, 0, 0, MASCOT.idle).setDepth(20).setVisible(false);
    this.pointer = scene.add.graphics().setDepth(19);
  }

  /** The keys he points at (MIDI), for the tests; none while he points at none. */
  get pointsAt(): readonly number[] {
    return this.pointed?.keys ?? [];
  }

  /**
   * Point at the keys asked for, two for a pair, each along its `pointer` (layout's `keyPointer`), in its bubble's `colour` edged
   * with `ink` so it reads on any sky, his wing held out to the first key's side; an arrowhead of the same colour stands on each key.
   * AX-3 provisional: a dashed line and an arrowhead.
   */
  pointAt(targets: readonly { readonly key: number; readonly pointer: KeyPointer; readonly colour: number }[], ink: number): void {
    // the side from where he stands or is about to land, not from where a hop has him now
    const [first] = targets;
    if (first && this.place) this.rest(first.pointer.dashes.at(-1)![2] < this.place.x + this.image.displayWidth / 2 ? 'left' : 'right');
    const drawn = JSON.stringify(targets.map(({ key, pointer, colour }) => [key, pointer.dashes.at(-1)!.map(Math.round), pointer.dashes[0]!.map(Math.round), colour]));
    if (this.pointed?.drawn === drawn) return;
    this.pointed = { keys: targets.map(({ key }) => key), drawn };
    const g = this.pointer.clear();
    for (const { pointer, colour } of targets) {
      for (const [width, tint] of [[pointer.width + 4, ink], [pointer.width, colour]] as const) {
        g.lineStyle(width, tint, 1);
        for (const [x1, y1, x2, y2] of pointer.dashes) g.lineBetween(x1, y1, x2, y2);
      }
    }
    contextOf(this.scene).keyboardSwitch.setPointed?.(new Map(targets.map(({ key, colour }) => [key, hex(colour)])));
  }

  /** Stop pointing. */
  clearPoint(): void {
    if (this.pointed === null) return;
    this.pointed = null;
    this.pointer.clear();
    contextOf(this.scene).keyboardSwitch.setPointed?.(null);
    this.rest(null);
  }

  /** Which side his wing points to, for the tests; null while he only stands. */
  get wing(): 'left' | 'right' | null {
    return this.resting;
  }
  private resting: 'left' | 'right' | null = null;

  /** How he stands between two moods: his wing out to the side he points to, or idle. */
  private rest(side: 'left' | 'right' | null): void {
    if (side === this.resting) return;
    this.resting = side;
    if (!this.moodTimer) this.showRest();
  }

  private showRest(): void {
    this.image.setBitmap(this.resting ? KIUR_POINTING[this.resting] : MASCOT.idle);
  }

  /** The dot he stands on, for the tests; null while hidden. */
  get dot(): number | null {
    return this.place?.dot ?? null;
  }

  /** Whether a hop is under way, for the tests. */
  get hopping(): boolean {
    return this.hop !== null;
  }

  /**
   * Stand on dot `dot` (of page `page`), a bubble of radius `r` centred at (`x`, `y`) on the screen: a hop from the dot before
   * on the same page, otherwise he is simply there (a new tune, a new page, a new window size).
   */
  standOn(dot: number, page: number, x: number, y: number, r: number): void {
    const pixel = Math.max(LEAST_PIXEL, Math.round((TALL * r) / MASCOT.idle.height));
    const w = MASCOT.idle.width * pixel;
    const h = MASCOT.idle.height * pixel;
    // his feet just over the bubble's top, its thick outline left whole
    const to = { x: Math.round(x - w / 2), y: Math.round(y - r * 1.04 - h) };
    const from = this.place;
    if (from && from.dot === dot && from.page === page && from.x === to.x && from.y === to.y) return;
    this.image.setScale(pixel).setVisible(true);
    this.hop?.stop();
    this.hop = null;
    const hops = from !== null && from.page === page && dot === from.dot + 1;
    this.place = { dot, page, x: to.x, y: to.y };
    if (!hops) {
      this.image.setPosition(to.x, to.y);
      return;
    }
    const start = { x: this.image.x, y: this.image.y };
    const rise = HOP.height * r;
    this.hop = this.scene.tweens.addCounter({
      from: 0, to: 1, duration: HOP.ms, ease: 'Linear',
      onUpdate: (tween) => {
        const p = tween.getValue() ?? 1;
        this.image.setPosition(Math.round(start.x + (to.x - start.x) * p), Math.round(start.y + (to.y - start.y) * p - Math.sin(Math.PI * p) * rise));
      },
      onComplete: () => {
        this.hop = null;
        this.image.setPosition(to.x, to.y);
      },
    });
  }

  /** A face for `forMs`, then how he stood again (a cheer at a tune's end, a "hmm" at a wrong key). */
  setMood(frame: MascotFrame, forMs: number): void {
    this.moodTimer?.remove();
    this.image.setBitmap(MASCOT[frame]);
    this.moodTimer = this.scene.time.delayedCall(forMs, () => {
      this.moodTimer = null;
      this.showRest();
    });
  }

  hide(): void {
    this.clearPoint();
    this.hop?.stop();
    this.hop = null;
    this.place = null;
    this.image.setVisible(false);
  }

  destroy(): void {
    this.hop?.stop();
    this.moodTimer?.remove();
    this.image.destroy();
    this.pointer.destroy();
  }
}
