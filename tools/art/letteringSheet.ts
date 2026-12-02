import { INKS, renderLettering, type Ink, type LetteringPicture, type LetteringSet } from '../../src/game/ui/lettering/lettering.ts';
import { renderGameTitle } from '../../src/game/ui/lettering/title.ts';

/**
 * The display lettering's sample sheet (d321), 1920 x 1080 screen pixels: the game's name drawn by hand in the sky,
 * the front set (uncial) in a label's black ink, every letter of both sets, the sizes it is used at, and the angled set's player names on a
 * sheet turned like the scroll. `npm run art:render -- lettering [file]`.
 */

export const SHEET = { width: 1920, height: 1080 } as const;

const PAPER = 0xefdcaa;
const SKY_TOP = 0x3c7cc4,
  SKY_LOW = 0x9cc6e4;

export interface Sheet {
  readonly width: number;
  readonly height: number;
  readonly rgba: Uint8ClampedArray;
}

function blank(width: number, height: number, colour: number): Sheet {
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) rgba.set([(colour >> 16) & 255, (colour >> 8) & 255, colour & 255, 255], i * 4);
  return { width, height, rgba };
}

function rect(sheet: Sheet, x0: number, y0: number, w: number, h: number, colour: (x: number, y: number) => number): void {
  for (let y = Math.max(0, y0); y < Math.min(sheet.height, y0 + h); y++)
    for (let x = Math.max(0, x0); x < Math.min(sheet.width, x0 + w); x++) {
      const c = colour(x - x0, y - y0);
      sheet.rgba.set([(c >> 16) & 255, (c >> 8) & 255, c & 255, 255], (y * sheet.width + x) * 4);
    }
}

/** Lays `pic` on the sheet with its line starting at (x, y). */
export function stamp(sheet: Sheet, pic: LetteringPicture, x: number, y: number): void {
  const dx = Math.round(x - pic.origin.x),
    dy = Math.round(y - pic.origin.y);
  for (let j = 0; j < pic.height; j++)
    for (let i = 0; i < pic.width; i++) {
      const X = dx + i,
        Y = dy + j;
      if (X < 0 || Y < 0 || X >= sheet.width || Y >= sheet.height) continue;
      const s = (j * pic.width + i) * 4,
        d = (Y * sheet.width + X) * 4,
        a = pic.rgba[s + 3]! / 255;
      if (a === 0) continue;
      for (let k = 0; k < 3; k++) sheet.rgba[d + k] = sheet.rgba[d + k]! * (1 - a) + pic.rgba[s + k]! * a;
    }
}

const mix = (a: number, b: number, t: number) => {
  const ch = (s: number) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
};

const write = (sheet: Sheet, text: string, set: LetteringSet, xHeight: number, ink: Ink, x: number, y: number) =>
  stamp(sheet, renderLettering(text, { set, xHeight, ink }), x, y);

export function letteringSheet(): Sheet {
  const sheet = blank(SHEET.width, SHEET.height, 0x1c1a24);

  // the sky, top left: the game's name, drawn by hand, as it will stand over the room
  rect(sheet, 24, 24, 860, 330, (_x, y) => mix(SKY_TOP, SKY_LOW, y / 330));
  stamp(sheet, renderGameTitle(108), 80, 215);

  // the front set (uncial) on paper, in a label's black ink: titles, menus, page numbers
  rect(sheet, 908, 24, 988, 330, () => PAPER);
  write(sheet, 'Laulik', 'front', 40, INKS.book, 940, 100);
  write(sheet, 'Õpetaja tund 12', 'front', 26, INKS.book, 1180, 100);
  write(sheet, 'Päike, öö, õun, šokolaad, žürii', 'front', 26, INKS.book, 940, 180);
  write(sheet, 'Seaded   Heli   Settings   Sound', 'front', 18, INKS.book, 940, 245);
  write(sheet, 'lk 3   lk 17   1/48   AB  CD  EF', 'front', 14, INKS.book, 940, 300);
  write(sheet, '12', 'front', 10, INKS.book, 1600, 300);

  // every glyph of both sets
  rect(sheet, 24, 378, 1872, 380, () => PAPER);
  const front = ['abcdefghijklmnopqrstuvwxyz õäöüšž', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ ÕÄÖÜŠŽ 0123456789'];
  front.forEach((row, i) => write(sheet, row, 'front', 26, INKS.book, 60, 440 + i * 78));
  const angled = ['abcdefghijklm', 'nopqrstuvwxyz', 'õäöüšž ÕÄÖÜŠŽ', 'ABCDEFGHIJKLM', 'NOPQRSTUVWXYZ', '0123456789 .,:;!?-()'];
  angled.forEach((row, i) => write(sheet, row, 'angled', 22, INKS.scroll, 60 + i * 300, 740));

  // the angled set: player names on a sheet turned like the scroll
  rect(sheet, 24, 782, 1872, 274, () => PAPER);
  const names = ['Mari', 'Jüri', 'Õie-Liis', 'Kaspar', 'Žanna'];
  names.forEach((name, i) => write(sheet, name, 'angled', 40, INKS.scroll, 70 + i * 370, 1010));
  return sheet;
}
