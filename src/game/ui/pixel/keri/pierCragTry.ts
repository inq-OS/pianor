import { clamp01 } from '../paint/ease.ts';
import { hash2, noise2 } from '../paint/noise.ts';
import type { Crag } from './pierCrag.ts';

/** Trials of the boulder's carved base, seen only with CRAG=A or CRAG=B in the environment; one stays, the other goes. Coordinates as in `cragAt`: about a pixel of the walk's pictures. */
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
type Light = (x: number, y: number) => number;

/** Which interval of an uneven row a place lies in: its number, how far in from both ends. */
function row(u: number, step: number, seed: number, jitter: number): { k: number; a: number; b: number } {
  const at = (k: number): number => (k + jitter * (hash2(k, seed, 601) - 0.5)) * step;
  let k = Math.floor(u / step) - 1;
  while (at(k + 1) <= u) k++;
  return { k, a: u - at(k), b: at(k + 1) - u };
}

// ---------- A: columns between long soft joints, filled with sagging slabs
interface SlabA { col: number; slab: number; a: number; b: number; top: number; foot: number; joint: number; u: number; v: number; t: number }
function liesA(x: number, y: number, dip: number, k0 = 1): SlabA {
  const u = x + 0.1 * y + 16 * (noise2(x / 80, y / 46, 610) - 0.5) + 3 * (noise2(x / 9, y / 9, 611) - 0.5) + 2000;
  const { k: col, a, b } = row(u, 58 * k0, 1, 1.25), t = a / (a + b), wide = a + b;
  const low = 0.25 + 0.5 * hash2(col, 8, 612), sag = (0.02 + 0.15 * hash2(col, 3, 612)) * wide * (t < low ? t / low : (1 - t) / (1 - low)), tilt = 0.32 * (hash2(col, 4, 613) - 0.62) * (a - wide / 2);
  const v = y + 0.8 * dip - sag + tilt + 3 * (noise2(x / 9, y / 9, 614) - 0.5) + 37 * hash2(col, 5, 615) + 900;
  const { k: slab, a: top, b: foot } = row(v, 34 * k0, col + 40, 1.35);
  // a joint gapes and closes again on its way down; now and then it is only a hair
  const own = a < b ? col : col + 1, gape = noise2(own * 9.7, y / 44, 616);
  return { col, slab, a, b, top, foot, joint: 0.8 + 8 * clamp01((gape - 0.3) / 0.6), u, v, t };
}
export function paintA(x: number, y: number, dip: number, light: Light): Crag {
  const p = liesA(x, y, dip), { col, slab, a, b, top, foot, joint, u, v } = p, side = Math.min(a, b), own = hash2(slab, col, 620), high = top + foot;
  const seen = 0.7 * light(x + (b - a) / 2, y + (foot - top) / 2) + 0.3 * light(x, y), sunny = clamp01((seen - 0.38) / 0.14);
  const fleck = noise2(u / 7, v / 1.5, 621), dab = noise2(u / 15 + own * 9, v / 4, 622);
  // the joint: soft violet-brown, dark only in its heart
  const w = joint * (0.6 + 0.6 * noise2(u / 5, v / 7, 623));
  if (side < w) return side < 0.24 * w - 0.3 && joint > 4 ? { stone: 'crag', tone: 0.05 } : { stone: noise2(u / 9, v / 13, 624) > 0.56 ? 'violet' : 'crag', tone: lerp(0.1, 0.24, sunny) + 0.12 * (fleck - 0.5) + 0.1 * (side / w) };
  // between two slabs a dark hair, a pale lip under it; it opens to a wedge toward the joints
  const seam = 0.7 + 1.5 * clamp01(noise2(u / 16, slab * 3.3 + col, 625) * 2 - 0.8) + 3.4 * clamp01(1 - (side - w) / 9) * hash2(slab, col, 626);
  if (foot < seam) return { stone: 'crag', tone: lerp(0.04, 0.13, sunny) };
  const band = noise2(u / 105, v / 30, 627), lip = top < 1.6 + 1.8 * dab;
  // planes: a pale brow, the face, and an underside that turns from the light with a bent edge
  const under = foot / high < 0.16 + 0.34 * noise2(u / 21, slab * 1.7, 628), brow = top / high < 0.5 * noise2(u / 19 + 4, slab * 2.3, 629);
  const base = lerp(0.3, 0.67, sunny) + 0.26 * (own - 0.5) + (seen - 0.45) * 0.3;
  let tone = base + (brow ? 0.13 : 0) - (under ? 0.17 : 0) + (dab > 0.66 ? 0.07 : dab < 0.32 ? -0.07 : 0) + (fleck > 0.74 ? 0.09 : fleck < 0.24 ? -0.12 : 0);
  // laminations: thin dark lines that follow the slab, broken
  const lam = row(v + 3 * noise2(u / 13, slab, 630), 6.2, slab * 31 + col, 1.2);
  if (lam.b < 0.9 && noise2(u / 13, lam.k * 1.9, 631) > 0.52) tone -= 0.27; else if (lam.a < 1.2 && noise2(u / 13, (lam.k - 1) * 1.9, 631) > 0.6) tone += 0.13;
  if (lip) tone += 0.18;
  if (band > 0.68 && (under || foot < 9 + 9 * dab)) return { stone: 'rust', tone: 0.14 + 0.62 * tone + 0.12 * (dab - 0.5) };
  if (sunny > 0.5 && !under && band < 0.36 && dab > 0.5) return hash2(slab, col, 632) > 0.5 ? { stone: 'ochre', tone: tone * 0.95 } : { stone: 'lichen', tone: tone * 0.8 };
  const cold = noise2(u / 20 + 3, v / 8, 633) + 0.3 * (own - 0.5);
  if (side < w + 1.5 + 3 * dab || cold > 0.84) return { stone: 'violet', tone };
  return cold < 0.36 ? { stone: 'slate', tone: tone * 1.36 } : { stone: 'crag', tone };
}
function reliefA(x: number, y: number, dip: number): number {
  const p = liesA(x, y, dip), own = hash2(p.slab, p.col, 634) * 2 - 1, col = hash2(p.col, 9, 635) * 2 - 1;
  return (0.45 * own + 0.9 * col) * clamp01(Math.min(p.a, p.b) / 9) - 0.6 * clamp01(1 - Math.min(p.a, p.b) / 5);
}

// ---------- B: a pale broken brow, a black overhang, and long steep ribs under it
interface Rib { rib: number; piece: number; a: number; b: number; top: number; foot: number; u: number; v: number }
function liesB(x: number, y: number): Rib {
  // the ribs lean one way and another and close up toward the foot
  const u = x + (0.55 * (noise2(x / 130, 7, 642) - 0.5) + 0.12) * (y - 100) + 9 * (noise2(x / 40, y / 34, 643) - 0.5) + 2.6 * (noise2(x / 6, y / 8, 644) - 0.5) + 2000;
  const { k: rib, a, b } = row(u, 40, 2, 1.35), v = y + 0.7 * (a - b) * (hash2(rib, 6, 645) - 0.5) + 90 * hash2(rib, 7, 646) + 900, { k: piece, a: top, b: foot } = row(v, 66, rib + 70, 1.1);
  return { rib, piece, a, b, top, foot, u, v };
}
export function paintB(x: number, y: number, dip: number, light: Light, side: number): Crag {
  const p = liesB(x, y), { rib, piece, a, b, top, foot, u, v } = p, own = hash2(piece, rib, 650), wide = a + b;
  const seen = 0.6 * light(x + (b - a) / 2, y) + 0.4 * light(x, y), sunny = clamp01((seen - 0.36) / 0.16);
  // across a rib from its sunny side to the other: pale face, then dark, then the gap
  const q = (side > 0 ? b : a) / wide, bent = q + 0.16 * (noise2(u / 9, v / 17, 653) - 0.5) - 0.1 * clamp01(1 - Math.min(top, foot) / 9);
  const gap = 0.1 + 0.42 * clamp01(noise2(rib * 5.1, v / 40, 654) * 1.5 - 0.35), face = (1 - gap) * lerp(0.34, 0.72, sunny) * (0.65 + 0.7 * own);
  const stroke = noise2((u - 0.8 * v) / 3.2, (v + 0.5 * u) / 13, 655), long = noise2(u / 2.6, v / 21, 656);
  if (1 - q < gap || foot < 1 + 2.5 * own || top < 0.8) return { stone: 'crag', tone: long > 0.76 ? 0.13 : 0.04 };
  if (bent < face) {
    let tone = lerp(0.36, 0.62, sunny) + 0.16 * (own - 0.5) + (bent < 0.13 ? 0.16 : 0) + (top < 9 ? 0.1 : 0) + (stroke > 0.64 ? 0.11 : stroke < 0.3 ? -0.17 : 0) + (long > 0.7 ? 0.07 : long < 0.28 ? -0.1 : 0);
    if (Math.abs(noise2(u / 22, v / 8, 657) - 0.5) < 0.022) tone -= 0.3;
    const cold = noise2(u / 16, v / 26, 658) + 0.35 * (own - 0.5);
    return noise2(u / 60, v / 50, 659) > 0.7 && stroke < 0.52 ? { stone: 'rust', tone: 0.6 * tone + 0.1 } : { stone: cold > 0.74 ? 'violet' : cold < 0.42 ? 'slate' : 'crag', tone: cold < 0.42 ? tone * 1.36 : tone };
  }
  // the side from the sun: nearly black, a few thin violet strokes on it
  const s = 0.17 + 0.09 * sunny + (stroke > 0.7 ? 0.09 : 0) + (long > 0.7 ? 0.09 : 0) + (bent < face + 0.07 ? 0.12 : 0);
  return { stone: noise2(u / 12, v / 30, 662) > 0.45 ? 'slate' : 'crag', tone: s };
}
function reliefB(x: number, y: number): number {
  const p = liesB(x, y), t = p.a / (p.a + p.b), round = 1 - (2 * t - 1) ** 2;
  return (0.35 + 0.75 * hash2(p.piece, p.rib, 661)) * round - 0.35;
}

// ---------- the whole base carved: folds near her, coarser cuts further down, the rock itself at the foot
const HIGH = 6.5, PX = 46.8;
/** How finely the mason worked at a height in the paper's pixels: 1 near her, 0 at the foot. */
const finish = (y: number): number => clamp01((HIGH - y / PX - 0.55) / 3.1);
/** One flat cut: its own number, and how far in from its edge a place lies. */
function cutAt(u: number, v: number, wide: number, high: number): { own: number; edge: number; fall: number } {
  const p = u / wide + 0.45 * (v / high), q = v / high - 0.38 * (u / wide), i0 = Math.floor(p), j0 = Math.floor(q);
  let best = 9, next = 9, own = 0, fall = 0;
  for (let j = j0 - 1; j <= j0 + 1; j++) for (let i = i0 - 1; i <= i0 + 1; i++) {
    const dx = p - i - 0.5 - 0.95 * (hash2(i, j, 700) - 0.5), dy = q - j - 0.5 - 0.95 * (hash2(i, j, 701) - 0.5), d = Math.hypot(dx, dy);
    if (d < best) { next = best; best = d; own = hash2(i, j, 702); fall = dy; } else if (d < next) next = d;
  }
  return { own, edge: (next - best) * Math.min(wide, high), fall };
}
export const TRY = process.env['CRAG'] ?? '';
interface Column { col: number; a: number; b: number; u: number; v: number }
function columnAt(x: number, y: number, dip: number): Column {
  if (TRY === 'A') { const p = liesA(x, y, dip); return { col: p.col, a: p.a, b: p.b, u: p.u, v: p.v }; }
  const p = liesB(x, y); return { col: p.rib, a: p.a, b: p.b, u: p.u, v: y + 900 };
}
interface Worked { done: number; fold: number; own: number; edge: number; fall: number; g: number }
/** Whether the chisel took a place at all (`done` over 0), how far its folds are brought out there, and the cut it lies in. */
function worked(x: number, y: number, c: Column): Worked {
  const g = finish(y), cut = cutAt(x + 3 * (noise2(x / 7, y / 7, 720) - 0.5), y + 5 * (noise2(x / 6, y / 6, 721) - 0.5), 40, 32), reach = 0.5 * (hash2(c.col, 1, 722) - 0.5);
  return { ...cut, g, done: g + 0.34 * (cut.own - 0.5) + 0.5 * reach - 0.3, fold: clamp01((g + 0.3 * (cut.own - 0.5) + reach - 0.42) / 0.16) };
}
export function tryAt(x: number, y: number, dip: number, light: Light, side: number): Crag {
  const c = columnAt(x, y, dip), w = worked(x, y, c), { g } = w;
  if (w.done < 0) { const q = TRY === 'A' ? paintA(x, y, dip, light) : paintB(x, y, dip, light, side); return w.edge < 1.4 && w.done > -0.12 ? { stone: q.stone, tone: w.fall < 0 ? 0.1 : q.tone + 0.14 } : q; }
  const wide = c.a + c.b, seen = 0.6 * light(x + (c.b - c.a) / 2, y) + 0.4 * light(x, y), sunny = clamp01((seen - 0.36) / 0.16), t = (side > 0 ? c.b : c.a) / wide;
  const wash = noise2(x / 24, y / 40, 713), base = lerp(0.4, 0.68, sunny) + (wash > 0.62 ? 0.05 : wash < 0.36 ? -0.05 : 0);
  // the tool: coarse marks low down, fine strokes near her; always straight, each cut its own way
  const apart = lerp(6.6, 3.2, g), lean = (w.fold > 0.5 ? 1.1 : 0.35) + 0.8 * w.own, s = (y * Math.cos(lean) - x * Math.sin(lean)) / apart, line = s - Math.floor(s), run = hash2(Math.floor(s), Math.floor((x * Math.cos(lean) + y * Math.sin(lean)) / lerp(15, 10, g)), 712);
  const stroke = run < lerp(0.4, 0.62, g) ? 0 : line < 0.36 ? -lerp(0.13, 0.07, g) : line < 0.7 ? 0.05 : 0;
  // what is only blocked out: big flat cuts in hard light, a pale upper edge, a dark lower one
  const flat = (w.own < 0.3 ? -0.2 : w.own < 0.62 ? -0.05 : 0.1) + (w.edge < 1.5 ? (w.fall < 0 ? 0.14 : -0.2) : 0);
  // the folds: a lit flank, the back, a flank from the sun, a deep valley; a small crease runs down some backs
  const bent = t + 0.09 * (noise2(c.u / 14, c.v / 40, 710) - 0.5), valley = Math.min(c.a, c.b), own = hash2(c.a < c.b ? c.col : c.col + 1, 2, 723), deep = (1.2 + 3.4 * own) * (0.35 + 0.65 * noise2(own * 90, c.v / 50, 711)), k = hash2(c.col, 3, 724);
  const crease = k > 0.45 && Math.abs(bent - 0.38 - 0.2 * k) * wide < 0.8 + 0.7 * g && noise2(c.v / 46, c.col, 725) > 0.4;
  const drape = bent < 0.2 + 0.12 * k ? 0.17 : bent < 0.6 ? 0.02 : bent < 0.8 ? -0.16 : -0.27, near = valley < deep ? (valley < 0.4 * deep ? -0.62 : -0.4) : crease ? -0.26 : 0;
  const cloth = drape + near + 0.06 * (w.own - 0.5), tone = Math.max(0.07, base + (w.fold > 0.5 ? cloth : flat) + stroke);
  return inked(x, y, tone);
}
/** The grey a tone of the carved stone is laid in. */
function inked(x: number, y: number, tone: number): Crag {
  const cool = noise2(x / 9, y / 26, 726), fleck = noise2(x / 3, y / 8, 727);
  if (tone < 0.4 && cool > 0.42) return { stone: 'slate', tone: tone * 1.3 };
  return { stone: tone < 0.5 && cool < 0.26 && fleck > 0.4 ? 'violet' : 'crag', tone };
}
export function tryRelief(x: number, y: number, dip: number): number {
  const c = columnAt(x, y, dip), w = worked(x, y, c), t = c.a / (c.a + c.b), fold = 0.19 * (1 - (2 * t - 1) ** 2) - 0.1;
  const rough = (TRY === 'A' ? 0.12 * reliefA(x, y, dip) : 0.2 * reliefB(x, y)) + 0.07;
  return w.done < 0 ? rough * clamp01(0.4 + w.edge / 5) : w.fold > 0.5 ? fold : 0.12 * (w.own - 0.5) - 0.02;
}
