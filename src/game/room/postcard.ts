import type { PlaceKind } from '../../core/world/placeKind';
import type { ActorDef } from '../../core/scene/actor';
import { actorPose } from '../adventure/actorSheets';
import type { RgbaArt } from '../ui/pixel/PixelObjects';
import { bayer } from '../ui/pixel/paint/noise';

/**
 * The postcards Kiur brings through the window (ft_1_66 rule 14): who can be met, head and shoulders, before the kind of place where
 * they stand (the sea, the meadow by the spruces, the village's roofs), so the picture tells both without a word. On the fine grid,
 * as large as every picture of a board (`STAND_PICTURE`). TODO(painter, R2): a painted portrait for each instead of the scene's figure.
 */
export const POSTCARD = { w: 64, h: 48 } as const;
/** The white edge of the card, and the line round it. */
const EDGE = 3;
/** The characters' figures are cast this much larger than in a scene, so the head fills the card. */
const NEAR = 1.6;

const INK = 0x2a1a14, PAPER = 0xf4ead2, PAPER_SHADE = 0xd8c8a4;
const SKY = [0x6fa8d8, 0x8fc0e4, 0xb4d8ec, 0xe0ecdc] as const;
const SEA = [0x2c6c9c, 0x24588c, 0x1c4674] as const;
const GRASS = [0x6f9c44, 0x54843a, 0x3e6a30] as const;
const COBBLE = [0xb09878, 0x947c60, 0x78624c] as const;
const SPRUCE = [0x2c5038, 0x1e3a2c] as const;
const BARK = [0x7a5638, 0x5c3e2a, 0x40291e] as const;
const ROOFS = [0xa84a34, 0x8a3828, 0xc8683c] as const, WALLS = [0xe4d4b0, 0xd0a868, 0xc4c8c0] as const;

type Put = (x: number, y: number, rgb: number) => void;

/** A run of colours from the row `from` down to `to`, one dithered into the next. */
function bands(put: Put, run: readonly number[], from: number, to: number): void {
  for (let y = from; y < to; y++) for (let x = 0; x < POSTCARD.w; x++) {
    const at = ((y - from) / (to - from)) * (run.length - 1), low = Math.floor(at);
    put(x, y, run[at - low > bayer(x, y) ? low + 1 : low]!);
  }
}

function spruce(put: Put, cx: number, top: number, foot: number): void {
  for (let y = top; y < foot; y++) {
    const wide = Math.floor(((y - top) % 5) * 0.8 + ((y - top) / (foot - top)) * 4);
    for (let x = -wide; x <= wide; x++) put(cx + x, y, SPRUCE[x > 0 ? 1 : 0]);
  }
}

function house(put: Put, x0: number, w: number, top: number, foot: number, k: number): void {
  const eaves = top + Math.floor(w / 3);
  for (let y = top; y < foot; y++) {
    const inset = y < eaves ? Math.floor(((eaves - y) / (eaves - top)) * (w / 2)) : 1;
    for (let x = inset; x < w - inset; x++) put(x0 + x, y, y < eaves ? ROOFS[(y % 2 ? 0 : k) % 3]! : WALLS[k]!);
  }
  for (let y = eaves + 3; y < eaves + 7; y++) for (let x = 3; x < 6; x++) put(x0 + x, y, INK);
}

const HORIZON = 27;

function backdrop(put: Put, kinds: readonly PlaceKind[]): void {
  bands(put, SKY, 0, HORIZON);
  if (kinds.includes('water')) {
    bands(put, SEA, HORIZON, POSTCARD.h);
    for (const [x, y] of [[6, 30], [15, 33], [50, 31], [57, 35], [8, 38], [52, 40]] as const) for (let k = 0; k < 4; k++) put(x + k, y, SKY[2]);
  } else if (kinds.includes('village')) {
    house(put, 3, 17, 12, HORIZON + 2, 0);
    house(put, 44, 18, 9, HORIZON + 2, 1);
    bands(put, COBBLE, HORIZON + 2, POSTCARD.h);
  } else {
    for (const [x, top] of [[6, 10], [13, 15], [20, 12], [45, 14], [52, 9], [60, 13]] as const) spruce(put, x, top, HORIZON + 1);
    bands(put, GRASS, HORIZON, POSTCARD.h);
  }
}

/** The figure's head and shoulders, `rows` of them, as large as the card holds; its middle is the head's. */
function bust(put: Put, actor: ActorDef): boolean {
  const own = actor.template, bare: ActorDef = own ? { ...actor, id: `${actor.id}#card`, template: { ...own, features: { ...own.features, held: 'none' } } } : actor;
  const art = actorPose(bare, 'idle', 'day', 0, own ? NEAR : 1)?.art;
  if (!art || !('rgba' in art)) return false;
  const { width, height, rgba } = art, solid = (x: number, y: number): boolean => rgba[(y * width + x) * 4 + 3]! > 127;
  const across = (y: number): number[] => Array.from({ length: width }, (_, x) => x).filter((x) => solid(x, y));
  const top = Array.from({ length: height }, (_, y) => y).findIndex((y) => across(y).length > 0);
  const head = Array.from({ length: Math.min(22, height - top) }, (_, y) => across(top + y)).flat();
  const middle = Math.round((Math.min(...head) + Math.max(...head)) / 2), from = own ? EDGE + 4 : EDGE + 7;
  // one who is a tree's face looks out of its trunk
  if (!own) for (let y = 0; y < POSTCARD.h; y++) for (let x = -17; x <= 17; x++) put(POSTCARD.w / 2 + x, y, BARK[((x + 40) * 5 + Math.floor(y / 7) * 3) % 11 < 3 ? 2 : x < -6 ? 0 : 1]);
  for (let y = 0; y < Math.min(POSTCARD.h - from, height - top); y++) for (let x = 0; x < width; x++) {
    if (!solid(x, top + y)) continue;
    const i = ((top + y) * width + x) * 4;
    put(POSTCARD.w / 2 + x - middle, from + y, (rgba[i]! << 16) | (rgba[i + 1]! << 8) | rgba[i + 2]!);
  }
  return true;
}

/** A folded note lying there, with lines of writing: the teacher's helper leaves one and is never seen (ft_1_55). */
function note(put: Put): void {
  for (let y = 0; y < 22; y++) for (let x = 0; x < 28; x++) {
    const rim = x === 0 || y === 0 || x === 27 || y === 21, written = y > 3 && y < 18 && y % 4 === 1 && x > 3 && x < (y > 14 ? 15 : 24);
    put(18 + x + Math.floor(y / 6), 17 + y, rim ? PAPER_SHADE : written ? INK : PAPER);
  }
}

const cards = new Map<string, RgbaArt>();

/** The postcard of `actor` (null: the helper's note) where the place is one of `kinds`; painted once. */
export function postcard(actor: ActorDef | null, kinds: readonly PlaceKind[]): RgbaArt {
  const key = `${actor?.id ?? ''},${kinds.join()}`, known = cards.get(key);
  if (known) return known;
  const { w, h } = POSTCARD, rgba = new Uint8ClampedArray(w * h * 4);
  const ink = (x: number, y: number, rgb: number): void => { rgba.set([rgb >> 16, (rgb >> 8) & 255, rgb & 255, 255], (y * w + x) * 4); };
  const inside: Put = (x, y, rgb) => { if (x >= EDGE && y >= EDGE && x < w - EDGE && y < h - EDGE) ink(x, y, rgb); };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const rim = Math.min(x, y, w - 1 - x, h - 1 - y);
    ink(x, y, rim === 0 ? INK : x > w - EDGE || y > h - EDGE ? PAPER_SHADE : PAPER);
  }
  backdrop(inside, kinds);
  if (!actor) note(inside);
  else bust(inside, actor);
  const card = { width: w, height: h, rgba };
  cards.set(key, card);
  return card;
}
