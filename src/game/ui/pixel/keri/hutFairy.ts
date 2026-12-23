import { clamp01 } from '../paint/ease.ts';
import { fbm, noise2 } from '../paint/noise.ts';
import { bowlFlameAt, FLAME_GRID, type FirePan } from './bowlFlame.ts';
import { roll } from './curlCloud.ts';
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

/** How many rows the rock's shoulder lies lower in this view than where she was drawn. */
const DOWN = 7;
/** The pan's rim: its middle, its row and its half width. The hands it hangs from. */
export const PAN = { x: 601, y: 168 + DOWN, half: 13 } as const;
const HANDS = [[597, 112 + DOWN], [604, 106 + DOWN]] as const;
/** The heart of the fire: what lights the scene at dusk and night. */
export const FIRE = { x: PAN.x, y: PAN.y - 11 } as const;

/** The light by day: from the upper right, a little toward the viewer. */
const DAY = [0.6, -0.62, 0.5] as const;

interface Carving { part: Uint8Array; tone: Float32Array; nx: Float32Array; ny: Float32Array; seam: Uint8Array; hair: Set<number>; w: number; h: number; x0: number; y0: number; parts: number }

/** The middle line and the half width of a limb at `t` (0 its first bone, 1 its last), smooth from one bone to the next. */
function along(bones: readonly Bone[], t: number): readonly [number, number, number] {
  const n = bones.length - 1, i = Math.min(n - 1, Math.floor(t * n)), f = t * n - i, q = (k: number): Bone => bones[Math.max(0, Math.min(n, k))]!;
  const [a, b, d, e] = [q(i - 1), q(i), q(i + 1), q(i + 2)];
  const s = (k: 0 | 1): number => 0.5 * (2 * b[k] + (d[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * d[k] - e[k]) * f * f + (3 * b[k] - a[k] - 3 * d[k] + e[k]) * f * f * f);
  return [s(0), s(1), b[2] + (d[2] - b[2]) * f];
}

/** One limb along its bones, smooth from one to the next; `lift` makes a whole part lighter or darker. */
function limb(c: Carving, bones: readonly Bone[], lift = 0): void {
  const part = ++c.parts, at = (t: number): readonly [number, number, number] => along(bones, t);
  const near = new Float32Array(c.w * c.h).fill(9);
  for (let t = 0; t <= 1; t += 0.004) {
    const [x, y, r] = at(t);
    for (let py = Math.floor(y - r); py <= y + r + 1; py++) for (let px = Math.floor(x - r); px <= x + r + 1; px++) {
      const i = (py - c.y0) * c.w + px - c.x0, dx = (px + 0.5 - x) / r, dy = (py + 0.5 - y) / r, d = Math.hypot(dx, dy);
      if (px < c.x0 || py < c.y0 || px >= c.x0 + c.w || py >= c.y0 + c.h || d > 1 || d >= near[i]!) continue;
      near[i] = d; c.part[i] = part; c.seam[i] = 0; c.nx[i] = dx; c.ny[i] = dy;
      c.tone[i] = lift;
    }
  }
}

/**
 * A lock of her hair, made as the clouds are (`curlCloud.ts`): one full stroke that streams away from her head through
 * `bones` and rolls up into a solid round curl of radius `size`, its curl a soft line inside; `side` 1 rolls it up, -1
 * under. `lines` are the shares of its width at which a strand is drawn along it.
 */
function lock(c: Carving, bones: readonly Bone[], size: number, side: 1 | -1, lift: number, lines: readonly number[]): void {
  limb(c, bones, lift);
  const part = c.parts, [x, y, r] = bones[bones.length - 1]!, [bx, by] = bones[bones.length - 2]!, inside = (px: number, py: number): number => (px < c.x0 || py < c.y0 || px >= c.x0 + c.w || py >= c.y0 + c.h ? -1 : (py - c.y0) * c.w + px - c.x0);
  c.hair.add(part);
  const heading = Math.atan2(y - by, x - bx), curl = roll(x, y, heading, side, size, 1.45, r * 2), xs = curl.seam.map((q) => q[0]), ys = curl.seam.map((q) => q[1]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  for (const dot of curl.dots) for (let py = Math.floor(dot.y - dot.d / 2); py <= dot.y + dot.d / 2; py++) for (let px = Math.floor(dot.x - dot.d / 2); px <= dot.x + dot.d / 2; px++) {
    if (Math.hypot(px + 0.5 - dot.x, py + 0.5 - dot.y) > dot.d / 2) continue;
    const i = inside(px, py);
    if (i < 0) continue;
    // the roll is lit as one round thing, never as a coiled rope, and the stroke's own light passes into it
    const from = c.part[i] === part ? clamp01(Math.hypot(px - x, py - y) / size) : 1, mixed = (old: number, d: number): number => old * (1 - from) + Math.max(-1, Math.min(1, d / (size + 1))) * from;
    c.nx[i] = mixed(c.nx[i]!, px + 0.5 - cx); c.ny[i] = mixed(c.ny[i]!, py + 0.5 - cy);
    if (from >= 1) c.part[i] = part;
    c.tone[i] = lift; c.seam[i] = 0;
  }
  // the curl's line: from where the stroke comes in, once round toward the middle
  for (let t = 0; t <= 1; t += 0.004) {
    const a = heading - (side * Math.PI) / 2 + side * 2 * Math.PI * (1.15 * t + 0.02), far = size * (0.68 - 0.46 * t);
    c.seam[inside(Math.floor(cx + far * Math.cos(a)), Math.floor(cy + 0.9 * far * Math.sin(a)))] = 1;
  }
  for (const off of lines) for (let t = 0.12; t < 0.94; t += 0.004) {
    const [px, py, pr] = along(bones, t), [qx, qy] = along(bones, t + 0.02), far = Math.hypot(qx - px, qy - py) || 1;
    c.seam[inside(Math.floor(px - ((qy - py) / far) * pr * off), Math.floor(py + ((qx - px) / far) * pr * off))] = 1;
  }
}

/** What the maintainer tunes about her hair, each a share of how it is drawn below: 1 leaves it as it is. */
export interface HairShape {
  /** How far the locks reach back from her head, how fat they are and how big the curls at their ends. */
  long: number;
  fat: number;
  curl: number;
  /** How the wind lifts it: degrees up (or, below 0, down) round her head. */
  lift: number;
  /** How far each lock swings up and down on its way, in fine pixels. */
  wave: number;
  /** How many strands are drawn along a lock (0 to 4), and how many small curls break from the back of the hair (0 to 4). */
  strands: number;
  small: number;
}
export const HAIR: HairShape = { long: 1, fat: 1, curl: 1, lift: 0, wave: 0, strands: 3, small: 2 };

/** Her locks as they are drawn, back to front: the bones, the curl's radius, how light it lies; `small` tells which of the small curls it is. */
const LOCKS: readonly { bones: readonly Bone[]; size: number; light: number; small?: number }[] = [
  { bones: [[560, 104, 5], [549, 118, 7], [536, 128, 6.4], [523, 131, 5]], size: 9, light: -0.06 },
  { bones: [[545, 122, 3.4], [535, 119, 4], [528, 119, 3.6]], size: 6, light: -0.04, small: 3 },
  { bones: [[570, 84, 4], [559, 78, 5], [547, 78, 4.4]], size: 7.5, light: 0, small: 1 },
  { bones: [[562, 97, 6], [548, 106, 8], [532, 112, 8.2], [518, 110, 6]], size: 10.5, light: -0.02 },
  { bones: [[545, 91, 4], [535, 86, 4.4], [528, 85, 4]], size: 7, light: 0.02, small: 2 },
  { bones: [[568, 88, 6], [551, 90, 8.6], [532, 97, 8.6], [514, 97, 6.4]], size: 13, light: 0.05 },
  { bones: [[556, 86, 3], [548, 83, 3.4], [542, 83, 3]], size: 5, light: 0.06, small: 4 },
];
/** Her hair: one heavy heap of fat locks close on one another, as a fat cloud is a heap of curls, each rolled up at its end and no two of a size; smaller curls break from its back. */
function hair(c: Carving, o: HairShape): void {
  const [rx, ry] = [566, 92], turn = (o.lift * Math.PI) / 180, cos = Math.cos(turn), sin = Math.sin(turn);
  const lines = Array.from({ length: Math.round(o.strands) }, (_, i) => (o.strands < 2 ? 0 : -0.45 + (0.85 * i) / (Math.round(o.strands) - 1)));
  for (const [n, { bones, size, light, small }] of LOCKS.entries()) {
    if (small && small > o.small) continue;
    const laid = bones.map(([x, y, r], i): Bone => {
      const dx = (x - rx) * o.long, dy = (y - ry) * (0.4 + 0.6 * o.long) + (i ? o.wave * Math.sin(i * 2.1 + n * 1.3) : 0);
      return [rx + dx * cos - dy * sin, ry + dx * sin + dy * cos, Math.max(1.5, r * o.fat)];
    });
    lock(c, laid, Math.max(3, size * o.curl), 1, light, small ? lines.slice(0, 1).map(() => 0) : lines);
  }
}

function carve(shape: HairShape): Carving {
  const w = 200, h = 176, c: Carving = { part: new Uint8Array(w * h), tone: new Float32Array(w * h), nx: new Float32Array(w * h), ny: new Float32Array(w * h), seam: new Uint8Array(w * h), hair: new Set(), w, h, x0: 438, y0: 36, parts: 0 };
  // the far arm and the leg she leaps with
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
  hair(c, shape);
  limb(c, [[556, 108, 5], [560, 101, 5], [563, 96, 4.4]], -0.16);
  limb(c, [[562, 108, 4.4], [566, 101, 4], [568, 97, 3.6]], -0.04);
  // the near arm
  limb(c, [[560, 112, 4], [577, 116, 3.4], [589, 111, 2.7], [595, 108, 2.4]], 0.08);
  limb(c, [[595, 107, 2.7], [599, 109, 2.8], [598, 112, 1.9]], 0.12);
  return c;
}

/** The planes a carver leaves: four flat tones by how the stone is turned, a ragged border between them. */
function plane(c: Carving, i: number, x: number, y: number): number {
  const across = Math.hypot(c.nx[i]!, c.ny[i]!) || 1, rough = 0.16 * (noise2(x / 3, y / 3, 211) - 0.5);
  // hair is lit as the clouds are: pale on top, one broad middle tone, shaded underneath
  if (c.hair.has(c.part[i]!)) { const up = -c.ny[i]! + 0.25 * c.nx[i]! + c.tone[i]! + rough; return up > 0.42 ? 0.88 : up > -0.3 ? 0.7 : up > -0.72 ? 0.5 : 0.34; }
  // a limb has a face toward the viewer and one to each side, with a hard ridge between them
  const k = (across < 0.46 ? 0.2 : 0.86) / across, nx = c.nx[i]! * k, ny = c.ny[i]! * k, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
  const l = nx * DAY[0] + ny * DAY[1] + nz * DAY[2] + c.tone[i]! + rough;
  return l > 0.74 ? 0.9 : l > 0.42 ? 0.72 : l > 0.08 ? 0.52 : l > -0.3 ? 0.32 : 0.18;
}

/** How warm the fire makes a place on her at dusk and night, 0 to 3. */
function heat(c: Carving, i: number, x: number, y: number): number {
  const dx = FIRE.x - x, dy = FIRE.y - DOWN - y, d = Math.hypot(dx, dy), nz = Math.sqrt(Math.max(0, 1 - c.nx[i]! ** 2 - c.ny[i]! ** 2));
  const a = ((c.nx[i]! * dx + c.ny[i]! * dy) / d + 0.35 * nz) * clamp01(1.12 - d / 118);
  return a > 0.56 ? 3 : a > 0.36 ? 2 : a > 0.16 ? 1 : 0;
}

/** `isRock` tells where the boulder is: there her robe has no line round it and its ridges run out ragged into the stone. */
export function paintFairy(paint: Put, burns: boolean, isRock: (x: number, y: number) => boolean, shape: HairShape = HAIR): void {
  const c = carve(shape), put: Put = (x, y, colour) => paint(x, y + DOWN, colour), rock = (x: number, y: number): boolean => isRock(x, y + DOWN);
  for (let y = c.y0; y < c.y0 + c.h; y++) for (let x = c.x0; x < c.x0 + c.w; x++) {
    const i = (y - c.y0) * c.w + x - c.x0, own = c.part[i]!;
    // a lone gap between two locks is a dark cut, never a speck of sky
    if (!own) { if ([i - 1, i + 1, i - c.w, i + c.w].filter((j) => c.part[j]).length > 2) put(x, y, R.crag[1]!); continue; }
    const joined = y > 180 && rock(x, y);
    if (y > 188 && (!joined || y > 194 + 20 * noise2(x / 3.4, 2, 216))) continue;
    const beside = [i - 1, i + 1, i - c.w, i + c.w].map((j) => c.part[j] ?? 0);
    // an ink line round her, and a dark cut where one limb lies over another
    if (beside.includes(0) && !joined) { put(x, y, R.crag[0]!); continue; }
    if (beside.some((p) => p > own)) { put(x, y, R.crag[1]!); continue; }
    if (c.seam[i]) { put(x, y, of(F.crag, burns ? 0.14 : 0.24)); continue; }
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
