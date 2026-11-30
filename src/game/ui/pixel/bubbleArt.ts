import type { Rect } from '../../../core/layout/rect';
import { blit, createBitmap, fromAscii, type Bitmap } from './bitmap';
import { C } from './palette';

/**
 * The look of the bubble, the pinned strip and the backpack (ft_1_20, d282), in the band's manner (d118): one warm board,
 * a plate only cut into it, a dark line all round with a lighter line beside it; pictures pale, gold for what is on.
 * The bubble's plates have no dark line and are drawn 85% solid over the staff.
 * Everything here is in layout cells and sized to `src/core/layout/bubble.ts`: an option 20 x 20 on a ring of radius 28, a choice 18 x 18 on
 * the outer ring, a strip cell 30 x 15, the strip 17 rows. The builder places them; this file only paints.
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
export const BAG_PAD = 11;
/** A place for one thing in the open bag, in layout cells: room for a 56 x 40 fine picture and its patch. */
export const BAG_CELL = { w: 30, h: 24 } as const;

/**
 * How many places a side the open bag has for `count` things: 3 x 3 at least, then 4 x 4 and 5 x 5 as more are kept
 * (the largest still fits under the corner on the smallest screen). AX-3 provisional: past 25 the rows scroll
 * (TODO(builder) in ft_1_20).
 */
export function bagSide(count: number): number {
  return Math.max(3, Math.min(5, Math.ceil(Math.sqrt(Math.max(1, count)))));
}

/**
 * The backpack opened (ft_1_20, d282): what the student looks into, `width` by `height` layout cells, painted on the fine
 * grid. A leather sack seen from above and in front: its sides bulge, its foot is round; the flap is thrown back behind
 * the mouth, its darker underside showing and its strap and buckle hanging over the back rim; inside, the dark lining,
 * darkest under the rim and at the sides; the front wall's thick rolled lip curves up at both ends round what
 * the bag holds, stitched, with a small pocket and its stud. The items lie on the lining (the scene draws them as
 * `bagItem` buttons); no words on it. As in MI's inventories a thing is read by its picture, its name in its tooltip.
 */
export function bagPaper(width: number, height: number): Bitmap {
  const W = width * 2, H = height * 2;
  const b = createBitmap(W, H);
  const g: BagGeometry = { b, W, H, cx: W / 2, flapFoot: 20, rimY: 18, lipY: H - 24, ...bagBrush(b) };
  bagSack(g);
  bagFlapBack(g);
  bagMouth(g);
  bagStrap(g);
  bagFrontLip(g);
  bagPocket(g);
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
const bagRim = (g: BagGeometry, x: number) => g.rimY + Math.round(5 * bagEnd(g, x));
/** The front lip's row at x: it rises toward the ends. */
const bagLipAt = (g: BagGeometry, x: number) => g.lipY - Math.round(9 * bagEnd(g, x));

/** The body: sides bulging, foot round, lit on the left, dark on the right, an ink line round it. */
function bagSack({ W, H, rimY, put }: BagGeometry): void {
  for (let y = rimY - 2; y < H; y++) {
    const t = (y - rimY) / (H - rimY);
    const bulge = 3 * Math.sin(Math.PI * Math.min(1, Math.max(0, t)));
    const foot = t > 0.82 ? ((t - 0.82) / 0.18) ** 2 * 14 : 0;
    const l = Math.round(3 - bulge + foot), r = Math.round(W - 4 + bulge - foot);
    for (let x = Math.max(0, l); x <= Math.min(W - 1, r); x++) put(x, y, x <= l || x >= r || y === H - 1 ? C.ink : x <= l + 3 ? C.brownLight : x >= r - 4 ? C.brownDark : C.brown);
  }
}

/** The flap thrown back behind the mouth: a round tongue, its darker underside showing, lit along its edge, stitched. */
function bagFlapBack({ cx, flapFoot, put }: BagGeometry): void {
  for (let y = 0; y < flapFoot; y++) {
    const t = 1 - y / flapFoot;
    const half = Math.round((cx - 26) * Math.sqrt(Math.max(0, 1 - t * t * 0.85)));
    const l = Math.round(cx - half), r = Math.round(cx + half) - 1;
    for (let x = l; x <= r; x++) {
      const edge = x === l || x === r || y === 0;
      const stitch = (y === 3 && x > l + 3 && x < r - 3 && x % 3 === 0) || ((x === l + 3 || x === r - 3) && y > 3 && y % 3 === 0);
      put(x, y, edge ? C.ink : y < 2 || x === l + 1 ? C.brownLight : stitch ? C.brown : C.brownDark);
    }
  }
}

/** The mouth: the back rim over the lining, the lining darkest under the rim and at the sides, its seams stitched. */
function bagMouth(g: BagGeometry): void {
  const { W, cx, rimY, lipY, put } = g;
  for (let x = 6; x < W - 6; x++) {
    const top = bagRim(g, x), bottom = bagLipAt(g, x);
    put(x, top - 2, C.ink); put(x, top - 1, C.brownLight); put(x, top, C.brownDark);
    const near = Math.abs(x - cx) / (cx - 6);
    for (let y = top + 1; y < bottom; y++) put(x, y, y < top + 4 ? C.ink : y < top + 10 || near > 0.93 ? C.night : C.panelDark);
  }
  for (let y = rimY + 8; y < lipY - 6; y += 3) { put(9, y + Math.round(5 * bagEnd(g, 9)) - 4, C.brownDark); put(W - 10, y + Math.round(5 * bagEnd(g, W - 10)) - 4, C.brownDark); }
}

/** The strap and buckle hanging over the back rim, in the middle. */
function bagStrap({ cx, flapFoot, put, rect }: BagGeometry): void {
  const sx = Math.round(cx) - 5;
  rect(sx, flapFoot - 6, 10, 16, C.brownDark);
  rect(sx - 1, flapFoot - 6, 1, 16, C.ink);
  rect(sx + 10, flapFoot - 6, 1, 16, C.ink);
  rect(sx - 1, flapFoot + 10, 12, 1, C.ink);
  rect(sx + 1, flapFoot + 3, 8, 5, C.gold);
  rect(sx + 3, flapFoot + 4, 4, 3, C.brownDark);
  put(sx + 1, flapFoot + 3, C.goldLight);
}

/** The front lip: a thick rolled edge, stitched, over the front wall. */
function bagFrontLip(g: BagGeometry): void {
  const { b, W, H, put } = g;
  const at = (x: number, y: number) => b.pixels[y * W + x]!;
  const roll = [C.ink, C.honey, C.brownLight, -1, C.brown, C.brownDark];
  for (let x = 4; x < W - 4; x++) {
    const top = bagLipAt(g, x);
    roll.forEach((c, i) => put(x, top + i, c === -1 ? (x % 3 === 0 ? C.honey : C.brownLight) : c));
    for (let y = Math.max(0, top + 6); y < H - 1; y++) {
      const was = at(x, y);
      if (was === C.ink || was === 0) continue;
      put(x, y, y > H - 6 ? C.brownDark : was === C.brownLight || was === C.brownDark ? was : C.brown);
    }
  }
}

/** The pocket on the front wall: its own flap and a brass stud. */
function bagPocket({ W, cx, lipY, put, rect }: BagGeometry): void {
  const pw = Math.min(64, W >> 1), px = Math.round(cx - pw / 2), py = lipY + 8;
  rect(px, py, pw, 1, C.ink);
  rect(px, py + 1, pw, 8, C.brownDark);
  rect(px, py + 9, pw, 1, C.ink);
  rect(px, py, 1, 10, C.ink);
  rect(px + pw - 1, py, 1, 10, C.ink);
  for (let x = px + 2; x < px + pw - 2; x += 3) put(x, py + 2, C.brown);
  rect(Math.round(cx) - 2, py + 5, 4, 3, C.gold);
  put(Math.round(cx) - 2, py + 5, C.goldLight);
}

/**
 * Under an item in the open bag: nothing while it lies there, a patch of lighter lining under the pointer or the
 * keyboard, a darker one while pressed; the picture itself is never tinted.
 */
export function bagPatch(width: number, height: number, look: PlateLook): Bitmap {
  const b = createBitmap(width, height);
  if (look === 'plain') return b;
  const fill = look === 'down' ? C.ink : C.panel;
  for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) {
    const corner = (x === 1 || x === width - 2) && (y === 1 || y === height - 2);
    if (!corner) b.pixels[y * width + x] = fill;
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
