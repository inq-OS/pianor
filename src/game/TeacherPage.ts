import { centredOffset, fitScale, noteLines } from '../core/text/fitText';
import { clipToWidth } from '../core/text/clip';
import { REGISTER } from '../core/layout/register';
import { PixelScene } from './ui/pixel/PixelScene';
import type { SceneText } from './ui/pixel/SharpText';

/**
 * A screen written in the teacher's register (d145) in the application layer's sharp text (d338). The sharp letters are wider
 * than the pixel font's, so a value beside its name and a note under a heading are drawn smaller where they would not fit
 * (`core/text/fitText`), never over the next thing.
 */
export abstract class TeacherPage extends PixelScene {
  protected override sharpText = true;

  /** `value` at `scale`, its capitals' middle kept where the full-size ones' would be. */
  protected scaled(x: number, top: number, value: string, color: number, scale: number): SceneText {
    return this.label(x, top + centredOffset(scale), value, color).setScale(scale);
  }

  /** A note over `page`'s width, in its smaller lines on the ruled rows from `top`. Returns the rows it takes. */
  protected note(page: { x: number; w: number }, top: number, value: string, color: number): number {
    const { lines, scale } = noteLines(value, page.w, (line) => this.textWidth(line));
    lines.forEach((line, i) => this.scaled(page.x, top + i * REGISTER.row, line, color, scale));
    return lines.length;
  }

  /**
   * A ruled line of `page`: `name` at its left and `value` at its right edge, the value as large as the room the name leaves
   * (smaller, then cut, where it is too long), never over the name.
   */
  protected valueLine(page: { x: number; w: number }, top: number, name: string, nameColor: number, value: string, valueColor: number): void {
    const room = page.w - this.textWidth(name) - 6;
    const scale = fitScale(this.textWidth(value), room);
    const shown = clipToWidth(value, room / scale, (v) => this.textWidth(v));
    const wide = this.textWidth(shown) * scale;
    this.scaled(page.x + page.w - wide, top, shown, valueColor, scale);
    this.label(page.x, top, name, nameColor, { maxWidth: page.w - wide - 6 });
  }
}
