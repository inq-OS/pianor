import Phaser from 'phaser';
import { css } from '../pixel/palette';
import { sharpIconFont, type SharpIcon, type SharpPart } from './shapes';

let nextTexture = 0;

/**
 * A sharp icon (`shapes.ts`, d338) drawn by the canvas at the screen's own resolution, so its edges stay smooth under the
 * screen's zoom where a pixel icon's would show its cells. Placed and sized as the pixel icon it stands for: its top-left at
 * (x, y) in art pixels, `icon.width` by `icon.height` art pixels times `scale`. `zoom` is screen pixels to an art pixel of the
 * container it is put in (the scene's `px.scale` in `root`). `colours` maps the icon's palette colours to the ones shown (a
 * button's tint, `iconColours`); a colour mapped to 0 is not drawn.
 */
export class SharpImage extends Phaser.GameObjects.Image {
  private readonly textureKey: string;
  private readonly resolution: number;

  constructor(scene: Phaser.Scene, x: number, y: number, icon: SharpIcon, colours: ReadonlyMap<number, number>, zoom: number, private readonly iconScale = 1) {
    const key = `sharp-icon-${nextTexture++}`;
    const resolution = Math.max(1, zoom * iconScale);
    const texture = scene.textures.createCanvas(key, Math.max(1, Math.ceil(icon.width * resolution)), Math.max(1, Math.ceil(icon.height * resolution)));
    if (!texture) throw new Error('could not create a texture');
    super(scene, x, y, key);
    this.textureKey = key;
    this.resolution = resolution;
    this.setOrigin(0, 0);
    this.show(icon, colours);
    scene.add.existing(this);
  }

  /** Draw `icon` in `colours` (the same icon in a new tint, or another icon of the same size). */
  show(icon: SharpIcon, colours: ReadonlyMap<number, number>): this {
    if (!this.scene) return this; // destroyed
    const texture = this.scene.textures.get(this.textureKey) as Phaser.Textures.CanvasTexture;
    const width = Math.max(1, Math.ceil(icon.width * this.resolution)), height = Math.max(1, Math.ceil(icon.height * this.resolution));
    if (texture.width !== width || texture.height !== height) texture.setSize(width, height);
    const context = texture.getContext();
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, width, height);
    drawSharpIcon(context, icon, colours, this.resolution);
    texture.refresh();
    this.setTexture(this.textureKey);
    this.setScale((icon.width * this.iconScale) / width, (icon.height * this.iconScale) / height);
    return this;
  }

  override destroy(fromScene?: boolean): void {
    const textures = this.scene?.textures;
    super.destroy(fromScene);
    textures?.remove(this.textureKey);
  }
}

/** Draw `icon` onto `context` at `resolution` canvas pixels to an art pixel, each colour as `colours` maps it. */
function drawSharpIcon(context: CanvasRenderingContext2D, icon: SharpIcon, colours: ReadonlyMap<number, number>, resolution: number): void {
  const paint = (index: number): string | null => {
    const shown = colours.get(index) ?? index;
    return shown === 0 ? null : css(shown);
  };
  context.lineJoin = 'round';
  for (const part of icon.parts) {
    context.setTransform(resolution, 0, 0, resolution, 0, 0);
    drawPart(context, part, paint, resolution);
  }
}

function drawPart(context: CanvasRenderingContext2D, part: SharpPart, paint: (index: number) => string | null, resolution: number): void {
  const fill = (index: number | undefined, rule: CanvasFillRule = 'nonzero') => {
    const colour = index === undefined ? null : paint(index);
    if (colour === null) return;
    context.fillStyle = colour;
    context.fill(rule);
  };
  const stroke = (index: number | undefined, width: number, cap: CanvasLineCap = 'round') => {
    const colour = index === undefined ? null : paint(index);
    if (colour === null) return;
    context.strokeStyle = colour;
    context.lineWidth = width;
    context.lineCap = cap;
    context.stroke();
  };
  const trace = (points: readonly { x: number; y: number }[], closed: boolean) => {
    points.forEach((p, i) => (i === 0 ? context.moveTo(p.x, p.y) : context.lineTo(p.x, p.y)));
    if (closed) context.closePath();
  };
  context.beginPath();
  switch (part.kind) {
    case 'rect':
      if (part.round) context.roundRect(part.x, part.y, part.w, part.h, part.round);
      else context.rect(part.x, part.y, part.w, part.h);
      fill(part.fill);
      return;
    case 'line':
      trace(part.points, part.closed === true);
      stroke(part.stroke, part.width, part.cap ?? 'round');
      return;
    case 'polygon':
      trace(part.points, true);
      for (const hole of part.holes ?? []) trace(hole, true);
      fill(part.fill, 'evenodd');
      return;
    case 'ellipse':
      context.ellipse(part.cx, part.cy, part.rx, part.ry, 0, 0, 2 * Math.PI);
      fill(part.fill);
      if (part.stroke !== undefined) stroke(part.stroke, part.width ?? 1);
      return;
    case 'arc':
      context.arc(part.cx, part.cy, part.r, part.from, part.to);
      stroke(part.stroke, part.width);
      return;
    case 'text': {
      const colour = paint(part.fill);
      if (colour === null) return;
      // the letters at the canvas's own resolution, not scaled up, so the font draws them at their size
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.font = sharpIconFont(part.cap, resolution, part.italic === true);
      context.textAlign = part.align === 'left' ? 'left' : 'center';
      context.textBaseline = 'alphabetic';
      context.fillStyle = colour;
      if (part.cut) context.globalCompositeOperation = 'destination-out';
      context.fillText(part.text, part.x * resolution, (part.top + part.cap) * resolution);
      context.globalCompositeOperation = 'source-over';
      return;
    }
  }
}
