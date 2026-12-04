import Phaser from 'phaser';
import { wrapToWidth } from '../../../core/text/clip';
import { SHARP_RUN_GAP, sharpLineWidth, sharpMetrics, sharpRuns, sharpRunWidth } from '../../../core/text/sharpText';
import { STAFF_FONT } from '../staff/staffFont';
import { SharpImage } from '../sharp/SharpImage';
import { sharpMark } from '../sharp/markShapes';
import { CAP_HEIGHT, LETTER_GAP, LINE_GAP, LINE_HEIGHT, TAIL, glyphFor, measure, renderMarks, renderText, type TextOptions } from './font';
import { C, css } from './palette';
import { PixelImage, type PixelText } from './PixelObjects';

/** The sharp text's lines on the pixel font's rows: capitals 7 tall, lines 11 apart (`sharpMetrics`). */
const METRICS = sharpMetrics(CAP_HEIGHT, LINE_HEIGHT);
/** The shadow's offset in art pixels: one fine pixel (d110), lighter than the pixel font's whole cell, as the letters' strokes are. */
const SHADOW_OFFSET = 0.5;
/** Letters of the font that reach under the baseline: a line with one takes its tail rows in the letter box, as the pixel font's. */
const TAILED = /[gjpqyQ,;()[\]{}|_@$çşţąęįų]/;

/** A text of a scene in art pixels: the pixel font's (`PixelText`) or the application layer's sharp one (`SharpText`, d338). */
export type SceneText = PixelText | SharpText;

/** How a sharp text is drawn: as `TextOptions`, and `accents`, symbols in a colour of their own (a mark chip's ✓ and ✗, d312). */
export interface SharpOptions extends TextOptions {
  accents?: Readonly<Record<string, number>>;
  /** Drawn as a picture, as a mark chip or tip is (d312): not a scene text, so a test or screen reader does not read it as words. */
  picture?: boolean;
}

/** The width in art pixels of one line of sharp text: its letters in the shipped font, its symbols in the pixel font's glyphs. */
export function sharpMeasure(text: string): number {
  return sharpLineWidth(text, CAP_HEIGHT, measure);
}

/** Sharp text broken at spaces into lines no wider than `maxWidth` art pixels (as `wrap` does for the pixel font). */
export function sharpWrap(text: string, maxWidth: number): string[] {
  return wrapToWidth(text, maxWidth, sharpMeasure);
}

/**
 * Text of the application layer (d338) in the shipped clear font (`STAFF_FONT`, d288), placed and measured like a
 * `PixelText` so a screen switches from one to the other without moving anything: its position is the top-left of the
 * first line's capitals, its `width` and `height` are art pixels before any scale, its lines stand on the pixel font's rows
 * and wrap at `maxWidth`. Each run of letters is a Phaser text rendered at the screen's own resolution (`zoom` screen pixels
 * to an art pixel, times its own scale), so it stays sharp under the root's zoom, as the chord wheel's words are; a mark
 * the font has not (✓ ✗ ▲ ↻ ♩ ♭, `markShapes.ts`) is drawn as a sharp shape in its pixel glyph's box, and any other symbol
 * keeps its pixel glyph inside the line. The text is drawn as written in every language (AX-3
 * provisional: no small capitals, which the pixel font draws for Estonian, d086).
 */
export class SharpText extends Phaser.GameObjects.Container {
  /** Read by tests and screen readers, as `PixelText.pixelText`: a scene text in art pixels, its string in `text`. */
  readonly sharpText: boolean;
  text: string;
  /** The box the letters fill in the text's own art pixels: from the top of the capitals to the last line's foot, its tail rows only when it has a tail. */
  letterBox: { left: number; top: number; right: number; bottom: number } = { left: 0, top: 0, right: 0, bottom: 0 };
  private options: SharpOptions;
  private readonly zoom: number;
  private lines: string[] = [];
  private lineX: number[] = [];
  private lineWidths: number[] = [];

  /** `zoom`: screen pixels to one art pixel of the container it is put in (the scene's `px.scale` in `root`). */
  constructor(scene: Phaser.Scene, x: number, y: number, text: string, options: SharpOptions, zoom: number) {
    super(scene, x, y);
    this.sharpText = options.picture !== true;
    this.text = text;
    this.options = options;
    this.zoom = zoom;
    this.build();
  }

  /** Each line as drawn, in the parent's art pixels (scale and position applied), as `PixelText.lineBoxes`. */
  lineBoxes(): { x: number; y: number; width: number; height: number }[] {
    const s = this.scaleX;
    return this.lines.flatMap((line, i) => (line.trim() === '' ? [] : [{ x: this.x + this.lineX[i]! * s, y: this.y + i * LINE_HEIGHT * this.scaleY, width: this.lineWidths[i]! * s, height: (LINE_HEIGHT - LINE_GAP) * this.scaleY }]));
  }

  setText(text: string): this {
    if (text === this.text) return this;
    this.text = text;
    this.build();
    return this;
  }

  /** Draw the same text again with other colours, wrapping or alignment. */
  setOptions(options: SharpOptions): this {
    this.options = options;
    this.build();
    return this;
  }

  /** Put the middle of the text at `cx` (whole art pixels). */
  centerAt(cx: number): this {
    this.x = Math.floor(cx - this.width / 2);
    return this;
  }

  /** Scaled (a heading twice as big): the letters are rendered again at the new size, never stretched. */
  override setScale(x?: number, y?: number): this {
    const before = this.scaleX;
    super.setScale(x, y);
    if (this.scaleX !== before && this.lines.length > 0) this.build();
    return this;
  }

  /** Lay the text out again: its lines, their runs of letters (Phaser texts) and symbols (pixel glyphs). */
  private build(): void {
    this.removeAll(true);
    const { color, shadow, maxWidth, align } = this.options;
    this.lines = maxWidth === undefined ? this.text.split('\n') : wrapToWidth(this.text, maxWidth, sharpMeasure);
    this.lineWidths = this.lines.map(sharpMeasure);
    const inner = Math.max(1, ...this.lineWidths);
    const extra = shadow === undefined ? 0 : 1;
    const resolution = this.zoom * Math.abs(this.scaleX);
    this.lineX = this.lineWidths.map((w) => (align === 'center' ? Math.floor((inner - w) / 2) : align === 'right' ? inner - w : 0));
    this.lines.forEach((line, i) => {
      let x = this.lineX[i]!;
      const top = i * LINE_HEIGHT;
      for (const run of sharpRuns(line)) {
        if (run.sharp) {
          const width = sharpRunWidth(run.text, CAP_HEIGHT);
          this.add(new Phaser.GameObjects.Text(this.scene, x, top - METRICS.capTop, run.text, {
            fontFamily: STAFF_FONT, fontStyle: 'bold', fontSize: `${METRICS.fontSize}px`, color: css(color), resolution,
            metrics: { ascent: METRICS.ascent, descent: METRICS.descent, fontSize: METRICS.ascent + METRICS.descent },
            fixedWidth: width + extra, padding: { bottom: extra },
            ...(shadow === undefined ? {} : { shadow: { offsetX: SHADOW_OFFSET * resolution, offsetY: SHADOW_OFFSET * resolution, color: css(shadow), blur: 0, fill: true } }),
          }).setOrigin(0, 0));
          x += width + SHARP_RUN_GAP;
        } else {
          this.addSymbols(run.text, x, top, resolution);
          x += measure(run.text) + SHARP_RUN_GAP;
        }
      }
    });
    const height = Math.max(1, this.lines.length * LINE_HEIGHT - LINE_GAP) + extra;
    this.setSize(inner + extra, height);
    const last = this.lines[this.lines.length - 1] ?? '';
    this.letterBox = { left: 0, top: 0, right: inner, bottom: height - TAIL + (TAILED.test(last) ? TAIL : 0) };
  }

  /**
   * A run of symbols from (x, top): each mark with a sharp shape drawn sharp in its glyph's box (in its accent colour, as
   * `renderMarks` colours it, or with the text's shadow), the others as the pixel font's glyphs.
   */
  private addSymbols(text: string, x: number, top: number, resolution: number): void {
    const { color, shadow, accents } = this.options;
    let pending = '';
    let pendingX = x;
    const flush = () => {
      if (pending === '') return;
      this.add(new PixelImage(this.scene, pendingX, top, shadow === undefined ? renderMarks(pending, color, accents) : renderText(pending, { color, shadow })));
      pending = '';
    };
    for (const ch of text) {
      const shape = sharpMark(ch);
      if (shape) {
        flush();
        if (shadow !== undefined) this.add(new SharpImage(this.scene, x + SHADOW_OFFSET, top + SHADOW_OFFSET, shape, new Map([[C.white, shadow]]), resolution));
        const shown = shadow === undefined ? (accents?.[ch] ?? color) : color;
        this.add(new SharpImage(this.scene, x, top, shape, new Map([[C.white, shown]]), resolution));
      } else {
        if (pending === '') pendingX = x;
        pending += ch;
      }
      x += glyphFor(ch).width + LETTER_GAP;
    }
    flush();
  }
}
