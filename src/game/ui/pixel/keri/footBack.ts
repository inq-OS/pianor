import { hash2, noise2 } from '../paint/noise.ts';
import { add, Build, mul, norm, type V3 } from '../paint/stage.ts';
import { F, of } from './footInks.ts';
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

/** How the ground lies round the sunk anchor: in its shade close under it, heaped round where it went in, or untouched. */
export function roundAnchor(turn: number, r: number): 'shade' | 'heap' | null {
  const x = along(turn) - ANCHOR.x, ragged = 0.3 * (noise2(turn * 60, r * 7, 745) - 0.5) + 0.16 * (noise2(turn * 170, r * 22, 746) - 0.5), z = r - reach(0) - 0.6;
  const far = Math.hypot((x - 0.04) / 0.98, z / 0.36) + ragged;
  if (far < 0.62 || (z < 0.02 && Math.hypot((x + 0.24) / 1.05, (z + 0.05) / 0.3) + ragged < 1)) return 'shade';
  return far < 1 ? 'heap' : null;
}
/** Where grass has grown up round the anchor since: a turn and a distance from the tower's middle for each `k` from 0 to 1. */
export const grownOver = (k: number, off: number): readonly [number, number] => [DOOR + (ANCHOR.x + 0.04 + 1.02 * Math.cos(Math.PI * k)) / 8.35, reach(0) + 0.6 + 0.4 * Math.sin(Math.PI * k) + off];

/** Timber gone silver-grey with age, split along its grain, hardly any straw colour left in it. */
function timberTone(u: number, v: number, sun: number): number {
  if (u < 0) return of(F.crag, 0.24 + 0.2 * noise2(v * 30, 1, 748));
  const grain = noise2(u * 2.4, v * 26, 749), light = (sun > 0.3 ? 0.6 : sun > -0.15 ? 0.42 : 0.22) + 0.1 * (noise2(u * 6, v * 5, 750) - 0.5);
  if (grain > 0.68) return of(F.dusky, 0.1);
  return grain < 0.24 ? of(F.moor, light) : of(F.crag, light - (grain > 0.56 ? 0.12 : 0));
}
/**
 * Ancient iron, never rust: three flat tones by the light, scaled off in flat patches with a dark lower lip, pitted, and
 * crusted here and there with the pale shells it brought up from the sea. `u` runs along a bar; on a fluke from its one edge to the other.
 */
export function anchorTone(part: number, u: number, v: number, sun: number): number {
  if (part === 231) return timberTone(u, v, sun);
  const palm = part === 233, a = palm ? u * 0.32 : u, w = palm ? v * 0.7 : v;
  const scale = noise2(a * 5 + part, w * 4.5, 742), below = noise2(a * 5 + part + 0.16, w * 4.5 + 0.1, 742), off = scale > 0.55;
  const body = palm ? (Math.abs(u + 0.1) < 0.1 ? 0.7 : u > 0 ? 0.4 : 0.22) - (v < 0.1 ? 0.16 : 0) : sun > 0.35 ? 0.6 : sun > -0.1 ? 0.36 : 0.12;
  // the shells: small pale dabs in thick crowds on the bars, where the light finds them
  const crowd = noise2(a * 3.4 + part * 3, w * 3.2, 754), i = Math.floor(a / 0.03), j = Math.floor(w * 30);
  if (!palm && part < 236 && sun > -0.1 && crowd + 0.24 * (hash2(i, j, 756 + part) - 0.5) > 0.8) return hash2(i, j, 755) > 0.3 ? of(F.crag, (sun > 0.3 ? 0.7 : 0.5) + 0.16 * hash2(j, i, 753)) : of(F.dusky, 0.3);
  if (noise2(a * 30, w * 17, 757 + part) > 0.83) return of(F.iron, body * 0.35);
  if (off !== below > 0.55) return of(F.iron, off ? body + 0.16 : body * 0.4);
  return of(F.iron, body - (off ? 0.1 : 0));
}
