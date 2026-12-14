import type Phaser from 'phaser';
import { clipBelow, fillLevel, shapePoints, type ColourRowLayout, type Point } from '../../../core/layout/colourRow';
import { noteColour, type ColourSet, type Letter } from '../../../core/young/colours';
import type { RowDot } from '../../../core/young/rowTunes';
import { STAFF_FONT } from '../staff/staffFont';

/** The row's own colours, of the application layer (d338): a sheet, its line, the ink of marks and the awaited dot's arrow. */
const ROW_INK = { sheet: 0xf3e4bc, line: 0xcfc4a6, ink: 0x1e1b2e, await: 0x2f6fde, box: 0xdcd3b8 } as const;
/** An empty bubble shows its colour this faintly over the sheet. */
const PALE = 0.3;

const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
/** `colour` laid `share` thick over the sheet, as one opaque colour (the line under a bubble does not show through). */
const overSheet = (colour: number, share: number): number => {
  const mix = (shift: number) => Math.round(((ROW_INK.sheet >> shift) & 255) * (1 - share) + ((colour >> shift) & 255) * share);
  return (mix(16) << 16) | (mix(8) << 8) | mix(0);
};

/** A closed outline traced on `g`, to fill or stroke. */
function trace(g: Phaser.GameObjects.Graphics, points: readonly Point[]): Phaser.GameObjects.Graphics {
  g.beginPath();
  points.forEach(([x, y], i) => (i === 0 ? g.moveTo(x, y) : g.lineTo(x, y)));
  return g.closePath();
}
const fillShape = (g: Phaser.GameObjects.Graphics, points: readonly Point[], colour: number, alpha = 1) => trace(g.fillStyle(colour, alpha), points).fillPath();
const strokeShape = (g: Phaser.GameObjects.Graphics, points: readonly Point[], width: number, colour: number) => trace(g.lineStyle(width, colour, 1), points).strokePath();

/** What a dot shows under it: a tick (right at first try), a ring (played after a wrong key), the awaited arrow, or nothing. */
export type DotMark = 'tick' | 'ring' | 'await' | null;

export interface RowLook {
  readonly set: ColourSet;
  readonly letters: boolean;
}

/**
 * The colour row drawn (ft_1_61 rule 9), in screen pixels like the staff: the dots of one page on a line, each a bubble of
 * its letter's colour (and shape, in the colour-blind set) that fills from the bottom while its key is held, a tick under
 * each dot played right at first try, the arrow under the awaited one and the wrong key's colour crossed out over it (d312:
 * symbols, no words). The places are `core/layout/colourRow.ts`; the view decides nothing.
 */
export class ColourRowView {
  private readonly ground: Phaser.GameObjects.Graphics;
  private readonly fills: Phaser.GameObjects.Graphics;
  private readonly front: Phaser.GameObjects.Graphics;
  /** The tune's result, drawn once and kept while the row is drawn again. */
  private readonly result: Phaser.GameObjects.Graphics;
  private readonly texts: Phaser.GameObjects.Text[] = [];
  private shown = '';
  /** What each dot of the page shows now, for the tests. */
  marks: DotMark[] = [];
  fillsShown: number[] = [];

  constructor(private readonly scene: Phaser.Scene, private readonly layout: ColourRowLayout, private readonly dots: readonly RowDot[], private readonly look: RowLook, sheet: { x: number; y: number; width: number; height: number }) {
    this.ground = scene.add.graphics();
    this.fills = scene.add.graphics();
    this.front = scene.add.graphics();
    this.result = scene.add.graphics();
    this.ground.fillStyle(ROW_INK.sheet, 1).fillRect(sheet.x, sheet.y, sheet.width, sheet.height);
    this.ground.lineStyle(Math.max(1, layout.radius * 0.06), ROW_INK.line, 1).lineBetween(layout.left, layout.lineY, layout.right, layout.lineY);
  }

  private outline(i: number): Point[] {
    const place = this.layout.dots[i]!;
    const { shape } = noteColour(this.dots[this.layout.first + i]!.letter, this.look.set);
    return shapePoints(shape, place.x, place.y, this.layout.radius);
  }

  /**
   * Draws the page: each dot's fill (0 to 1), its mark, and the wrong key's letter over the awaited dot (`null` for a black
   * key; absent when none). Only what changed is drawn again.
   */
  show(fills: readonly number[], marks: readonly DotMark[], wrong: { letter: Letter | null } | undefined): void {
    const key = `${fills.map((f) => Math.round(f * 40)).join(',')}|${marks.join(',')}|${wrong ? wrong.letter ?? '#' : ''}`;
    if (key === this.shown) return;
    const first = this.shown === '';
    this.shown = key;
    this.marks = [...marks];
    this.fillsShown = fills.map((f) => Math.round(f * 100) / 100);
    const { radius: r } = this.layout;
    this.fills.clear();
    this.front.clear();
    this.layout.dots.forEach((place, i) => {
      const dot = this.dots[this.layout.first + i]!;
      const colour = noteColour(dot.letter, this.look.set);
      const outline = this.outline(i);
      const mark = marks[i] ?? null;
      if (mark === 'await') this.fills.fillStyle(ROW_INK.box, 1).fillRect(place.x - r * 1.35, place.y - r * 1.35, r * 2.7, r * 3.15);
      fillShape(this.fills, outline, overSheet(colour.fill, PALE));
      const filled = clipBelow(outline, fillLevel(outline, fills[i] ?? 0));
      if (filled.length >= 3 && (fills[i] ?? 0) > 0) fillShape(this.fills, filled, colour.fill);
      // a band of the full sticker colour inside the outline, so an empty bubble still shows its colour at full strength
      strokeShape(this.front, shapePoints(colour.shape, place.x, place.y, r * 0.9), r * 0.18, colour.fill);
      // the awaited dot's outline is thicker
      strokeShape(this.front, outline, mark === 'await' ? Math.max(3, r * 0.16) : Math.max(1.5, r * 0.08), ROW_INK.ink);
      this.drawMark(mark, place.x, this.layout.markY, r);
      if (first && this.look.letters) this.letter(dot.letter, place.x, place.y, r, colour.ink);
    });
    if (wrong) {
      const at = marks.indexOf('await');
      const place = this.layout.dots[at];
      if (place) this.drawWrong(wrong.letter, place.x, place.y - r * 2.05, r * 0.42);
    }
  }

  /** The letter in its dot: the ink of the full colour, a light one outlined dark so it reads on the empty bubble too. */
  private letter(letter: Letter, x: number, y: number, r: number, ink: number): void {
    const light = ink === 0xffffff;
    const text = this.scene.add.text(x, y, letter, { fontFamily: STAFF_FONT, fontSize: `${Math.round(r * 1.1)}px`, color: hex(ink), ...(light ? { stroke: hex(ROW_INK.ink), strokeThickness: Math.max(2, r * 0.14) } : {}) }).setOrigin(0.5, 0.5);
    this.texts.push(text);
  }

  private drawMark(mark: DotMark, x: number, y: number, r: number, g: Phaser.GameObjects.Graphics = this.front): void {
    const s = r * 0.42;
    if (mark === 'tick') g.lineStyle(Math.max(2, r * 0.12), ROW_INK.ink, 1).beginPath().moveTo(x - s, y).lineTo(x - s * 0.3, y + s * 0.7).lineTo(x + s, y - s * 0.8).strokePath();
    if (mark === 'ring') g.lineStyle(Math.max(2, r * 0.1), ROW_INK.ink, 1).strokeCircle(x, y, s * 0.6);
    if (mark === 'await') g.fillStyle(ROW_INK.await, 1).fillTriangle(x, y - s * 0.7, x - s * 0.8, y + s * 0.6, x + s * 0.8, y + s * 0.6);
  }

  /** The wrong key's colour, crossed out (a black key: the cross alone), over the awaited dot (d312). */
  private drawWrong(letter: Letter | null, x: number, y: number, s: number): void {
    const g = this.front;
    if (letter) {
      const c = noteColour(letter, this.look.set);
      const pts = shapePoints(c.shape, x, y, s);
      fillShape(g, pts, c.fill);
      strokeShape(g, pts, Math.max(1, s * 0.15), ROW_INK.ink);
    }
    g.lineStyle(Math.max(2, s * 0.3), ROW_INK.ink, 1).lineBetween(x - s * 1.2, y - s * 1.2, x + s * 1.2, y + s * 1.2).lineBetween(x - s * 1.2, y + s * 1.2, x + s * 1.2, y - s * 1.2);
  }

  /** The result of a tune, under the row (d312): a tick and its count, a full bubble and its count (absent with the holds off). */
  showResult(right: string, full: string | null, y: number): void {
    const { radius: r } = this.layout;
    const mid = (this.layout.left + this.layout.right) / 2;
    const size = Math.round(r * 0.8);
    const style = { fontFamily: STAFF_FONT, fontSize: `${size}px`, color: hex(ROW_INK.ink) };
    const gap = r * 2.2;
    const tickX = full === null ? mid - r * 0.6 : mid - gap - r * 0.6;
    this.drawMark('tick', tickX, y, r, this.result);
    this.texts.push(this.scene.add.text(tickX + r * 0.6, y, right, style).setOrigin(0, 0.5).setName('rowResult'));
    if (full === null) return;
    const bx = mid + gap - r * 0.9;
    const pts = shapePoints('circle', bx, y, r * 0.38);
    const first = this.dots[0];
    fillShape(this.result, pts, first ? noteColour(first.letter, this.look.set).fill : ROW_INK.ink);
    strokeShape(this.result, pts, Math.max(1.5, r * 0.06), ROW_INK.ink);
    this.texts.push(this.scene.add.text(bx + r * 0.6, y, full, style).setOrigin(0, 0.5).setName('rowResult'));
  }

  /** The words shown (the result's counts and the letters), for the tests. */
  get textsShown(): string[] {
    return this.texts.map((t) => t.text);
  }

  destroy(): void {
    this.ground.destroy();
    this.fills.destroy();
    this.front.destroy();
    this.result.destroy();
    for (const t of this.texts) t.destroy();
  }
}
