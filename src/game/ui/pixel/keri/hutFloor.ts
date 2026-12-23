import type { Bitmap } from '../bitmap.ts';
import { grain } from '../paint/grain.ts';
import { fbm, noise2 } from '../paint/noise.ts';
import { Build, dot, rayOf, Stage, type V3, type View } from '../paint/stage.ts';
import { bent, collar, collarTone, floorPainter, rotten, shadeIn, timber } from './hutRoom.ts';
import { of, SHARED } from './hutScene.ts';
import { buildHut, DEG, FLOOR, MADE } from './hutTimber.ts';

/**
 * The hut's engraved floor seen straight from above (`docs/keri/scene-docks.md`, "The hut's own scenes"), for the puzzle:
 * all its rings whole, the rail and the posts round them, the sea far below. Up in the picture is where somebody in the
 * door looks, so every sign lies as it does in the view from the door (`hutInside.ts`).
 */

export const FLOOR_W = 640, FLOOR_H = 360;
/** The viewer hangs under the roof; `SCALE` is the floor's pixels per metre, so the outer ring fits with stone round it. */
const HIGH = 7, SCALE = 108, WAY = 12.1 * DEG;
const F = SHARED.fine, R = SHARED.run, ROCK = F.crag, WOODS = [R.ink, ...F.wood];
const above: View = { eye: [0, FLOOR + HIGH, 0], ahead: [0, -1, 0], up: [Math.cos(WAY), 0, Math.sin(WAY)], right: [Math.sin(WAY), 0, -Math.cos(WAY)], k: HIGH * SCALE, cx: FLOOR_W / 2, cy: FLOOR_H / 2 };

/** The sea far below: dark, with long slow swells and pale rags where they break at the boulder. */
function deep(x: number, y: number, r: number): number {
  const swell = noise2(x / 40 + y / 50, y / 7, 181) + 0.35 * fbm(x / 12, y / 4, 2, 182) - 0.67, lap = r - 2.86 - 0.16 * noise2(x / 14, y / 14, 183);
  if (Math.abs(lap) < 0.02 && noise2(x / 9, y / 9, 184) > 0.35) return of(F.sea, 0.8);
  return of(F.sea, (lap < 0 ? 0.36 : 0.2) + 0.14 * Math.round(swell * 3) / 3);
}

/** Paints the floor from above; the hour only changes the colours. `shown` are the signs the player has brought out: at first none, only the rings. */
export function paintHutFloor(shown: ReadonlySet<number> = new Set()): Bitmap {
  const w = FLOOR_W, h = FLOOR_H, stage = new Stage(w, h, above), out = new Uint8Array(w * h), b = new Build();
  buildHut(b);
  // the roof and what hangs under it are behind the viewer
  stage.lay(bent(b).tris.filter((t) => t.made === MADE.pole && Math.max(t.a.p[1], t.b.p[1], t.c.p[1]) < FLOOR + 1.9));
  const floor = floorPainter(shown), shaded = shadeIn(), step = 1 / SCALE;
  const dx: V3 = [above.right[0] * step, 0, above.right[2] * step], dy: V3 = [-above.up[0] * step, 0, -above.up[2] * step];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, d = rayOf(above, x, y), p: V3 = [d[0] * HIGH, FLOOR, d[2] * HIGH], r = Math.hypot(p[0], p[2]), deg = Math.atan2(p[2], p[0]) / DEG;
    if (stage.made[i]) {
      const at: V3 = [stage.at[i * 3]!, stage.at[i * 3 + 1]!, stage.at[i * 3 + 2]!], n: V3 = [stage.n[i * 3]!, stage.n[i * 3 + 1]!, stage.n[i * 3 + 2]!], u = stage.uv[i * 2]!;
      const stands = at[1] < FLOOR + 0.5 ? (at[1] - FLOOR) / Math.max(0.001, collar(at)) : 9;
      if (stands < 1) { out[i] = collarTone(at, stands, shaded(at, n)); continue; }
      out[i] = rotten(timber(u, stage.uv[i * 2 + 1]!, Math.max(-1, Math.min(1, 1.1 * dot(n, above.right) + 0.3 * n[1])), shaded(at, n), stage.part[i]!, false), at);
      continue;
    }
    const rim = 2.62 + 0.16 * (noise2(deg / 14 + 30, 2, 163) - 0.5) + 0.05 * (noise2(deg / 2.5 + 90, 5, 164) - 0.5);
    out[i] = r < rim ? floor(p, shaded(p, [0, 1, 0]), dx, dy) : r < rim + 0.13 ? of(ROCK, r < rim + 0.03 ? 0.02 : 0.14 + 0.12 * noise2(deg / 2, r * 9, 185)) : deep(x, y, r);
  }
  // a dark line round the timber, but for its sunny side
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x;
    if (stage.made[i] && (!stage.made[i - 1] || !stage.made[i + w] || !stage.made[i - w])) out[i] = WOODS[1]!;
  }
  grain(out, w, [ROCK, WOODS], { seed: 9, strength: 0.05 });
  return { width: w, height: h, pixels: out };
}
