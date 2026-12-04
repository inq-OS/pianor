import Phaser from 'phaser';
import type { LetteredPicture } from './fit';

/**
 * A name or title in the display lettering (d321) on a scene: the painted picture (`letteredPicture`, kept per text, size
 * and ink) shown at the screen's own resolution, `zoom` screen pixels to an art pixel of the container it is put in (the
 * scene's `px.scale` in `root`), so its smooth strokes are not blown up from the art grid. Its line starts at (`x`, `y`),
 * in art pixels: the first letter's origin on the baseline. Read by tests and screen readers as a scene text, as a
 * `SharpText` is (`sharpText`, `text`, `letterBox` in its own art pixels). Each picture is made a texture once per game and
 * kept, as the pictures behind it are.
 */
export class LetteringText extends Phaser.GameObjects.Container {
  readonly sharpText = true;
  /** Drawn in the display lettering, not in a font. */
  readonly lettering = true;
  readonly text: string;
  /** The box the ink fills, in the text's own art pixels from its top-left. */
  readonly letterBox: { left: number; top: number; right: number; bottom: number };

  constructor(scene: Phaser.Scene, x: number, y: number, drawn: LetteredPicture, zoom: number, text: string) {
    const { picture, ink } = drawn;
    super(scene, x - picture.origin.x / zoom, y - picture.origin.y / zoom);
    this.text = text;
    if (!scene.textures.exists(drawn.key)) {
      const texture = scene.textures.createCanvas(drawn.key, picture.width, picture.height);
      if (!texture) throw new Error('could not create a texture for the lettering');
      texture.getContext().putImageData(new ImageData(new Uint8ClampedArray(picture.rgba), picture.width, picture.height), 0, 0);
      texture.refresh();
    }
    this.add(new Phaser.GameObjects.Image(scene, 0, 0, drawn.key).setOrigin(0, 0).setScale(1 / zoom));
    this.setSize(picture.width / zoom, picture.height / zoom);
    this.letterBox = { left: ink.left / zoom, top: ink.top / zoom, right: ink.right / zoom, bottom: ink.bottom / zoom };
  }

  /** Put the middle of the ink at `cx` (art pixels of the parent): a label centred on its plate. */
  centreOn(cx: number): this {
    this.x = cx - (this.letterBox.left + this.letterBox.right) / 2;
    return this;
  }
}
