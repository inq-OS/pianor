import { renderGameTitle } from '../../src/game/ui/lettering/title.ts';
import { stamp, type Sheet } from './letteringSheet.ts';

/**
 * The game's name on a sheet of sky, 1920 x 1080 screen pixels (d321): at the size it stands in the main menu's sky,
 * and smaller beside it, so its bars, scrolls and bands can be judged at every size it is used.
 * `npm run art:render -- title [file]`.
 */

const SKY_TOP = 0x3c7cc4,
  SKY_LOW = 0x9cc6e4;

const mix = (a: number, b: number, t: number) => {
  const ch = (s: number) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
};

export function titleSheet(): Sheet {
  const width = 1920,
    height = 1080;
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    const c = mix(SKY_TOP, SKY_LOW, y / height);
    for (let x = 0; x < width; x++) rgba.set([(c >> 16) & 255, (c >> 8) & 255, c & 255, 255], (y * width + x) * 4);
  }
  const sheet = { width, height, rgba };
  stamp(sheet, renderGameTitle(240), 130, 400);
  stamp(sheet, renderGameTitle(120), 1100, 800);
  stamp(sheet, renderGameTitle(60, 2), 320, 960);
  return sheet;
}
