import { clamp01 } from '../paint/ease.ts';
import { fbm, hash2, noise2 } from '../paint/noise.ts';
import { add, Build, dot, mul, norm, seen, Stage, viewFrom, type V3 } from '../paint/stage.ts';
import { runeDepth } from './hutRunes.ts';
import { of, SHARED } from './hutScene.ts';
import { buildHut, DEG, FLOOR, MADE, polar } from './hutTimber.ts';

/**
 * What the pictures of the hut's inside share (`hutInside.ts` from the door, `hutFloor.ts` from above): the sun that comes
 * in, the crooked timber and the engraved stone floor.
 */

/** The sun of a clear noon stands in the south, at the viewer's right, and shines in between two posts, so their shades lie either side of the runes' middle. */
export const SUN = norm([-0.24, 0.6, -0.8]);

const R = SHARED.run, F = SHARED.fine;
const ROCK = F.crag, WOODS = [R.ink, ...F.wood], MOSS = [...F.bush.slice(1, 5), ...F.far];
const banded = (t: number, bands: number): number => Math.round(t * bands) / bands;

/** Nothing in here is straight: the posts bow outward like a barrel's staves, each twisted its own way, and the rails ride up and down; only the post nearest the door leans in. */
export function crooked(p: V3): V3 {
  const up = (p[1] - FLOOR) / 2.6, h = clamp01(up), r = Math.hypot(p[0], p[2]), deg = Math.atan2(p[2], p[0]) / DEG, bow = Math.sin(h * Math.PI), near = clamp01(1.4 - Math.abs(deg + 90) / 26);
  const q = polar(deg + 11 * bow * (noise2(deg / 38 + 20, 1, 168) - 0.5) + 5 * Math.sin(h * 5 + deg) * h * (1 - h), r + (0.2 - 0.32 * near ** 2 * (3 - 2 * near)) * bow, 0);
  return [q[0], p[1] + 0.34 * (noise2(deg / 19 + 40, 2, 169) - 0.5) * clamp01(h * 4) * clamp01((0.7 - h) * 4), q[2]];
}
export const bent = (b: Build): Build => { b.tris.forEach((t, i) => { if (t.made === MADE.pole || t.made === MADE.rope) b.tris[i] = { ...t, a: { ...t.a, p: crooked(t.a.p) }, b: { ...t.b, p: crooked(t.b.p) }, c: { ...t.c, p: crooked(t.c.p) } }; }); return b; };

/**
 * Tells what the sun does not reach. Only the posts and the roof throw a shade: the rails' and the straw's rags would lie
 * over the rings as blots. The roof hangs here where it really does, so one side of the floor lies under it.
 */
export function shadeIn(): (p: V3, n: V3) => boolean {
  const roof = new Build(), shade = new Stage(720, 720, viewFrom(mul(SUN, 40), [0, FLOOR, 0], 3600, 360, 360));
  buildHut(roof, () => 0.42);
  shade.lay(bent(roof).tris.filter((t) => t.made !== MADE.pole || t.part <= 7), (made, u, v) => made === MADE.thatch && v > 1.08 + 0.16 * noise2(u / 5, 3, 166));
  return (p, n) => {
    if (dot(n, SUN) <= 0) return true;
    const s = seen(shade.view, add(p, mul(n, 0.03))), x = Math.floor(s[0]), y = Math.floor(s[1]);
    return x >= 0 && y >= 0 && x < 720 && y < 720 && shade.far[y * 720 + x]! < s[2] - 0.06;
  };
}

/** A face the pick left on the floor: which one, how near its edge, and where in it a place lies (metres from its middle). */
export function face(x: number, z: number, size: number): { id: number; edge: number; dx: number; dz: number } {
  const u = (x + 0.16 * (noise2(x * 2.3 + 9, z * 2.3, 191) - 0.5)) / size + 60, v = (z + 0.16 * (noise2(x * 2.3, z * 2.3 + 9, 192) - 0.5)) / (size * 0.8) + 60;
  let best = 9, next = 9, id = 0, dx = 0, dz = 0;
  for (let j = Math.floor(v) - 1; j <= Math.floor(v) + 1; j++) for (let i = Math.floor(u) - 1; i <= Math.floor(u) + 1; i++) {
    const a = u - i - 0.5 - 0.9 * (hash2(i, j, 193) - 0.5), b = v - j - 0.5 - 0.9 * (hash2(i, j, 194) - 0.5), d = Math.abs(a) * 0.6 + Math.abs(b) * 0.6 + 0.4 * Math.hypot(a, b);
    if (d < best) { next = best; best = d; id = i * 157 + j; dx = a * size; dz = b * size * 0.8; } else if (d < next) next = d;
  }
  return { id, edge: next - best, dx, dz };
}

/** How the pick's blows lie on a face: rows of short gouges, all one way within the face, each a dark cut with a pale burr. */
export function blows(f: ReturnType<typeof face>): number {
  const a = hash2(f.id, 1, 195) * Math.PI, across = (f.dx * Math.cos(a) + f.dz * Math.sin(a)) / 0.052 + 30, along = (f.dz * Math.cos(a) - f.dx * Math.sin(a)) / 0.11 + 30;
  const row = Math.floor(across + 0.35 * noise2(along, f.id % 50, 196)), at = across + 0.35 * noise2(along, f.id % 50, 196) - row;
  if (hash2(row, Math.floor(along + 0.5 * hash2(row, f.id % 97, 197)), 198) > 0.62 || hash2(f.id, 2, 195) < 0.22) return 0;
  return at < 0.34 ? -1 : at < 0.62 ? 0.7 : 0;
}

/** How high the living rock still stands round a foot of the timber at a turn (metres): it was let into a rough hole, not set on a table. */
export function collar(p: V3): number {
  const deg = Math.atan2(p[2], p[0]) / DEG, post = Math.min(...POSTS.map((q) => Math.abs(((deg - q + 540) % 360) - 180)));
  const lump = noise2(deg / 5.5 + 70, 3, 199), chip = noise2(deg / 1.3 + 90, 7, 200);
  return (post < 8 ? 0.07 : 0) + 0.23 * Math.max(0, lump - 0.36) + 0.05 * (chip - 0.4);
}
const POSTS = [204, 237, 270, 331, 392, 455, 520] as const;
/** Whether the rail's sill lies on the rock at a turn; elsewhere the floor is open to the edge. */
const railed = (deg: number): boolean => { const a = (deg + 360) % 360; return (a > 203 && a < 297) || a > 330 || a < 161; };

/**
 * The stone floor, hacked out of the boulder and never smoothed: faces that lie a little this way and that, an edge
 * standing up here and there, rows of pick marks, pits, cracks; still one stone, never flags with joints between them.
 * The cuts are chipped and uneven, now deep, now nearly lost, with a pale burr on the side away from the light. Where
 * timber is let in lie its dark hole, broken stone, dirt and moss.
 */
export function floorPainter(shown: ReadonlySet<number>): (p: V3, dark: boolean, dx: V3, dy: V3) => number {
  const depth = runeDepth(shown), away: readonly [number, number] = [-SUN[0], -SUN[2]], n = Math.hypot(...away), flat = SUN[1];
  return (p, dark, dx, dy) => {
    const [x, , z] = p, r = Math.hypot(x, z), deg = Math.atan2(z, x) / DEG, small = Math.min(1, 0.034 / Math.hypot(dy[0], dy[2]));
    // how much of the pixel is cut: asked at nine places in it, so a far sign stays whole
    let cut = 0, lip = 0;
    const deep = r < 1.6 ? 0.004 + 0.012 * noise2(x * 6, z * 6, 147) + 0.012 * noise2(x * 24, z * 24, 201) : 0;
    if (deep) for (const a of [-0.33, 0, 0.33]) for (const c of [-0.33, 0, 0.33]) {
      const qx = x + dx[0] * a + dy[0] * c, qz = z + dx[2] * a + dy[2] * c;
      if (depth(qx, qz) < deep) cut++;
      if (depth(qx - (away[0] / n) * 0.032, qz - (away[1] / n) * 0.032) < deep) lip++;
    }
    // one stone: its faces only turn a little out of each other's plane, and most run together with no line between them
    const f = face(x, z, 0.52), sub = face(x + 7, z + 3, 0.2), lie = (k: number): number => 0.42 * (hash2(f.id, k, 195) - 0.5) + 0.26 * (hash2(sub.id, k, 195) - 0.5), tilt = norm([lie(3), 1, lie(4)]);
    const swell = fbm(x * 1.1 + 3, z * 1.1, 2, 208) - 0.5;
    let c = dark ? 0.25 + 0.2 * (dot(tilt, SUN) - flat) + 0.2 * swell : 0.74 + 0.8 * (dot(tilt, SUN) - flat) + 0.24 * swell;
    c += (dark ? 0.06 : 0.12) * small * blows(f);
    // here and there one face stands a finger's breadth over the next: a broken dark foot, its edge pale in the sun
    const stands = noise2(x * 2.6 + 11, z * 2.6, 209);
    if (stands > 0.56 && f.edge < 0.05) c -= (dark ? 0.14 : 0.4) * small;
    else if (stands > 0.56 && f.edge < 0.12) c += dark ? 0.07 : 0.16;
    c = pitted(c, x, z, dark, small);
    c -= 0.2 * clamp01((r - 2.35) / 0.35);
    if (cut >= 4) return of(ROCK, dark ? 0.03 : 0.13);
    if (cut >= 2) c -= dark ? 0.12 : 0.32;
    else if (lip >= 4) c += dark ? 0.12 : 0.18;
    return joint(x, z, r, deg, dark, c) ?? of(ROCK, clamp01(banded(c, 10)));
  };
}

/** Flakes, pits and cracks over a tone of the floor; `small` fades the fine ones where a pixel holds more than one. */
function pitted(tone: number, x: number, z: number, dark: boolean, small: number): number {
  const pit = noise2(x * 17, z * 17, 210), c = tone + (pit > 0.87 ? (dark ? -0.08 : -0.24) : pit < 0.1 ? (dark ? 0.05 : 0.1) : 0) * small;
  const crack = Math.abs(noise2(x * 0.8 + 7, z * 0.8 + 0.3 * noise2(x * 4, z * 4, 150), 151) - 0.5), gape = 0.013 * noise2(x * 5, z * 5, 202) - 0.002;
  if (crack < gape) return dark ? 0.04 : 0.12;
  return crack < gape + 0.007 && gape > 0 ? c + (dark ? 0.05 : 0.14) : c;
}

/**
 * Moss on the floor, after the 1991 game's cliff (mi2-bg-1-058): it starts in the cracks and low places (`c` is the rock's own
 * tone there) as single dabs and a dirty film, and closes to small cushions, each dark under and pale on the side of the
 * sun; never a patch with an outline. `grows` is over 0 where it is at home.
 */
function moss(x: number, z: number, grows: number, dark: boolean, c: number): number | undefined {
  const low = 0.16 * clamp01((dark ? 0.24 : 0.62) - c) / 0.3, tuft = noise2(x * 19, z * 19, 205), g = grows + low + 0.2 * (tuft - 0.5) + 0.12 * (noise2(x * 44, z * 44, 219) - 0.5);
  if (g < -0.05) return undefined;
  if (g < 0) return of(ROCK, clamp01(c - (dark ? 0.08 : 0.2)));
  const side = tuft - noise2((x + 0.022 * SUN[0]) * 19, (z + 0.022 * SUN[2]) * 19, 205), t = 0.4 + 0.9 * (tuft - 0.5) - 1.5 * side + 0.8 * Math.min(0.2, g) - (g < 0.03 ? 0.25 : 0);
  return dark ? of(F.bush, clamp01(0.05 + 0.32 * t)) : of(MOSS, clamp01(0.05 + 0.62 * t));
}

/** What lies along the timber's feet: the dark of the hole, broken stone from the cutting, dirt, moss that found the damp. */
function joint(x: number, z: number, r: number, deg: number, dark: boolean, c: number): number | undefined {
  const near = railed(deg) ? Math.abs(r - 2.1) : 9, foot = Math.min(near - 0.075, ...POSTS.map((q) => Math.hypot(x - 2.1 * Math.cos(q * DEG), z - 2.1 * Math.sin(q * DEG)) - 0.17));
  const rag = noise2(x * 9, z * 9, 203), damp = fbm(x * 3, z * 3, 3, 157);
  if (foot < 0.1 * rag - 0.005) return of(ROCK, 0.03 + 0.08 * rag);
  const bit = face(x + 20, z + 11, 0.085);
  if (foot < 0.34 * hash2(bit.id, 1, 204) + 0.05 && hash2(bit.id, 2, 204) > 0.45) return of(ROCK, bit.edge < 0.16 ? 0.08 : clamp01((dark ? 0.24 : 0.62) + (dark ? 0.2 : 0.4) * (hash2(bit.id, 3, 204) - 0.4)));
  if (foot > 0.1 && foot < 0.46) { const g = moss(x, z, damp - 0.61, dark, c); if (g !== undefined) return g; }
  if (foot < 0.24 + 0.16 * rag) return of(ROCK, clamp01(c - (dark ? 0.1 : 0.26)));
  return r > 1.6 && foot > 0.12 ? moss(x, z, damp - 0.72, dark, c) : undefined;
}

/** Timber near its foot: a step darker in the last hand's breadth where it goes into the rock, all round alike; no blotches and no green, they read as mould. `c` is its colour as dry wood. */
export function sunk(c: number, p: V3): number {
  const deg = Math.atan2(p[2], p[0]) / DEG, k = WOODS.indexOf(c);
  if (k < 0 || p[1] - FLOOR > 0.05 + 0.03 * noise2(deg / 3 + 60, 2, 211)) return c;
  return WOODS[Math.max(1, Math.round(k * 0.7))]!;
}

/** The rock where it still stands up round the timber's foot, `v` from its own foot (0) to its broken top (1). */
export function collarTone(p: V3, v: number, dark: boolean): number {
  const deg = Math.atan2(p[2], p[0]) / DEG, side = hash2(Math.floor(deg / 2.2 + 0.7 * noise2(deg, p[1] * 9, 206)), Math.floor(p[1] * 14), 207);
  return of(ROCK, v > 0.72 ? (dark ? 0.34 : 0.88) + 0.1 * (side - 0.5) : (dark ? 0.08 : 0.26) + (dark ? 0.2 : 0.42) * side * (0.5 + v));
}

/**
 * A round timber after the 1991 game's rooms: near black on one side, a hot edge on the other, long strokes with the grain
 * between them; `lit` tells the side (-1 to 1, the light at 1). `near` is the dark thing by the viewer, with a cold edge.
 */
export function timber(u: number, v: number, lit: number, dark: boolean, part: number, near: boolean): number {
  const strand = noise2(u * 1.5, v * 11 + part * 5, 92) - 0.5, side = 0.5 + 0.5 * lit + 0.2 * strand;
  if (near) return side > 0.9 ? of(F.sea, 0.12 + 0.1 * strand) : of(WOODS, side > 0.62 ? 0.16 : side > 0.4 ? 0.1 : 0.05);
  if (u < 0) return of(WOODS, dark ? 0.4 : 0.9);
  let c = dark ? (side < 0.34 ? 0.05 : side < 0.6 ? 0.14 : side < 0.84 ? 0.27 : 0.52) : side < 0.3 ? 0.12 : side < 0.52 ? 0.36 : side < 0.8 ? 0.64 : 0.9;
  if (strand > 0.27) c += 0.13;
  else if (strand < -0.3) c -= 0.14;
  if (noise2(u * 1.1 + part * 3, v * 16, 158) > 0.84) c -= 0.12; // a long split along the grain, never a round spot
  return of(WOODS, clamp01(banded(c + 0.06 * (hash2(part, 1, 91) - 0.5), 14)));
}
