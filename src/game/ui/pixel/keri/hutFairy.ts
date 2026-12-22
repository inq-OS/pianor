import { clamp01 } from '../paint/ease.ts';
import { fbm, noise2 } from '../paint/noise.ts';
import { bowlFlameAt, FLAME_GRID, type FirePan } from './bowlFlame.ts';
import { of, SHARED } from './hutScene.ts';

/**
 * The stone fairy of the docks hut (`docs/keri/scene-docks.md`): carved out of the boulder's own rock at the top of its
 * right shoulder, she leaps out over the wooden path with a small firepan hanging from her hands on three chains, so
 * whoever comes along the path walks under the fire. Her robe's hem is still rough rock; wind and rain have worn and
 * chipped her. Drawn as a carver works, limb by limb, each round thing in a few flat planes (art-direction rule 12).
 */

const F = SHARED.fine, R = SHARED.run;
type Put = (x: number, y: number, colour: number) => void;
/** A point of a limb: its column, its row and the limb's half width there, in fine pixels. */
type Bone = readonly [number, number, number];

/** The pan's rim: its middle, its row and its half width. The hands it hangs from. */
export const PAN = { x: 601, y: 168, half: 13 } as const;
const HANDS = [[597, 112], [604, 106]] as const;
/** The heart of the fire: what lights the scene at dusk and night. */
export const FIRE = { x: PAN.x, y: PAN.y - 11 } as const;

/** The light by day: from the upper right, a little toward the viewer. */
const DAY = [0.6, -0.62, 0.5] as const;

interface Carving { part: Uint8Array; tone: Float32Array; nx: Float32Array; ny: Float32Array; blades: Set<number>; w: number; h: number; x0: number; y0: number; parts: number }

/** One limb along its bones, smooth from one to the next; `lift` makes a whole part lighter or darker, `flat` presses it (a feather, a fold). */
function limb(c: Carving, bones: readonly Bone[], lift = 0, flat = 1): void {
  const part = ++c.parts, at = (t: number): [number, number, number] => {
    const n = bones.length - 1, i = Math.min(n - 1, Math.floor(t * n)), f = t * n - i, q = (k: number): Bone => bones[Math.max(0, Math.min(n, k))]!;
    const [a, b, d, e] = [q(i - 1), q(i), q(i + 1), q(i + 2)];
    const s = (k: 0 | 1): number => 0.5 * (2 * b[k] + (d[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * d[k] - e[k]) * f * f + (3 * b[k] - a[k] - 3 * d[k] + e[k]) * f * f * f);
    return [s(0), s(1), b[2] + (d[2] - b[2]) * f];
  };
  const near = new Float32Array(c.w * c.h).fill(9);
  for (let t = 0; t <= 1; t += 0.004) {
    const [x, y, r] = at(t);
    for (let py = Math.floor(y - r); py <= y + r + 1; py++) for (let px = Math.floor(x - r); px <= x + r + 1; px++) {
      const i = (py - c.y0) * c.w + px - c.x0, dx = (px + 0.5 - x) / r, dy = (py + 0.5 - y) / r, d = Math.hypot(dx, dy);
      if (px < c.x0 || py < c.y0 || px >= c.x0 + c.w || py >= c.y0 + c.h || d > 1 || d >= near[i]!) continue;
      near[i] = d; c.part[i] = part; c.nx[i] = dx * flat; c.ny[i] = dy * flat;
      c.tone[i] = lift;
    }
  }
}

/** A stone feather from its root to its tip: a flat blade with a groove down its middle, bent a little by the wind; a broken one has lost its tip. */
function feather(c: Carving, [x0, y0]: readonly [number, number], [x1, y1]: readonly [number, number], wide: number, lift: number, broken = false): void {
  const at = (t: number, r: number): Bone => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + 3 * Math.sin(Math.PI * t), r];
  c.blades.add(c.parts + 1);
  limb(c, broken ? [at(0, wide * 0.6), at(0.3, wide * 0.95), at(0.55, wide), at(0.7, wide * 0.9)] : [at(0, wide * 0.6), at(0.35, wide * 0.95), at(0.72, wide), at(0.92, wide * 0.62), at(1.03, wide * 0.16)], lift);
}

function carve(): Carving {
  const w = 160, h = 160, c: Carving = { part: new Uint8Array(w * h), tone: new Float32Array(w * h), nx: new Float32Array(w * h), ny: new Float32Array(w * h), blades: new Set(), w, h, x0: 478, y0: 52, parts: 0 };
  // the far wing, then the far arm and the leg she leaps with
  for (const [x, y, k] of [[521, 72, 0.42], [524, 61, 0.62], [531, 53, 0.82]] as const) feather(c, [556 - 20 * k, 106 - 44 * k], [x, y], 4.2, -0.24);
  limb(c, [[557, 108, 3.4], [553, 86, 3.6], [545, 66, 2.8], [537, 54, 1]], -0.14);
  limb(c, [[563, 110, 3.6], [580, 106, 3.2], [593, 101, 2.3], [600, 102, 2.2]], -0.14);
  limb(c, [[600, 101, 2.6], [604, 103, 2.7], [604, 106, 1.8]], -0.1);
  limb(c, [[549, 139, 7], [562, 147, 6.6], [573, 155, 5]], -0.04);
  limb(c, [[573, 155, 4.6], [566, 166, 4], [557, 177, 2.8]], -0.04);
  limb(c, [[557, 177, 2.6], [553, 181, 2.4], [547, 183, 1]], -0.04);
  // the robe: folds that sweep back from the waist and splay into the rough rock they were cut from
  const folds: readonly (readonly Bone[])[] = [
    [[548, 130, 5], [530, 140, 5], [512, 144, 4], [497, 141, 2.6], [489, 144, 0.9]],
    [[548, 134, 5.5], [530, 150, 6], [512, 160, 5], [499, 163, 2.8], [492, 168, 1]],
    [[553, 134, 6], [541, 152, 6.5], [525, 171, 6.2], [509, 188, 6], [505, 214, 7]],
    [[550, 134, 6], [533, 154, 6.6], [513, 173, 7], [496, 190, 8], [488, 212, 9]],
    [[552, 133, 6], [538, 153, 4.6], [520, 173, 4.6], [503, 190, 5.4], [497, 216, 7]],
  ];
  folds.forEach((bones, i) => limb(c, bones, [-0.1, -0.02, -0.12, 0, 0.05][i]));
  // her body, bent like a bow, the sash at her waist, her neck
  limb(c, [[551, 134, 6.4], [552, 126, 5.6], [557, 117, 7.6], [562, 111, 6.6]], 0.04);
  limb(c, [[545, 128, 2], [552, 131, 2], [559, 131, 1.6]], 0.12);
  limb(c, [[556, 108, 5], [560, 101, 5], [563, 96, 4.4]], -0.16);
  limb(c, [[562, 108, 4.4], [566, 101, 4], [568, 97, 3.6]], -0.04);
  // her hair, three locks that stream up and back from under her head (`HEAD`)
  limb(c, [[566, 94, 5], [556, 93, 3.8], [548, 97, 2.6], [541, 95, 0.8]], -0.14);
  limb(c, [[566, 89, 5], [556, 86, 4], [547, 88, 2.8], [538, 83, 0.8]], -0.02);
  limb(c, [[569, 84, 4.4], [561, 80, 3.4], [553, 81, 2.2], [545, 76, 0.7]], 0.08);
  // the near wing: long broad feathers under its bone, the lowest first, then a row of short ones over their roots
  const spread: readonly Bone[] = [[531, 131, 0.06], [519, 128, 0.17], [507, 121, 0.29], [498, 111, 0.41], [492, 100, 0.53], [489, 88, 0.65], [491, 77, 0.77], [498, 68, 0.88]];
  const root = (k: number): [number, number] => [554 - 10 * k - 34 * k * k, 112 - 52 * k + 6 * k * k];
  for (const [i, [x, y, k]] of spread.entries()) feather(c, root(k), [x, y], 4.6, [-0.08, 0.04][i % 2]!, i === 2 || i === 6);
  for (const [x, y, k] of spread) { const [rx, ry] = root(k + 0.04); feather(c, [rx, ry], [rx + (x - rx) * 0.46, ry + (y - ry) * 0.46 + 1], 3.6, 0.1); }
  limb(c, [[554, 113, 3.6], [546, 95, 3.8], [530, 77, 3], [512, 67, 2], [502, 65, 0.8]], 0.08);
  // the near arm, over the wing's root
  limb(c, [[560, 112, 4], [577, 116, 3.4], [589, 111, 2.7], [595, 108, 2.4]], 0.08);
  limb(c, [[595, 107, 2.7], [599, 109, 2.8], [598, 112, 1.9]], 0.12);
  return c;
}

/** The planes a carver leaves: four flat tones by how the stone is turned, a ragged border between them. */
function plane(c: Carving, i: number, x: number, y: number): number {
  const across = Math.hypot(c.nx[i]!, c.ny[i]!) || 1, rough = 0.16 * (noise2(x / 3, y / 3, 211) - 0.5);
  // a feather is a flat blade: a groove down its middle, one half to the light and one from it
  if (c.blades.has(c.part[i]!)) return across < 0.16 ? 0.24 : (c.ny[i]! * DAY[1] + c.nx[i]! * DAY[0] > 0 ? 0.76 : 0.48) + c.tone[i]! * 0.8 + rough;
  // a limb has a face toward the viewer and one to each side, with a hard ridge between them
  const k = (across < 0.46 ? 0.2 : 0.86) / across, nx = c.nx[i]! * k, ny = c.ny[i]! * k, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
  const l = nx * DAY[0] + ny * DAY[1] + nz * DAY[2] + c.tone[i]! + rough;
  return l > 0.74 ? 0.9 : l > 0.42 ? 0.72 : l > 0.08 ? 0.52 : l > -0.3 ? 0.32 : 0.18;
}

/** How warm the fire makes a place on her at dusk and night, 0 to 3. */
function heat(c: Carving, i: number, x: number, y: number): number {
  const dx = FIRE.x - x, dy = FIRE.y - y, d = Math.hypot(dx, dy), nz = Math.sqrt(Math.max(0, 1 - c.nx[i]! ** 2 - c.ny[i]! ** 2));
  const a = ((c.nx[i]! * dx + c.ny[i]! * dy) / d + 0.35 * nz) * clamp01(1.12 - d / 118);
  return a > 0.56 ? 3 : a > 0.36 ? 2 : a > 0.16 ? 1 : 0;
}

/** `rock` tells where the boulder is: there her robe has no line round it and its ridges run out ragged into the stone. */
export function paintFairy(put: Put, burns: boolean, rock: (x: number, y: number) => boolean): void {
  const c = carve();
  for (let y = c.y0; y < c.y0 + c.h; y++) for (let x = c.x0; x < c.x0 + c.w; x++) {
    const i = (y - c.y0) * c.w + x - c.x0, own = c.part[i]!;
    if (!own) continue;
    const joined = y > 180 && rock(x, y);
    if (y > 188 && (!joined || y > 194 + 20 * noise2(x / 3.4, 2, 216))) continue;
    const beside = [i - 1, i + 1, i - c.w, i + c.w].map((j) => c.part[j] ?? 0);
    // an ink line round her, and a dark cut where one limb lies over another
    if (beside.includes(0) && !joined) { put(x, y, R.crag[0]!); continue; }
    if (beside.some((p) => p > own)) { put(x, y, R.crag[1]!); continue; }
    let t = plane(c, i, x, y);
    // weather: worn pits, a crack or two, lichen where the rain sits
    if (noise2(x / 1.7, y / 1.7, 212) > 0.84) t -= 0.14;
    if (Math.abs(noise2(x / 9 + 5, y / 9, 213) - 0.5) < 0.014 && fbm(x / 22, y / 22, 2, 214) > 0.5) t = 0.14;
    const warm = burns ? heat(c, i, x, y) : 0;
    if (warm) put(x, y, of(F.ember, [0, 0.16, 0.36, 0.56][warm]! + (t > 0.6 ? 0.06 : t < 0.3 ? -0.1 : 0)));
    else if (c.ny[i]! < 0.2 && noise2(x / 13 + 3, y / 11, 215) > 0.71 && noise2(x / 1.8, y / 1.4, 217) > 0.46) put(x, y, of(F.far, 0.1 + 0.4 * t));
    else put(x, y, of(F.crag, clamp01(t)));
  }
  HEAD.rows.forEach((row, j) => [...row].forEach((ch, i) => {
    const t = HEAD.tones[ch];
    if (t === undefined) return;
    const lit = burns && t > 0.2 && i > 8 && j > 6;
    put(HEAD.x + i, HEAD.y + j, lit ? of(F.ember, 0.12 + 0.5 * t * (0.5 + j / 34)) : of(F.crag, t));
  }));
}

/** Her head from the side, too small for limbs: her eyes closed, her hair in strands; `#` the ink line, then dark to light. */
const HEAD: { x: number; y: number; tones: Readonly<Record<string, number>>; rows: readonly string[] } = {
  x: 560, y: 79,
  tones: { '#': 0, k: 0.26, d: 0.36, m: 0.52, s: 0.58, l: 0.72, S: 0.76, h: 0.9 },
  rows: [
    '......#######.......',
    '....##sSSSSSs##.....',
    '...#sSSSSssSSks#....',
    '..#sSSSssksSSskk#...',
    '.#sSSssksSSskkmll#..',
    '#sSssksSSsskmllhhl#.',
    '#SssksSSskmllhhhhl#.',
    'sSskssSSskmmlhhhhl#.',
    'sskssSSskkmkkkkhhl#.',
    'skssSSskmkmlldmkkh#.',
    'kssSSskmmmml###lhhl#',
    'ssSSskmmkmmllhhhhhl#',
    'sSSsk#dmmmmlhhhlhll#',
    'sSsk##dmmmmlhhhll##.',
    '#sk#.#ddmmmlhkkkl#..',
    '.##..#ddmmmllhmll#..',
    '.....#dddmmmllhll#..',
    '......#dddmmmmml#...',
    '.......###dmmm##....',
    '..........####......',
  ],
};

/** The firepan on its three chains, its fire as it stands at a moment (`bowlFlame.ts`), blown to the left. */
export function paintPan(put: Put, t = 600): void {
  const pan: FirePan = { cx: 34, rim: 50, half: PAN.half, depth: 5, lip: 2 };
  const { fire, pan: iron } = bowlFlameAt(t, pan, -1, 3), dx = PAN.x - pan.cx, dy = PAN.y - pan.rim;
  const link = (x0: number, y0: number, x1: number, y1: number, behind: boolean): void => {
    const n = Math.round(Math.hypot(x1 - x0, y1 - y0));
    for (let k = 0; k <= n; k++) {
      const u = k / n, x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u + 1.5 * Math.sin(Math.PI * u);
      // links: every other one turned edge on
      if (k % 4 < 2) { put(x, y, R.ink); put(x + 1, y, behind ? R.crag[1]! : R.crag[2]!); } else put(x, y, behind ? R.crag[1]! : R.ink);
    }
  };
  link(HANDS[1][0], HANDS[1][1] + 2, PAN.x + 2, PAN.y, true);
  fire.forEach((v, i) => { if (v) put(dx + (i % FLAME_GRID.w), dy + Math.floor(i / FLAME_GRID.w), R.ember[v - 1]!); });
  link(HANDS[0][0], HANDS[0][1] + 2, PAN.x - PAN.half + 1, PAN.y, false);
  link(HANDS[1][0], HANDS[1][1] + 2, PAN.x + PAN.half - 2, PAN.y, false);
  iron.forEach((v, i) => { if (v) put(dx + (i % FLAME_GRID.w), dy + Math.floor(i / FLAME_GRID.w), v > 4 ? R.rust[v - 3]! : R.crag[v - 1]!); });
}
