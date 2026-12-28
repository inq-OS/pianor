import { clamp01 } from '../paint/ease.ts';
import { hash2, noise2 } from '../paint/noise.ts';
import type { Crag } from './pierCrag.ts';

/** Trials of the boulder's carved base, A is the one picked, B is still seen with CRAG=B in the environment and goes. Coordinates as in `cragAt`: about a pixel of the walk's pictures. */
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
type Light = (x: number, y: number) => number;

/** Which interval of an uneven row a place lies in: its number, how far in from both ends. */
function row(u: number, step: number, seed: number, jitter: number): { k: number; a: number; b: number } {
  const at = (k: number): number => (k + jitter * (hash2(k, seed, 601) - 0.5)) * step;
  let k = Math.floor(u / step) - 1;
  while (at(k + 1) <= u) k++;
  return { k, a: u - at(k), b: at(k + 1) - u };
}

// ---------- the folds: great ones that come down from her robe, and small ones that part from them further down
/** Where her robe's deep folds go on, as turns round her in degrees. */
const GREAT = [-196, -158, -118, -80, -42, -3, 36, 73, 108, 143, 176, 214, 250] as const, DEGREE = (4.3 * 46.8 * Math.PI) / 180, HEAD = 6.5, METRE = 46.8;
interface Fold { x: number; id: number }
/** The deep lines at a height (metres), from left to right, on the rock's paper; a small one lies on its great one until it parts from it. */
function foldsAt(high: number): Fold[] {
  const all: Fold[] = [];
  GREAT.forEach((turn, k) => {
    const x = (turn + 40) * DEGREE;
    all.push({ x, id: 3 * k });
    for (const n of [1, 2]) {
      const next = GREAT[k + 1];
      if (next === undefined) continue;
      const begins = (n === 1 ? 3.7 : 2.9) - 0.9 * hash2(k, n, 730), t = clamp01((begins - high) / 1.7), way = (n === 1 ? 0.42 : 0.72) + 0.14 * (hash2(k, n, 731) - 0.5), from = n === 1 ? 0 : 1;
      if (t > 0.02) all.push({ x: x + (next - turn) * DEGREE * (from + (way - from) * t * (2 - t)), id: 3 * k + n });
    }
  });
  return all.sort((p, q) => p.x - q.x);
}
const FOLDS = Array.from({ length: 141 }, (_, k) => foldsAt(k * 0.05));
/** Between which two folds a place lies, and how far in from both, in the paper's pixels. */
function between(x: number, y: number): { k: number; next: number; a: number; b: number } {
  const all = FOLDS[Math.max(0, Math.min(140, Math.round((HEAD - y / METRE) * 20)))]!;
  let k = 0;
  while (k < all.length - 2 && all[k + 1]!.x <= x) k++;
  return { k: all[k]!.id, next: all[k + 1]!.id, a: x - all[k]!.x, b: all[k + 1]!.x - x };
}

// ---------- A: columns between long soft joints, filled with sagging slabs
interface SlabA { col: number; next: number; slab: number; a: number; b: number; top: number; foot: number; joint: number; u: number; v: number; t: number }
function liesA(x: number, y: number, dip: number): SlabA {
  const u = x + 12 * (noise2(x / 80, y / 60, 610) - 0.5) + 3 * (noise2(x / 9, y / 9, 611) - 0.5);
  const { k: col, a, b } = row(u + 0.14 * y + 2000, 74, 1, 1.2), next = col + 1, t = a / (a + b), wide = a + b;
  const low = 0.25 + 0.5 * hash2(col, 8, 612), sag = (0.02 + 0.15 * hash2(col, 3, 612)) * wide * (t < low ? t / low : (1 - t) / (1 - low)), tilt = 0.32 * (hash2(col, 4, 613) - 0.62) * (a - wide / 2);
  const v = y + 0.8 * dip - sag + tilt + 3 * (noise2(x / 9, y / 9, 614) - 0.5) + 37 * hash2(col, 5, 615) + 900;
  const { k: slab, a: top, b: foot } = row(v, 34, col + 40, 1.35);
  // a joint gapes and closes again on its way down; now and then it is only a hair
  const own = a < b ? col : next, gape = noise2(own * 9.7, y / 44, 616);
  return { col, next, slab, a, b, top, foot, joint: 0.8 + 5.5 * clamp01((gape - 0.36) / 0.6), u, v, t };
}
export function paintA(x: number, y: number, dip: number, light: Light): Crag {
  const p = liesA(x, y, dip), { col, slab, a, b, top, foot, joint, u, v } = p, side = Math.min(a, b), own = hash2(slab, col, 620), high = top + foot;
  const seen = 0.7 * light(x + (b - a) / 2, y + (foot - top) / 2) + 0.3 * light(x, y), sunny = clamp01((seen - 0.38) / 0.14);
  const fleck = noise2(u / 7, v / 1.5, 621), dab = noise2(u / 15 + own * 9, v / 4, 622);
  // the joint: soft violet-brown, dark only in its heart
  const w = joint * (0.6 + 0.6 * noise2(u / 5, v / 7, 623));
  if (side < w) return side < 0.24 * w - 0.3 && joint > 4 ? { stone: 'crag', tone: 0.05 } : { stone: noise2(u / 9, v / 13, 624) > 0.4 ? 'slate' : 'crag', tone: lerp(0.08, 0.2, sunny) + 0.12 * (fleck - 0.5) + 0.1 * (side / w) };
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
  if (band > 0.74 && dab + fleck > 0.8 && (under || foot < 9 + 9 * dab)) return { stone: 'rust', tone: 0.14 + 0.62 * tone + 0.12 * (dab - 0.5) };
  if (sunny > 0.5 && !under && band < 0.36 && dab > 0.5) return hash2(slab, col, 632) > 0.5 ? { stone: 'ochre', tone: tone * 0.95 } : { stone: 'lichen', tone: tone * 0.8 };
  const cold = noise2(u / 20 + 3, v / 8, 633) + 0.3 * (own - 0.5);
  if (cold > 0.84) return { stone: 'violet', tone };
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
const finish = (y: number): number => clamp01((HIGH - y / PX - 0.6) / 2.7);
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
export const TRY = process.env['CRAG'] ?? 'A';
interface Column { col: number; next: number; a: number; b: number; u: number; v: number }
function columnAt(x: number, y: number): Column {
  if (TRY === 'A') { const u = x + 12 * (noise2(x / 80, y / 60, 610) - 0.5) + 3 * (noise2(x / 9, y / 9, 611) - 0.5), { k: col, next, a, b } = between(u, y); return { col, next, a, b, u, v: y + 900 }; }
  const p = liesB(x, y); return { col: p.rib, next: p.rib + 1, a: p.a, b: p.b, u: p.u, v: y + 900 };
}
/** The marks of the tool on carved stone, as lighter or darker: hardly to be seen near her (`fine` 1), long hard gouges where the stone was only blocked out (near 0). They lie side by side in patches, each patch its own way. */
export function tooth(x: number, y: number, fine: number): number {
  const patch = cutAt(x + 0.3 * y, y, 44, 30), rough = 1 - clamp01(fine), apart = lerp(3.4, 6.4, rough), lean = lerp(0.85, 0.15, rough) + 0.8 * patch.own, s = (y * Math.cos(lean) - x * Math.sin(lean)) / apart, line = s - Math.floor(s), at = (x * Math.cos(lean) + y * Math.sin(lean)) / lerp(9, 17, rough) + 5 * hash2(Math.floor(s), 3, 712);
  // each stroke is laid on and lifted off: it runs out at its end; here and there one is missing
  if (hash2(Math.floor(s), Math.floor(at), 713) < lerp(0.62, 0.22, rough) || at - Math.floor(at) > 0.86) return 0;
  return line < 0.36 ? -lerp(0.05, 0.25, rough ** 1.3) : line < 0.68 ? lerp(0.03, 0.13, rough ** 1.3) : 0;
}
/** The rock at her feet goes down in broken ledges: how far a place lies over the foot of its own ledge (0 to 1), and how high that foot is, in metres. */
export function ledgeAt(x: number, y: number): { over: number; foot: number; high: number } {
  const { k } = row(x + 0.2 * y + 7 * (noise2(x / 9, y / 9, 750) - 0.5) + 3000, 58, 11, 1.2), high = 0.44 + 0.3 * hash2(k, 1, 751), at = (HIGH - y / PX + 0.7 * hash2(k, 2, 752) + 0.05 * (noise2(x / 5, 2, 753) - 0.5)) / high, n = Math.floor(at);
  return { over: at - n, foot: n * high - 0.7 * hash2(k, 2, 752), high };
}
interface Worked { done: number; fold: number; own: number; edge: number; fall: number; g: number }
/** Whether the chisel took a place at all (`done` over 0), how far its folds are brought out there, and the cut it lies in. */
function worked(x: number, y: number, c: Column): Worked {
  const g = finish(y), cut = cutAt(x + 3 * (noise2(x / 7, y / 7, 720) - 0.5), y + 5 * (noise2(x / 6, y / 6, 721) - 0.5), 40, 32), reach = 0.5 * (hash2(c.col, 1, 722) - 0.5);
  return { ...cut, g, done: g + 0.26 * (cut.own - 0.5) + 0.8 * reach - 0.27, fold: clamp01((HIGH - y / PX + 0.5 * (cut.own - 0.5) + 1.2 * reach - 1.9) / 0.7) };
}
/** How a ledge takes the light: its worn top is pale, a dark line lies in the corner behind it. */
function stepped(x: number, y: number): number {
  const { over } = ledgeAt(x, y);
  return over > 0.8 ? 0.2 : over > 0.7 ? 0.06 : over < 0.06 ? -0.34 : over < 0.2 ? -0.1 : 0;
}
/**
 * AX-3 provisional: the holds on her gown by which the climb goes from the head of the stairs over to her braid, as turns round her in degrees and
 * heights in metres. Each is a round socket bored into the stone, a peg's width, with a worn rim; what is pushed into them is not told yet.
 */
const HOLDS: readonly (readonly [number, number])[] = [[-122, 2.95], [-100, 2.8], [-82, 3.05], [-68, 3.5], [-55, 4.0], [-43, 4.5]];
/** How a hold shows at a place, if one is there. */
function holdAt(x: number, y: number): number | undefined {
  for (const [turn, high] of HOLDS) {
    // the paper is told at the boulder's old width: up here she is slimmer, less so near the foot
    const d = Math.hypot((x - (turn + 40) * DEGREE) * (0.42 + 0.14 * Math.max(0, 3.6 - high)), y - (HIGH - high) * PX) / PX, up = y < (HIGH - high) * PX;
    if (d < (up ? 0.13 : 0.155)) return d < 0.095 ? (up ? 0.02 : 0.16) : d < 0.112 ? 0.1 : up ? 0.44 : 0.8;
  }
  return undefined;
}
export function tryAt(x: number, y: number, dip: number, light: Light, side: number): Crag {
  const c = columnAt(x, y), w = worked(x, y, c), { g } = w, hold = holdAt(x, y);
  if (hold !== undefined) return { stone: 'crag', tone: hold };
  if (w.done < 0) { const q = TRY === 'A' ? paintA(x, y, dip, light) : paintB(x, y, dip, light, side); return w.edge < 1.4 && w.done > -0.12 ? { stone: q.stone, tone: w.fall < 0 ? 0.1 : q.tone + 0.14 } : q; }
  const wide = c.a + c.b, seen = 0.6 * light(x + (c.b - c.a) / 2, y) + 0.4 * light(x, y), sunny = clamp01((seen - 0.36) / 0.16), t = (side > 0 ? c.b : c.a) / wide;
  const wash = noise2(x / 24, y / 40, 713), base = lerp(0.38, 0.72, sunny) + (wash > 0.62 ? 0.05 : wash < 0.36 ? -0.05 : 0);
  const stroke = tooth(x, y, g);
  // what is only blocked out: big flat cuts in hard light, a pale upper edge, a dark lower one
  const flat = (w.own < 0.3 ? -0.2 : w.own < 0.62 ? -0.05 : 0.1) + (w.edge < 1.5 ? (w.fall < 0 ? 0.14 : -0.2) : 0);
  // the folds: a lit flank, the back, a flank from the sun, a deep valley; a small crease runs down some backs
  const bent = t + 0.09 * (noise2(c.u / 14, c.v / 40, 710) - 0.5), valley = Math.min(c.a, c.b), line = c.a < c.b ? c.col : c.next, own = hash2(line, 2, 723), deep = ((line % 3 ? 0.9 : 2.2) + 2 * own) * (0.45 + 0.65 * noise2(own * 90, c.v / 50, 711)) * clamp01(wide / 16), k = hash2(c.col, 3, 724);
  const crease = k > 0.45 && Math.abs(bent - 0.38 - 0.2 * k) * wide < 0.8 + 0.7 * g && noise2(c.v / 46, c.col, 725) > 0.4;
  const drape = bent < 0.22 + 0.1 * k ? 0.17 : bent < 0.62 ? 0.04 : bent < 0.84 ? -0.12 : -0.22, near = valley < deep ? (valley < 0.4 * deep ? -0.6 : -0.36) : crease ? -0.26 : 0;
  // the beds of the rock run on through what was carved from it: long cracks, each with a pale lip, and a chip here and there on them
  const bed = row(y + 0.8 * dip + 9 * (noise2(x / 50, 3, 740) - 0.5) + 3 * (noise2(x / 8, 5, 741) - 0.5) + 900, 47, 9, 1.1), runs = noise2(x / 60, bed.k * 3.1, 742) > 0.42 + 0.3 * g, chip = runs && bed.a < 9 * noise2(x / 6, bed.k, 743) - 3.4;
  if (runs && bed.a < 1.1) return { stone: 'crag', tone: 0.1 };
  const flaw = chip ? -0.22 : runs && bed.a < 2.4 ? 0.14 : 0;
  const cloth = drape + near + 0.06 * (w.own - 0.5), tone = Math.max(0.07, base + lerp(flat + stepped(x, y), cloth, w.fold ** 0.8) + stroke + flaw);
  return inked(x, y, tone, g);
}
/** The grey a tone of the carved stone is laid in. */
function inked(x: number, y: number, tone: number, g: number): Crag {
  const cool = noise2(x / 9, y / 26, 726), fleck = noise2(x / 3, y / 8, 727);
  // near her it is the one grey she is carved from
  if (g > 0.62 + 0.36 * noise2(x / 14, y / 20, 728)) return { stone: 'crag', tone };
  if (tone < 0.46 && cool > 0.3) return { stone: 'slate', tone: tone * 1.3 };
  return { stone: tone < 0.5 && cool < 0.2 && fleck > 0.5 ? 'violet' : 'crag', tone };
}
export function tryRelief(x: number, y: number, dip: number): number {
  const c = columnAt(x, y), w = worked(x, y, c), t = c.a / (c.a + c.b), fold = 0.19 * (1 - (2 * t - 1) ** 2) - 0.1;
  const rough = (TRY === 'A' ? 0.12 * reliefA(x, y, dip) : 0.2 * reliefB(x, y)) + 0.07;
  return w.done < 0 ? rough * clamp01(0.4 + w.edge / 5) : lerp(0.12 * (w.own - 0.5) - 0.02, fold, w.fold);
}
