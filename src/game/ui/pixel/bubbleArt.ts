import type { Rect } from '../../../core/layout/rect';
import { blit, createBitmap, fromAscii, type Bitmap } from './bitmap';
import { hash2, noise2 } from './paint/noise';
import { C } from './palette';

/**
 * The look of the bubble, the pinned strip and the backpack (ft_1_20, d282), in the band's manner (d118): one warm board,
 * a plate only cut into it, a dark line all round with a lighter line beside it; pictures pale, gold for what is on.
 * The bubble's plates have no dark line and are drawn 85% solid over the staff.
 * Everything here is in layout cells and sized to `src/core/layout/bubble.ts`: an option 20 x 20 on a ring of radius 28, a choice 18 x 18 on
 * the outer ring, a strip cell 30 x 15, the strip 17 rows. The architect's layout places them; this file only paints.
 *
 * Original, drawn for this project. The backpack follows the shape of the Kenney 1-Bit Pack's backpack (CC0,
 * kenney.nl/assets/1-bit-pack), redrawn in colour with the kit's ink outline (d084, `docs/assets.md`).
 */

/** How a plate looks: at rest, under the pointer, pressed, switched on (lit), with nothing to do, or the screen's main action. */
export type PlateLook = 'plain' | 'hover' | 'down' | 'on' | 'off' | 'main' | 'armed';

interface PlateColours {
  fill: number;
  light: number;
  shade: number;
  outline: number;
}

// a raised plate has its light line top-left and its shade bottom-right; a pressed one the other way round
const PLATES: Readonly<Record<PlateLook, PlateColours>> = {
  plain: { fill: C.panel, light: C.panelLight, shade: C.panelDark, outline: C.groove },
  hover: { fill: C.panelLit, light: C.honeyDark, shade: C.panel, outline: C.groove },
  down: { fill: C.panelDark, light: C.panelDark, shade: C.panelLight, outline: C.groove },
  // lit: the plate stays wood, its edge turns gold, so the picture keeps its colour and still reads
  on: { fill: C.panelLit, light: C.goldLight, shade: C.gold, outline: C.groove },
  // greyed: a sunk dark plate, so its paler picture still reads on it
  off: { fill: C.panelDark, light: C.panelDark, shade: C.panelDark, outline: C.groove },
  // the piece maker's writer while a click on the staff writes with it: purple, as the staff's preview of the next note
  armed: { fill: C.purple, light: C.purpleLight, shade: C.purpleDark, outline: C.groove },
  // the main action (Play again, Done) at the strip's right end: a lighter wood with a honey edge, the same on every screen
  main: { fill: C.panelLit, light: C.honey, shade: C.honeyDark, outline: C.groove },
};

/** The size of an option's box in `bubble.ts`, where a press counts: the boxes never touch. */
export const OPTION_SIZE = 20;
/** The round plate drawn for an option, centred on its box: larger than the box, so neighbours may overlap a little and the picture has room round it. */
export const OPTION_PLATE = 24;
/** How solid the bubble is drawn (its plates and its choices): the staff shows faintly through it. AX-3 provisional. */
export const BUBBLE_ALPHA = 0.85;
/** The size of a choice in the row beside the ring (`bubble.ts`). */
export const CHOICE_SIZE = 18;
/** A cell of the strip and the strip's height (`bubble.ts`: `PIN_CELL`, `PIN_ROWS`). */
export const PIN_CELL_SIZE = { w: 30, h: 15 } as const;
export const STRIP_ROWS = 17;

type Inside = (x: number, y: number) => boolean;

/** Paints a shape given by `inside`: outline where a neighbour is outside, light and shade lines just within it. */
function plateOf(width: number, height: number, inside: Inside, colours: PlateColours, sunk = false): Bitmap {
  const b = createBitmap(width, height);
  const isIn = (x: number, y: number) => x >= 0 && y >= 0 && x < width && y < height && inside(x, y);
  const edge = (x: number, y: number) => isIn(x, y) && (!isIn(x - 1, y) || !isIn(x + 1, y) || !isIn(x, y - 1) || !isIn(x, y + 1));
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!isIn(x, y)) continue;
      let colour = colours.fill;
      if (edge(x, y)) colour = colours.outline;
      else {
        // which side of the edge this pixel lies on: the edge above or left is the light side of a raised plate
        const nearTopLeft = edge(x - 1, y) || edge(x, y - 1) || edge(x - 1, y - 1);
        const nearBottomRight = edge(x + 1, y) || edge(x, y + 1) || edge(x + 1, y + 1);
        if (nearTopLeft && !nearBottomRight) colour = sunk ? colours.shade : colours.light;
        else if (nearBottomRight && !nearTopLeft) colour = sunk ? colours.light : colours.shade;
        else if (nearTopLeft && nearBottomRight) colour = colours.outline;
      }
      b.pixels[y * width + x] = colour;
    }
  }
  return b;
}

/**
 * A plate with no dark line round it, for the bubble: its rim is the light line on the upper left and the shade on the
 * lower right, so it lies over the staff as a soft shape.
 */
function barePlate(width: number, height: number, inside: Inside, colours: PlateColours, spine: (x: number, y: number) => readonly [number, number] = () => [width / 2, height / 2]): Bitmap {
  const b = createBitmap(width, height);
  const isIn = (x: number, y: number) => x >= 0 && y >= 0 && x < width && y < height && inside(x, y);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!isIn(x, y)) continue;
      const rim = !isIn(x - 1, y) || !isIn(x + 1, y) || !isIn(x, y - 1) || !isIn(x, y + 1);
      // the rim faces the light when it lies up and to the left of the nearest point of the plate's spine
      const [sx, sy] = spine(x + 0.5, y + 0.5);
      const upperLeft = x + 0.5 - sx + (y + 0.5 - sy) < 0;
      b.pixels[y * width + x] = rim ? (upperLeft ? colours.light : colours.shade) : colours.fill;
    }
  }
  return b;
}

const disc = (size: number): Inside => {
  const r = size / 2;
  return (x, y) => (x + 0.5 - r) ** 2 + (y + 0.5 - r) ** 2 <= r * r - 0.5;
};
const roundedRect = (width: number, height: number): Inside => (x, y) => !((x === 0 || x === width - 1) && (y === 0 || y === height - 1));

/**
 * An option of the bubble: a round plate `OPTION_PLATE` across with no dark line round it, drawn centred on the option's
 * box at `BUBBLE_ALPHA`, with nothing behind the ring (the staff shows between and faintly through the plates). Its picture
 * is drawn on it by the scene, centred.
 */
export function optionPlate(look: PlateLook = 'plain', size: number = OPTION_PLATE): Bitmap {
  return barePlate(size, size, disc(size), PLATES[look]);
}

/** The keyboard's focus on an option: a gold ring two cells wide just outside the plate, `OPTION_PLATE + 4` across. */
export function optionFocus(plate: number = OPTION_PLATE): Bitmap {
  const size = plate + 4;
  const outer = disc(size);
  const inner = (x: number, y: number) => (x + 0.5 - size / 2) ** 2 + (y + 0.5 - size / 2) ** 2 <= (plate / 2) ** 2;
  const b = createBitmap(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (outer(x, y) && !inner(x, y)) b.pixels[y * size + x] = C.goldLight;
  return b;
}

/** A small cross for the Close target in the ring's centre (original; the 1-Bit Pack's cross is too heavy at 7 cells). */
const CROSS = fromAscii(['kk...kk', 'kwk.kwk', '.kwkwk.', '..kwk..', '.kwkwk.', 'kwk.kwk', 'kk...kk'], { k: C.groove, w: C.dim });

/** The Close target in the ring's centre: a sunk round plate with a cross, so it reads as the way out and not as an option. */
export function closePlate(look: 'plain' | 'hover' = 'plain', size: number = OPTION_PLATE, cross = true): Bitmap {
  const sunk = look === 'hover' ? PLATES.hover : PLATES.plain;
  const b = barePlate(size, size, disc(size), { ...sunk, light: sunk.shade, shade: sunk.light });
  if (cross) blit(b, CROSS, (size - CROSS.width) >> 1, (size - CROSS.height) >> 1);
  return b;
}

/** How far the sausage reaches round its choices, in cells. */
const SAUSAGE_PAD = 3;

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * The choices of an option, all in one sausage curved along the outer ring round the bubble (`bubble.ts`), not a plate
 * each: a long round-ended plate `SAUSAGE_PAD` cells round its choices, with no dark line and as solid as the bubble, the
 * one in use (`active`, an index into `choices`) on a lighter patch with a gold rim. Give it the bubble's centre and the
 * layout's choices; it comes with where to draw it. The pictures are drawn on it by the scene.
 */
export function choicesSausage(centre: { x: number; y: number }, choices: readonly Rect[], active = -1): { picture: Bitmap; x: number; y: number } {
  if (choices.length === 0) return { picture: createBitmap(1, 1), x: centre.x, y: centre.y };
  const mid = (r: Rect) => [r.x + r.w / 2 - centre.x, r.y + r.h / 2 - centre.y] as const;
  const radius = choices.reduce((sum, r) => sum + Math.hypot(...mid(r)), 0) / choices.length;
  const angleOf = (r: Rect) => Math.atan2(mid(r)[1], mid(r)[0]);
  // the arc may reach round more than half the ring: measure it from its middle, where no turn is more than half a ring
  const [a, b] = [choices[(choices.length - 1) >> 1]!, choices[choices.length >> 1]!];
  const middle = angleOf(a) + wrap(angleOf(b) - angleOf(a)) / 2;
  const half = Math.max(...choices.map((r) => Math.abs(wrap(angleOf(r) - middle))));
  const reach = CHOICE_SIZE / 2 + SAUSAGE_PAD;
  const x0 = Math.min(...choices.map((r) => r.x)) - SAUSAGE_PAD, y0 = Math.min(...choices.map((r) => r.y)) - SAUSAGE_PAD;
  const w = Math.max(...choices.map((r) => r.x + r.w)) + SAUSAGE_PAD - x0, h = Math.max(...choices.map((r) => r.y + r.h)) + SAUSAGE_PAD - y0;
  // the nearest point of the arc through the choices' middles, in the picture's cells
  const spine = (x: number, y: number): readonly [number, number] => {
    const px = x + x0 - centre.x, py = y + y0 - centre.y;
    const d = wrap(Math.atan2(py, px) - middle);
    const angle = Math.abs(d) <= half ? middle + d : middle + Math.sign(d) * half;
    return [centre.x + radius * Math.cos(angle) - x0, centre.y + radius * Math.sin(angle) - y0];
  };
  const inside: Inside = (x, y) => {
    const [sx, sy] = spine(x + 0.5, y + 0.5);
    return (x + 0.5 - sx) ** 2 + (y + 0.5 - sy) ** 2 <= reach * reach - 0.5;
  };
  const picture = barePlate(w, h, inside, PLATES.plain, spine);
  const lit = choices[active];
  if (lit) blit(picture, choicePatch('on'), lit.x - x0, lit.y - y0);
  return { picture, x: x0, y: y0 };
}

/** A round patch under one choice in the sausage, `CHOICE_SIZE` across: lighter under the pointer, gold-rimmed for the one in use, sunk and struck through for a greyed one. */
export function choicePatch(look: PlateLook): Bitmap {
  const patch = barePlate(CHOICE_SIZE, CHOICE_SIZE, disc(CHOICE_SIZE), PLATES[look]);
  // a greyed choice is also struck through, corner to corner under its picture, so it reads as "not here" without its colour
  if (look === 'off') for (let i = 3; i < CHOICE_SIZE - 3; i++) patch.pixels[i * CHOICE_SIZE + (CHOICE_SIZE - 1 - i)] = C.honeyDark;
  return patch;
}

/**
 * The ring that fills round a finger during a long press (ft_1_20: from 150 ms to 450 ms): a dark track 24 across, filled
 * in gold clockwise from the top as `fraction` goes from 0 to 1.
 */
export function pressRing(fraction: number): Bitmap {
  const size = 24, c = size / 2;
  const f = Math.min(1, Math.max(0, fraction));
  const b = createBitmap(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x + 0.5 - c, dy = y + 0.5 - c;
      const r = Math.hypot(dx, dy);
      if (r > c - 0.2 || r < c - 3.2) continue;
      const edge = r > c - 1.2 || r < c - 2.2;
      // the angle from the top, clockwise, 0 to 1
      const turn = (Math.atan2(dx, -dy) / (2 * Math.PI) + 1) % 1;
      b.pixels[y * size + x] = edge ? C.groove : turn < f ? C.goldLight : C.panelDark;
    }
  }
  return b;
}

/** The pinned strip's ground, `width` cells wide and `STRIP_ROWS` high: a groove above it, then the board. */
export function stripBitmap(width: number): Bitmap {
  const b = createBitmap(width, STRIP_ROWS);
  for (let y = 0; y < STRIP_ROWS; y++) {
    const colour = y === 0 ? C.groove : y === STRIP_ROWS - 1 ? C.panelDark : C.panel;
    for (let x = 0; x < width; x++) b.pixels[y * width + x] = colour;
  }
  return b;
}

/** A cell of the strip: `span` cells of 30 x 15 joined (a word wider than one cell takes more, `cellSpan`), raised. */
export function pinCell(span = 1, look: PlateLook = 'plain'): Bitmap {
  return stripCell(span * PIN_CELL_SIZE.w + (span - 1), PIN_CELL_SIZE.h, look);
}

/** A cell of the strip `width` x `height` cells (the layout's rectangle for it), in one of the plate's looks. */
export function stripCell(width: number, height: number, look: PlateLook = 'plain'): Bitmap {
  return plateOf(width, height, roundedRect(width, height), PLATES[look], look === 'down' || look === 'armed');
}

/** The gold plate of a worn option that is on, `width` x `height` cells, with no picture. */
export function goldChip(width: number, height: number): Bitmap {
  return plateOf(width, height, roundedRect(width, height), { fill: C.gold, light: C.goldLight, shade: C.goldDark, outline: C.groove });
}

/**
 * A worn option that is on, shown right of More (a press turns it off): a small gold plate with the option's picture
 * in the groove's ink, at least 15 square and as wide as the picture needs.
 */
export function wornChip(picture: Bitmap): Bitmap {
  const w = Math.max(PIN_CELL_SIZE.h, picture.width + 4), h = PIN_CELL_SIZE.h;
  const b = goldChip(w, h);
  blit(b, wornInk(picture), (w - picture.width) >> 1, (h - picture.height) >> 1);
  return b;
}

/**
 * A worn option's picture as the gold chip shows it: its colours in the groove's ink, and its own ink (an outline, the
 * numbers on the fingers) left clear so the gold shows through. Tinting the ink too would turn a filled picture into a block.
 */
export function wornInk(picture: Bitmap): Bitmap {
  const ink = createBitmap(picture.width, picture.height);
  picture.pixels.forEach((p, i) => {
    if (p !== 0 && p !== C.ink) ink.pixels[i] = C.groove;
  });
  return ink;
}

const BAG = { k: C.ink, d: C.brownDark, n: C.brown, l: C.brownLight, g: C.gold, y: C.goldLight } as const;

/**
 * The backpack in the top right corner (two cells left of the gear) on the room, the map and the scenes: 14 x 14 like the
 * gear (14 x 15), a leather bag with a handle and a rounded top, a flap with a gold buckle, straps down its sides and a pocket.
 */
export const BACKPACK: Bitmap = fromAscii([
  '....kkkkkk....',
  '...kk....kk...',
  '...kkkkkkkk...',
  '..kllllllllk..',
  '.klnnnnnnnnlk.',
  '.knnnnnnnnnnk.',
  'kdnnnnnnnnnndk',
  'kdkkkkyykkkkdk',
  'kdnnnkggknnndk',
  'kdnnnnkknnnndk',
  'kdkkkkkkkkkkdk',
  'kdkllllllllkdk',
  'kdknnnnnnnnkdk',
  'kddkkkkkkkkddk',
  '.kkkkkkkkkkkk.',
], BAG);

/** The dot a new item puts on the backpack's top right corner until the backpack is opened. */
export const NEW_ITEM_DOT: Bitmap = fromAscii(['.kk.', 'kyrk', 'krrk', '.kk.'], { k: C.ink, r: C.red, y: C.redLight });

// --- the bag opened as a menu: its inside, at any size --------------------------------------------------------------

/** Pixels put on a bitmap, cut at its edges. */
function bagBrush(b: { width: number; height: number; pixels: Uint8Array }): { put: (x: number, y: number, c: number) => void; rect: (x0: number, y0: number, w: number, h: number, c: number) => void } {
  const put = (x: number, y: number, c: number) => {
    if (x >= 0 && y >= 0 && x < b.width && y < b.height) b.pixels[y * b.width + x] = c;
  };
  return { put, rect: (x0, y0, w, h, c) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) put(x, y, c); } };
}

/**
 * How far the opened bag reaches round its items, in layout cells: the flap thrown back above them, the leather walls at
 * their sides, the front lip below. The scene opens the backpack's menu with this as its pad.
 */
export const BAG_PAD = 15;
/** A place for one thing in the open bag, in layout cells: room for a 56 x 40 fine picture and its patch. */
export const BAG_CELL = { w: 30, h: 24 } as const;

/**
 * How many places a side the open bag has for `count` things: 3 x 3 at least, then 4 x 4 and 5 x 5 as more are kept
 * (the largest still fits under the corner on the smallest screen). AX-3 provisional: past 25 the rows scroll
 * (TODO(architect) in ft_1_20).
 */
export function bagSide(count: number): number {
  return Math.max(3, Math.min(5, Math.ceil(Math.sqrt(Math.max(1, count)))));
}

/**
 * The backpack opened (ft_1_20, d282): what the student looks into, `width` by `height` layout cells, painted on the fine
 * grid: an old leather satchel seen from above and in front, its flap thrown back, as the 1991 game's things are heavy
 * and used. The leather is thick and weathered: lit from the upper left, rubbed pale on its edges and corners, dark with
 * grime in its folds, scratched, creased where it sags at its foot. Its seams are welted and sewn with thick pale thread;
 * the back rim and the front lip are fat rolls; heavy brass holds it: a big buckle on the strap, rivets along the rim,
 * caps on its foot's corners, a small buckle on the pocket. Inside, leather too, in the bag's own shade: the side walls'
 * inner faces and the bottom sagging in folds. The items lie on the bottom (the scene draws them as `bagItem` buttons); no words on it. As in MI's
 * inventories a thing is read by its picture, its name in its tooltip.
 */
export function bagPaper(width: number, height: number): Bitmap {
  const W = width * 2, H = height * 2;
  const b = createBitmap(W, H);
  const g: BagGeometry = { b, W, H, cx: W / 2, flapFoot: 28, rimY: 26, lipY: H - 32, ...bagBrush(b) };
  bagSack(g);
  bagFlapBack(g);
  bagMouth(g);
  bagFrontLip(g);
  bagPocket(g);
  bagCorners(g);
  bagRivets(g);
  bagStrap(g);
  return b;
}

interface BagGeometry {
  b: Bitmap; W: number; H: number; cx: number; flapFoot: number; rimY: number; lipY: number;
  put: (x: number, y: number, c: number) => void;
  rect: (x0: number, y0: number, w: number, h: number, c: number) => void;
}
/** How far the mouth's curves bend at x: 0 at the middle, 1 at the ends. */
const bagEnd = ({ cx }: BagGeometry, x: number) => ((x - cx) / (cx - 6)) ** 2;
/** The back rim's row at x: it sags toward the ends. */
const bagRim = (g: BagGeometry, x: number) => g.rimY + Math.round(7 * bagEnd(g, x) + (noise2(x / 17, 3, 475) - 0.5) * 3);
/** The front lip's row at x: it rises toward the ends. */
const bagLipAt = (g: BagGeometry, x: number) => g.lipY - Math.round(13 * bagEnd(g, x) + (noise2(x / 19, 4, 476) - 0.5) * 3);

/** The leather's tones, darkest first: old, dark, oiled. */
const LEATHER = [C.groove, C.umberDeep, C.brownDark, C.brown, C.brownLight] as const;
/** The thick waxed thread, lit and in its shade, and the hole it goes through. */
const THREAD = C.honey, THREAD_SHADE = C.honeyDark, HOLE = C.groove;
/** The inside's leather, darkest first: the same hide in the bag's own shade, so the things in it stand out. */
const LINING = [C.groove, C.umberDeep, C.umberDark, C.brownDark] as const;

/**
 * A light `v` (0 dark, 1 lit) as a tone of `ramp`: broad flat tones, the steps between two tones broken by a checker
 * only where they meet, and a soft mottle (`grain`).
 */
function tone(ramp: readonly number[], v: number, x: number, y: number, grain = 0.08): number {
  const n = Math.max(0, Math.min(0.999, v + (noise2(x / 7, y / 4, 461) - 0.5) * grain)) * ramp.length;
  const i = Math.floor(n), f = n - i;
  const up = f > 0.62 || (f > 0.5 && (x + y) % 2 === 0);
  return ramp[Math.min(ramp.length - 1, up ? i + 1 : i)]!;
}

/** How the old leather has weathered at a pixel: rubbed pale in broad patches, darkened by grime in others, scratched. */
function weather(x: number, y: number): number {
  const rub = noise2(x / 13, y / 9, 464), grime = noise2(x / 6, y / 15, 465);
  const scratch = hash2((x >> 1) - y, y >> 2, 466) > 0.993 || hash2((x >> 1) + y, y >> 2, 467) > 0.995;
  return (rub > 0.68 ? 0.16 : 0) - (grime < 0.3 ? 0.14 : 0) + (scratch ? 0.3 : 0);
}

/** Old leather at a pixel: its light `v`, weathered. */
const hide = (v: number, x: number, y: number) => tone(LEATHER, v + weather(x, y), x, y);

/** A thick stitch along a run: two pixels of thread, lit above and shaded below, a hole between each stitch. */
function stitch(put: BagGeometry['put'], x: number, y: number, along: number, across: 'h' | 'v'): void {
  const k = along % 6;
  if (k === 5) { put(x, y, HOLE); return; }
  if (k === 4) return;
  if (across === 'h') { put(x, y, THREAD); put(x, y + 1, THREAD_SHADE); } else { put(x, y, THREAD); put(x + 1, y, THREAD_SHADE); }
}

/** The sack's left and right edge at row y: its sides bulge, its shoulders and foot are round. */
function sackEdges({ W, H, rimY }: BagGeometry, y: number): [number, number] {
  const t = (y - rimY) / (H - rimY);
  const bulge = 4 * Math.sin(Math.PI * Math.min(1, Math.max(0, t)));
  const foot = t > 0.82 ? ((t - 0.82) / 0.18) ** 2 * 14 : 0;
  const shoulder = y < rimY + 6 ? Math.round(5 * ((rimY + 6 - y) / 8) ** 2) : 0;
  const sway = (seed: number) => Math.round((noise2(y / 13, seed, 474) - 0.5) * 3);
  return [Math.round(3 - bulge + foot) + shoulder + sway(1), Math.round(W - 4 + bulge - foot) - shoulder + sway(2)];
}

/** The body: round, lit from the upper left, weathered; creases where it sags; welted side seams sewn thick; a heavy dark edge. */
function bagSack(g: BagGeometry): void {
  const { H, rimY, put } = g;
  for (let y = rimY - 2; y < H; y++) {
    const [l, r] = sackEdges(g, y);
    for (let x = Math.max(0, l); x <= Math.min(g.W - 1, r); x++) {
      if (x <= l || x >= r || y === H - 1) { put(x, y, C.ink); continue; }
      if (x >= r - 1 || y === H - 2) { put(x, y, C.groove); continue; }
      const u = (x - l) / Math.max(1, r - l), across = 2 * u - 1;
      // the edge itself is rubbed pale where it bends round
      const rubbed = x === l + 1 && hash2(x, y >> 1, 468) > 0.4 ? 0.3 : 0;
      const v = 0.66 - 0.42 * u - 0.28 * across ** 6 - 0.2 * Math.max(0, (y - H + 30) / 30) + rubbed;
      put(x, y, hide(v + bagCrease(g, x, y), x, y));
    }
    // the welted side seams: a ridge lit on its left, a groove, and the thick stitches beside it
    if (y > rimY + 4 && y < H - 8) {
      put(l + 4, y, C.groove); put(l + 5, y, C.brownLight); stitch(put, l + 7, y, y, 'v');
      put(r - 5, y, C.groove); put(r - 6, y, C.brown); stitch(put, r - 9, y, y, 'v');
    }
  }
}

/** Where the sack sags at its foot: creases fanning from each bottom corner, dark in the fold and lit on its upper side. */
function bagCrease({ W, H }: BagGeometry, x: number, y: number): number {
  let lift = 0;
  for (const k of [0, 1, 2, 3]) for (const side of [-1, 1]) {
    const x0 = side < 0 ? 10 + k * 10 : W - 11 - k * 10;
    const run = (side < 0 ? x - x0 : x0 - x), want = H - 6 - k * 3 - run * (0.5 + k * 0.18);
    if (run < 0 || run > 22 + k * 7) continue;
    if (Math.round(want) === y) lift -= 0.42;
    else if (Math.round(want) === y + 1) lift += 0.3;
  }
  return lift;
}

/** The flap thrown back behind the mouth: its rough flesh side up, a worn lit edge, a thick-stitched border. */
function bagFlapBack({ cx, flapFoot, put }: BagGeometry): void {
  for (let y = 0; y < flapFoot; y++) {
    const t = 1 - y / flapFoot;
    const half = Math.round((cx - 26) * Math.sqrt(Math.max(0, 1 - t * t * 0.85)));
    const l = Math.round(cx - half), r = Math.round(cx + half) - 1;
    for (let x = l; x <= r; x++) {
      if (x === l || x === r || y === 0) { put(x, y, C.ink); continue; }
      const lit = y < 3 || x < l + 3 ? 0.62 : 0.32;
      const nap = hash2(x, y, 462) > 0.82 ? 0.14 : 0;
      put(x, y, tone(LEATHER, lit - 0.22 * ((x - l) / Math.max(1, r - l)) + nap + weather(x, y) * 0.6, x, y, 0.16));
    }
    if (y === 5) for (let x = l + 6; x < r - 6; x++) stitch(put, x, y, x, 'h');
    if (y > 6) { stitch(put, l + 5, y, y, 'v'); stitch(put, r - 6, y, y, 'v'); }
  }
}

/** The mouth: the back rim a fat roll, sewn; inside, the side walls' inner faces, then the bottom. */
function bagMouth(g: BagGeometry): void {
  const { W, put } = g;
  const roll = [C.ink, C.brownLight, C.brown, C.brown, C.brownDark, C.umberDeep, C.ink];
  for (let x = 6; x < W - 6; x++) {
    const top = bagRim(g, x) - 4;
    roll.forEach((c, i) => put(x, top + i, i === 1 && hash2(x >> 1, 0, 469) > 0.7 ? C.honey : c));
    stitch(put, x, top + 3, x, 'h');
    const bottom = bagLipAt(g, x);
    for (let y = top + 7; y < bottom; y++) put(x, y, bagInside(g, x, y, top + 6));
  }
}

/**
 * One pixel inside the mouth. The opening is round-cornered (a squarish oval, its edge wavering), so no straight line
 * runs inside: past its edge the walls' inner faces, lit on the left, in shade on the right and under the back rim,
 * creased where the leather folds in; inside it the bottom, which sags toward the bottom's middle in soft folds that
 * run down to it, darker toward the walls.
 */
function bagInside(g: BagGeometry, x: number, y: number, top: number): number {
  const { H, cx } = g, under = y - top;
  if (under < 2) return C.ink;
  const cy = (g.rimY + g.lipY) / 2, ay = (g.lipY - g.rimY) / 2 + 6;
  const dy = (y - cy) / ay;
  // the walls lean in toward the foot, so their faces show wider low down
  const dx = (x - cx) / (cx - 12 - 12 * Math.max(0, dy));
  const e = dx ** 4 + dy ** 4 + (noise2(x / 9, y / 9, 471) - 0.5) * 0.12;
  if (e > 1) {
    const a = Math.atan2(dy, dx), crease = Math.sin(a * 11 + noise2(x / 12, y / 12, 472) * 3);
    const side = dx < 0 ? 0.42 : 0.16, back = dy < -0.6 ? -0.14 : dy > 0.6 ? 0.08 : 0;
    return hide(side + back + (crease > 0.86 ? -0.25 : crease > 0.6 ? 0.12 : 0) - (under < 8 ? 0.15 : 0), x, y);
  }
  if (e > 0.9) return C.groove;
  // the bottom: the hide sags toward its middle in soft folds that run down to it, lit on their left, grained and worn
  const sag = { x: cx, y: H * 0.95 }, ang = Math.atan2(x - sag.x, sag.y - y);
  const fold = Math.sin(ang * 7 + noise2(x / 20, y / 20, 473) * 2.2);
  const v = 0.5 + 0.18 * fold - 0.3 * e - (under < 12 ? (12 - under) * 0.035 : 0) + weather(x, y) * 0.2;
  return tone(LINING, v, x, y, 0.05);
}

/** The front lip: a fat roll, sewn along, over the front wall, which is weathered and creased. */
function bagFrontLip(g: BagGeometry): void {
  const { b, W, H, put } = g;
  const at = (x: number, y: number) => b.pixels[y * W + x]!;
  for (let x = 4; x < W - 4; x++) {
    const top = bagLipAt(g, x), u = x / W;
    const worn = hash2(x >> 1, 1, 470) > 0.65;
    const roll = [C.ink, worn ? C.honey : C.brownLight, C.brownLight, C.brown, C.brown, C.brownDark, C.umberDeep, C.groove, C.ink];
    roll.forEach((c, i) => { if (at(x, top + i) !== 0 || i < 5) put(x, top + i, c); });
    if (at(x, top + 3) !== 0) stitch(put, x, top + 3, x, 'h');
    for (let y = Math.max(0, top + 9); y < H - 2; y++) {
      const was = at(x, y);
      if (was === C.ink || was === C.groove || was === 0) continue;
      put(x, y, hide(0.56 - 0.38 * u - (y > H - 9 ? 0.2 : 0) + bagCrease(g, x, y), x, y));
    }
  }
}

/** The pocket on the front wall: sewn on thick, its own flap with a worn edge, shut by a small brass buckle. */
function bagPocket({ W, cx, lipY, put, rect }: BagGeometry): void {
  const pw = Math.min(76, W >> 1), px = Math.round(cx - pw / 2), py = lipY + 11, ph = 17;
  for (let y = py; y < py + ph; y++) for (let x = px; x < px + pw; x++) {
    const flap = y < py + 8, u = (x - px) / pw;
    put(x, y, hide((flap ? 0.56 : 0.4) - 0.3 * u + (flap && y === py + 1 ? 0.25 : 0) - (y === py + 8 ? 0.4 : 0), x, y));
  }
  rect(px, py, pw, 1, C.ink);
  rect(px, py + 8, pw, 1, C.ink);
  rect(px, py, 1, ph, C.ink);
  rect(px + pw - 1, py, 1, ph, C.ink);
  for (let x = px + 3; x < px + pw - 3; x++) { stitch(put, x, py + 3, x, 'h'); stitch(put, x, py + ph - 3, x, 'h'); }
  buckle(rect, put, Math.round(cx) - 12, py, 24, 17, 4);
}

/**
 * A heavy cast brass buckle `w` by `h`: a thick frame with round corners (`t` thick), bevelled, lit on its upper left
 * with a bright glint and dark on its lower right, the strap dark through its hole, its fat tongue across, and the
 * shadow it casts on the leather.
 */
function buckle(rect: BagGeometry['rect'], put: BagGeometry['put'], x: number, y: number, w: number, h: number, t = 4): void {
  const r = t + 1;
  const inside = (i: number, j: number, ww: number, hh: number, rr: number) => {
    const cx = Math.min(Math.max(i, rr), ww - 1 - rr), cy = Math.min(Math.max(j, rr), hh - 1 - rr);
    return Math.hypot(i - cx, j - cy) <= rr;
  };
  castShadow(put, x, y, w, h, (i, j) => inside(i, j, w, h, r));
  // the frame's shadow on the strap seen through its hole, along the hole's top and left
  rect(x + t, y + t, w - 2 * t, 2, C.groove);
  rect(x + t, y + t, 2, h - 2 * t, C.groove);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    if (!inside(i, j, w, h, r)) continue;
    const hole = i >= t && i < w - t && j >= t && j < h - t;
    if (hole) continue;
    const edge = !inside(i - 1, j, w, h, r) || !inside(i + 1, j, w, h, r) || !inside(i, j - 1, w, h, r) || !inside(i, j + 1, w, h, r);
    const rimIn = i === t - 1 || i === w - t || j === t - 1 || j === h - t;
    if (edge || (rimIn && i >= t - 1 && i <= w - t && j >= t - 1 && j <= h - t)) { put(x + i, y + j, C.ink); continue; }
    // the bevel: the frame's outer half faces up-left or down-right, its inner half the other way
    const lit = (i < w / 2 ? 1 : -1) * 0.5 + (j < h / 2 ? 1 : -1) * 0.5, outer = Math.min(i, j, w - 1 - i, h - 1 - j) < t / 2;
    const v = 0.55 + (outer ? lit : -lit) * 0.3;
    put(x + i, y + j, v > 0.8 ? C.goldLight : v > 0.5 ? C.gold : v > 0.3 ? C.goldDark : C.orangeDark);
  }
  put(x + 2, y + 1, C.white); put(x + 3, y + 1, C.white); put(x + 1, y + 2, C.white);
  // the tongue: a fat round bar across the hole to the far side of the frame
  const tx = x + (w >> 1) - 1;
  rect(tx - 1, y + t - 1, 4, h - 2 * t + 2, C.ink);
  rect(tx, y + t - 1, 2, h - 2 * t + 2, C.gold);
  rect(tx, y + t - 1, 1, h - 2 * t + 2, C.goldLight);
  put(tx + 2, y + h - t + 1, C.groove);
}

/** The shadow a thing of shape `inside` (w by h at x, y) casts two pixels down and right, where nothing of it is. */
function castShadow(put: BagGeometry['put'], x: number, y: number, w: number, h: number, inside: (i: number, j: number) => boolean): void {
  for (let j = 0; j < h + 2; j++) for (let i = 0; i < w + 2; i++) if (inside(i - 2, j - 2) && !inside(i, j)) put(x + i, y + j, C.groove);
}

/** A round brass rivet's dome, `d` across, lit on its upper left with a glint, its rim dark, its shadow on the leather. */
function rivet(put: BagGeometry['put'], x: number, y: number, d = 7): void {
  const r = d / 2, c = r - 0.5;
  for (let j = 0; j < d + 1; j++) for (let i = 0; i < d + 1; i++) if (Math.hypot(i - c - 1, j - c - 1) <= r) put(x + i, y + j, C.groove);
  for (let j = 0; j < d; j++) for (let i = 0; i < d; i++) {
    const dist = Math.hypot(i - c, j - c);
    if (dist > r) continue;
    const v = 0.6 - ((i - c) + (j - c)) / d * 0.7;
    put(x + i, y + j, dist > r - 0.9 ? C.ink : v > 0.8 ? C.goldLight : v > 0.5 ? C.gold : C.goldDark);
  }
  put(x + Math.floor(c) - 1, y + Math.floor(c) - 1, C.white);
}

/** Rivets along the back rim and the front lip, where the walls are fixed to them. */
function bagRivets(g: BagGeometry): void {
  const { W, put } = g;
  for (const x of [13, W - 20]) { rivet(put, x, bagRim(g, x) - 4); rivet(put, x, bagLipAt(g, x) + 1); }
  for (let x = 36; x < W - 36; x += 36) if (Math.abs(x - g.cx) > 26) rivet(put, x, bagRim(g, x) - 4);
}

/** Heavy brass caps on the foot's two corners: a raised bevelled rim, worn bright on its edge, each held by two rivets. */
function bagCorners(g: BagGeometry): void {
  const { W, H, put } = g, size = 28;
  for (const side of [-1, 1]) {
    const corner = side < 0 ? 14 : W - 15;
    for (let y = H - size - 2; y < H; y++) {
      const [l, r] = sackEdges(g, y);
      for (let x = l; x <= r; x++) {
        const dx = Math.abs(x - corner), dy = H - 1 - y, d = dx + dy * 1.1;
        if (d > size || g.b.pixels[y * W + x] === 0) continue;
        const edge = d > size - 1.2 || x <= l || x >= r || y === H - 1;
        const v = d > size - 3.5 ? 0.85 : d > size - 5 ? 0.25 : 0.5 - ((x - l) / (r - l)) * 0.3 + (hash2(x, y, 477) > 0.9 ? 0.15 : 0);
        put(x, y, edge ? C.ink : v > 0.8 ? C.goldLight : v > 0.45 ? C.gold : v > 0.3 ? C.goldDark : C.orangeDark);
      }
    }
    for (const [ox, oy] of [[10, 9], [3, 16]] as const) rivet(put, side < 0 ? corner + ox - 6 : corner - ox, H - oy - 6, 5);
  }
}

/** The strap hanging over the back rim from the flap: thick, its edges sewn, its holes punched, through a heavy brass buckle. */
function bagStrap({ cx, flapFoot, put, rect }: BagGeometry): void {
  const sw = 22, sx = Math.round(cx) - sw / 2, top = 0, len = flapFoot + 4;
  for (let y = top; y < top + len; y++) for (let x = sx; x < sx + sw; x++) put(x, y, hide(x < sx + 3 ? 0.7 : x > sx + sw - 4 ? 0.25 : 0.45, x, y));
  rect(sx - 1, top, 1, len, C.ink);
  rect(sx + sw, top, 1, len, C.ink);
  rect(sx - 1, top + len, sw + 2, 1, C.ink);
  rect(sx, top + len + 1, sw + 1, 1, C.groove);
  for (let y = top + 1; y < top + len - 1; y++) { stitch(put, sx + 3, y, y, 'v'); stitch(put, sx + sw - 5, y, y, 'v'); }
  // a heavy buckle on the thrown-back flap, the strap through it
  buckle(rect, put, Math.round(cx) - 21, 1, 42, 26, 7);
}

/**
 * Under an item in the open bag: nothing while it lies there (nor under the empty bag's greyed entry: the lining shows
 * bare, no box), a patch of lighter leather under the pointer or the keyboard, a darker one while pressed; the picture
 * itself is never tinted. A thing that needs a ground of its own brings it (`onBacking`, prizeArt.ts).
 */
export function bagPatch(width: number, height: number, look: PlateLook): Bitmap {
  const b = createBitmap(width, height);
  if (look === 'plain' || look === 'off') return b;
  const fill = look === 'down' ? C.groove : C.brownDark;
  const rim = look === 'down' ? C.ink : C.brown;
  for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) {
    const corner = (x === 1 || x === width - 2) && (y === 1 || y === height - 2);
    const edge = x === 1 || y === 1 || x === width - 2 || y === height - 2;
    if (!corner) b.pixels[y * width + x] = edge ? rim : fill;
  }
  return b;
}

/**
 * The errand list's shortcut beside the backpack (ft_Y_17): the folded list with its red string, the size of the backpack's
 * corner picture, shown only while the list has errands still open.
 */
export const ERRAND_CORNER: Bitmap = fromAscii([
  '..............',
  '..kkkkkkkkkk..',
  '..kwwwwwwrwk..',
  '.kwwkkwwwrwk..',
  '.kwwkgwwwrwwk.',
  '.kwwwkwwrrrwk.',
  '.kwwwwwwrrrwk.',
  '.kwkkwwwwrwwk.',
  '.kwkkwwwwrwwk.',
  '.kbbbbbbbrbbk.',
  'kbbbbbbbbrbbk.',
  'kbbbbbbbbrbbbk',
  'kddddddddrdddk',
  '.kkkkkkkkkkkkk',
  '..............',
], { k: C.ink, w: C.cream, b: C.buffLight, d: C.buffDark, r: C.red, g: C.leafDark });
