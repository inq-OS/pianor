import { boxRow, centredOffset, fitScale, noteLines } from '../core/text/fitText';
import { clipToWidth } from '../core/text/clip';
import { REGISTER } from '../core/layout/register';
import { C } from './ui/pixel/palette';
import { PixelScene, type ToolbarItem } from './ui/pixel/PixelScene';
import { t } from '../core/text/strings';
import { RING_PAD, inkRing } from './ui/sharp/inkShapes';
import { SharpImage } from './ui/sharp/SharpImage';
import type { SceneText } from './ui/pixel/SharpText';

/** Where a word beside the bar's Back starts, in cells (the bar's items are made before its Back). */
const BESIDE_BACK = 32;

/**
 * A screen written in the teacher's register (d145) in the application layer's sharp text (d338). The sharp letters are wider
 * than the pixel font's, so a value beside its name and a note under a heading are drawn smaller where they would not fit
 * (`core/text/fitText`), never over the next thing.
 */
export abstract class TeacherPage extends PixelScene {
  protected override sharpText = true;
  protected override pianoByLine = true;

  /** `value` at `scale`, its capitals' middle kept where the full-size ones' would be. */
  protected scaled(x: number, top: number, value: string, color: number, scale: number): SceneText {
    return this.label(x, top + centredOffset(scale), value, color).setScale(scale);
  }

  /** The teacher's red ring round the chosen name, which lies in the box at (`x`, `y`), `w` by `h`. */
  protected ringed(x: number, y: number, w: number, h: number): void {
    this.root.add(new SharpImage(this, x - RING_PAD, y - RING_PAD, inkRing(w, h), new Map(), this.root.scaleX));
  }

  /**
   * A settings line's choices from `x` to the page's right edge: each word in a box, the chosen one filled, so a choice reads
   * as a button and the one in force at a glance. A line that does not apply is greyed and shows none chosen.
   */
  protected choiceBoxes(page: { x: number; w: number }, x: number, y: number, choices: readonly { label: string; chosen: boolean; onClick: () => void }[], disabled = false): void {
    const { widths, gap } = boxRow(choices.map((c) => this.textWidth(c.label)), page.x + page.w - x);
    choices.forEach(({ label, chosen, onClick }, i) => {
      const w = widths[i]!;
      this.button({ x: x + w / 2, y: y + 3, width: w, height: REGISTER.row, look: 'ink', inkBox: true, inkFilled: true, label, labelWidth: w - 4, onClick, disabled }).setActive(chosen && !disabled);
      x += w + gap;
    });
  }

  /**
   * Save on the bar with how the page stands written on it: Not saved yet, or Saved, beside Save; after a first Back with
   * something not saved, the warning beside Back, where the next press is.
   */
  protected saveItem(state: { unsaved: boolean; leaving: boolean; saved: boolean }, onClick: () => void): ToolbarItem {
    const beside = ({ rect }: { rect: { x: number; y: number; width: number; height: number } }) => {
      const y = rect.y + rect.height / 2 - 4;
      if (state.unsaved && state.leaving) {
        const text = t('teacher.cast.leave');
        const scale = fitScale(this.textWidth(text), rect.x - 6 - BESIDE_BACK);
        this.scaled(BESIDE_BACK, y, text, C.gold, scale);
      } else if (state.unsaved || state.saved) {
        const text = state.unsaved ? t('teacher.cast.unsaved') : `✓ ${t('studio.saved')}`;
        this.label(0, y, text, C.cream).setX(Math.floor(rect.x - 6 - this.textWidth(text)));
      }
    };
    return { label: t('teacher.save'), disabled: !state.unsaved, ref: beside, onClick };
  }

  /** A note over `page`'s width, in its smaller lines on the ruled rows from `top`. Returns the rows it takes. */
  protected note(page: { x: number; w: number }, top: number, value: string, color: number): number {
    const { lines, scale } = noteLines(value, page.w, (line) => this.textWidth(line));
    lines.forEach((line, i) => this.scaled(page.x, top + i * REGISTER.row, line, color, scale));
    return lines.length;
  }

  /** The room of a value beside `name` (`valueLine`), in unscaled letters at the smallest scale it is written at. */
  protected valueRoom(page: { w: number }, name: string): number {
    const room = page.w - this.textWidth(name) - 6;
    return room / fitScale(Infinity, room);
  }

  /**
   * A ruled line of `page`: `name` at its left and `value` at its right edge, the value as large as the room the name leaves
   * (smaller, then cut, where it is too long), never over the name.
   */
  protected valueLine(page: { x: number; w: number }, top: number, name: string, nameColor: number, value: string, valueColor: number): void {
    const room = page.w - this.textWidth(name) - 6;
    const scale = fitScale(this.textWidth(value), room);
    // a hair more, so a value shrunk to just fit is never cut by the rounding
    const shown = clipToWidth(value, room / scale + 1e-6, (v) => this.textWidth(v));
    const wide = this.textWidth(shown) * scale;
    this.scaled(page.x + page.w - wide, top, shown, valueColor, scale);
    this.label(page.x, top, name, nameColor, { maxWidth: page.w - wide - 6 });
  }

  /** As many of the ranges, the worst first, as fit `room`: never half a number. */
  protected wholeRanges(ranges: readonly string[], room: number): string {
    let shown = ranges[0] ?? '';
    for (const range of ranges.slice(1)) {
      if (this.textWidth(`${shown}, ${range}`) > room) break;
      shown = `${shown}, ${range}`;
    }
    return shown;
  }
}
