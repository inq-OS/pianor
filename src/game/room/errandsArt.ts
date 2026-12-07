/**
 * Errands from home in the room (ft_Y_17 step 4): the carrier's placeholder in the doorway, the list sheet's tick boxes and
 * picture cells, and the names the room says. Placeholders until the painter's pictures come (TODO(painter, R3) in ft_Y_17).
 */
import wanderers from '../../../content/world/wanderers.json';
import type { Carrier, ErrandState, Prize, TOKENS } from '../../core/errands/errands';
import { t, type StringKey } from '../../core/text/strings';
import { createBitmap, type Bitmap } from '../ui/pixel/bitmap';
import { C } from '../ui/pixel/palette';

/** One row of the list sheet: the picture cell, the words, the tick box. */
export const SHEET = { row: 16, box: 13, picture: 13, pad: 6, w: 220 } as const;

function framed(w: number, h: number, edge: number, fill: number = C.clear): { width: number; height: number; pixels: Uint8Array } {
  const b = createBitmap(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) b.pixels[y * w + x] = x === 0 || y === 0 || x === w - 1 || y === h - 1 ? edge : fill;
  }
  return b;
}

/** The carrier's placeholder: a framed box in the carrier's own colour, the size of a figure in the doorway (`doorwayFigure`). */
export function carrierBox(carrier: Carrier, w: number, h: number): Bitmap {
  const edge = carrier.kind === 'kiur' ? C.gold : carrier.kind === 'wanderer' ? C.orange : C.pink;
  return framed(w, h, edge);
}

/** A question mark, 6 wide and 8 high: a tick waiting for the parent (ft_Y_17.AC22). */
const QUESTION = ['.xxxx.', 'xx..xx', '....xx', '...xx.', '..xx..', '..xx..', '......', '..xx..'] as const;
/** A padlock, 7 wide and 8 high: the student cannot tick this yet (ft_Y_17.AC22). */
const PADLOCK = ['..xxx..', '.x...x.', '.x...x.', 'xxxxxxx', 'xxx.xxx', 'xxx.xxx', 'xxxxxxx', 'xxxxxxx'] as const;

function stamp(b: Bitmap, rows: readonly string[], colour: number): void {
  const n = b.width, x0 = Math.floor((n - rows[0]!.length) / 2), y0 = Math.floor((b.height - rows.length) / 2);
  rows.forEach((row, y) => [...row].forEach((c, x) => {
    if (c === 'x') b.pixels[(y0 + y) * n + x0 + x] = colour;
  }));
}

/**
 * A tick box in its state: empty, ticked (a question mark: the tick waits for the parent), confirmed (sealed green with a
 * white tick), sent back (red, empty); `locked`, an open one the student cannot tick yet, holds a padlock.
 */
export function tickBox(state: ErrandState, locked = false): Bitmap {
  const n = SHEET.box;
  const edge = state === 'sent-back' ? C.red : state === 'confirmed' ? C.leafDark : C.ink;
  const b = framed(n, n, edge, state === 'confirmed' ? C.leaf : C.white);
  if (state === 'ticked') stamp(b, QUESTION, C.ink);
  else if (state === 'confirmed') {
    // a tick: down from the left, then up to the right, two pixels thick
    const points: [number, number][] = [];
    for (let i = 0; i < 3; i++) points.push([3 + i, 6 + i]);
    for (let i = 0; i < 6; i++) points.push([5 + i, 8 - i]);
    for (const [x, y] of points) {
      b.pixels[y * n + x] = C.white;
      b.pixels[(y + 1) * n + x] = C.white;
    }
  } else if (locked) stamp(b, PADLOCK, C.umberDark);
  return b;
}

/**
 * A snippet's box while it is still to play (ft_Y_21): a play arrow in ink, so the row reads as "press to play", not "press
 * to tick"; once the goal ticks it, the tick box as any errand.
 */
export function playBox(state: ErrandState): Bitmap {
  if (state === 'ticked' || state === 'confirmed') return tickBox(state);
  const n = SHEET.box;
  const b = framed(n, n, state === 'sent-back' ? C.red : C.ink, C.white);
  // a right-pointing triangle, 5 wide and 9 high, centred
  for (let y = 0; y < 9; y++) {
    const reach = y <= 4 ? y : 8 - y;
    for (let x = 0; x <= reach; x++) b.pixels[(2 + y) * n + 4 + x] = C.ink;
  }
  return b;
}

/**
 * A snippet's goal in a cell of its own, so a long title never crowds it (ft_Y_21 rule 6): a dark slab with a pale inner
 * line, the goal's symbols written over it by the scene. Reached, the slab's rim and line turn gold and the scene writes
 * the count in gold. `unit` fine pixels to each of its pixels (the art grid's `ART_DETAIL`), so its rim stays one art pixel thick.
 */
export function goalPlate(w: number, h: number, reached: boolean, unit = 1): Bitmap {
  const out = createBitmap(w * unit, h * unit);
  const rim = reached ? C.goldDark : C.ink, fill = reached ? C.umberDeep : C.umberDark, line = reached ? C.gold : C.umberLight;
  for (let y = 0; y < out.height; y++) {
    for (let x = 0; x < out.width; x++) {
      const edge = Math.min(x, y, out.width - 1 - x, out.height - 1 - y);
      // the four corner pixels stay off, so the slab is a little rounded
      const corner = Math.min(x, out.width - 1 - x) < unit && Math.min(y, out.height - 1 - y) < unit;
      out.pixels[y * out.width + x] = corner ? C.clear : edge < unit ? rim : edge < 2 * unit ? line : fill;
    }
  }
  return out;
}

/** The carrier's name as the room says it. */
export function carrierLabel(carrier: Carrier): string {
  if (carrier.kind === 'kiur') return t('room.kiur');
  if (carrier.kind === 'visitor') return t(`errands.visitor.${carrier.id}` as StringKey);
  const wanderer = wanderers.wanderers.find((w) => w.id === carrier.id);
  return wanderer ? t(wanderer.name as StringKey) : carrier.id;
}

/** The prize as the carrier names it. */
export function prizeLabel(prize: Prize): string {
  if (prize.kind === 'none') return '';
  if (prize.kind === 'token') return t(`errands.token.${prize.token}` as StringKey);
  return t(prize.kind === 'game-coins' ? 'errands.prize.gameCoins' : 'errands.prize.errandCoins', { n: prize.count });
}

/** An errand coin in the backpack and on the cash-in board: a gold disc bigger than the copper coin, until it is painted. */
export function errandCoinPicture(): Bitmap {
  const n = 16, b = createBitmap(n, n), r = n / 2 - 0.5;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const d = Math.hypot(x - r, y - r);
      if (d <= r) b.pixels[y * n + x] = d > r - 1.2 ? C.goldDark : d > r - 3 ? C.gold : C.goldLight;
    }
  }
  return b;
}

/** A real-life token in the backpack and on the cash-in board: a framed card in the token's colour, until it is painted. */
export function tokenPicture(token: (typeof TOKENS)[number]): Bitmap {
  const fill = token === 'ice-cream' ? C.pink : token === 'movie-cassette' ? C.ink : token === 'pizza' ? C.orange : C.cream;
  return framed(16, 16, C.umberDark, fill);
}

/** A small house, eight by eight: "at home", put on a picture's corner (the cash-in ask, an item waiting at home). */
const HOUSE = ['...kk...', '..kook..', '.kooook.', 'kooooook', '.kwwwwk.', '.kwwkwk.', '.kwwkwk.', '.kkkkkk.'] as const;

/** `picture` with the small house on its lower right corner, the picture grown so the house never covers much of it. */
export function withHome(picture: Bitmap): Bitmap {
  const w = picture.width + 4, h = picture.height + 4;
  const out = createBitmap(w, h);
  for (let y = 0; y < picture.height; y++) for (let x = 0; x < picture.width; x++) out.pixels[y * w + x] = picture.pixels[y * picture.width + x]!;
  const colour = { k: C.ink, o: C.orange, w: C.cream } as const;
  HOUSE.forEach((row, y) => [...row].forEach((c, x) => {
    if (c !== '.') out.pixels[(h - HOUSE.length + y) * w + (w - row.length + x)] = colour[c as keyof typeof colour];
  }));
  return out;
}

/** The small treat on a deliverer's head (8 by 8): a pizza slice, an ice cream cone, a film cassette. */
const TREATS: Readonly<Record<string, readonly string[]>> = {
  pizza: ['oooooooo', '.yryyry.', '.yyyyyy.', '..yryy..', '..yyyr..', '...yy...', '...yy...', '........'],
  'ice-cream': ['..pppp..', '.pppppp.', '.pwpppp.', '.pppppp.', '..oooo..', '..oboo..', '...oo...', '...oo...'],
  'movie-cassette': ['kkkkkkkk', 'kwwkkwwk', 'kwkkkkwk', 'kwwkkwwk', 'kkkkkkkk', 'kkbbbbkk', 'kkkkkkkk', '........'],
};

/** Each deliverer's cap colour, so the heads tell apart until the painter draws them (TODO(painter, R3) in ft_Y_17). */
const CAPS: Readonly<Record<string, number>> = { 'pizza-courier': C.red, 'ice-cream-seller': C.blue, 'cinema-operator': C.purple };

/**
 * A deliverer's head with a small picture of the treat it brings on its lower right, 22 by 22, for the telephone's bubble
 * (ft_Y_17.AC25). A placeholder: a face under a cap in the deliverer's colour.
 */
export function delivererHead(deliverer: string, treat: string): Bitmap {
  const n = 22, b = createBitmap(n, n);
  const cx = 10, cy = 11, r = 7;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const d = Math.hypot(x - cx, y - cy);
      if (d <= r) b.pixels[y * n + x] = d > r - 1 ? C.skinShade : C.skin;
      // the cap over the top of the head, its peak to the right
      if ((y >= 3 && y <= 6 && Math.hypot(x - cx, y - cy) <= r + 1 && y < cy - 3) || (y === 7 && x >= cx && x <= cx + 9)) b.pixels[y * n + x] = CAPS[deliverer] ?? C.orange;
    }
  }
  for (const [x, y] of [[8, 11], [12, 11]] as const) b.pixels[y * n + x] = C.ink;
  for (let x = 9; x <= 11; x++) b.pixels[14 * n + x] = C.redDark;
  const colour: Record<string, number> = { o: C.orangeDark, y: C.goldLight, r: C.red, p: C.pink, w: C.white, b: C.brown, k: C.ink };
  (TREATS[treat] ?? []).forEach((row, y) => [...row].forEach((c, x) => {
    if (c !== '.') b.pixels[(n - 8 + y) * n + (n - 8 + x)] = colour[c]!;
  }));
  return b;
}

/** A small clock face, 9 by 9: the time a deliverer's list runs (ft_Y_17.AC26). */
const CLOCK = ['..kkkkk..', '.kwwwwwk.', 'kwwwkwwwk', 'kwwwkwwwk', 'kwwwkkkwk', 'kwwwwwwwk', 'kwwwwwwwk', '.kwwwwwk.', '..kkkkk..'] as const;

export function clockPicture(lateColour?: number): Bitmap {
  const b = createBitmap(9, 9);
  CLOCK.forEach((row, y) => [...row].forEach((c, x) => {
    if (c !== '.') b.pixels[y * 9 + x] = c === 'k' ? (lateColour ?? C.ink) : C.white;
  }));
  return b;
}
