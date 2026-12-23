import { clamp01 } from '../paint/ease.ts';
import { fbm, noise2 } from '../paint/noise.ts';
import { bowlFlameAt, FLAME_GRID, type FirePan } from './bowlFlame.ts';
import { roll } from './curlCloud.ts';
import { of, SHARED } from './hutScene.ts';

/**
 * The stone fairy of the docks hut (`docs/keri/scene-docks.md`): carved out of the boulder's own rock at the top of its
 * right shoulder, she leaps out over the wooden path with a small firepan hanging from her hands on three chains, so
 * whoever comes along the path walks under the fire. Below the waist she is a robe that is still the boulder itself; wind and rain have worn and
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

interface Carving { part: Uint8Array; tone: Float32Array; nx: Float32Array; ny: Float32Array; seam: Uint8Array; melt: Float32Array; hair: Set<number>; cloth: Set<number>; w: number; h: number; x0: number; y0: number; parts: number }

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
 * Where her robe has become the boulder: from the rock's rim behind her, over the ends of the steps and the slabs under
 * her, to the rock's right edge. She was never set on it: the folds spread, flatten and are its ledges and cracks.
 */
const ROBE_FOOT = [[456, 181], [463, 187], [471, 199], [477, 214], [486, 229], [499, 238], [512, 240], [523, 231], [527, 213]] as const;

type Place = readonly [number, number];
/** The place at `t` along a line of places, smooth from one to the next. */
const onLine = (line: readonly Place[], t: number): readonly [number, number] => { const [x, y] = along(line.map(([px, py]): Bone => [px, py, 1]), Math.min(0.9999, t)); return [x, y]; };

/**
 * Her robe: it falls from her hips (`from`), sweeps by way of `mid` and runs out into the boulder at `foot`, gathered
 * into `folds` that are close at her waist and spread as they fall. Each fold has a ridge in the light, a side away from
 * it and a dark cut. `melt` tells how far the cloth has become rock.
 */
function robe(c: Carving, from: readonly Place[], mid: readonly Place[], foot: readonly Place[], folds: number): void {
  const part = ++c.parts;
  c.cloth.add(part);
  for (let u = 0; u <= 1; u += 0.001) {
    const [ax, ay] = onLine(from, u), [bx, by] = onLine(mid, u), [hx, hy] = onLine(foot, u), [qx, qy] = onLine(foot, Math.min(1, u + 0.02));
    // no two folds of a width
    const phase = (u + 0.035 * Math.sin(u * 9 + 1)) * folds * 2 * Math.PI, n = Math.floor(phase / (2 * Math.PI) - 0.75), far = Math.hypot(qx - hx, qy - hy) || 1, wx = (qx - hx) / far, wy = (qy - hy) / far;
    for (let v = 0; v <= 1; v += 0.003) {
      const k = 1 - v, x = k * k * ax + 2 * k * v * bx + v * v * hx, y = k * k * ay + 2 * k * v * by + v * v * hy, px = Math.floor(x), py = Math.floor(y);
      if (px < c.x0 || py < c.y0 || px >= c.x0 + c.w || py >= c.y0 + c.h) continue;
      // a fold wanders a little, more as it turns to rock
      const bend = phase + (0.5 + 1.8 * v * v) * (noise2(v * 5, n + 3, 220) - 0.5), ridge = Math.sin(bend), side = Math.cos(bend);
      const i = (py - c.y0) * c.w + px - c.x0, starts = 0.1 + 0.3 * noise2(n, 4, 219), stops = 0.7 + 0.28 * noise2(n, 7, 221);
      c.part[i] = part; c.nx[i] = wx * side * 0.8; c.ny[i] = wy * side * 0.8; c.melt[i] = v;
      c.seam[i] = ridge < -0.9 + 0.05 * v && v > starts && v < stops ? 1 : 0;
      c.tone[i] = 0.56 + 0.2 * ridge + 0.2 * side * (wx * DAY[0] + wy * DAY[1]);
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
export const HAIR: HairShape = { long: 0.6, fat: 0.7, curl: 0.9, lift: -13, wave: 0, strands: 3, small: 3 };

/** Her locks as they are drawn, back to front: the bones, the curl's radius, how light it lies; `small` tells which of the small curls it is, `behind` that it falls behind her back. */
const LOCKS: readonly { bones: readonly Bone[]; size: number; light: number; small?: number; behind?: boolean }[] = [
  { bones: [[560, 104, 5], [548, 116, 5.6], [532, 126, 5], [517, 127, 3.8]], size: 8.5, light: -0.12, behind: true },
  { bones: [[556, 110, 3.4], [548, 124, 4], [538, 137, 3.4]], size: 6, light: -0.14, small: 3, behind: true },
  { bones: [[570, 84, 4], [559, 78, 5], [547, 78, 4.4]], size: 7.5, light: 0, small: 1 },
  { bones: [[562, 97, 6], [548, 106, 8], [532, 112, 8.2], [518, 110, 6]], size: 10.5, light: -0.02 },
  { bones: [[549, 92, 5], [538, 86, 5.4], [530, 84, 4.6]], size: 7.5, light: 0.02, small: 2 },
  { bones: [[568, 88, 6], [551, 90, 8.6], [532, 97, 8.6], [514, 97, 6.4]], size: 13, light: 0.05 },
  { bones: [[556, 86, 3], [548, 83, 3.4], [542, 83, 3]], size: 5, light: 0.06, small: 4 },
];
/** Her hair: one heavy heap of fat locks close on one another, as a fat cloud is a heap of curls, each rolled up at its end and no two of a size; smaller curls break from its back. */
function hair(c: Carving, o: HairShape, back: boolean): void {
  const [rx, ry] = [566, 92], turn = (o.lift * Math.PI) / 180, cos = Math.cos(turn), sin = Math.sin(turn);
  // never more strands than the lock is wide enough to keep apart
  const lines = (r: number): number[] => { const n = Math.min(Math.round(o.strands), Math.floor((r * o.fat) / 1.7)); return Array.from({ length: n }, (_, i) => (n < 2 ? 0 : -0.45 + (0.85 * i) / (n - 1))); };
  for (const [n, { bones, size, light, small, behind = false }] of LOCKS.entries()) {
    if (behind !== back || (small && small > o.small)) continue;
    const laid = bones.map(([x, y, r], i): Bone => {
      const dx = (x - rx) * o.long, dy = (y - ry) * (0.4 + 0.6 * o.long) + (i ? o.wave * Math.sin(i * 2.1 + n * 1.3) : 0);
      return [rx + dx * cos - dy * sin, ry + dx * sin + dy * cos, Math.max(1.5, r * o.fat)];
    });
    lock(c, laid, Math.max(3, size * o.curl), 1, light, lines(small ? 2.4 : Math.max(...bones.map((q) => q[2]))));
  }
}

function carve(shape: HairShape): Carving {
  const w = 200, h = 210, c: Carving = { part: new Uint8Array(w * h), tone: new Float32Array(w * h), nx: new Float32Array(w * h), ny: new Float32Array(w * h), seam: new Uint8Array(w * h), melt: new Float32Array(w * h), hair: new Set(), cloth: new Set(), w, h, x0: 438, y0: 36, parts: 0 };
  // the far arm
  limb(c, [[563, 110, 3.6], [580, 106, 3.2], [593, 101, 2.3], [600, 102, 2.2]], -0.14);
  limb(c, [[600, 101, 2.6], [604, 103, 2.7], [604, 106, 1.8]], -0.1);
  // no legs: from her hips down she is one robe that sweeps back and down and is the boulder
  robe(c, [[545, 126], [552, 129], [560, 131]], [[521, 158], [540, 163], [554, 166]], ROBE_FOOT, 7);
  hair(c, shape, true);
  // her body, bent like a bow, the sash at her waist, her neck
  limb(c, [[552, 130, 6], [552.5, 125, 5.6], [557, 117, 7.6], [562, 111, 6.6]], 0.04);
  limb(c, [[545, 128, 2], [552, 131, 2], [559, 131, 1.6]], 0.12);
  hair(c, shape, false);
  limb(c, [[556, 108, 5], [560, 101, 5], [563, 96, 4.4]], -0.16);
  limb(c, [[562, 108, 4.4], [566, 101, 4], [568, 97, 3.6]], -0.04);
  // the near arm
  limb(c, [[560, 112, 4], [577, 116, 3.4], [589, 111, 2.7], [595, 108, 2.4]], 0.08);
  limb(c, [[595, 107, 2.7], [599, 109, 2.8], [598, 112, 1.9]], 0.12);
  return c;
}

/** Closes the small gaps between her locks, where a few pixels of sky would show through the stone: they are deep dark cuts. */
function closed(c: Carving): Set<number> {
  const seen = new Set<number>(), shut = new Set<number>();
  for (let from = c.w; from < c.part.length; from++) {
    if (c.part[from] || seen.has(from)) continue;
    const gap = [from];
    seen.add(from);
    for (let k = 0; k < gap.length; k++) for (const j of [gap[k]! - 1, gap[k]! + 1, gap[k]! - c.w, gap[k]! + c.w]) if (j >= 0 && j < c.part.length && !c.part[j] && !seen.has(j)) { seen.add(j); gap.push(j); }
    if (gap.length < 30) for (const i of gap) shut.add(i);
  }
  return shut;
}

/** The planes a carver leaves: four flat tones by how the stone is turned, a ragged border between them. */
function plane(c: Carving, i: number, x: number, y: number): number {
  const across = Math.hypot(c.nx[i]!, c.ny[i]!) || 1, rough = 0.16 * (noise2(x / 3, y / 3, 211) - 0.5);
  if (c.cloth.has(c.part[i]!)) { const t = c.tone[i]! + rough * 0.6; return t > 0.78 ? 0.9 : t > 0.6 ? 0.74 : t > 0.42 ? 0.56 : t > 0.26 ? 0.38 : 0.2; }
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

/**
 * `rockAt` tells how light the boulder is at a place (0 to 1 along its run; below 0 where moss or rust lies on it), or
 * undefined where there is no rock. Over the boulder her robe takes its light, its cracks and its ledges little by little.
 */
export function paintFairy(paint: Put, burns: boolean, rockAt: (x: number, y: number) => number | undefined, shape: HairShape = HAIR): void {
  const c = carve(shape), shut = closed(c), put: Put = (x, y, colour) => paint(x, y + DOWN, colour);
  for (let y = c.y0; y < c.y0 + c.h; y++) for (let x = c.x0; x < c.x0 + c.w; x++) {
    const i = (y - c.y0) * c.w + x - c.x0, own = c.part[i]!, under = rockAt(x, y + DOWN);
    if (!own) { if (shut.has(i)) put(x, y, R.crag[1]!); continue; }
    // how far she is rock here, in strokes along the folds
    const turned = under === undefined ? 0 : clamp01((c.melt[i]! - 0.56) / 0.4 + 0.9 * (noise2(x / 5, y / 7, 216) - 0.5));
    if (turned >= 1 || (turned > 0.45 && under! < 0)) continue;
    const beside = [i - 1, i + 1, i - c.w, i + c.w].map((j) => c.part[j] ?? 0);
    // an ink line round her, and a dark cut where one limb lies over another
    if (beside.includes(0) && under === undefined) { put(x, y, R.crag[0]!); continue; }
    if (beside.some((p) => p > own)) { put(x, y, R.crag[1]!); continue; }
    if (c.seam[i]) { put(x, y, of(F.crag, burns ? 0.14 : 0.24)); continue; }
    let t = plane(c, i, x, y);
    if (turned) t += (Math.max(0, under!) - t) * turned;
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
    const lit = burns && t > 0.2 && i > 11 && j > 8;
    put(HEAD.x + i, HEAD.y + j, lit ? of(F.ember, 0.12 + 0.5 * t * (0.4 + j / 34)) : of(F.crag, t));
  }));
}

/** Her head from the side, too small for limbs: her eyes closed, her hair in strands; `#` the ink line, then dark to light. */
const HEAD: { x: number; y: number; tones: Readonly<Record<string, number>>; rows: readonly string[] } = {
  x: 556, y: 74,
  tones: { '#': 0, k: 0.26, d: 0.36, m: 0.52, s: 0.6, l: 0.72, S: 0.78, h: 0.9 },
  rows: [
    '.........######.........',
    '......###SSSSSs###......',
    '....##SSSSsssSSSSs##....',
    '...#SSSsskkssssSSSSs#...',
    '..#SSsskksSSSSkkssSSs#..',
    '.#SSskksSSSssskkkksSSk#.',
    '#SSskssSSsskkSSSskksSs#.',
    '#SskssSSskkSSSssskkkss#.',
    'SskssSSskSSSskkkllhkks#.',
    'skssSSskSSskkmllhhhhkk#.',
    'kssSSskSSskmmllhhhhhhk#.',
    'ssSSskSSskmmlkkkkhhkkh#.',
    'sSSskSSskmmmldmkhhhmkh#.',
    'SSskSSskmmmm###lhhh##h#.',
    'SskSSskm#mmmmlhhhhhhhhh#',
    'skSSskkm#dmmmlhhhhlhhll#',
    'kSSskkmmddmmmlhhhhlll##.',
    'SSsk.#mdddmmmlhhkkkh#...',
    'Ssk...#dddmmmllhhmml#...',
    'sk....#ddddmmmllhhl#....',
    'k.....#dddddmmmmll#.....',
    '.......##dddmmm###......',
    '.........#####..........',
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
