import Phaser from 'phaser';
import { motionAllowed } from '../../motion';

/** Things drawn at this depth or deeper go over the staff (the bubble, buttons over the staff, menus; `OVER_STAFF_DEPTH`). */
const OVER_DEPTH = 20;

/** How long the sheet glides to a new place (ft_0_16 rule 11): quick, but slow enough for the eye to follow the lines. */
export const GLIDE_MS = 450;

/**
 * The window onto a staff laid out as one strip of lines (ft_0_16 rule 10). The staff's own things are seen through a
 * camera of their own, which is the window: it clips them to the sheet's area and scrolls over them, while the sheet of
 * parchment under them stays put. Everything else of the scene stays on the main camera, and what stands over the staff
 * (`OVER_DEPTH` and deeper) on a third camera drawn last, so the bubble and the menus still cover the notes.
 * The staff's things are marked with `own`; the cameras' filters are set again before every frame is drawn.
 */
export class StaffStrip {
  private readonly owned = new WeakSet<Phaser.GameObjects.GameObject>();
  private readonly staffCam: Phaser.Cameras.Scene2D.Camera;
  private readonly overCam: Phaser.Cameras.Scene2D.Camera;
  private readonly sort = () => this.assign();
  private glide: Phaser.Tweens.Tween | null = null;
  private readonly inset: { x: number; y: number };
  private y = 0;
  /** Where the window goes: the place it glides to, or stands at. */
  private target = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    /** Where the strip's top-left corner is on the screen at scroll 0, in screen pixels. */
    private readonly origin: { x: number; y: number },
    /** The window on the screen, in screen pixels: what of the strip is seen (the sheet less its torn edges). */
    window: { x: number; y: number; width: number; height: number },
    /** The highest scroll position (the strip's height less the window's). */
    readonly max: number,
    /** Hears every move of the window, by hand or by a glide. */
    private readonly onMove: (y: number) => void,
  ) {
    const { x, y, width, height } = window;
    // a camera shows the world at its scroll in its viewport's corner: at scroll 0 the strip's top stands at `origin`
    this.inset = { x: x - origin.x, y: y - origin.y };
    this.staffCam = scene.cameras.add(x, y, width, height).setScroll(x, y).setName('staffStrip');
    this.overCam = scene.cameras.add(0, 0, scene.scale.width, scene.scale.height).setName('overStaff');
    scene.events.on(Phaser.Scenes.Events.PRE_RENDER, this.sort);
  }

  /** Marks a thing of the staff: it is seen through the window and scrolls with the strip. */
  own<T extends Phaser.GameObjects.GameObject>(thing: T): T {
    this.owned.add(thing);
    return thing;
  }

  /** The scroll position now (how far down the strip the window's top is, in screen pixels). */
  get scrollY(): number {
    return this.y;
  }

  /** Where the window stands, or is gliding to. */
  get goal(): number {
    return this.target;
  }

  /** Whether a glide is under way. */
  get gliding(): boolean {
    return this.glide !== null;
  }

  /** Puts the window at `y` at once (a scroll by hand, or the first place of a new view). */
  jumpTo(y: number): void {
    this.stopGlide();
    this.target = this.clamp(y);
    this.place(this.target);
  }

  /** Glides the window to `y` (the play moving on, a page button); at once where motion is reduced. */
  glideTo(y: number): void {
    const to = this.clamp(y);
    if (to === this.target && (this.glide !== null || to === this.y)) return;
    this.stopGlide();
    this.target = to;
    if (!motionAllowed() || to === this.y) {
      this.place(to);
      return;
    }
    const from = { y: this.y };
    this.glide = this.scene.tweens.add({
      targets: from, y: to, duration: GLIDE_MS, ease: 'Sine.easeInOut',
      onUpdate: () => this.place(from.y),
      onComplete: () => {
        this.glide = null;
        this.place(to);
      },
    });
  }

  destroy(): void {
    this.stopGlide();
    this.scene.events.off(Phaser.Scenes.Events.PRE_RENDER, this.sort);
    // a scene shutting down has dropped its cameras already: nothing is left to set right
    const main = this.scene.cameras?.main as Phaser.Cameras.Scene2D.Camera | undefined;
    if (!main) return;
    // what stays on the scene is seen by the main camera alone again
    const ids = this.staffCam.id | this.overCam.id | main.id;
    for (const child of this.scene.children?.list ?? []) child.cameraFilter &= ~ids;
    this.scene.cameras.remove(this.staffCam);
    this.scene.cameras.remove(this.overCam);
  }

  private clamp(y: number): number {
    return Math.min(this.max, Math.max(0, y));
  }

  private place(y: number): void {
    this.y = y;
    // whole screen pixels: the lines stay sharp while they glide
    this.staffCam.setScroll(this.origin.x + this.inset.x, this.origin.y + this.inset.y + Math.round(y));
    this.onMove(y);
  }

  private stopGlide(): void {
    this.glide?.remove();
    this.glide = null;
  }

  /** Before each frame: the staff's things to the window, things over the staff to the top camera, the rest to the main one. */
  private assign(): void {
    const camera = this.scene.cameras?.main as Phaser.Cameras.Scene2D.Camera | undefined;
    if (!camera) return;
    const main = camera.id;
    const staff = this.staffCam.id;
    const over = this.overCam.id;
    for (const child of this.scene.children.list) {
      const depth = (child as unknown as { depth?: number }).depth ?? 0;
      child.cameraFilter = this.owned.has(child) ? main | over : depth >= OVER_DEPTH ? main | staff : staff | over;
    }
  }
}
