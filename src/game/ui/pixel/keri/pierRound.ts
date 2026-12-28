import { PIER_FINE, PIER_FOOT, PIER_PLATFORM_HORIZON, PIER_WALK } from '../../../../core/layout/pier.ts';
import type { Bitmap } from '../bitmap.ts';
import { clamp01 } from '../paint/ease.ts';
import { hash2, noise2 } from '../paint/noise.ts';
import { add, dot, mul, Stage, viewFrom, type Tri, type V3, type View } from '../paint/stage.ts';
import { grown, paintClouds, type SkyCloud } from './kit/clouds.ts';
import { CLOUDS as SHAPES } from './kit/cloudShapes.ts';
import type { RawStone } from './pierClose.ts';
import { cragInk } from './pierCrag.ts';
import { growth } from './pierGrowth.ts';
import { statueShape } from './pierHold.ts';
import { F, of } from './pierInks.ts';
import { moored } from './pierMoored.ts';
import { layRock, rockAt } from './pierRock.ts';
import { buildPier, MADE, openArch, rimAt, STATUE, SUN } from './pierShape.ts';
import { closed, dryOn, lapped, mirrored, outline, seaUnder, shadeOf, sunken, tone } from './pierStage.ts';
import { nearFloorTone, nearWallTone } from './pierStone.ts';
import { offStones } from './pierStones.ts';
import { castTone, layGear, slung, woodTone } from './pierGear.ts';
import { warmed } from './pierWarm.ts';
import { FALLEN, fallenTone, KERB, layWorn, wornTone } from './pierWorn.ts';
import { DEG } from './plazaBuild.ts';

/**
 * The walk round the lower platform: she stands in the middle, and the viewer goes round her from the stairs to where the
 * pier's wall comes down on the far side, turning as they go. On the harbour side the circle ends and the view
 * swings open to sheltered water with a free berth. Each stop is a picture of its own of the same place in metres; what is
 * painted on stone and water is told in metres too, so that it stays where it is from one picture to the next.
 */

/** How far off her and how high the viewer's eyes are, and the pixels a metre takes a metre off. Which turns there are is in `PIER_WALK` (`src/core/layout/pier.ts`). */
const WALK = { round: PIER_WALK.round, far: 11.5, high: 2.7, k: 538 } as const;
/** The screen, and the row of the horizon on it; the look up goes on over it for `START` rows. */
export const SCREEN = { ...PIER_FINE, horizon: PIER_PLATFORM_HORIZON - PIER_FOOT } as const;
/** How far down the look up the walk's pictures start, counted from under the open sky over it. */
const START = 770 - SCREEN.horizon;
type Put = (x: number, y: number, colour: number) => void;

/** What every picture of the walk is made of, built once. */
interface Place { tris: readonly Tri[]; shaded: (p: V3) => boolean }
let place: Place | undefined;
function built(): Place {
  if (place) return place;
  const b = buildPier(), rough = new Set<number>([MADE.hewn, MADE.hewnSide, MADE.bollard]);
  layRock(b);
  layWorn(b); layGear(b);
  // the rocks and the bollards are laid anew, rounder; the rest of the plain shapes stays, as the dark in the gaps
  const tris = b.tris.filter((t) => !rough.has(t.made));
  return (place = { tris, shaded: shadeOf([...tris, ...statueShape().tris], true) });
}
/** Where on the walk the viewer is: their turn round her, and how far they look away from her to the right, in degrees. */
interface Stop { turn: number; aside: number }
const stopAt = (at: number): Stop => (at <= WALK.round ? { turn: at, aside: 0 } : { turn: WALK.round, aside: at - WALK.round });
/** The way a stop looks, in degrees of the world. */
const wayOf = ({ turn, aside }: Stop): number => turn + 180 - aside;
function viewAt(stop: Stop, w: number, horizon: number): View {
  const eye: V3 = [STATUE[0] + WALK.far * Math.cos(stop.turn * DEG), WALK.high, STATUE[1] + WALK.far * Math.sin(stop.turn * DEG)], way = wayOf(stop) * DEG;
  return viewFrom(eye, [eye[0] + 10 * Math.cos(way), WALK.high - 0.0001, eye[2] + 10 * Math.sin(way)], WALK.k, w / 2, horizon);
}

// ---- the sea and the sky, which turn with the view

/** The clouds low over the sea, all the way round: the way each lies in, in degrees, how far its foot is over the horizon, and the cloud. */
const ROUND: readonly { way: number; over: number; shape: SkyCloud['shape'] }[] = [
  { way: -166, over: 8, shape: grown(SHAPES.pair, 1.3, 101) }, { way: -120, over: 14, shape: grown(SHAPES.lens, 1.5, 102) }, { way: -84, over: 8, shape: grown(SHAPES.stack, 1.1, 121) }, { way: -48, over: 20, shape: grown(SHAPES.streak, 1.2, 122) },
  { way: -14, over: 6, shape: grown(SHAPES.bank, 1, 123) }, { way: 22, over: 16, shape: grown(SHAPES.lens, 1.3, 124) }, { way: 58, over: 8, shape: grown(SHAPES.swell, 1.2, 125) }, { way: 96, over: 10, shape: grown(SHAPES.pair, 1.2, 126) }, { way: 138, over: 18, shape: grown(SHAPES.ribbon, 0.8, 127) },
];
/** How many columns the whole round of the horizon is. */
const CIRCLE = 2 * Math.PI * WALK.k;
let painted: readonly Bitmap[] | undefined;
function roundSky(pic: Uint8Array, way: number): void {
  const { w, h, horizon } = SCREEN, low = START + horizon, put: Put = (x, y, c) => { if (x >= 0 && y >= 0 && x < w && y < h) pic[y * w + x] = c; };
  const from = way * DEG * WALK.k;
  for (let y = 0; y <= horizon; y++) for (let x = 0; x < w; x++) {
    const row = (y + low - horizon) >> 1, along = (((x - from) % CIRCLE) + CIRCLE) % CIRCLE;
    put(x, y, of(F.sky, clamp01(0.03 + 0.93 * Math.max(0, (y + low - horizon) / low) ** 1.25 + 0.12 * (noise2(along / 120 + row * 0.13, row / 5, 76) - 0.5))));
  }
  // the same clouds in every picture of the walk: painted once
  painted ??= ROUND.map(({ shape }) => paintClouds([{ at: [0, 0], shape, far: 0.9 }], 1, F.cloud)[0]!.bitmap);
  for (const [n, { way: lies, over }] of ROUND.entries()) {
    const { width, height, pixels } = painted[n]!;
    let x0 = Math.round(from - lies * DEG * WALK.k + w / 2 - width / 2);
    while (x0 < -CIRCLE / 2) x0 += CIRCLE;
    while (x0 > CIRCLE / 2) x0 -= CIRCLE;
    for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) { const c = pixels[j * width + i]!; if (c) put(Math.round(x0) + i, horizon - over - height + j, c); }
  }
}
/** The sea: a dark band far out, then the open body; its strokes are swells that lie on the water in metres, the broader the further off. */
function water(put: Put, g: V3, y: number, x: number, view: View, horizon: number, way: number): void {
  const deep = y - horizon, far = Math.hypot(g[0] - view.eye[0], g[2] - view.eye[2]), along = (x - way * DEG * WALK.k) / 46, end = 38 + 9 * (noise2(along, 2, 831) - 0.5);
  const step = Math.floor(Math.log2(Math.max(1.6, far)) - 2 + 0.7 * (noise2(g[0] / 9, g[2] / 9, 832) - 0.5)), size = 0.34 * 2 ** step, stroke = noise2(g[0] / size + step * 31, g[2] / size, 833), broad = noise2(g[0] / (size * 4.5), g[2] / (size * 4.5) + step * 17, 834);
  const body = deep < 2 ? 0.12 : deep < end ? 0.1 : deep < end + 7 ? 0.24 : deep < end + 36 + 9 * (noise2(along * 1.5, 4, 835) - 0.5) ? 0.42 : 0.5;
  const dx = g[0] - STATUE[0], dz = g[2] - STATUE[1], a = Math.atan2(dz, dx), out = Math.min(Math.hypot(dx, dz) - rimAt(a), offStones(g[0], g[2])), curl = out * 0.7 + 1.6 * (noise2(g[0] / 3, g[2] / 3, 760) - 0.5), f = curl - Math.floor(curl);
  // in the lee of the pier the swell comes back only weakly
  const fine = 0.0045 * far, lee = a > 1.1 || a < -2.8, ring = out > 0.5 && out < (lee ? 2.4 : 9) && noise2(a * 6, Math.floor(curl), 836) > (lee ? 0.66 : 0.42) + 0.03 * out;
  const lift = stroke > 0.7 ? 0.1 : stroke < 0.28 ? -0.08 : 0, swell = deep > end ? (broad > 0.66 ? 0.07 : broad < 0.3 ? -0.07 : 0) : 0;
  // where the harbour is shallow, weed on the stones of the bottom darkens it, and the sun comes back off the ripples in short dashes
  const kelp = lee && out < 3.4 ? noise2(g[0] * 0.8, g[2] * 0.8, 838) + 0.3 * (noise2(g[0] * 3.4, g[2] * 3.4, 839) - 0.5) + 0.1 - 0.12 * out : 0, spark = far < 26 && noise2(x / 5, y * 1.3 + 40, 840) > 0.86 && noise2(g[0] * 0.5, g[2] * 0.5, 841) > 0.56;
  if (spark && deep > end) { put(x, y, of(F.sea, 0.8)); return; }
  if (kelp + 0.36 * (noise2(g[0] * 7, g[2] * 7, 842) - 0.5) > 0.56) { put(x, y, of(F.sea, kelp > 0.7 ? 0.22 : 0.32)); return; }
  put(x, y, of(F.sea, clamp01(ring && f < fine ? 0.86 : ring && f < 2.2 * fine ? body - 0.16 : body + (deep < 2 ? 0 : deep < end ? 0.7 * lift : lift) + swell)));
}

// ---- the stone

/** What of the plain shapes only shows between the worn stones that lie over it. */
const GAPS = new Set<number>([MADE.tread, MADE.riser, MADE.side, MADE.lip, MADE.parapet, MADE.coping, MADE.post]);
/** The colour of a place on the stone. */
function stone(stage: Stage, i: number, shaded: (p: V3) => boolean): number {
  const made = stage.made[i]!, [x, y, z] = [stage.at[i * 3]!, stage.at[i * 3 + 1]!, stage.at[i * 3 + 2]!], u = stage.uv[i * 2]!;
  if (made === MADE.rock) return cragInk(rockAt(u, y));
  const n: V3 = [stage.n[i * 3]!, stage.n[i * 3 + 1]!, stage.n[i * 3 + 2]!], dark = (): boolean => dot(n, SUN) <= 0.02 || shaded(add([x, y, z], mul(n, 0.14)));
  if (made === MADE.worn && u >= FALLEN) return fallenTone(u, [x, y, z], n, dark());
  if (made === MADE.worn) return wornTone(u, stage.uv[i * 2 + 1]!, [x, y, z], n, dark());
  if (made === MADE.cast) return castTone(u, stage.uv[i * 2 + 1]!, [x, y, z], n, dark());
  if (made === MADE.wood) return woodTone(u, stage.uv[i * 2 + 1]!, [x, y, z], n, dark());
  if (made === MADE.wall) return nearWallTone(u, stage.uv[i * 2 + 1]!, dot(n, SUN), dark(), stage.part[i]! % 2, stage.far[i]!);
  if (GAPS.has(made) || (made === MADE.floor && rimAt(u) - Math.hypot(x - STATUE[0], z - STATUE[1]) < KERB - 0.05)) return noise2(x * 5 + z * 4, y * 9 + z, 893) > 0.62 ? of(F.bush, 0.12) : of(F.crag, 0.05);
  if (made === MADE.floor) return nearFloorTone(u, Math.hypot(x - STATUE[0], z - STATUE[1]), rimAt(u), shaded([x, y + 0.14, z]), x, z);
  return tone(stage, i, shaded);
}
/** The rock as a picture has it, for her to be carved from. */
export const rawRock = (stage: Stage): RawStone => ({ at: (x, y) => { const i = y * stage.w + x; return stage.made[i] === MADE.rock ? rockAt(stage.uv[i * 2]!, stage.at[i * 3 + 1]!) : undefined; } });
/** The grain of the paint, a tone up or down here and there; it lies on the stone, not on the glass. */
function grained(pic: Uint8Array, stage: Stage, dry: (i: number) => boolean): void {
  const at = new Map([F.crag, F.iron, F.rust].flatMap((run) => run.map((c, k) => [c, { run, k }] as const)));
  for (let i = 0; i < pic.length; i++) {
    const own = dry(i) ? at.get(pic[i]!) : undefined;
    if (!own) continue;
    const [x, y, z] = [stage.at[i * 3]!, stage.at[i * 3 + 1]!, stage.at[i * 3 + 2]!], r = hash2(Math.floor((x + 0.61 * z) * 26), Math.floor((y * 1.4 + 0.8 * z - 0.55 * x) * 26), 837), step = r < 0.17 ? -1 : r > 0.83 ? 1 : 0;
    pic[i] = own.run[Math.max(0, Math.min(own.run.length - 1, own.k + step))]!;
  }
}
/** What grows in the joints is no flat patch: its edge is ragged, with dark gaps in it. */
function weeds(pic: Uint8Array, stage: Stage): void {
  const green = new Set(F.bush);
  for (let i = 0; i < pic.length; i++) if (green.has(pic[i]!)) {
    const [x, y, z] = [stage.at[i * 3]!, stage.at[i * 3 + 1]!, stage.at[i * 3 + 2]!], along = x - 0.8 * z, grown = noise2(along * 9, y * 15, 344) + 0.5 * noise2(along * 2.4, 7, 345);
    pic[i] = grown < 0.72 ? of(F.crag, 0.16) : of(F.bush, 0.08 + 0.3 * hash2(Math.floor(along * 40), Math.floor(y * 30), 346));
  }
}

/** Paints the ground, the sea and the rock from a place `at` on the walk into `pic`, where the sky must be already. */
export function paintGround(pic: Uint8Array, at: number, size: { w: number; h: number; horizon: number }): Stage {
  const stop = stopAt(at);
  return groundSeen(pic, viewAt(stop, size.w, size.horizon), wayOf(stop), size);
}
/** The same for any view of the place, which looks `way` (degrees of the world). */
export function groundSeen(pic: Uint8Array, view: View, way: number, { w, h, horizon }: { w: number; h: number; horizon: number }): Stage {
  const { tris, shaded } = built(), stage = new Stage(w, h, view), put: Put = (x, y, c) => { const px = Math.round(x), py = Math.round(y); if (px >= 0 && py >= 0 && px < w && py < h) pic[py * w + px] = c; };
  stage.lay(tris, openArch);
  closed(stage, horizon);
  const dry = dryOn(stage), sea = seaUnder(stage, horizon);
  for (let y = horizon; y < h; y++) for (let x = 0; x < w; x++) { const g = sea[y * w + x]; if (g) water(put, g, y, x, view, horizon, way); else if (y === horizon) put(x, y, of(F.sea, 0.12)); }
  mirrored(pic, tris, view, sea, shaded, { w, h, horizon });
  sunken(pic, stage);
  for (let i = 0; i < pic.length; i++) if (dry(i)) pic[i] = stone(stage, i, shaded);
  outline(stage, pic, dry);
  lapped(stage, pic, dry, sea, horizon);
  weeds(pic, stage);
  grained(pic, stage, dry);
  return stage;
}

/** What grows there, and what people have left lying or tied up. */
export function layLoose(put: Put, stage: Stage, horizon: number, visitor = false): void {
  growth(put, stage, built().shaded);
  slung(put, stage);
  moored(put, stage, horizon, visitor);
}

/** A turn of the walk, and over it the colours of what the fire lights while it burns, 0 where it does not reach. */
export interface PierTurn extends Bitmap { warm: Uint8Array }
/** One picture of the walk, a screen large: `at` in degrees, from `PIER_WALK.from` to `PIER_WALK.to`; `visitor`: whether a boat lies at the berth. */
export function paintPierRound(at: number, visitor = false): PierTurn {
  const { w, h, horizon } = SCREEN, pic = new Uint8Array(w * h), put: Put = (x, y, c) => { if (x >= 0 && y >= 0 && x < w && y < h) pic[Math.floor(y) * w + Math.floor(x)] = c; };
  roundSky(pic, wayOf(stopAt(at)));
  const stage = paintGround(pic, at, SCREEN);
  layLoose(put, stage, horizon, visitor);
  return { width: w, height: h, pixels: pic, warm: warmed(pic, stage, seaUnder(stage, horizon)) };
}
