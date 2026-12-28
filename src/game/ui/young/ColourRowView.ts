import type Phaser from 'phaser';
import { beadPlaces, clipBelow, fillLevel, shapePoints, type ColourRowLayout } from '../../../core/layout/colourRow';
import type { BigStaff } from '../../../core/layout/bigStaff';
import type { Bead } from '../../../core/young/songRun';
import type { NoteNaming } from '../../../core/text/noteName';
import { letterText, noteColour, type ColourSet, type Letter } from '../../../core/young/colours';
import type { RowDot } from '../../../core/young/rowTunes';
import { BASS_CLEF_BALL, BASS_CLEF_DOTS, BASS_CLEF_STROKE, TREBLE_CLEF_STROKE } from '../staff/glyphs';
import { drawOctaveTag } from '../staff/octaveTag';
import { STAFF_FONT } from '../staff/staffFont';
import { crossOut, drawBead, drawColourMark, drawShine, drawStripe, fillShape, hex, letterStyle, overGround, strokeShape, TINT_ALPHA, YOUNG_INK, type ColourMark } from './colourDraw';

/** The row's own colours, of the application layer (d338): a sheet, its line, the ink of marks and the awaited dot's box. */
const ROW_INK = { sheet: 0xf3e4bc, line: 0xcfc4a6, ink: YOUNG_INK.ink, box: 0xdcd3b8 } as const;
/** The sheet while the game plays and the student listens (rule 12): the light goes down, the bubbles keep theirs. */
const DIM_SHEET = 0x9c9278;
/** An empty bubble shows its colour this faintly over the sheet. */
const PALE = 0.3;

/** What a dot shows under it: a tick (right at first try), a ring (played after a wrong key), the awaited arrow, or nothing. */
export type DotMark = Exclude<ColourMark, 'cross'>;

export interface RowLook {
  readonly set: ColourSet;
  readonly letters: boolean;
  /** How the player reads the letters (d087). */
  readonly naming: NoteNaming;
  /** The arrow under the awaited dot; left out while Kiur stands on it (the teacher's `kiur` switch). */
  readonly arrow: boolean;
  /** Ticks and rings under the dots and a wrong key crossed out (rule 9); without them a wrong key shows its colour faintly (rule 11). */
  readonly marks: boolean;
  /** The game's turn (rule 12): the sheet is dim. */
  readonly dim?: boolean;
  /** On the big staff, how many octaves away a note is played on a piano without its key (ft_1_89 rule 7), and the same for every note of the song, said once by the clef (0: note by note). */
  readonly standIns?: { readonly of: (midi: number) => number; readonly song: number };
  /** A song's phrases as beads over the row, and the one played now (rule 12). */
  readonly beads?: { readonly states: readonly Bead[]; readonly current: number };
}

/** A wrong key's colour, shown faintly over the awaited dot when there are no marks (rule 11). */
const WRONG_FAINT = 0.6;

/**
 * The colour row drawn (ft_1_61 rules 9 and 11), in screen pixels like the staff: the dots of one page on a line, each a
 * bubble of its letter's colour (and shape, in the colour-blind set) that fills from the bottom while its key is held (or at
 * once, notes first), a dot right at first try shining, the arrow under the awaited one and the wrong key's colour faint
 * over it; with the teacher's marks on, a tick or a ring under each dot played and the wrong key crossed out (d312: symbols,
 * no words). The places are `core/layout/colourRow.ts`; the view decides nothing.
 */
export class ColourRowView {
  private readonly ground: Phaser.GameObjects.Graphics;
  private readonly fills: Phaser.GameObjects.Graphics;
  private readonly front: Phaser.GameObjects.Graphics;
  /** The tune's result, drawn once and kept while the row is drawn again. */
  private readonly result: Phaser.GameObjects.Graphics;
  private readonly texts: Phaser.GameObjects.Text[] = [];
  /** The octave signs of a short piano. */
  private readonly signs: (Phaser.GameObjects.Text | Phaser.GameObjects.Graphics)[] = [];
  private readonly sheet: number;
  private shown = '';
  /** What each dot of the page shows now, for the tests. */
  marks: DotMark[] = [];
  fillsShown: number[] = [];
  /** Which dots of the page shine now (the burst or the glint that stays), for the tests. */
  shining: boolean[] = [];
  /** The octaves of each octave sign drawn, for the tests. */
  readonly signsShown: number[] = [];
  /** The key of the awaited pair already down, for the tests. */
  halfShown: Letter | null = null;

  constructor(private readonly scene: Phaser.Scene, private readonly layout: ColourRowLayout & { staff?: BigStaff }, private readonly dots: readonly RowDot[], private readonly look: RowLook, sheet: { x: number; y: number; width: number; height: number }) {
    this.ground = scene.add.graphics();
    this.fills = scene.add.graphics();
    this.front = scene.add.graphics();
    this.result = scene.add.graphics();
    const { staff } = layout;
    this.sheet = look.dim ? DIM_SHEET : ROW_INK.sheet;
    this.ground.fillStyle(this.sheet, 1).fillRect(sheet.x, sheet.y, sheet.width, sheet.height);
    if (staff) this.drawStaff(staff);
    else this.ground.lineStyle(Math.max(1, layout.radius * 0.06), ROW_INK.line, 1).lineBetween(layout.left, layout.lineY, layout.right, layout.lineY);
    if (staff && look.standIns) this.drawStandIns(staff, look.standIns);
    if (look.beads) this.drawBeads(look.beads.states, look.beads.current, sheet);
  }

  /** The big staff (rule 14): the notes' lines and spaces in their colours, five lines, the clef and the short lines under or over. */
  private drawStaff(staff: BigStaff): void {
    const g = this.ground;
    const S = staff.space;
    for (const band of staff.bands) g.fillStyle(noteColour(band.letter, this.look.set).fill, TINT_ALPHA).fillRect(staff.left, band.top, staff.right - staff.left, band.height);
    g.lineStyle(Math.max(2, S * 0.07), ROW_INK.ink, 1);
    for (const y of staff.lines) g.lineBetween(staff.left, y, staff.right, y);
    for (const { x1, x2, y } of staff.ledgers) g.lineBetween(x1, y, x2, y);
    const { kind, x, y } = staff.clef;
    g.lineStyle(S * 0.3, ROW_INK.ink, 1).beginPath();
    (kind === 'treble' ? TREBLE_CLEF_STROKE : BASS_CLEF_STROKE).forEach((p, i) => (i === 0 ? g.moveTo(x + p.x * S, y + p.y * S) : g.lineTo(x + p.x * S, y + p.y * S)));
    g.strokePath();
    if (kind === 'treble') return;
    g.fillStyle(ROW_INK.ink, 1).fillCircle(x + BASS_CLEF_BALL.x * S, y + BASS_CLEF_BALL.y * S, BASS_CLEF_BALL.r * S);
    for (const dot of BASS_CLEF_DOTS) g.fillCircle(x + dot.x * S, y + dot.y * S, S * 0.2);
  }

  /** The octave signs of a short piano: at each bubble's foot, in its own width so it never reaches the next bubble, clear of its letter, of Kiur on it and of the wrong key over it. */
  private drawStandIns(staff: BigStaff, { of, song }: NonNullable<RowLook['standIns']>): void {
    const look = { ink: hex(ROW_INK.ink), paper: ROW_INK.sheet, line: Math.max(1, staff.space * 0.06) };
    const draw = (x: number, y: number, octaves: number, space: number, centred: boolean) => {
      const { text, tag, width } = drawOctaveTag(this.scene, x, y, octaves, { ...look, space });
      if (centred) for (const part of [text, tag]) part.x -= width / 2;
      this.signs.push(text.setDepth(3), tag.setDepth(2));
      this.signsShown.push(octaves);
    };
    if (song !== 0) return draw(staff.clef.x, staff.lines.at(-1)! - staff.space * 0.9, song, staff.space * 0.5, false);
    this.layout.dots.forEach((_, i) => {
      const dot = this.dots[this.layout.first + i]!;
      this.bubbles(i).forEach(({ x, y, r }, second) => {
        const octaves = of(second === 0 ? dot.midi : dot.under!.midi);
        if (octaves !== 0) draw(x, y + r, octaves, r * 0.5, true);
      });
    });
  }

  /** One bead a phrase (`drawBead`). */
  private drawBeads(states: readonly Bead[], current: number, sheet: { x: number; y: number; width: number; height: number }): void {
    const g = this.ground;
    beadPlaces(states.length, current, sheet).forEach(({ x, y, r }, i) => {
      drawBead(g, states[i]!, x, y, r);
    });
  }

  /** The bubbles of the page's dot `i`: its note's, and under it a pair's second (rule 19). */
  private bubbles(i: number): { letter: Letter; x: number; y: number; r: number; end: number | undefined }[] {
    const { x, y, end, under, r = this.layout.radius } = this.layout.dots[i]!;
    const dot = this.dots[this.layout.first + i]!;
    return [{ letter: dot.letter, x, y, r, end }, ...(dot.under && under !== undefined ? [{ letter: dot.under.letter, x, y: under, r, end }] : [])];
  }

  /**
   * Draws the page: each dot's fill (0 to 1), its mark, its shine (`shinePhase`: null, not shone; under 1 the burst; 1 the
   * glint that stays), and the wrong key's letter over the awaited dot (`null` for a black key; absent when none); `half` the
   * key of the awaited pair already down, its bubble full. Only what changed is drawn again.
   */
  show(fills: readonly number[], marks: readonly DotMark[], wrong: { letter: Letter | null } | undefined, shine: readonly (number | null)[] = [], half: Letter | null = null): void {
    const key = `${half ?? ''}|${fills.map((f) => Math.round(f * 40)).join(',')}|${marks.join(',')}|${wrong ? wrong.letter ?? '#' : ''}|${shine.map((p) => (p === null ? '' : Math.round(p * 30))).join(',')}`;
    if (key === this.shown) return;
    const first = this.shown === '';
    this.shown = key;
    this.marks = [...marks];
    this.fillsShown = fills.map((f) => Math.round(f * 100) / 100);
    this.shining = this.layout.dots.map((_, i) => (shine[i] ?? null) !== null);
    const { radius: r } = this.layout;
    this.fills.clear();
    this.front.clear();
    this.halfShown = half;
    const page = this.layout.dots.map((_, i) => this.bubbles(i));
    const fillOf = (i: number, letter: Letter) => (marks[i] === 'await' && letter === half ? 1 : fills[i] ?? 0);
    // the stripes first, under every bubble: painted along as the key is held, or at once
    page.forEach((bubbles, i) => {
      for (const { letter, x, y, r: own, end } of bubbles) {
        if (end === undefined) continue;
        const { fill } = noteColour(letter, this.look.set);
        drawStripe(this.fills, x, end, y, own, fill, overGround(fill, PALE, this.sheet), fills[i] ?? 0);
      }
    });
    page.forEach((bubbles, i) => {
      const mark = marks[i] ?? null;
      const { x, y } = bubbles[0]!;
      const foot = bubbles.at(-1)!.y - y;
      if (mark === 'await' && this.look.arrow) this.fills.fillStyle(ROW_INK.box, 1).fillRect(x - r * 1.35, y - r * 1.35, r * 2.7, r * 3.15 + foot);
      for (const bubble of bubbles) this.drawBubble(bubble, fillOf(i, bubble.letter), mark === 'await', shine[i] ?? null, first);
      if (mark !== 'await' || this.look.arrow) this.drawMark(mark, x, this.layout.markY + (this.layout.staff ? 0 : foot), r);
    });
    if (wrong) {
      const at = marks.indexOf('await');
      const place = this.layout.dots[at];
      if (place) this.drawWrong(wrong.letter, place.x, place.y - r * 2.05, r * 0.42);
    }
  }

  /** One bubble: its colour filled up from its foot to `fill`, its outline (thicker while awaited), its shine, and the first time its letter. */
  private drawBubble({ letter, x, y, r, end }: { letter: Letter; x: number; y: number; r: number; end: number | undefined }, fill: number, awaited: boolean, shine: number | null, first: boolean): void {
    const colour = noteColour(letter, this.look.set);
    const outline = shapePoints(colour.shape, x, y, r);
    fillShape(this.fills, outline, overGround(colour.fill, PALE, this.sheet));
    // with a stripe the bubble is its beginning: full at the key, and the stripe fills
    const full = fill > 0 && end !== undefined ? 1 : fill;
    const filled = clipBelow(outline, fillLevel(outline, full));
    if (filled.length >= 3 && full > 0) fillShape(this.fills, filled, colour.fill);
    // a band of the full sticker colour inside the outline, so an empty bubble still shows its colour at full strength
    strokeShape(this.front, shapePoints(colour.shape, x, y, r * 0.9), r * 0.18, colour.fill);
    // the awaited dot's outline is thicker
    strokeShape(this.front, outline, awaited ? Math.max(3, r * 0.16) : Math.max(1.5, r * 0.08), ROW_INK.ink);
    drawShine(this.front, x, y, r, shine);
    if (first && this.look.letters) this.letter(letter, x, y, r);
  }

  /** The letter in its dot: the ink of the full colour, a light one outlined dark so it reads on the empty bubble too. */
  private letter(letter: Letter, x: number, y: number, r: number): void {
    this.texts.push(this.scene.add.text(x, y, letterText(letter, this.look.naming), letterStyle(letter, this.look.set, r)).setOrigin(0.5, 0.5));
  }

  private drawMark(mark: DotMark, x: number, y: number, r: number, g: Phaser.GameObjects.Graphics = this.front): void {
    drawColourMark(g, mark, x, y, r * 0.42);
  }

  /** The wrong key's colour over the awaited dot: crossed out with the marks (a black key: the cross alone), else faint (rule 11). */
  private drawWrong(letter: Letter | null, x: number, y: number, s: number): void {
    const g = this.front;
    const alpha = this.look.marks ? 1 : WRONG_FAINT;
    if (letter) {
      const c = noteColour(letter, this.look.set);
      const pts = shapePoints(c.shape, x, y, s);
      fillShape(g, pts, c.fill, alpha);
      strokeShape(g, pts, Math.max(1, s * 0.15), ROW_INK.ink, alpha);
    } else if (!this.look.marks) {
      // a black key: a faint dark dot, as the key looks
      g.fillStyle(ROW_INK.ink, WRONG_FAINT).fillCircle(x, y, s * 0.7);
    }
    if (this.look.marks) crossOut(g, x, y, s * 1.2, Math.max(2, s * 0.3));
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
    for (const sign of this.signs) sign.destroy();
  }
}
