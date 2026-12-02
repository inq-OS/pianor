import { INKS, renderLettering, type Ink, type LetteringPicture, type LetteringSet } from '../../src/game/ui/lettering/lettering.ts';

/**
 * The display lettering's sample sheet (d321), 1920 x 1080 screen pixels: the game's name in the sky, every letter of
 * the front set in the book's ink and the scroll's, the sizes it is used at, and the angled set's player names on a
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

const write = (sheet: Sheet, text: string, set: LetteringSet, xHeight: number, ink: Ink, x: number, y: number, swash = false) =>
  stamp(sheet, renderLettering(text, { set, xHeight, ink, swash }), x, y);

export function letteringSheet(): Sheet {
  const sheet = blank(SHEET.width, SHEET.height, 0x1c1a24);

  // the sky, top left: the game's name, as it will stand over the room
  rect(sheet, 24, 24, 760, 300, (_x, y) => mix(SKY_TOP, SKY_LOW, y / 300));
  write(sheet, 'Pianor', 'front', 64, INKS.sky, 90, 200, true);

  // the front set on paper: the book's brown ink at three sizes, then the scroll's red
  rect(sheet, 808, 24, 1088, 300, () => PAPER);
  write(sheet, 'Laulik', 'front', 30, INKS.book, 840, 96);
  write(sheet, 'Õpetaja tund 12', 'front', 20, INKS.book, 1080, 96);
  write(sheet, 'Päike, öö, õun, šokolaad, žürii', 'front', 20, INKS.book, 840, 160);
  write(sheet, 'lk 3   lk 17   1/48   Settings   Sound', 'front', 13, INKS.book, 840, 210);
  write(sheet, 'Twinkle, twinkle   Ode to Joy   Jõuluöö', 'front', 13, INKS.scroll, 840, 255);
  write(sheet, '12', 'front', 9, INKS.book, 840, 300);
  write(sheet, '34', 'front', 9, INKS.book, 900, 300);

  // every glyph of the front set
  rect(sheet, 24, 348, 1872, 400, () => PAPER);
  const rows = ['abcdefghijklmnopqrstuvwxyz õäöüšž', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ ÕÄÖÜŠŽ', "0123456789 . , : ; ! ? - ' ( ) / +"];
  rows.forEach((row, i) => write(sheet, row, 'front', 34, INKS.scroll, 60, 440 + i * 116));

  // the angled set: player names on a sheet turned like the scroll
  rect(sheet, 24, 772, 1872, 284, () => PAPER);
  const names = ['Mari', 'Jüri', 'Õie-Liis', 'Kaspar', 'Žanna'];
  names.forEach((name, i) => write(sheet, name, 'angled', 36, INKS.scroll, 70 + i * 370, 1010));
  return sheet;
}
