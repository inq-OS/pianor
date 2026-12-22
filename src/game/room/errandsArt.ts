/**
 * Errands from home in the room (ft_Y_17 step 4): what the room lays on its pictures (the list sheet's rows, the coins and
 * tokens in the backpack, the small house of "at home") and the names it says. The pictures themselves are painted in
 * `ui/pixel/errandArt.ts`; a carrier with no painted figure yet (Kiur, a wanderer) keeps a placeholder box in the doorway.
 */
import wanderers from '../../../content/world/wanderers.json';
import type { Carrier, ErrandState, Prize, TOKENS } from '../../core/errands/errands';
import { coinPicture, ERRAND_PICTURES, TOKEN_IDS, tokenPicture as paintedToken, type ErrandId, type TickState, type TokenId } from '../ui/pixel/errandArt';
import { t, type StringKey } from '../../core/text/strings';
import type { Rect } from '../../core/layout/rect';
import type { FigureFrame } from '../ui/pixel/actors/figure';
import { createBitmap, type Bitmap } from '../ui/pixel/bitmap';
import type { Overlay } from '../ui/pixel/pack';
import type { RgbaArt } from '../ui/pixel/PixelObjects';
import { C, PALETTE } from '../ui/pixel/palette';

/** One row of the list sheet: the picture cell, the words, the tick box (the painted box, 28 fine pixels, is 14 cells). */
export const SHEET = { row: 16, box: 14, picture: 13, pad: 6, w: 220, tab: 14 } as const;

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

/** The painted box's state for an errand's state. */
export function tickState(state: ErrandState): TickState {
  return state === 'sent-back' ? 'sentBack' : state;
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

/** `count` errand coins as the backpack and the cash-in board show them (fine pixels): the painted pile (`coinPicture`). */
export function errandCoinPicture(count = 1): Bitmap {
  return coinPicture('errand', count);
}

/** A real-life token as the backpack and the cash-in board show it (fine pixels): painted, or a framed card in its colour until it is (the pizza). */
export function tokenPicture(token: (typeof TOKENS)[number], count = 1): Bitmap {
  if ((TOKEN_IDS as readonly string[]).includes(token)) return paintedToken(token as TokenId, count);
  return doubled(framed(16, 16, C.umberDark, token === 'pizza' ? C.orange : C.cream));
}

/** A coarse picture at twice its size: a placeholder among fine ones. */
function doubled(b: Bitmap): Bitmap {
  const out = createBitmap(b.width * 2, b.height * 2);
  for (let y = 0; y < out.height; y++) for (let x = 0; x < out.width; x++) out.pixels[y * out.width + x] = b.pixels[(y >> 1) * b.width + (x >> 1)]!;
  return out;
}

/** A small house, eight by eight: "at home", put on a picture's corner (the cash-in ask, an item waiting at home). */
const HOUSE = ['...kk...', '..kook..', '.kooook.', 'kooooook', '.kwwwwk.', '.kwwkwk.', '.kwwkwk.', '.kkkkkk.'] as const;

/**
 * `picture` with the small house on its lower right corner, the picture grown so the house never covers much of it;
 * `unit` pixels to each of the house's (2 on a fine picture, so it stays as big as on a coarse one).
 */
export function withHome(picture: Bitmap, unit = 1): Bitmap {
  const w = picture.width + 4 * unit, h = picture.height + 4 * unit;
  const out = createBitmap(w, h);
  for (let y = 0; y < picture.height; y++) for (let x = 0; x < picture.width; x++) out.pixels[y * w + x] = picture.pixels[y * picture.width + x]!;
  const colour = { k: C.ink, o: C.orange, w: C.cream } as const;
  HOUSE.forEach((row, y) => [...row].forEach((c, x) => {
    if (c === '.') return;
    for (let j = 0; j < unit; j++) for (let i = 0; i < unit; i++) out.pixels[(h - (HOUSE.length - y) * unit + j) * w + (w - (row.length - x) * unit + i)] = colour[c as keyof typeof colour];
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

/**
 * An open task of the whiteboard in the telephone's bubble (ft_Y_17.AC40), 22 by 22: its first errand's picture as a line
 * drawing (its dark pixels ink, the rest a pale fill, so the bubble's one-colour tint keeps it readable and two tasks are told
 * apart by their pictures), with a pin's head at the top for the board; a pinned note for a task with no picture. The task's
 * own colour is on the sheet, the desk and the parent's page. A placeholder (TODO(painter) in ft_Y_17).
 */
export function boardTaskIcon(picture?: string): Bitmap {
  const n = 22, b = createBitmap(n, n);
  if (picture) {
    const art = (ERRAND_PICTURES[picture as ErrandId] ?? ERRAND_PICTURES.other)();
    const off = Math.floor((art.width - n) / 2);
    const light = (c: number) => { const v = PALETTE[c] ?? 0; return 0.3 * (v >> 16) + 0.59 * ((v >> 8) & 255) + 0.11 * (v & 255); };
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const c = art.pixels[(y + off) * art.width + (x + off)] ?? C.clear;
        if (c !== C.clear) b.pixels[y * n + x] = light(c) < 90 ? C.ink : C.cream;
      }
    }
  } else {
    const note = { x0: 4, y0: 4, x1: 17, y1: 19 };
    for (let y = note.y0; y <= note.y1; y++) {
      for (let x = note.x0; x <= note.x1; x++) b.pixels[y * n + x] = x === note.x0 || x === note.x1 || y === note.y0 || y === note.y1 ? C.ink : C.cream;
    }
    for (const [y, end] of [[9, 14], [12, 14], [15, 11]] as const) for (let x = 7; x <= end; x++) b.pixels[y * n + x] = C.ink;
  }
  // the pin's head at the top: the task hangs on the board
  for (let y = 0; y <= 3; y++) for (let x = 9; x <= 12; x++) if (!(y === 0 && (x === 9 || x === 12))) b.pixels[y * n + x] = C.ink;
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

/** How high the waiting carrier bobs, in fine pixels, and how long each pose holds: a small life that says "press me". */
export const CARRIER_BOB = { lift: 1, ms: 700 } as const;

/**
 * A visitor waiting in the hallway (ft_Y_17.AC3), as the room lays it on its picture: the painted figure (`hallwayFrames`)
 * standing on `feet` (fine pixels of the picture), cut to where the hallway shows through the open door (`hall`), at rest
 * and lifted by `CARRIER_BOB` (two poses the room swaps). Each pose is its box in the picture's fine pixels and its art;
 * `box` is the whole figure's box there, cut or not, for the press and the line over its head.
 */
export function hallwayPoses(frame: FigureFrame, feet: { x: number; y: number }, hall: Overlay): { poses: { x: number; y: number; art: RgbaArt }[]; box: Rect } {
  const mask = hall.frames[0]!;
  const shows = (x: number, y: number): boolean => {
    const i = x - hall.x, j = y - hall.y;
    return i >= 0 && j >= 0 && i < mask.width && j < mask.height && mask.pixels[j * mask.width + i] !== 0;
  };
  const x0 = Math.round(feet.x) - frame.anchor.x, y0 = Math.round(feet.y) - frame.anchor.y;
  const poses = [0, CARRIER_BOB.lift].map((lift) => {
    const top = y0 - lift;
    const rgba = new Uint8Array(frame.rgba.length);
    for (let j = 0; j < frame.h; j++) for (let i = 0; i < frame.w; i++) {
      const o = (j * frame.w + i) * 4;
      if (frame.rgba[o + 3] && shows(x0 + i, top + j)) rgba.set(frame.rgba.subarray(o, o + 4), o);
    }
    return { x: x0, y: top, art: { width: frame.w, height: frame.h, rgba } };
  });
  return { poses, box: { x: x0, y: y0, w: frame.w, h: frame.h } };
}

/** The mark at the left of a task of steps on the desk (ft_Y_17.AC37), in fine pixels: a triangle to the right closed, down open. */
export function foldMark(open: boolean): Bitmap {
  const size = 13, mid = (size - 1) / 2, b = createBitmap(size, size);
  for (let along = 0; along <= mid; along++) {
    for (let across = along; across < size - along; across++) {
      const x = open ? across : along + 3, y = open ? along + 3 : across;
      b.pixels[y * size + x] = C.ink;
    }
  }
  return b;
}

/** A dot of `stepDots` and the room after it, in fine pixels. */
const STEP_DOT = { size: 7, gap: 3 } as const;

/** How many of a task's steps are done, in fine pixels: a dot for each, the first `done` filled, the others a ring. */
export function stepDots(done: number, total: number): Bitmap {
  const { size, gap } = STEP_DOT, mid = (size - 1) / 2;
  const b = createBitmap(Math.max(1, total * (size + gap) - gap), size);
  for (let k = 0; k < total; k++) {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const d = Math.hypot(x - mid, y - mid);
        if (d <= mid + 0.3 && (k < done || d > mid - 1.3)) b.pixels[y * b.width + k * (size + gap) + x] = C.ink;
      }
    }
  }
  return b;
}

/** How long a locked row's box shakes when it is pressed (ms), and how far (layout cells). AX-3 provisional: both. */
export const SHAKE = { ms: 260, reach: 2 } as const;

/** Where a shaken box stands `since` ms after the press, from its place in cells: three swings that die away; 0 once over. */
export function shakeOffset(since: number): number {
  if (since <= 0 || since >= SHAKE.ms) return 0;
  const t = since / SHAKE.ms;
  return Math.sin(t * 6 * Math.PI) * SHAKE.reach * (1 - t);
}
