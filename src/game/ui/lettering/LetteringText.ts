import Phaser from 'phaser';
import type { LetteredPicture } from './fit';

/**
 * How many lettered texts show each texture: a texture is removed when the last one goes (a scene left or drawn again;
 * player-screens.spec.ts checks that leaving the main menu frees its own).
 */
const shown = new Map<string, number>();

/** The sharp text a lettered text shows until its picture is painted. */
type Stand = Phaser.GameObjects.GameObject & { letterBox: { left: number; top: number; right: number; bottom: number }; x: number; y: number; scaleX: number; scaleY: number };

/**
 * A name or title in the display lettering (d321) on a scene. Its line starts at (`x`, `y`) in art pixels of the parent
 * (the first letter's origin on the baseline). Until its picture is painted (`PixelScene.lettering` paints one a frame, so
 * a screen of new names never stalls) it shows `stand`, the same words in the sharp text; `show` then swaps the painted
 * picture in, in the same place, so the button it belongs to keeps its box, hover and focus. The picture is drawn at the
 * screen's own resolution, `zoom` screen pixels to an art pixel, its texture made once and removed when no lettered text
 * shows it. Read by tests and screen readers as a scene text, as a `SharpText` is (`sharpText`, `text`, `letterBox` in
 * art pixels from the line's start); `lettering` is true once the picture shows.
 */
export class LetteringText extends Phaser.GameObjects.Container {
  readonly sharpText = true;
  /** The painted picture shows, not the sharp stand-in. */
  lettering = false;
  readonly text: string;
  /** The box the ink fills, in art pixels from the line's start. */
  letterBox: { left: number; top: number; right: number; bottom: number } = { left: 0, top: 0, right: 0, bottom: 0 };
  private stand: Stand | null;
  private textureKey: string | null = null;
  private readonly textures: Phaser.Textures.TextureManager;
  private readonly zoom: number;
  /** Where the ink's middle is kept (`centreOn`), so a picture swapped in stays centred on its plate. */
  private centre: number | null = null;

  constructor(scene: Phaser.Scene, x: number, y: number, zoom: number, text: string, stand: Stand | null) {
    super(scene, x, y);
    this.text = text;
    this.zoom = zoom;
    this.textures = scene.textures;
    this.stand = stand;
    if (stand) {
      this.add(stand);
      const b = stand.letterBox;
      this.letterBox = { left: stand.x + b.left * stand.scaleX, top: stand.y + b.top * stand.scaleY, right: stand.x + b.right * stand.scaleX, bottom: stand.y + b.bottom * stand.scaleY };
      this.setSize(this.letterBox.right, this.letterBox.bottom);
    }
  }

  /** Show the painted picture in place of the sharp stand-in. */
  show(drawn: LetteredPicture): this {
    if (this.lettering || this.isDestroyed) return this;
    const { picture, ink, key } = drawn;
    if (!this.textures.exists(key)) {
      const texture = this.textures.createCanvas(key, picture.width, picture.height);
      if (!texture) throw new Error('could not create a texture for the lettering');
      texture.getContext().putImageData(new ImageData(new Uint8ClampedArray(picture.rgba), picture.width, picture.height), 0, 0);
      texture.refresh();
    }
    shown.set(key, (shown.get(key) ?? 0) + 1);
    this.textureKey = key;
    this.stand?.destroy();
    this.stand = null;
    const left = -picture.origin.x / this.zoom,
      top = -picture.origin.y / this.zoom;
    this.add(new Phaser.GameObjects.Image(this.scene, left, top, key).setOrigin(0, 0).setScale(1 / this.zoom));
    this.letterBox = { left: left + ink.left / this.zoom, top: top + ink.top / this.zoom, right: left + ink.right / this.zoom, bottom: top + ink.bottom / this.zoom };
    this.setSize(this.letterBox.right, this.letterBox.bottom);
    this.lettering = true;
    if (this.centre !== null) this.centreOn(this.centre);
    return this;
  }

  /** Put the middle of the ink at `cx` (art pixels of the parent), now and after the picture is swapped in: a label centred on its plate. */
  centreOn(cx: number): this {
    this.centre = cx;
    this.x = cx - (this.letterBox.left + this.letterBox.right) / 2;
    return this;
  }

  override destroy(fromScene?: boolean): void {
    const key = this.textureKey;
    this.textureKey = null;
    super.destroy(fromScene);
    if (key === null) return;
    const left = (shown.get(key) ?? 1) - 1;
    if (left > 0) {
      shown.set(key, left);
      return;
    }
    shown.delete(key);
    if (this.textures.exists(key)) this.textures.remove(key);
  }
}
