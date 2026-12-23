import { clamp01 } from '../paint/ease.ts';
import { hash2, noise2 } from '../paint/noise.ts';
import { F, of } from './plazaInks.ts';

/**
 * The nook in the plaza's near corner (`plazaPicture.ts`): the fore half of an old rowing boat stood on its cut end, as
 * shore folk make a shelter of one, and in it, out of the rain, a worn piano with a stool. Ours, not Keri's. Fine pixels,
 * the middle of its foot at 0, 0.
 */

type Put = (x: number, y: number, c: number) => void;
const HIGH = 84, HALF = 25;
/** The opening's half width at a height, 0 at the foot and 1 at the stem; and how far the boat leans there. */
const wide = (t: number): number => HALF * Math.max(0, 1 - t ** 2.3) ** 0.72;
const lean = (t: number): number => 5 * t * t;

/** The hull seen past the opening's left edge: planks that lap over one another and run up to the stem, their paint peeling. */
function hull(put: Put): void {
  for (let y = 0; y <= HIGH + 3; y++) {
    const t = Math.min(1, y / HIGH), edge = lean(t) - wide(t), out = 11 * Math.max(0, 1 - t ** 3) ** 0.8 + 3;
    for (let d = 0; d < out; d++) {
      const s = d / out, plank = s * 3.4, row = Math.floor(plank), over = plank - row, h = noise2(y / 7, row * 3 + 1, 471);
      const light = 0.94 - 0.42 * s - 0.08 * row, bare = h > 0.62 + 0.2 * s;
      put(Math.round(edge - d), -y, over > 0.74 ? of(bare ? F.boards : F.hut, 0.06) : bare ? of(F.boards, light) : of(F.hut, clamp01(light + (over < 0.24 ? 0.12 : 0) + 0.1 * (noise2(y / 3, d, 472) - 0.5))));
    }
    put(Math.round(edge - out), -y, F.crag[0]!);
  }
}

/** The inside: boards in the dark, the ribs bending up to the stem, and the pale rim round it all. */
function inside(put: Put): void {
  for (let y = 0; y <= HIGH; y++) {
    const t = y / HIGH, half = wide(t), mid = lean(t);
    for (let x = Math.ceil(mid - half); x <= mid + half; x++) {
      const u = (x - mid) / Math.max(1, half), rim = half - Math.abs(x - mid), foot = y / 9 + 1.3 * u * u, rib = foot - Math.floor(foot) < 0.2, seam = Math.abs((((u * 4.2) % 1) + 1) % 1) < 0.13;
      if (rim < 3 || (t > 0.93 && rim < 6)) put(x, -y, rim < 0.9 ? of(F.boards, 0.12) : of(F.tan, (u < 0 ? 0.62 : 0.84) + 0.12 * (noise2(y / 4, u > 0 ? 1 : 2, 473) - 0.5)));
      else put(x, -y, rib ? of(F.boards, u > 0 ? 0.5 : 0.36) : seam ? of(F.crag, 0.04) : of(F.boards, u > 0.35 ? 0.22 : 0.08));
    }
    put(Math.round(mid + half + 1), -y, F.crag[0]!);
  }
  put(Math.round(lean(1)), -HIGH - 1, F.crag[0]!);
}

/** The piano: its lid and panel, the keys on their shelf, two legs, the pedals; brown wood gone grey at the edges. */
function piano(put: Put): void {
  const box = (x0: number, x1: number, y0: number, y1: number, tone: (x: number, y: number) => number): void => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(x, y, tone(x, y)); };
  const wood = (t: number) => (x: number, y: number): number => of(F.tan, t + 0.12 * (noise2(x / 7, y / 1.2, 474) - 0.5));
  const L = -17, Q = 18;
  box(L - 1, Q + 1, -39, -4, () => F.crag[0]!);
  box(L - 1, Q + 1, -40, -39, wood(0.86));
  box(L, Q, -37, -21, wood(0.44));
  // two sunk panels with a pale edge, the music stand between them
  for (const x of [L + 3, 6]) { box(x, x + 9, -35, -24, wood(0.24)); box(x, x + 9, -24, -24, wood(0.62)); box(x + 9, x + 9, -35, -24, wood(0.58)); }
  box(-3, 4, -34, -25, (x, y) => (y === -25 ? of(F.tan, 0.8) : (y + 34) % 3 === 1 && x > -3 && x < 4 ? of(F.lime, 0.4) : of(F.lime, 1)));
  // the keys: white ones with a line between, the black in twos and threes, one white gone
  box(L - 1, Q + 1, -21, -20, wood(0.18));
  for (let x = L; x <= Q; x++) {
    const key = Math.floor((x - L) / 3), at = (x - L) % 3, black = [1, 2, 4, 5, 6].includes(key % 7) && at === 0;
    for (let y = -19; y <= -15; y++) put(x, y, key === 9 ? of(F.tan, 0.1) : black && y < -16 ? F.crag[0]! : at === 0 ? of(F.lime, 0.44) : of(F.lime, y === -15 ? 0.7 : 1));
  }
  box(L - 2, Q + 2, -14, -13, wood(0.8));
  box(L - 1, Q + 1, -12, -12, wood(0.1));
  box(L + 3, Q - 3, -11, -3, wood(0.2));
  for (const x of [L - 1, Q - 1]) box(x, x + 2, -11, -1, (px) => of(F.tan, px === x ? 0.7 : 0.36));
  for (const x of [-2, 1, 4]) box(x, x + 1, -4, -3, () => of(F.tan, 1));
  // the stool
  box(-5, 6, -7, -5, (x, y) => (y === -7 ? of(F.tile, 0.72) : of(F.tile, x > 3 ? 0.14 : 0.36)));
  for (const x of [-4, 4]) box(x, x + 1, -4, 2, () => of(F.boards, 0.6));
}

/** A lantern on a hook under the stem. */
function lantern(put: Put): void {
  const x = 3;
  for (let y = -66; y < -60; y++) put(x, y, of(F.crag, 0.5));
  ['.KKKK.', 'KKKKKK', 'KyYYyK', 'KyWYyK', 'KyYYyK', 'KKKKKK'].forEach((row, j) => [...row].forEach((c, i) => { if (c !== '.') put(x - 2 + i, -60 + j, c === 'K' ? of(F.crag, 0.16) : of(F.ember, c === 'y' ? 0.66 : c === 'Y' ? 0.84 : 1)); }));
}

/** Grass and low roses against the foot. */
function footing(put: Put, bloom: (x: number, y: number, full: boolean) => void): void {
  for (let x = -42; x < 34; x++) for (let n = 0; n < 2; n++) {
    const tall = 2 + 8 * hash2(x, n, 475) ** 2 + (x < -22 ? 4 : 0);
    if (x > -10 && x < 12) continue;
    for (let k = 0; k < tall; k++) put(Math.round(x + k * 0.3), 3 - k + n, k > tall * 0.6 ? of(F.far, 0.5) : of(F.bush, 0.3 + (0.4 * k) / tall));
  }
  for (const [x, y, full] of [[-34, -6, true], [-28, -11, false], [-38, -1, false], [-31, -1, true], [27, -3, true]] as const) bloom(x, y, full);
}

export function paintBoatNook(put: Put, x: number, y: number, bloom: (x: number, y: number, full: boolean) => void): void {
  const at: Put = (px, py, c) => put(x + px, y + py, c);
  for (let dx = -44; dx < 46; dx++) for (let dy = -4; dy < 7; dy++) if (Math.hypot((dx - 2) / 42, (dy - 1) / 5) + 0.3 * (noise2(dx / 4, dy, 476) - 0.5) < 0.95) at(dx, dy, of(F.bush, 0.22));
  hull(at);
  inside(at);
  lantern(at);
  piano(at);
  footing(at, (px, py, full) => bloom(x + px, y + py, full));
}
