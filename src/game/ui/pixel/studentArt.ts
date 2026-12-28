import { DEFAULT_STUDENT_LOOK, studentFeatures, type LookPart, type StudentLook } from '../../../core/character/studentLook';
import { figureFrames, type FigureFrame, type FigureOptions } from './actors/figure';
import { createBitmap, type Bitmap } from './bitmap';
import { C } from './palette';
import type { RgbaArt } from './PixelObjects';

/** How large the things to choose are drawn, and the student who wears them: sizes of the figure (`FigureOptions.scale`). */
const THING = 2;
/** A frame cut to what is drawn of it, and no more than `rows` of it from its top. */
function cut(f: FigureFrame, rows = Infinity): RgbaArt {
  let left = f.w, right = -1, top = -1, foot = -1;
  for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) {
    if (!f.rgba[(y * f.w + x) * 4 + 3]) continue;
    if (top < 0) top = y;
    if (y >= top + rows) continue;
    left = Math.min(left, x); right = Math.max(right, x); foot = y;
  }
  const width = Math.max(1, right - left + 1), height = Math.max(1, foot - top + 1), rgba = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) rgba.set(f.rgba.subarray(((y + top) * f.w + left) * 4, ((y + top) * f.w + right + 1) * 4), y * width * 4);
  return { width, height, rgba };
}

const made = new Map<string, RgbaArt>();
function drawn(key: string, look: StudentLook, options: FigureOptions, rows?: number, bare = false): RgbaArt {
  let art = made.get(key);
  if (!art) made.set(key, art = cut(figureFrames({ ...studentFeatures(look), ...(bare ? { headwear: 'none' } : {}) }, 'idle', { ...options, pose: 0 })[0]!, rows));
  return art;
}

/** The student from the front, `size` times life. */
export const studentArt = (look: StudentLook, size: number): RgbaArt => drawn(`student:${Object.values(look).join()}:${size}`, look, { facing: 'toward', scale: size });

/** The student's head and shoulders, its first `rows`: the player's own picture. */
export const studentFace = (look: StudentLook, rows: number): RgbaArt => drawn(`face:${Object.values(look).join()}:${rows}`, look, { facing: 'toward', scale: THING }, rows);

/** The tuft of hair that shows a hair colour, in fine pixels from the crown, and the shirt without the pale ends of its sleeves, which read as gloves. */
const TUFT = 14;
const SHIRT = 52;
/**
 * The picture of one choice: the hat by itself, the shirt by itself, the student with that hair and no hat, a tuft of that colour. The hair is
 * shown in the colour chosen, a ribbon on the hat in the stripes chosen, and the kerchief from the side, where its knot shows.
 */
export function choiceArt(part: LookPart, value: string, look: StudentLook, rows: number): RgbaArt {
  const bare = { ...DEFAULT_STUDENT_LOOK, stripes: look.stripes, hairColour: look.hairColour, [part]: value };
  // named by what the picture shows and no more: a press then draws only the pictures it changes, or the page stands still
  const shows = { hat: value === 'sunhat' ? look.stripes : '', stripes: '', hair: `${look.stripes}:${look.hairColour}:${rows}`, hairColour: '' }[part];
  const key = `${part}:${value}:${shows}`;
  if (part === 'hat') return drawn(key, bare, { part: 'hat', scale: THING, ...(value === 'kerchief' ? {} : { facing: 'toward' }) });
  if (part === 'stripes') return drawn(key, bare, { part: 'shirt', scale: THING, facing: 'toward' }, SHIRT);
  return drawn(key, bare, { scale: THING, facing: 'toward' }, part === 'hair' ? rows : TUFT, true);
}

/** A ring drawn round a choice with a pen, a little uneven, its end past its start. */
export function penRing(width: number, height: number): Bitmap {
  const out = createBitmap(width, height), cx = (width - 1) / 2, cy = (height - 1) / 2;
  for (let i = 0, n = (width + height) * 4; i <= n; i++) {
    const t = (i / n) * Math.PI * 2.12 - 1.2, x = cx + (cx - 2 + Math.sin(3 * t)) * Math.cos(t), y = cy + (cy - 2 + Math.cos(2 * t)) * Math.sin(t);
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
      const px = Math.floor(x) + dx, py = Math.floor(y) + dy;
      if (px >= 0 && py >= 0 && px < width && py < height) out.pixels[py * width + px] = C.redDark;
    }
  }
  return out;
}
