import type Phaser from 'phaser';
import { PixelImage } from '../pixel/PixelObjects';
import { MASCOT, type MascotFrame } from '../pixel/sprites';

/** A hop from one bubble to the next: how long it takes (ms) and how high it goes, in bubble radii. */
const HOP = { ms: 280, height: 0.6 } as const;
/** Kiur stands about this many bubble radii tall. */
const TALL = 1.1;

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

  constructor(private readonly scene: Phaser.Scene) {
    this.image = new PixelImage(scene, 0, 0, MASCOT.idle).setDepth(20).setVisible(false);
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
    const pixel = Math.max(1, Math.round((TALL * r) / MASCOT.idle.height));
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

  /** A face for `forMs`, then the idle one again (a cheer at a tune's end, a "hmm" at a wrong key). */
  setMood(frame: MascotFrame, forMs: number): void {
    this.moodTimer?.remove();
    this.image.setBitmap(MASCOT[frame]);
    this.moodTimer = this.scene.time.delayedCall(forMs, () => this.image.setBitmap(MASCOT.idle));
  }

  hide(): void {
    this.hop?.stop();
    this.hop = null;
    this.place = null;
    this.image.setVisible(false);
  }

  destroy(): void {
    this.hop?.stop();
    this.moodTimer?.remove();
    this.image.destroy();
  }
}
