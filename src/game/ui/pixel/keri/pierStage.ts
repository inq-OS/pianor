import { clamp01 } from '../paint/ease.ts';
import { hash2, noise2 } from '../paint/noise.ts';
import { add, dot, mul, rayOf, seen, Stage, viewFrom, type Tri, type V3, type View } from '../paint/stage.ts';
import { optionsOf, type KitBrush } from './kit/kit.ts';
import { rings, sea, type SeaGround, type SeaStand } from './kit/water.ts';
import { F, of, R } from './pierInks.ts';
import { MADE, openArch, rimAt, onDive, DIVE, STATUE, SUN, underPier } from './pierShape.ts';
import { bollardTone, copingTone, deckTone, floorTone, hewnTone, parapetTone, rimTone, riserTone, sideTone, treadTone, vaultTone, wallTone } from './pierStone.ts';

/**
 * How the pier's masonry and the sea round it are painted, whatever the viewpoint: the scene from the sea
 * (`pierPicture.ts`) and the look up at the statue from the platform (`pierBelow.ts`) both lay the shapes of
 * `pierShape.ts` on a stage of their own and paint them with this.
 */

/** Whether a place of the stage is over the water; what lies under it is not seen: there the sea shows. */
export const dryOn = (stage: Stage) => (i: number): boolean => stage.made[i]! > 0 && stage.at[i * 3 + 1]! >= 0;
/** Where in metres each pixel of the open sea lies. */
export function seaUnder(stage: Stage, horizon: number): (V3 | undefined)[] {
  const { w, h, view } = stage, dry = dryOn(stage), water = new Array<V3 | undefined>(w * h);
  for (let y = horizon + 1; y < h; y++) for (let x = 0; x < w; x++) if (!dry(y * w + x)) {
    const d = rayOf(view, x, y);
    water[y * w + x] = add(view.eye, mul(d, -view.eye[1] / d[1]));
  }
  return water;
}

/** What the sun does not reach, asked of the same shapes seen from the sun: once for the near part of the pier and once for the far one. */
export function shadeOf(tris: readonly Tri[]): (p: V3) => boolean {
  const maps = ([[[44, 1, -82], 5200], [[72, 1, -44], 5200]] as const).map(([middle, k]) => { const s = new Stage(1100, 1100, viewFrom(add(middle, mul(SUN, 300)), middle, k, 550, 550)); s.lay(tris, openArch); return s; });
  return (p) => {
    const s = maps[p[2] < -58 ? 0 : 1]!, q = seen(s.view, p), x = Math.floor(q[0]), y = Math.floor(q[1]);
    return x >= 0 && y >= 0 && x < 1100 && y < 1100 && s.far[y * 1100 + x]! < q[2] - 0.22;
  };
}

/** Closes the hair cracks where two shapes of stone meet: a pixel of sea between stone above and below it, or left and right of it, is stone. */
export function closed(stage: Stage, horizon: number): void {
  const { w: W, h } = stage;
  const stone = (i: number): boolean => stage.made[i]! >= MADE.deck && stage.made[i]! <= MADE.lip && stage.at[i * 3 + 1]! > 0.3, three = (a: Float32Array, i: number): V3 => [a[i * 3]!, a[i * 3 + 1]!, a[i * 3 + 2]!];
  for (let y = horizon + 40; y < h - 2; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x;
    if (stage.made[i] && stage.at[i * 3 + 1]! >= 0) continue;
    const from = stone(i + W) && (stone(i - W) || stone(i - 2 * W)) ? i + W : stone(i - 1) && stone(i + 1) ? i - 1 : -1;
    if (from >= 0) stage.set(i, stage.far[from]!, stage.made[from]!, stage.part[from]!, stage.uv[from * 2]!, stage.uv[from * 2 + 1]!, three(stage.n, from), three(stage.at, from));
  }
}

/** The picture the sea is painted in: its size, the row of its horizon, the column of the sun's glint, what stands in the water, and the colours of the trough behind a swell. */
export interface SeaFrame { w: number; h: number; horizon: number; glint: number; stands: readonly SeaStand[]; trough: readonly number[] }

export function paintSea(brush: KitBrush, pic: Uint8Array, water: readonly (V3 | undefined)[], { w, h, horizon, glint, stands, trough }: SeaFrame): void {
  const ground: SeaGround = {
    width: w, height: h, horizon, glint, stands,
    place(x, y) {
      const g = x >= 0 && x < w && y > horizon && y < h ? water[Math.floor(y) * w + Math.floor(x)] : undefined;
      return g ? { shore: 200, gx: g[0], gz: g[2] } : null;
    },
  };
  for (let y = horizon; y < h; y++) for (let x = 0; x < w; x++) if (water[y * w + x] || y === horizon) brush.put(x, y, of(F.sea, y < horizon + 2 ? 0.12 : 0.6));
  const o = optionsOf(sea, undefined, { band: 40, way: 1, mix: 0 });
  sea.paint({ ...brush, run: { ...brush.run, foam: of(F.sea, 0.8) } }, ground, o, 0);
  rings.paint(brush, ground, o, 0);
  nearSwell(brush, pic, water, { w, h, horizon, trough });
}

/** The nearer the sea, the longer and thicker its strokes; and round the platform the swell comes back in broken pale bands. */
function nearSwell(brush: KitBrush, pic: Uint8Array, water: readonly (V3 | undefined)[], { w, h, horizon, trough }: Pick<SeaFrame, 'w' | 'h' | 'horizon' | 'trough'>): void {
  for (let y = horizon + 89; y < h; y++) for (let x = 0; x < w; x++) {
    const g = water[y * w + x];
    if (!g) continue;
    const near = (y - horizon - 89) / 141, k = F.sea.indexOf(pic[y * w + x]!);
    if (k < 0) continue;
    const row = Math.floor(y / (1 + near * 1.4)), stroke = noise2(x / (7 + 13 * near) + hash2(row, 1, 758) * 40, row * 7.3, 759), lift = stroke > 0.72 ? 1 : stroke < 0.3 ? -1 : 0;
    const dx = g[0] - STATUE[0], dz = g[2] - STATUE[1], [down, off] = onDive(g[0], g[2]), out = Math.min(Math.hypot(dx, dz) - rimAt(Math.atan2(dz, dx)), Math.max(Math.abs(off) - DIVE.half, -DIVE.back - down, down - 7)), wave = noise2(Math.atan2(dz, dx) * 5, out / 3, 762);
    // the swell comes back from the platform in long curling lines, each pale with a dark one behind it
    const turn = out * 0.62 + 2.2 * (noise2(g[0] / 3.4, g[2] / 3.4, 760) - 0.5) + 0.7 * (noise2(g[0] / 1.2, g[2] / 1.2, 761) - 0.5), f = turn - Math.floor(turn), reach = out > 0.8 && out < 12 && wave > 0.2 + out * 0.038;
    if (reach && f < 0.17) brush.put(x, y, of(F.sea, 0.96 - out * 0.022));
    else if (reach && f < 0.36) brush.put(x, y, out < 1.4 ? of(trough, 0.5 + out * 0.2) : F.sea[Math.max(1, k - (out < 6 ? 2 : 1))]!);
    else if (lift) brush.put(x, y, F.sea[Math.max(1, Math.min(F.sea.length - 2, k + lift))]!);
  }
}

/** The dark of the pier on the water, mirrored and broken along the swell, and its shade: each a few steps down the sea's run. */
export function mirrored(pic: Uint8Array, tris: readonly Tri[], view: View, water: readonly (V3 | undefined)[], shaded: (p: V3) => boolean, { w: W, h: H, horizon }: { w: number; h: number; horizon: number }): void {
  const under = new Stage(W, H, view), down = (c: Tri['a']): Tri['a'] => ({ ...c, p: [c.p[0], -c.p[1], c.p[2]] }), place = new Map(F.sea.map((c, k) => [c, k]));
  under.lay(tris.map((t) => ({ ...t, a: down(t.a), b: down(t.b), c: down(t.c) })), openArch);
  for (let y = horizon + 40; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, g = water[i], k = place.get(pic[i]!);
    if (!g || k === undefined) continue;
    // the swell pushes the image aside row by row
    const wave = Math.round(7 * (noise2(x / 13, y / 1.5, 755) - 0.5)), j = y * W + Math.max(0, Math.min(W - 1, x + wave)), hit = under.made[j]! > 0 && under.at[j * 3 + 1]! < 0;
    const deep = hit ? -under.at[j * 3 + 1]! : 0, seenThere = hit && noise2(x / 9, y / 1.3, 756) > 0.2 + 0.12 * deep, dim = shaded([g[0] + 0.5 * (noise2(x / 9, y / 1.6, 757) - 0.5), 0.02, g[2]]);
    const steps = (seenThere ? 3 : 0) + (dim ? 2 : 0) + (underPier(g[0], g[2]) ? 4 : 0);
    if (steps) pic[i] = F.sea[Math.max(0, k - steps)]!;
  }
}

/** The stair that goes on under the water: pale treads and dark faces in the sea's own tones, deeper and dimmer until the sea has them. */
export function sunken(pic: Uint8Array, stage: Stage): void {
  const { w: W } = stage, last = F.sea.length - 1;
  for (let i = 0; i < pic.length; i++) {
    const made = stage.made[i]!, deep = -stage.at[i * 3 + 1]!, k = F.sea.indexOf(pic[i]!);
    if (made < MADE.hewn || deep <= 0 || k < 0) continue;
    const x = i % W, y = Math.floor(i / W), wave = noise2(x / 7, y / 1.4, 798) - 0.5, clear = clamp01(1.12 - deep / 2.4 + 0.3 * wave);
    const own = made === MADE.hewn ? 1 - 0.2 * deep : made === MADE.hewnRise ? 0.34 - 0.08 * deep : 0.2;
    pic[i] = F.sea[Math.round(clamp01((k / last) * (1 - clear) + (own + 0.2 * wave) * clear) * last)]!;
  }
}

export function tone(stage: Stage, i: number, shaded: (p: V3) => boolean): number {
  const made = stage.made[i]!, u = stage.uv[i * 2]!, v = stage.uv[i * 2 + 1]!;
  const n: V3 = [stage.n[i * 3]!, stage.n[i * 3 + 1]!, stage.n[i * 3 + 2]!], p: V3 = [stage.at[i * 3]!, stage.at[i * 3 + 1]!, stage.at[i * 3 + 2]!];
  const dark = dot(n, SUN) <= 0.02 || shaded(add(p, mul(n, 0.14)));
  if (made >= MADE.hewn) return hewnTone(made === MADE.hewn ? 'top' : made === MADE.hewnRise ? 'face' : 'side', u, v, p[1], dark);
  if (made === MADE.post) return of(F.crag, (dark ? 0.34 : n[1] > 0.5 ? 0.98 : 0.74) + 0.16 * (noise2((p[0] + p[2]) * 5, p[1] * 6, 774) - 0.5));
  return stoneTone(made, stage.part[i]!, u, v, n, p, dark);
}

function stoneTone(made: number, part: number, u: number, v: number, n: V3, p: V3, dark: boolean): number {
  const sun = dot(n, SUN);
  switch (made) {
    case MADE.deck: return deckTone(u, v, dark);
    case MADE.wall: return wallTone(u, v, sun, dark, part % 2);
    case MADE.vault: return vaultTone(u, v);
    case MADE.parapet: return parapetTone(u, v, dark);
    case MADE.coping: return copingTone(u, v, dark);
    case MADE.tread: return treadTone(u, v, dark);
    case MADE.riser: return riserTone(u, v, dark);
    case MADE.side: return sideTone(u, v, sun, dark);
    case MADE.floor: return floorTone(u, Math.hypot(p[0] - STATUE[0], p[2] - STATUE[1]), rimAt(u), dark);
    case MADE.lip: return rimTone(u, v, sun, dark);
    default: return bollardTone(u, v, sun);
  }
}

/** A dark line where one thing stands before another, in the nearer thing's own darkest tone, open here and there toward the sun. The flat stones take none. */
export function outline(stage: Stage, pic: Uint8Array, dry: (i: number) => boolean): void {
  const bare = new Set<number>([MADE.hewn, MADE.hewnRise, MADE.hewnSide, MADE.vault, MADE.tread, MADE.riser, MADE.deck, MADE.floor]);
  const line = (i: number): number | undefined => { const made = stage.made[i]!; return bare.has(made) ? undefined : (made === MADE.bollard ? F.iron : F.crag)[0]; };
  const { w, h } = stage;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, made = stage.made[i]!, ink = dry(i) ? line(i) : undefined;
    if (ink === undefined) continue;
    for (const j of [i - 1, i + 1, i - w, i + w]) if (stage.part[j] !== stage.part[i] && stage.far[j]! >= stage.far[i]! - 0.02 && !(made === MADE.lip && stage.made[j] === MADE.floor) && (stage.far[j]! > stage.far[i]! + 0.3 || stage.made[j] !== made) && !((j === i - w || j === i - 1) && hash2(x >> 2, y >> 2, 95) < 0.5)) { pic[i] = ink; break; }
  }
}

/** Where a wall stands on the ledge: a dark joint and its shade on the ledge, so that the two do not run into one. */
export function footing(stage: Stage, pic: Uint8Array): void {
  const { w } = stage, stands = (i: number): boolean => stage.made[i] === MADE.wall || stage.made[i] === MADE.side;
  for (let i = 3 * w; i < pic.length; i++) if (stage.made[i] === MADE.hewn && stage.at[i * 3 + 1]! > 0.2) { const up = [1, 2, 3].find((k) => stands(i - k * w) || stands(i + k)); if (up) pic[i] = of(F.crag, [0.1, 0.3, 0.42][up - 1]!); }
}

/** The pale broken line where the water laps at the stone. */
export function lapped(stage: Stage, pic: Uint8Array, dry: (i: number) => boolean, water: readonly (V3 | undefined)[], horizon: number): void {
  const { w: W, h: H } = stage;
  for (let y = horizon + 40; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x;
    if (dry(i) || !dry(i - W) || stage.at[(i - W) * 3 + 1]! > 0.3) continue;
    // in the dark under the arches it is only a little lighter than the water
    if (stage.made[i - W] === MADE.vault || underPier(water[i]![0], water[i]![2])) { pic[i] = of(F.sea, 0); if (noise2(x / 3, y, 134) > 0.4) pic[i - W] = of(noise2(x / 4, 2, 135) > 0.5 ? F.bush : F.crag, 0.24); if (!dry(i + W) && noise2(x / 5, y, 136) > 0.35) pic[i + W] = of(F.sea, 0.06); continue; }
    if (noise2(x / 6, y / 3, 132) > 0.34) pic[i] = of(F.sea, hash2(x >> 2, y, 133) > 0.4 ? 0.94 : 0.74);
  }
}

/** A gull on the wind, each wing `size` pixels long. */
export function gull(put: (x: number, y: number, c: number) => void, x: number, y: number, size: number): void {
  for (const g of [-1, 1]) for (let k = 0; k <= size; k++) { const up = Math.round(size * 0.42 * Math.sin((k / size) * 2.6)); put(x + g * k, y - up, k > size * 0.75 ? of(F.crag, 0.3) : R.cloud[0]!); if (k < size * 0.6) put(x + g * k, y - up + 1, of(F.cloud, 0.4)); }
}
