import type Phaser from 'phaser';
import type { Chart } from '../../core/chart';
import type { Ring } from '../../core/layout/lastWordPlan';
import type { Bitmap } from '../ui/pixel/bitmap';
import { NOTE_ICONS } from '../ui/pixel/lengthArt';
import { markChipBitmap, markTipBitmap } from '../ui/pixel/markChip';
import { C } from '../ui/pixel/palette';
import { PixelImage } from '../ui/pixel/PixelObjects';
import { rect, text } from '../ui/sharp/shapes';
import { sharpIcon } from '../ui/sharp/sharpIcons';
import { SharpImage } from '../ui/sharp/SharpImage';

/** The paper, a ring's coin and its edge, and how strong a ring of what is done is. AX-3 provisional. */
const LOOK = { paper: 0xf6e7bd, coin: 0xf2b630, coinEdge: 0x9a5b13, strip: 0x1a1a2e, done: 0.9, spent: 0.6 } as const;
/** The notes that rise over a character while it sounds. */
const HUM = { notes: 3, ms: 2100, rise: 26 } as const;

/** How a ring stands: to come, done, done with nothing amiss, or gone by without its coin. */
export interface RingState { readonly ink: number; readonly is: 'open' | 'done' | 'coin' | 'spent'; readonly now: boolean }

/** What the games on a sheet over a scene draw besides the staves (ft_1_85, ft_1_86): in the screen's pixels or the layer's own. */
export class SheetArt {
  private readonly objects: Phaser.GameObjects.GameObject[] = [];

  constructor(private readonly scene: Phaser.Scene, public layer: Phaser.GameObjects.Container) {}

  add<T extends Phaser.GameObjects.GameObject>(object: T): T {
    this.layer.add(object);
    this.objects.push(object);
    return object;
  }

  clear(): void {
    this.objects.forEach((o) => o.destroy());
    this.objects.length = 0;
  }

  /** Screen pixels to one of the layer's. */
  get zoom(): number {
    return this.layer.scaleX || 1;
  }

  /** A point of the screen in the layer's pixels. */
  at(x: number, y: number): { x: number; y: number } {
    const scale = this.layer.scaleX || 1;
    return { x: (x - this.layer.x) / scale, y: (y - this.layer.y) / scale };
  }

  /** Graphics in the screen's pixels, inside the layer, so over the staves. */
  sharp(name: string): Phaser.GameObjects.Graphics {
    const from = this.at(0, 0);
    return this.add(this.scene.add.graphics().setName(name)).setPosition(from.x, from.y).setScale(1 / (this.layer.scaleX || 1));
  }

  /** A bitmap in the layer's own pixels with its middle at a point of the screen. */
  picture(bitmap: Bitmap, x: number, y: number, name: string, times = 1): PixelImage {
    const to = this.at(x, y);
    return this.add(new PixelImage(this.scene, Math.round(to.x - (times * bitmap.width) / 2), Math.round(to.y - (times * bitmap.height) / 2), bitmap).setScale(times).setName(name));
  }

  /** How far the game is: a ring a part. */
  rings(name: string, rings: readonly Ring[], state: (i: number) => RingState): Phaser.GameObjects.Graphics {
    const g = this.sharp(name), first = rings[0]!, last = rings.at(-1)!, pad = 2 * first.r;
    // a dark strip behind them, so a coin shows over a fire and a spent ring over water
    g.fillStyle(LOOK.strip, 0.75).fillRoundedRect(first.x - pad, first.y - pad, last.x - first.x + 2 * pad, 2 * pad, pad);
    rings.forEach(({ x, y, r }, i) => {
      const { ink, is, now } = state(i);
      if (is === 'coin') g.fillStyle(LOOK.coin, 1).fillCircle(x, y, r).lineStyle(2, LOOK.coinEdge, 1).strokeCircle(x, y, r);
      else if (is === 'done') g.fillStyle(ink, LOOK.done).fillCircle(x, y, r);
      else if (is === 'spent') g.lineStyle(3, LOOK.paper, LOOK.spent).strokeCircle(x, y, r - 2);
      else g.fillStyle(LOOK.paper, 1).fillCircle(x, y, r).lineStyle(4, ink, 1).strokeCircle(x, y, r - 2);
      if (now) g.lineStyle(4, LOOK.paper, 1).strokeCircle(x, y, r + 5);
    });
    return g;
  }

  /** A page for the left hand alone says so beside the rings, as the young player's sheet does (ft_1_61 rule 18); the right, the usual one, has no sign. */
  leftHand({ tracks }: Pick<Chart, 'tracks'>, { x, y, r }: Ring): void {
    if (tracks.some(({ hand }) => hand !== 'LH')) return;
    const icon = sharpIcon('tool.handLeft')!, zoom = this.layer.scaleX || 1, size = 3 * r, at = x - 6 * r;
    this.sharp('leftHandCoin').fillStyle(LOOK.strip, 0.75).fillCircle(at, y, 2.2 * r);
    const to = this.at(at - size / 2, y - size / 2);
    this.add(new SharpImage(this.scene, to.x, to.y, icon, new Map(), zoom, size / icon.height / zoom).setName('leftHand'));
  }

  /** A pennant over one ring: so many are needed. */
  pennant(name: string, { x, y, r }: Ring): Phaser.GameObjects.Graphics {
    const top = y - 3.4 * r, foot = y - 1.2 * r;
    return this.sharp(name).lineStyle(4, LOOK.paper, 1).lineBetween(x, top, x, foot).fillStyle(LOOK.coin, 1).fillTriangle(x, top, x + 1.6 * r, top + 0.7 * r, x, top + 1.4 * r);
  }

  /** A mark in signs and numbers beside the rings (the pace of the round): after the last of them, on a strip as theirs and as high. */
  beside(mark: string, { x, y, r }: Ring, name: string): SharpImage {
    const cap = 5, height = 10, width = (mark.length + 1) * cap * 0.86, size = 4 * r, zoom = this.zoom;
    const icon = { width, height, parts: [rect(0, 0, width, height, C.ink, height / 2), text(mark, width / 2, (height - cap) / 2, cap, C.white)] };
    const to = this.at(x + 3 * r, y - size / 2);
    return this.add(new SharpImage(this.scene, to.x, to.y, icon, new Map(), zoom, size / height / zoom).setName(name));
  }

  /** Ready when you are: the sign for playing, on a coin so it is seen over any picture; it breathes. */
  goSign(name: string, x: number, { y, r }: Ring): void {
    const size = 2 * r, g = this.sharp(name).fillStyle(LOOK.coinEdge, 1).fillCircle(x, y, size + 4).fillStyle(LOOK.coin, 1).fillCircle(x, y, size)
      .fillStyle(LOOK.paper, 1).fillTriangle(x - 0.4 * size, y - 0.6 * size, x - 0.4 * size, y + 0.6 * size, x + 0.7 * size, y);
    this.scene.tweens.add({ targets: g, alpha: 0.55, duration: 800, yoyo: true, repeat: -1 });
  }

  /** Notes rise from the character while it sounds, so it is seen who does. */
  hum(head: { readonly x: number; readonly y: number }, name: string): void {
    for (let i = 0; i < HUM.notes; i++) {
      const note = this.add(new PixelImage(this.scene, head.x + 6 + 5 * (i % 2), head.y, NOTE_ICONS.eighth)).setAlpha(0).setName(name);
      this.scene.tweens.add({ targets: note, y: head.y - HUM.rise, alpha: { from: 1, to: 0 }, duration: HUM.ms, delay: (i * HUM.ms) / HUM.notes, repeat: -1 });
    }
  }

  /** The count at the end, over the middle of the sheet's top edge; over it the name of the tune, where it has one. */
  fact(text: string, sheet: { readonly x: number; readonly y: number; readonly w: number }, name: string, title?: string): void {
    const to = this.at(sheet.x + sheet.w / 2, sheet.y), chip = markChipBitmap(text), y = Math.round(to.y) - chip.height - 3;
    this.add(new PixelImage(this.scene, Math.round(to.x - chip.width / 2), y, chip).setName(name));
    if (title === undefined) return;
    const words = markTipBitmap(title);
    this.add(new PixelImage(this.scene, Math.round(to.x - words.width / 2), y - words.height - 2, words).setName(`${name}Title`));
  }
}
