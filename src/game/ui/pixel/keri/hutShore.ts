import { BOULDER, DOCKS, LAMP, docksFan, docksProject } from '../../../../core/layout/docks.ts';
import { clamp01 } from '../paint/ease.ts';
import { lchOf } from '../paint/lab.ts';
import { hash2, noise2 } from '../paint/noise.ts';
import { add, Build, dot, mul, norm, seen, Stage, viewFrom, type V3 } from '../paint/stage.ts';
import { paintFairyFar } from './hutFairyFar.ts';
import { inRock, landing, thatch } from './hutPicture.ts';
import { hutPalette, hutRuns } from './hutScene.ts';
import { face, timber } from './hutRoom.ts';
import { buildHut, MADE, torn } from './hutTimber.ts';
import { drawStone, type Mark } from './stoneDrawing.ts';

/**
 * The docks hut as the docks picture shows it from the shore (`docksPicture.ts`): the very shapes of the hut's own scenes,
 * the round hut on its boulder, the hollow under it at the right with the walk's end in it, the stone fairy at the left,
 * seen from behind the stair, which is hidden by the rock. Told pixel by pixel in the docks' own colours.
 */

const EYE: V3 = [-BOULDER.x, DOCKS.overSea, -BOULDER.z];
/** What stands in the water there, for its rings and reflections: the landing's legs, metres from the boulder's middle. */
export const hutFeet = (): V3[] => { const feet: V3[] = []; landing(new Build(), feet); return feet; };

/** The docks lens fans out what stands up (`docksFan`): moves a point of the hut so that a plain lens shows it where the docks' does (`way` 1), or back (-1). */
function fanned(p: V3, way: 1 | -1): V3 {
  const z = p[2] - EYE[2], f = docksFan(DOCKS.horizon - (DOCKS.lens * (p[1] - EYE[1])) / z);
  return [EYE[0] + (p[0] - EYE[0]) * (way > 0 ? f : 1 / f), p[1], p[2]];
}

/** The hut's runs told in the docks' (each dark to light): the nearest lightness of the day. */
function inDocks(runs: Readonly<Record<'stone' | 'straw' | 'wood' | 'moss', readonly number[]>>, palette: readonly number[]): ReadonlyMap<number, number> {
  const own = hutRuns(), hut = hutPalette('day'), out = new Map<number, number>();
  const pairs = [[own.crag!, runs.stone], [own.thatch!, runs.straw], [own.wood!, runs.wood]] as const;
  for (const [from, to] of pairs) for (const c of from) {
    const l = lchOf(hut[c]!).l;
    out.set(c, to.reduce((best, k) => (Math.abs(lchOf(palette[k]!).l - l) < Math.abs(lchOf(palette[best]!).l - l) ? k : best), to[0]!));
  }
  return out;
}

/**
 * The boulder from here: a few faces as large as a door, the ones that turn to the light pale and the ones that turn away
 * dark, a beaten rim under the hut, the foot dark with wet. At this size its small slabs would read as a built wall.
 */
function boulder(p: V3, n: V3, dark: boolean, sun: V3, runs: Parameters<typeof inDocks>[0]): Mark {
  const [x, y, z] = p, turn = Math.atan2(z, x), f = face(turn * 2.6 + 20, y * 1.05 + 0.5 * turn + 9, 1.3), h = (k: number): number => hash2(f.id, k, 270) - 0.5;
  const own = norm(add(n, [1.5 * h(1), 1.1 * h(2), 0.6 * h(3)])), hollow = dark && Math.hypot(x, z) < 2.6 && y < 2.9;
  let light = hollow ? 0.06 : dark ? 0.17 + 0.2 * h(4) : 0.12 + 0.68 * clamp01(dot(own, sun)) + 0.14 * h(4);
  if (n[1] > 0.6) light = Math.max(light, dark ? 0.36 : 0.86);
  if (y < 0.4 + 0.2 * noise2(turn * 9, 1, 273)) light = Math.min(light, 0.12);
  return { light, face: f.id, way: 'along', run: runs.stone };
}

export type HutPart = 'far' | 'rock' | 'hut' | 'fairy';
/** Tells every pixel of the hut, the rock and the fairy: which part it belongs to, its place and its colour. `side` is where the light comes from (-1 left, 1 right). */
export function paintHutShore(put: (part: HutPart, x: number, y: number, colour: number) => void, w: number, h: number, runs: Parameters<typeof inDocks>[0], day: readonly number[], side: number): void {
  const colour = inDocks(runs, day), ink = runs.wood[0]!, of = (c: number): number => colour.get(c) ?? ink;
  const sun = norm([0.75 * side, 0.7, -0.5]);
  const view = viewFrom(EYE, add(EYE, [0, 0, 1]), DOCKS.lens, w / 2, DOCKS.horizon), stage = new Stage(w, h, view), b = new Build();
  buildHut(b);
  landing(b, []);
  const plain = b.tris.slice();
  b.tris.forEach((t, i) => { b.tris[i] = { ...t, a: { ...t.a, p: fanned(t.a.p, 1) }, b: { ...t.b, p: fanned(t.b.p, 1) }, c: { ...t.c, p: fanned(t.c.p, 1) } }; });
  stage.lay(b.tris, torn);
  const solid = (x: number, y: number, z: number): boolean => { if (y > 3.7 || y < -0.5) return false; const p = fanned([x, y, z], -1); return inRock(p[0], p[1], p[2]); };
  stage.carve(solid, { x: 250, y: 100, w: 200, h: 90 }, 25, 36, MADE.rock, 60000, 0.12, 0.09);
  const shade = new Stage(420, 420, viewFrom(mul(sun, 40), [0, 3, 0], 1300, 210, 210));
  shade.lay(plain, torn);
  const shaded = (p: V3, n: V3): boolean => {
    if (dot(n, sun) < 0) return true;
    const q = add(p, mul(n, 0.08)), s = seen(shade.view, q), x = Math.floor(s[0]), y = Math.floor(s[1]);
    if (x >= 0 && y >= 0 && x < 420 && y < 420 && shade.far[y * 420 + x]! < s[2] - 0.15) return true;
    for (let t = 0.2; t < 3; t += 0.2) if (inRock(q[0] + sun[0] * t, q[1] + sun[1] * t, q[2] + sun[2] * t)) return true;
    return false;
  };
  const marks = new Array<Mark | undefined>(w * h).fill(undefined);
  for (let i = 0; i < w * h; i++) {
    const made = stage.made[i]!;
    if (!made || stage.at[i * 3 + 1]! < 0) continue;
    const p = fanned([stage.at[i * 3]!, stage.at[i * 3 + 1]!, stage.at[i * 3 + 2]!], -1), n: V3 = [stage.n[i * 3]!, stage.n[i * 3 + 1]!, stage.n[i * 3 + 2]!], u = stage.uv[i * 2]!, v = stage.uv[i * 2 + 1]!, dark = shaded(p, n);
    if (made === MADE.rock) { marks[i] = boulder(p, n, dark, sun, runs); continue; }
    const c = made === MADE.thatch || made === MADE.under ? thatch(made, u, v, n, dark, sun)
      : timber(u, v, Math.max(-1, Math.min(1, n[0] * side + 0.5 * n[1] - 0.3 * n[2])), dark, stage.part[i]!, false);
    put(p[1] < 1.1 ? 'rock' : 'hut', i % w, Math.floor(i / w), of(c));
  }
  drawStone(marks, w, { ink: runs.stone, tones: (runs.stone.length - 1) / 2, from: { x: 0, y: 0 }, size: 0.55 }, (i, c) => put('rock', i % w, Math.floor(i / w), c));
  const pan = docksProject(LAMP.x, LAMP.y, LAMP.z), tone = (run: readonly number[], t: number): number => run[Math.max(0, Math.min(run.length - 1, Math.round(t * (run.length - 1))))]!;
  paintFairyFar((x, y, light, stuff) => put('fairy', Math.round(pan.x) + x, Math.round(pan.y) + y, tone(stuff === 'moss' ? runs.moss : runs.stone, stuff === 'iron' ? 0.5 * light : light)));
}
