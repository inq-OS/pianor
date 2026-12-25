import type { AilmentPicture } from '../../../core/ailment/ailment';
import { createBitmap, type Bitmap } from './bitmap';
import { C } from './palette';

/**
 * What a character is unwell with, as a thought over its head on Keri and as a mark in its rounds (ft_1_73 rule 4): the
 * picture is the character's own, never the trainer's. In fine pixels. AX-3 provisional: first sketches from shapes; the
 * painter draws the real ones (TODO(painter, R2) in ft_1_73).
 */

type Pen = (x: number, y: number, colour: number) => void;
/** The picture's own size, and the thought around it with the two small puffs that lead down to the head. */
const PICTURE = { w: 36, h: 26 } as const;
export const THOUGHT_SIZE = { w: 52, h: 46, padX: 8, padY: 6 } as const;

function pictureOf(w: number, h: number, draw: (pen: Pen) => void): Bitmap {
  const bitmap = createBitmap(w, h);
  draw((x, y, colour) => { if (x >= 0 && y >= 0 && x < w && y < h) bitmap.pixels[y * w + x] = colour; });
  return bitmap;
}

const within = (x: number, y: number, cx: number, cy: number, rx: number, ry: number) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;

function blob(pen: Pen, cx: number, cy: number, rx: number, ry: number, colour: number, rim: number): void {
  for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++) for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) {
    if (within(x, y, cx, cy, rx, ry)) pen(x, y, within(x, y, cx, cy, rx - 1.2, ry - 1.2) ? colour : rim);
  }
}

/** A limb from one point to the other, `thick` pixels high, its upper row light and its lowest dark. */
function limb(pen: Pen, from: readonly [number, number], to: readonly [number, number], thick: number): void {
  for (let x = from[0]; x <= to[0]; x++) {
    const y = Math.round(from[1] + ((to[1] - from[1]) * (x - from[0])) / Math.max(1, to[0] - from[0]));
    for (let i = 0; i < thick; i++) pen(x, y + i, i === 0 ? C.brownLight : i === thick - 1 ? C.umberDark : C.brown);
  }
}

/** A house with its roof and door, its window lit or not; `x`, `y` its left wall's foot. */
function house(pen: Pen, x: number, y: number, w: number, h: number, lit: boolean): void {
  for (let i = 0; i < w; i++) for (let j = 1; j <= h; j++) pen(x + i, y - j, i === 0 || i === w - 1 ? C.brownDark : C.buffLight);
  const rise = Math.ceil(w / 2) + 1;
  for (let j = 0; j < rise; j++) for (let i = -1 + j; i <= w - j; i++) pen(x + i, y - h - 1 - j, j === 0 || i === -1 + j || i === w - j ? C.redDark : C.red);
  const pane = Math.max(2, Math.floor(w / 5));
  for (let i = 0; i < pane; i++) for (let j = 0; j < pane; j++) pen(x + w - 2 - pane + i, y - h + 1 + j, lit ? C.goldLight : C.umberDark);
  for (let i = 0; i < pane; i++) for (let j = 1; j <= Math.ceil(h * 0.6); j++) pen(x + 2 + i, y - j, C.brown);
}

/** Notes of a tune on their way, each head's left upper corner. */
function notes(pen: Pen, heads: readonly (readonly [number, number])[]): void {
  for (const [x, y] of heads) noteIn(pen, x, y, C.ink);
}

function noteIn(pen: Pen, x: number, y: number, ink: number): void {
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) if (j === 1 || (j === 0 ? i > 0 : i < 3)) pen(x + i, y + j, ink);
  for (let j = 1; j <= 7; j++) pen(x + 3, y - j, ink);
}

/** The sky down to the sea at `level` and the sea under it, a crest here and there. */
function sea(pen: Pen, level: number, sky: number, water: number, crest: number): void {
  for (let y = 0; y < PICTURE.h; y++) for (let x = 0; x < PICTURE.w; x++) pen(x, y, y < level ? sky : (x + 3 * y) % 11 < 3 && (y - level) % 3 === 0 ? crest : water);
}

/** The sky, and under it water with its surface at `top` of each column, foam along it. */
function waves(pen: Pen, sky: number, top: (x: number) => number): void {
  for (let x = 0; x < PICTURE.w; x++) for (let y = 0, at = Math.round(top(x)); y < PICTURE.h; y++) pen(x, y, y < at ? sky : y < at + 2 ? C.white : C.blue);
}

/** A boat's hull, its rim at `y`. */
function hull(pen: Pen, x: number, y: number): void {
  for (let j = 0; j < 4; j++) for (let i = j; i < 13 - j; i++) pen(x + i, y + j, j === 0 ? C.brownLight : j === 3 ? C.umberDark : C.brown);
}

/** A rowing boat with one who sits in it; `x`, `y` the left end of its rim; `lean`, the rows it rises (below 0) or falls a column. */
function boat(level: Pen, x: number, y: number, lean = 0): void {
  const pen: Pen = (px, py, colour) => { level(px, py + Math.round((px - x) * lean), colour); };
  hull(pen, x, y);
  for (let j = 1; j <= 4; j++) for (let i = 5; i <= 7; i++) pen(x + i, y - j, C.blueDark);
  for (let j = 5; j <= 7; j++) for (let i = 5; i <= 7; i++) pen(x + i, y - j, j === 7 ? C.blueLight : C.cream);
}

/** Where the boat's rim is in its pictures without a sea. */
const RIM = 7;
/** The same boat with nothing round it, the fisherman's place on the page of the boat round (ft_1_86): rowed, lying at its anchor, or under sail; and one with nobody in it, for whoever joins in. All one size. */
export const BOAT_PICTURES = {
  rowed: pictureOf(13, 18, (pen) => boat(pen, 0, RIM)),
  empty: pictureOf(13, 18, (pen) => hull(pen, 0, RIM)),
  anchored: pictureOf(13, 18, (pen) => {
    boat(pen, 0, RIM);
    for (let y = RIM + 4; y <= RIM + 9; y++) pen(6, y, C.umberDark);
    for (const [x, y] of [[5, 12], [7, 12], [3, 15], [9, 15], [4, 16], [8, 16], [5, 17], [6, 17], [7, 17]] as const) pen(x, y, C.umberDark);
  }),
  sails: pictureOf(13, 18, (pen) => {
    boat(pen, 0, RIM);
    for (let y = 0; y < RIM; y++) { pen(8, y, C.umberDark); for (let x = 9; x < 9 + Math.ceil((y * 4) / 6); x++) pen(x, y, y === RIM - 1 ? C.redDark : C.red); }
  }),
} as const satisfies Readonly<Record<string, Bitmap>>;
/** Rows from the top of those pictures to the water. */
export const BOAT_WATERLINE = RIM + 3;

/** A low bank of cloud. */
function cloud(pen: Pen, blobs: readonly (readonly [number, number, number])[]): void {
  for (const [cx, cy, rx] of blobs) blob(pen, cx, cy, rx, 3, C.silverDark, C.silverDark);
}

/** The pale sky and the ground of the house's picture: a low rise of `top` at column x. */
function rise(pen: Pen, top: (x: number) => number): void {
  for (let x = 0; x < PICTURE.w; x++) for (let y = 0; y < Math.round(top(x)); y++) pen(x, y, C.white);
  for (let x = 0; x < PICTURE.w; x++) for (let y = Math.round(top(x)); y < PICTURE.h; y++) pen(x, y, y === Math.round(top(x)) ? C.leafLight : C.leaf);
}

/** What a character asks its rounds for: what ails it, or for a musician of the band (ft_1_83) the `net` hauled to a beat, the bird whose `call` is to be found, the house by `night` whose sleepers a soft tune does not wake, the old `songs` that hang in the oak, or the `bridge` that waits for its other half. */
export type AskPicture = AilmentPicture | BandPicture;
const BAND_PICTURES = ['net', 'call', 'night', 'songs', 'bridge'] as const;
type BandPicture = (typeof BAND_PICTURES)[number];
export const isBandPicture = (picture: AskPicture): picture is BandPicture => (BAND_PICTURES as readonly AskPicture[]).includes(picture);

/** A rope down from the boat's rim into the water at `depth`, and the net that hangs on it, `fish` in it. */
function net(pen: Pen, depth: number, fish: boolean): void {
  sea(pen, 9, C.blueLight, C.blue, C.blueLight);
  boat(pen, 2, 7);
  for (let y = 5; y < depth; y++) pen(23, y, C.brownLight);
  for (let x = 12; x <= 23; x++) pen(x, 5, C.brownLight);
  for (let j = 0; j < 9; j++) for (let i = -Math.min(7, j + 2); i <= Math.min(7, j + 2); i++) if ((i + j) % 3 === 0 || (i - j) % 3 === 0) pen(23 + i, depth + j, C.cream);
  if (fish) for (const [x, y] of [[20, 4], [25, 6]] as const) {
    blob(pen, x, depth + y, 3, 1.6, C.silver, C.silverDark);
    pen(x + 4, depth + y - 1, C.silverDark);
    pen(x + 4, depth + y + 1, C.silverDark);
  }
}

/** An accordion drawn out wide: a case at either end with its keys and its buttons, the folds of the bellows between them. */
function accordion(pen: Pen): void {
  for (let x = 8; x <= 27; x++) for (let y = 7; y <= 21; y++) {
    const fold = (x - 8) % 4, edge = fold === 0 || fold === 3 ? 1 : 0;
    if (y >= 7 + edge && y <= 21 - edge) pen(x, y, y === 7 + edge || y === 21 - edge ? C.redDark : fold === 0 ? C.redDark : fold === 1 ? C.redLight : C.red);
  }
  for (const [x0, x1] of [[1, 7], [28, 34]] as readonly (readonly [number, number])[]) for (let y = 4; y <= 24; y++) for (let x = x0; x <= x1; x++) pen(x, y, x === x0 || x === x1 || y === 4 || y === 24 ? C.umberDark : C.brown);
  // the keys on one side, the buttons on the other
  for (let y = 6; y <= 22; y++) for (let x = 30; x <= 33; x++) pen(x, y, (y - 6) % 3 === 2 ? C.ink : C.cream);
  for (const y of [7, 11, 15, 19]) for (const x of [3, 5]) { pen(x, y, C.cream); pen(x, y + 1, C.cream); }
}

/** A bed with somebody in it: a pillow, a head on it with its eyes open or shut, a blanket up to the chin. */
function bed(pen: Pen, awake: boolean): void {
  for (let y = 9; y <= 21; y++) for (let x = 1; x <= 11; x++) pen(x, y, x === 1 || y === 9 || y === 21 ? C.silver : C.white);
  blob(pen, 11, 15, 6, 5.4, C.skin, C.skinShade);
  for (let x = 16; x <= 34; x++) for (let y = 11; y <= 22; y++) pen(x, y, y === 11 ? C.blueLight : y === 22 ? C.blueDark : x === 16 ? C.white : C.blue);
  for (let x = 0; x <= 35; x++) for (const y of [23, 24]) pen(x, y, C.umberDark);
  for (const y of [12, 17]) {
    if (awake) { for (let dx = -2; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) pen(12 + dx, y + dy, C.white); for (const dy of [0, 1]) pen(12, y + dy - 1, C.ink); } else for (let i = -1; i <= 1; i++) pen(12 + (i === 0 ? 1 : 0), y + i, C.umberDark);
  }
}

/** A nest of twigs, `x, y` the middle of its rim. */
function nest(pen: Pen, x: number, y: number): void {
  for (let dy = 0; dy <= 5; dy++) for (let dx = -8 + dy; dx <= 8 - dy; dx++) pen(x + dx, y + dy, (dx * 2 + dy * 3) % 4 === 0 ? C.umberDark : (dx + dy) % 3 === 0 ? C.brownLight : C.brown);
}

/** A nestling, all beak and down, `x, y` the middle of its body. */
function nestling(pen: Pen, x: number, y: number): void {
  blob(pen, x, y, 5, 4.6, C.buffLight, C.brown);
  for (const dy of [-2, -1]) pen(x - 1, y + dy, C.ink);
  for (const [dx, dy] of [[-5, -1], [-6, -2], [-7, -3], [-6, -1], [-6, 1], [-7, 2], [-5, 0], [-5, 1]] as const) pen(x + dx, y + dy, C.gold);
}

/** A fiddle lying with its neck to the right, its strings over it; the top one whole or snapped. */
function fiddle(pen: Pen, whole: boolean): void {
  blob(pen, 7, 15, 6.4, 7.4, C.brownLight, C.umberDark);
  blob(pen, 16, 15, 5, 5.8, C.brownLight, C.umberDark);
  for (let y = 12; y <= 18; y++) for (let x = 8; x <= 14; x++) pen(x, y, C.brownLight);
  for (let x = 17; x <= 32; x++) for (let y = 13; y <= 17; y++) pen(x, y, y === 13 || y === 17 ? C.umberDark : C.ink);
  for (let y = 11; y <= 19; y++) for (let x = 32; x <= 34; x++) pen(x, y, C.umberDark);
  for (let y = 11; y <= 19; y++) pen(10, y, C.umberDark);
  for (const y of [15, 17]) for (let x = 4; x <= 32; x++) pen(x, y - 1, C.silver);
  if (whole) for (let x = 4; x <= 32; x++) pen(x, 12, C.goldLight);
  // two ends sprung away from the break, curling
  else for (const [x, y] of [[4, 12], [5, 11], [6, 10], [7, 8], [8, 6], [9, 5], [10, 4], [11, 4], [12, 5], [12, 6], [11, 7], [32, 12], [31, 11], [30, 10], [29, 8], [28, 6], [27, 5], [26, 4], [25, 4], [24, 5], [24, 6], [25, 7]] as const) for (const d of [0, 1]) pen(x, y + d, C.goldDark);
}

/** An open notebook with two staves on each page, and the notes that stand on them. */
function notebook(pen: Pen, heads: readonly (readonly [number, number])[]): void {
  for (let y = 3; y <= 24; y++) for (let x = 1; x <= 34; x++) {
    const rim = y === 3 || y === 24 || x === 1 || x === 34;
    pen(x, y, rim ? C.brownDark : x === 17 || x === 18 ? C.buff : C.cream);
  }
  for (const top of [7, 16]) for (let line = 0; line < 3; line++) for (let x = 3; x <= 32; x++) if (x < 16 || x > 19) pen(x, top + 2 * line, C.dim);
  notes(pen, heads);
}

/** A small bird on a twig, looking left; its beak open or shut. */
function bird(pen: Pen, x: number, y: number, sings: boolean): void {
  limb(pen, [0, y + 8], [35, y + 5], 2);
  for (let i = 0; i < 9; i++) for (const d of [0, 1]) pen(x + 5 + i, y + 2 + Math.floor(i / 2) + d, C.umberDark);
  blob(pen, x + 1, y + 2, 6, 4.4, C.buffLight, C.brown);
  blob(pen, x - 4, y - 3, 3.4, 3.2, C.buffLight, C.brown);
  pen(x - 5, y - 4, C.ink);
  for (let i = 0; i < 3; i++) {
    pen(x - 8 - i, y - 3 - (sings ? i : 0), C.goldDark);
    if (sings) pen(x - 8 - i, y - 2 + i, C.goldDark);
  }
  for (const leg of [0, 3]) pen(x + leg, y + 7, C.umberDark);
}

/** A house on a dark rise under the moon, its window `lit` or not. */
function night(pen: Pen, lit: boolean): void {
  for (let x = 0; x < PICTURE.w; x++) for (let y = 0; y < PICTURE.h; y++) pen(x, y, y < 21 ? C.night : C.leafDark);
  for (const [x, y] of [[4, 3], [11, 6], [17, 2], [2, 9]] as const) pen(x, y, C.moonLight);
  blob(pen, 30, 5, 3.2, 3.2, C.moonLight, C.goldLight);
  house(pen, 15, 22, 15, 8, lit);
}

/** A branch across the top with the notes of a song hanging from it as leaves, or fallen to the ground. */
function songs(pen: Pen, hang: boolean): void {
  limb(pen, [0, 4], [35, 2], 3);
  for (let x = 0; x < PICTURE.w; x++) for (let y = 24; y < PICTURE.h; y++) pen(x, y, y === 24 ? C.leafLight : C.leaf);
  for (const [i, x] of [2, 9, 16, 23, 30].entries()) {
    const y = hang ? 14 + (i % 2) * 3 : 21 - (i % 2);
    if (hang) for (let j = 6; j < y - 7; j++) pen(x + 3, j, C.leafDark);
    noteIn(pen, x, y, hang ? C.leafDark : C.brown);
  }
}

/** A stream between two banks, and the bridge over it: its near half built, the other too once it is `whole`. */
function bridge(pen: Pen, whole: boolean): void {
  sea(pen, 17, C.blueLight, C.blue, C.blueLight);
  for (const [from, to] of [[0, 6], [29, 35]] as const) for (let x = from; x <= to; x++) for (let y = 14; y < PICTURE.h; y++) pen(x, y, y === 14 ? C.leafLight : C.leaf);
  const end = whole ? 32 : 17;
  for (let x = 3; x <= end; x++) for (let i = 0; i < 3; i++) pen(x, 12 + i, i === 0 ? C.brownLight : x % 4 === 3 ? C.umberDark : C.brown);
  for (const x of [10, 17, 24]) if (x <= end) for (let y = 15; y < 22; y++) for (const d of [0, 1]) pen(x - d, y, d === 0 ? C.umberDark : C.brown);
  noteIn(pen, 6, 9, C.ink);
  noteIn(pen, 13, 9, C.ink);
  if (whole) for (const x of [20, 27]) noteIn(pen, x, 9, C.ink);
}

const PICTURES: Readonly<Record<AskPicture, (pen: Pen) => void>> = {
  // the stump of a branch on the left, its splinters pale, and the rest hanging down from it with its leaves
  'broken-branch': (pen) => {
    limb(pen, [0, 5], [14, 8], 5);
    for (const [x, y, n] of [[15, 8, 4], [15, 10, 2], [15, 12, 3]] as const) for (let i = 0; i < n; i++) pen(x + i, y, C.cream);
    limb(pen, [18, 13], [31, 22], 4);
    for (const [x, y, n] of [[17, 13, 2], [16, 15, 3]] as const) for (let i = 0; i < n; i++) pen(x + i, y, C.cream);
    for (const [cx, cy] of [[30, 15], [34, 20], [25, 23]] as const) blob(pen, cx, cy, 3.6, 2.6, C.leaf, C.leafDark);
  },
  // a sorry face in a thick scarf
  'sore-throat': (pen) => {
    blob(pen, 18, 11, 12, 11, C.cream, C.brownLight);
    for (const cx of [13, 23]) for (let y = 8; y <= 11; y++) for (const x of [cx, cx + 1]) pen(x, y, C.ink);
    for (let x = 14; x <= 22; x++) pen(x, Math.round(14 + ((x - 18) / 4) ** 2 * 2), C.umberDark);
    for (let x = 6; x <= 30; x++) for (let y = 18; y <= 23; y++) pen(x, y, y === 18 ? C.redLight : y === 23 ? C.redDark : C.red);
    for (let y = 21; y < 26; y++) for (let x = 23; x <= 28; x++) pen(x, y, y === 25 && x % 2 === 0 ? C.redDark : C.red);
  },
  // the notes of a tune on their way to a small dark house on the far rise, stopped short of it
  'far-home': (pen) => {
    rise(pen, (x) => 20 - 9 * (x / 35) ** 2);
    house(pen, 25, 13, 7, 4, false);
    notes(pen, [[1, 17], [7, 15], [13, 13]]);
  },
  // one boat alone on a grey sea under a grey sky
  'lone-boat': (pen) => {
    sea(pen, 13, C.silver, C.silverDark, C.silver);
    boat(pen, 11, 15);
  },
  // the same sea and boat under low clouds
  'grey-sky': (pen) => {
    sea(pen, 13, C.silver, C.silverDark, C.silver);
    cloud(pen, [[6, 2, 7], [17, 3, 8], [29, 2, 7]]);
    boat(pen, 11, 17);
  },
  // the boat thrown up a steep wave, its bow in the air
  'rough-sea': (pen) => {
    waves(pen, C.silver, (x) => 17 - 7 * Math.sin(((x - 6) / 24) * 2 * Math.PI));
    boat(pen, 6, 9, -0.55);
  },
  // a tear in the bellows, and the air blowing out of it
  'leaking-bellows': (pen) => {
    accordion(pen);
    for (const [x, y, n] of [[17, 7, 3], [16, 8, 5], [17, 9, 3], [17, 10, 3], [18, 11, 2], [18, 12, 1]] as const) for (let i = 0; i < n; i++) pen(x + i, y, C.umberDark);
    for (const [cx, cy, rx] of [[18, 4, 1.8], [14, 2, 2.4], [22, 1.6, 2.6]] as const) blob(pen, cx, cy, rx, rx * 0.8, C.silver, C.silverDark);
  },
  // the ink of two notes run down the page, and drops of rain on it
  'washed-notebook': (pen) => {
    notebook(pen, [[4, 10], [27, 18]]);
    for (const [cx, cy] of [[12, 11], [24, 10]] as const) {
      blob(pen, cx, cy, 3.4, 2.4, C.blueLight, C.blue);
      for (const [dx, long] of [[-2, 5], [0, 8], [2, 4]] as const) for (let i = 1; i <= long; i++) pen(cx + dx, cy + 1 + i, i < long ? C.blueLight : C.blue);
    }
    for (const [x, y] of [[6, 1], [15, 0], [21, 2], [30, 0], [10, 21], [31, 13]] as const) for (let i = 0; i < 3; i++) pen(x, y + i, C.blue);
  },
  // awake in bed, and a tune's notes chasing round overhead
  'wide-awake': (pen) => {
    bed(pen, true);
    for (const [x, y] of [[16, 7], [22, 4], [28, 6]] as const) noteIn(pen, x, y, C.blueLight);
  },
  // a nestling on the ground far under its nest
  'lost-nestling': (pen) => {
    rise(pen, () => 22);
    limb(pen, [15, 10], [35, 8], 2);
    nest(pen, 26, 3);
    nestling(pen, 9, 17);
  },
  // the top string snapped, its two ends in the air
  'snapped-string': (pen) => fiddle(pen, false),
  // the bird silent, and nothing to be heard
  call: (pen) => bird(pen, 21, 12, false),
  // a house at night, a window lit: somebody was woken
  night: (pen) => night(pen, true),
  // the songs fallen from the branch
  songs: (pen) => songs(pen, false),
  bridge: (pen) => bridge(pen, false),
  // the net deep under the boat
  net: (pen) => net(pen, 16, false),
};

/** The same made well. */
const WELL: Readonly<Record<AskPicture, (pen: Pen) => void>> = {
  // the branch whole, in full leaf
  'broken-branch': (pen) => {
    limb(pen, [0, 13], [31, 9], 5);
    for (const [cx, cy] of [[8, 9], [15, 6], [23, 5], [31, 6], [13, 20], [21, 19], [29, 17]] as const) blob(pen, cx, cy, 3.8, 2.8, C.leaf, C.leafDark);
  },
  // the face glad, its scarf off
  'sore-throat': (pen) => {
    blob(pen, 18, 13, 12, 11, C.cream, C.brownLight);
    for (const cx of [13, 23]) for (let y = 9; y <= 12; y++) for (const x of [cx, cx + 1]) pen(x, y, C.ink);
    for (let x = 13; x <= 23; x++) for (const d of [0, 1]) pen(x, Math.round(19 - ((x - 18) / 5) ** 2 * 3) + d, C.umberDark);
  },
  // the house near, its window lit, and the last note at its door
  'far-home': (pen) => {
    rise(pen, () => 21);
    house(pen, 17, 22, 17, 9, true);
    notes(pen, [[0, 18], [6, 18], [12, 18]]);
  },
  // as grey, and a second boat beside it
  'lone-boat': (pen) => {
    sea(pen, 13, C.silver, C.silverDark, C.silver);
    boat(pen, 3, 15);
    boat(pen, 20, 16);
  },
  // the sky open, the sun on the water
  'grey-sky': (pen) => {
    sea(pen, 13, C.blueLight, C.blue, C.goldLight);
    blob(pen, 28, 5, 4.4, 4.4, C.goldLight, C.gold);
    boat(pen, 8, 17);
  },
  // the same boat level on a flat sea
  'rough-sea': (pen) => {
    waves(pen, C.blueLight, () => 17);
    boat(pen, 11, 14);
  },
  // a patch over the tear
  'leaking-bellows': (pen) => {
    accordion(pen);
    for (let y = 8; y <= 14; y++) for (let x = 15; x <= 21; x++) pen(x, y, (x === 15 || x === 21 || y === 8 || y === 14) && (x + y) % 2 === 0 ? C.umberDark : C.goldLight);
  },
  // every note back on its page
  'washed-notebook': (pen) => notebook(pen, [[4, 10], [11, 9], [22, 10], [29, 8], [5, 18], [11, 19], [21, 17], [27, 18]]),
  // asleep, and one long note under the moon
  'wide-awake': (pen) => {
    bed(pen, false);
    blob(pen, 30, 5, 3.6, 3.6, C.moonLight, C.gold);
    noteIn(pen, 21, 7, C.blueLight);
  },
  // the nestling home in its nest
  'lost-nestling': (pen) => {
    limb(pen, [0, 17], [35, 14], 3);
    nestling(pen, 18, 7);
    nest(pen, 18, 10);
  },
  // every string whole, and a note over them
  'snapped-string': (pen) => {
    fiddle(pen, true);
    noteIn(pen, 25, 7, C.blueLight);
  },
  // the bird sings, and its call is on the air
  call: (pen) => {
    bird(pen, 24, 12, true);
    notes(pen, [[1, 10], [7, 7]]);
  },
  // the house dark under the moon, and a tune going past it
  night: (pen) => {
    night(pen, false);
    for (const [x, y] of [[1, 11], [7, 8]] as const) noteIn(pen, x, y, C.moonLight);
  },
  // every song hangs in its place
  songs: (pen) => songs(pen, true),
  bridge: (pen) => bridge(pen, true),
  // the net up, with fish in it
  net: (pen) => net(pen, 8, true),
};

const pictures = new Map<string, Bitmap>();
/** The picture alone, or the same made well. */
export function ailmentPicture(id: AskPicture, well = false): Bitmap {
  const key = `${id}:${well}`, made = pictures.get(key) ?? pictureOf(PICTURE.w, PICTURE.h, (well ? WELL : PICTURES)[id]);
  pictures.set(key, made);
  return made;
}

const thoughts = new Map<string, Bitmap>();
/** The picture, or the same made well, in a thought, its puffs leading down toward the head under its middle. */
export const ailmentThought = (id: AilmentPicture, well = false): Bitmap => inThought(`${id}:${well}`, () => ailmentPicture(id, well));

/** What one who waits for a tune thinks of (ft_1_95): two notes joined by their beam. */
export const tuneThought = (): Bitmap => inThought('tune', () => pictureOf(PICTURE.w, PICTURE.h, (pen) => {
  for (const cx of [11, 25]) {
    blob(pen, cx, 20, 4.6, 3.6, C.ink, C.ink);
    for (let y = 4; y <= 20; y++) for (const x of [cx + 3, cx + 4]) pen(x, y, C.ink);
  }
  for (let x = 14; x <= 29; x++) for (let y = 2; y <= 6; y++) pen(x, y, C.ink);
}));

function inThought(key: string, draw: () => Bitmap): Bitmap {
  const known = thoughts.get(key);
  if (known) return known;
  const picture = draw(), made = pictureOf(THOUGHT_SIZE.w, THOUGHT_SIZE.h, (pen) => {
    blob(pen, THOUGHT_SIZE.w / 2 - 0.5, 18.5, THOUGHT_SIZE.w / 2 - 0.5, 18.5, C.white, C.dim);
    blob(pen, 25, 39, 3.4, 2.6, C.white, C.dim);
    blob(pen, 26, 44, 1.8, 1.5, C.white, C.dim);
    for (let y = 0; y < PICTURE.h; y++) for (let x = 0; x < PICTURE.w; x++) {
      const c = picture.pixels[y * PICTURE.w + x]!;
      if (c !== C.clear) pen(x + THOUGHT_SIZE.padX, y + THOUGHT_SIZE.padY, c);
    }
  });
  thoughts.set(key, made);
  return made;
}
