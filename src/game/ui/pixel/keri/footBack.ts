import { clamp01 } from '../paint/ease.ts';
import { hash2, noise2 } from '../paint/noise.ts';
import { add, Build, mul, norm, type V3 } from '../paint/stage.ts';
import { brushed, F, of } from './footInks.ts';
import { DOOR, MADE, reach } from './footSet.ts';

/**
 * The lighthouse's foot on the side away from the doors: a plain sound wall with no way in or up, for the lighthouse has one
 * door only, the iron one. An old anchor leans on it, and one small window high up is barred. Both are ours, not Keri's
 * (`docs/keri.md`, section 5). It is painted from the same place as the doors (`DOOR` is the turn that faces the viewer)
 * and turned over (`footPicture.ts`).
 */

const BARS = { turn: DOOR - 0.5, half: 0.047, from: 6.35, to: 7.3 } as const;
/**
 * The anchor: where its foot stands, in metres along the wall from the middle, and its size; how far it leans to the side
 * and back on the wall; and how deep its weight has sunk its crown into the ground (a share of its size).
 */
const ANCHOR = { x: -0.2, size: 1.39, lean: 0.2, back: 0.16, sunk: 0.16 } as const;

/** How far along the wall a turn lies from the middle, in metres; larger is to the right as it is painted. */
const along = (turn: number): number => (turn - DOOR) * 8.35;

/** The small window with bars. */
function barsTone(turn: number, y: number): number | null {
  const b = (turn - BARS.turn) / BARS.half, w = (y - BARS.from) / (BARS.to - BARS.from);
  if (Math.abs(b) > 1.3 || w < -0.16 || w > 1.16) return null;
  if (Math.abs(b) > 1 || w < 0 || w > 1) return of(F.dusky, w < 0 ? 0.66 : 0.48);
  return [-0.5, 0, 0.5].some((at) => Math.abs(b - at) < 0.11) ? of(F.iron, 0.56) : of(F.iron, 0);
}

/** What this side of the wall shows at a place, or null where it is plain wall. */
export function backTone(turn: number, y: number): number | null {
  return y > 6 ? barsTone(turn, y) : null;
}

/** The things that stand out of the wall: the anchor that leans on it. */
export function layBack(b: Build): void {
  const on = (turn: number, y: number, out: number): V3 => [(reach(y) + out) * Math.cos(turn), y, (reach(y) + out) * Math.sin(turn)];
  const { size, lean, back, sunk } = ANCHOR, turn = DOOR + ANCHOR.x / 8.35, n: V3 = [Math.cos(turn), 0, Math.sin(turn)], t: V3 = [-Math.sin(turn), 0, Math.cos(turn)], up = norm(add(add([0, 1, 0], mul(n, -back)), mul(t, lean))), side = norm(add(t, [0, -lean, 0])), foot = on(turn, -sunk * size, 0.62);
  const at = (x: number, y: number, out = 0): V3 => add(add(foot, mul(up, y * size)), add(mul(side, x * size), mul(n, out * size)));
  // hammered by hand and eaten by the sea: no bar is of one thickness
  const eaten = (k: number, seed: number): number => size * (0.93 + 0.16 * noise2(k * 9, seed, 743));
  const line = (count: number, p: (k: number) => V3): V3[] => Array.from({ length: count + 1 }, (_, i) => p(i / count));
  b.pole(line(16, (k) => at(0.012 * Math.sin(k * 5), 0.1 + 1.45 * k)), (k) => eaten(k, 1) * (0.125 - 0.055 * Math.sqrt(k)), MADE.anchor, 230, 8);
  // the stock is a grey old timber in iron bands, slipped askew, one end broken off short
  const stock = (k: number): V3 => at(-0.6 + 1.08 * k, 1.34 - 0.075 * k, 0.05);
  b.pole(line(14, stock), (k) => size * (0.058 + 0.036 * (1 - Math.abs(2 * k - 1.1))), MADE.anchor, 231, 7);
  for (const [i, k] of [0.09, 0.37, 0.72, 0.9].entries()) b.pole([stock(k - 0.018), stock(k + 0.018)], () => size * (0.07 + 0.036 * (1 - Math.abs(2 * k - 1.1))), MADE.anchor, 236 + i, 8);
  // both arms are one bowed bar, thickest at the crown
  b.pole(line(30, (k) => { const a = ((2 * k - 1) * 88 * Math.PI) / 180; return at(0.62 * Math.sin(a), 0.68 - 0.64 * Math.cos(a)); }), (k) => eaten(k, 5) * (0.135 - 0.08 * Math.abs(2 * k - 1)), MADE.anchor, 232, 8);
  for (const g of [-1, 1]) {
    // the fluke: a broad palm on the arm's end, its edge gnawed, a bite out of the one; its ridge is painted
    const big = g > 0 ? 1.12 : 0.98, rows = 9;
    const rim = (k: number, hand: number): { p: V3; u: number; v: number; n: V3 } => {
      const y = k / rows, half = 0.2 * (1 - 0.72 * y ** 1.7) * (0.84 + 0.32 * noise2(k * 1.7, hand + 3 * g, 744)) - (g < 0 && hand > 0 && (k === 4 || k === 5) ? 0.075 : 0), x = 0.02 + 0.03 * y + hand * half;
      return { p: at(g * (0.62 + x * big), 0.62 + big * (-0.08 - 0.05 * hand * (1 - y) + 0.42 * y), 0.07), u: hand, v: y, n };
    };
    for (let k = 0; k < rows; k++) b.quad(rim(k, -1), rim(k, 1), rim(k + 1, 1), rim(k + 1, -1), MADE.anchor, 233);
  }
  b.pole(line(16, (k) => { const a = k * Math.PI * 2; return at(0.02 + 0.13 * Math.cos(a), 1.67 + 0.13 * Math.sin(a), 0.02); }), (k) => size * (0.022 + 0.018 * Math.abs(Math.sin(k * Math.PI + 0.5))), MADE.anchor, 234, 6, false);
}
/** The shade the anchor throws on the wall it leans on, to its left and a little down, wider the farther its bars stand out. */
export function anchorShade(turn: number, y: number): boolean {
  const { size, lean, sunk } = ANCHOR, up = (y + 0.12) / size + sunk, x = (along(turn) - ANCHOR.x + 0.2) / size - lean * up, arm = Math.hypot(x, up - 0.68);
  return up < 1.6 && (Math.abs(x) < 0.1 - 0.02 * up || (Math.abs(up - 1.3 + 0.07 * x) < 0.07 && x > -0.6 && x < 0.48) || (up < 0.72 && Math.abs(arm - 0.62) < 0.09) || (up > 0.5 && up < 0.98 && Math.abs(Math.abs(x) - 0.64) < 0.2 * (1 - (up - 0.5) / 0.52)));
}

/** How the ground lies round the sunk anchor: broken open and dark close under it, heaped round that, or untouched. */
export function roundAnchor(turn: number, r: number): 'pit' | 'heap' | null {
  const x = along(turn) - ANCHOR.x, ragged = 0.3 * (noise2(turn * 60, r * 7, 745) - 0.5) + 0.16 * (noise2(turn * 170, r * 22, 746) - 0.5), z = r - reach(0) - 0.6;
  const far = Math.hypot((x - 0.04) / 0.98, z / 0.36) + ragged;
  if (far < 0.62 || (z < 0.02 && Math.hypot((x + 0.24) / 1.05, (z + 0.05) / 0.3) + ragged < 1)) return 'pit';
  return far < 1 ? 'heap' : null;
}
/** The line before the anchor where the earth it pushed up lies highest: a turn and a distance from the tower's middle for each `k` from 0 to 1. */
export const grownOver = (k: number, off: number): readonly [number, number] => [DOOR + (ANCHOR.x + 0.04 + 1.02 * Math.cos(Math.PI * k)) / 8.35, reach(0) + 0.62 + 0.3 * Math.sin(Math.PI * k) + off];

/** Old timber as the 1991 game paints it: warm, a few boards round the beam, each its own tone with a pale edge and a near-black gap, and strokes along the grain. */
function timberTone(u: number, v: number, sun: number): number {
  if (u < 0) return of(F.moor, 0.14 + 0.24 * noise2(v * 30, 1, 748));
  const at = v * 6 + 0.3 * noise2(u * 3, 2, 749), board = Math.floor(at), over = at - board;
  if (over < 0.13 || noise2(u * 1.6 + board * 7, v * 30, 750) > 0.84) return of(F.moor, 0.04);
  const light = (sun > 0.45 ? 0.62 : sun > 0 ? 0.42 : sun > -0.4 ? 0.24 : 0.1) + 0.14 * (hash2(board, 1, 751) - 0.5) + (over > 0.82 && sun > 0 ? 0.16 : 0);
  return of(F.moor, clamp01(brushed(clamp01(light), u * 5, v * 40, 752, 11, 2) + fleck(u, v)));
}
/**
 * Ancient iron, never rust, painted as the 1991 game paints iron: a near-black cool mass with one cold sheen along its sunny side,
 * laid in dry strokes along the bar and pitted where the sea ate it.
 * `u` runs along a bar; on a fluke from its one edge to the other.
 */
export function anchorTone(part: number, u: number, v: number, sun: number): number {
  if (part === 231) return timberTone(u, v, sun);
  if (part === 233) return palmTone(u, v);
  if (part >= 236) return of(F.iron, brushed(sun > 0.3 ? 0.6 : 0.12, u * 20, v * 8, 760, 9, 2));
  const eaten = noise2(u * 14, v * 12, 757 + part) + 0.6 * noise2(u * 2.4, v * 2, 761 + part);
  if (eaten > 1.24) return of(F.iron, sun > 0 ? 0.1 : 0);
  // under a pit the metal's torn lip catches the light
  const worn = sun + 0.34 * (noise2(u * 2.2, v * 3, 762 + part) - 0.5), light = worn > 0.86 ? 0.66 : worn > 0.62 ? 0.42 : worn > 0.28 ? 0.26 : worn > -0.15 ? 0.13 : 0.02;
  return of(F.iron, clamp01(brushed(clamp01(light + (eaten > 1.14 && sun > 0 ? 0.2 : 0)), u * 7, v * 22, 763 + part, 11, 2.6) + fleck(u, v)));
}
/** The scanned paint's grain: a tone up or down on a few scattered spots. */
function fleck(u: number, v: number): number {
  const h = hash2(Math.floor(u * 75), Math.floor(v * 60), 769);
  return h > 0.9 ? 0.09 : h < 0.08 ? -0.09 : 0;
}
/** A fluke's palm: two planes that meet in a worn bright ridge, the sunny one lighter, hammered in strokes that run out to the edges, its foot in its own shade. */
function palmTone(u: number, v: number): number {
  const ridge = u + 0.08 + 0.1 * (noise2(v * 4, 1, 764) - 0.5);
  if (Math.abs(ridge) < 0.055) return of(F.iron, noise2(v * 11, 2, 765) > 0.36 ? 0.86 : 0.4);
  const plane = ridge > 0 ? 0.34 - 0.1 * v : 0.08 + 0.06 * v, eaten = noise2(u * 6, v * 10, 766) + 0.6 * noise2(u * 1.4, v * 2, 767);
  if (eaten > 1.28) return of(F.iron, 0.03);
  return of(F.iron, clamp01(brushed(clamp01(plane - (v < 0.12 ? 0.16 : 0)), Math.abs(ridge) * 3 + v * 2, v * 11 - Math.abs(ridge) * 5, 768, 11, 2.8) + fleck(u * 0.3, v * 0.6)));
}
