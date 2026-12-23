import { clamp01 } from '../paint/ease.ts';
import { fbm, hash2, noise2 } from '../paint/noise.ts';
import { add, Build, dot, mul, norm, seen, Stage, viewFrom, type V3 } from '../paint/stage.ts';
import { RINGS, runeDepth } from './hutRunes.ts';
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

/**
 * The stone floor: strokes that run round with the rings, as feet and centuries wore it, each band between two rings a
 * tone of its own; long cracks, moss toward its rim; the cuts dark, uneven, with a pale lip on the side away from the light.
 */
export function floorPainter(shown: ReadonlySet<number>): (p: V3, dark: boolean, dx: V3, dy: V3) => number {
  const depth = runeDepth(shown), away: readonly [number, number] = [-SUN[0], -SUN[2]], n = Math.hypot(...away);
  return (p, dark, dx, dy) => {
    const [x, , z] = p, r = Math.hypot(x, z), turn = Math.atan2(z, x) / DEG;
    // how much of the pixel is cut: asked at nine places in it, so a far sign stays whole
    let cut = 0, lip = 0;
    const deep = r < 1.6 ? 0.01 + 0.012 * noise2(x * 5, z * 5, 147) : 0;
    if (deep) for (const a of [-0.33, 0, 0.33]) for (const c of [-0.33, 0, 0.33]) {
      const qx = x + dx[0] * a + dy[0] * c, qz = z + dx[2] * a + dy[2] * c;
      if (depth(qx, qz) < deep) cut++;
      if (depth(qx - (away[0] / n) * 0.03, qz - (away[1] / n) * 0.03) < deep) lip++;
    }
    const band = RINGS.filter((q) => q < r).length;
    const stroke = (noise2(turn / 13 + band * 7, r * 15, 148) - 0.5) * clamp01(r * 3), blot = fbm(x * 1.3 + 4, z * 1.3, 2, 149) - 0.5;
    let c = (dark ? 0.27 : 0.82) + (dark ? 0.17 : 0.22) * stroke + (dark ? 0.16 : 0.24) * blot;
    if (r < 1.49) c += (dark ? 0.04 : 0.06) * (band % 4 < 2 ? 1 : -1);
    c -= 0.16 * clamp01((r - 2.35) / 0.35);
    const crack = Math.abs(noise2(x * 0.8 + 7, z * 0.8 + 0.3 * noise2(x * 4, z * 4, 150), 151) - 0.5);
    if (crack < 0.008) c -= dark ? 0.16 : 0.4;
    else if (crack < 0.016 && !dark) c += 0.1;
    if (cut >= 4) return of(ROCK, dark ? 0.03 : 0.14);
    if (cut >= 2) c -= dark ? 0.12 : 0.34;
    else if (lip >= 4) c += dark ? 0.14 : 0.16;
    if (r > 1.6 && fbm(x * 3, z * 3, 3, 157) + 0.16 * clamp01((r - 1.7) / 0.8) > 0.75) return of(dark ? F.bush : MOSS, dark ? 0.3 : 0.35 + 0.5 * c);
    return of(ROCK, clamp01(banded(c, 9)));
  };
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
  if (noise2(u * 1.6 + part * 3, v * 3, 158) > 0.86) c -= 0.14; // a knot, a split
  return of(WOODS, clamp01(banded(c + 0.06 * (hash2(part, 1, 91) - 0.5), 14)));
}
