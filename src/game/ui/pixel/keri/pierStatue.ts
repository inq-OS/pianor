import { clamp01 } from '../paint/ease.ts';
import { fbm, hash2, noise2 } from '../paint/noise.ts';
import { F, of, R } from './pierInks.ts';

/**
 * The worshipper of the seas at the end of the pier (`shelf/docs/keri/scene-port.md`): a woman carved out of one huge
 * boulder, still raw below her knees: her robe grows out of the rock. Her eyes are closed and she lifts the firepan clear
 * of her head on her palms, like an offering. Drawn as a carver works, part by part, each
 * round thing in a few flat planes (art-direction rule 12). The light comes from the upper left.
 *
 * Her shapes are written in her own measure, thirteen of it to ten pixels (`U`), so that she can be cut at another size;
 * what is only a few pixels wide (her hands, her eyes and mouth, the flowers) is drawn for this one size.
 */

type Put = (x: number, y: number, colour: number) => void;
type Point = readonly [number, number];
/** A point of a limb: its column, its row and the limb's half width there. */
type Bone = readonly [number, number, number];

/** Pixels to one of her own measure, and from her measure to the picture's pixels and back (to the middle of a pixel). */
const U = 10 / 13;
const pxOf = (x: number): number => (x + 96) * U, pyOf = (y: number): number => (y + 95) * U;
const hx = (px: number): number => (px + 0.5) / U - 96.5, hy = (py: number): number => (py + 0.5) / U - 95.5;
/** The part of the picture she fills. */
const X0 = 226, Y0 = 72, W = 164, H = 264;
/** Goes over every pixel of a box given in her measure: the place in her measure, then the pixel. */
function over(x0: number, y0: number, x1: number, y1: number, at: (x: number, y: number, px: number, py: number) => void): void {
  for (let py = Math.floor(pyOf(y0)); py < pyOf(y1); py++) for (let px = Math.floor(pxOf(x0)); px < pxOf(x1); px++) at(hx(px), hy(py), px, py);
}
const LIGHT = [-0.62, -0.6, 0.5] as const;

/** What each pixel of her is: which part, how light (0 to 1), and whether it is iron. `low`: the parts in low relief, cut with no line round them. */
interface Block { part: Uint8Array; tone: Float32Array; iron: Uint8Array; parts: number; low: Set<number> }
const idx = (x: number, y: number): number => (x < X0 || y < Y0 || x >= X0 + W || y >= Y0 + H ? -1 : (y - Y0) * W + x - X0);

const bend = (a: number, b: number, c: number, d: number, f: number): number => 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f * f * f);
/** The place at `t` (0 to 1) along a line of places, smooth from one to the next. */
function along(line: readonly (readonly number[])[], t: number): number[] {
  const n = line.length - 1, i = Math.min(n - 1, Math.floor(t * n)), f = t * n - i, q = (k: number): readonly number[] => line[Math.max(0, Math.min(n, k))]!;
  return line[0]!.map((_, k) => bend(q(i - 1)[k]!, q(i)[k]!, q(i + 1)[k]!, q(i + 2)[k]!, f));
}
const inside = (cut: readonly Point[], x: number, y: number): boolean => {
  let odd = false;
  for (let i = 0, j = cut.length - 1; i < cut.length; j = i++) { const [ax, ay] = cut[i]!, [bx, by] = cut[j]!; if (ay > y !== by > y && x < ax + ((y - ay) * (bx - ax)) / (by - ay)) odd = !odd; }
  return odd;
};
const off = (x: number, y: number, [ax, ay]: Point, [bx, by]: Point): number => { const t = clamp01(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 || 1)); return Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)); };

/** The flat tones a carver's planes take, by how a place is turned to the light. */
const plane = (l: number): number => (l > 0.86 ? 0.95 : l > 0.62 ? 0.84 : l > 0.34 ? 0.7 : l > 0.04 ? 0.54 : l > -0.28 ? 0.38 : 0.25);

function set(b: Block, x: number, y: number, part: number, tone: number, iron = 0): void {
  const i = idx(x, y);
  if (i < 0) return;
  b.part[i] = part; b.tone[i] = tone; b.iron[i] = iron;
}

const inPixels = ([x, y, r]: Bone): Bone => [pxOf(x), pyOf(y), r * U];
/** A limb along its bones: a lit side, a broad face, a shaded side, their borders brushed along it. */
function limb(b: Block, bones: readonly Bone[], lift = 0, part = ++b.parts): number {
  const near = new Float32Array(W * H).fill(9), run = bones.map(inPixels);
  for (let t = 0; t <= 1; t += 0.003) {
    const [x, y, r] = along(run, t) as [number, number, number], [qx, qy] = along(run, Math.min(1, t + 0.02)) as [number, number, number], len = Math.hypot(qx - x, qy - y) || 1, dx = (qx - x) / len, dy = (qy - y) / len;
    for (let py = Math.floor(y - r); py <= y + r + 1; py++) for (let px = Math.floor(x - r); px <= x + r + 1; px++) {
      const i = idx(px, py), nx = (px + 0.5 - x) / r, ny = (py + 0.5 - y) / r, d = Math.hypot(nx, ny);
      if (i < 0 || d > 1 || d >= near[i]!) continue;
      near[i] = d;
      const side = nx * -dy + ny * dx, k = d < 0.4 ? 0.35 : 0.86 / (d || 1) * Math.min(1, 0.55 + d * 0.5), ax = nx * k, ay = ny * k, az = Math.sqrt(Math.max(0, 1 - ax * ax - ay * ay));
      const brush = 0.3 * (fbm((px * dx + py * dy) / 9 + part * 7, side * r / 2.2, 2, 31) - 0.5);
      set(b, px, py, part, clamp01(plane(ax * LIGHT[0] + ay * LIGHT[1] + az * LIGHT[2] + lift + brush)));
    }
  }
  return part;
}

/** A line cut into the stone, `tone` deep; it lies on whatever part is there. */
function cut(b: Block, line: readonly Point[], tone: number, broken = 0): void {
  for (let t = 0; t <= 1; t += 0.002) {
    const [x, y] = along(line, t) as [number, number], i = idx(Math.floor(pxOf(x)), Math.floor(pyOf(y)));
    if (i >= 0 && b.part[i] && hash2(Math.floor(x / 2), Math.floor(y / 2), 41) >= broken) b.tone[i] = tone;
  }
}

/**
 * She is seen from about 25 degrees to the left of straight ahead: what lies toward the front of her (nose, throat, knot) stands to the
 * right of her middle, her far side is narrow, her near arm is the bigger one and her far hand reaches round behind the pan.
 */
/** The pan's middle column: her arms and her hands are counted from it, so she always stands right under it. */
const MIDDLE = 305;
/** The pan's mouth in the picture's pixels, for the fire in it: its middle, the row of its rim, its half width. */
export const PAN = { x: Math.floor(pxOf(MIDDLE)), y: Math.floor(pyOf(19)), half: 43 } as const;
/** The firepan: hammered iron seen a little from below, a thick rolled rim with rivets, the bowl in plates, charred wood over its edge. */
function pan(b: Block): void {
  const part = ++b.parts, cx = MIDDLE, rim = 20;
  // what is left of the last fire: a few charred ends
  for (const [x0, y0, x1, y1, r] of [[290, 18, 282, 11, 3.2], [304, 18, 297, 8, 3.6], [310, 18, 323, 10, 3.4]] as const) limb(b, [[x0, y0, r], [x1, y1, r * 0.8]], -0.75);
  over(248, 13, 365, 54, (x, y, px, py) => {
    const u = (x + 0.5 - cx) / 56, lip = rim + 3.2 * Math.sqrt(Math.max(0, 1 - u * u)) - 2.4 + 0.5 * (noise2(x / 9, 2, 51) - 0.5);
    if (Math.abs(u) > 1) return;
    const back = rim - 3.4 * Math.sqrt(1 - u * u) - 1, bowl = lip + 4 + 26 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u) / 0.955, 2.3)), 0.72);
    if (y < back) return;
    if (y < lip) { set(b, px, py, part, 0.12, 1); return; }
    if (y < lip + 4.4) {
      // the rolled rim, its upper edge catching the sky
      const v = (y - lip) / 4.4, rivet = px % 9 < 2 && v > 0.3 && v < 0.75;
      set(b, px, py, part, rivet ? (px % 9 ? 0.6 : 0.98) : clamp01((v < 0.24 ? 0.92 : v < 0.66 ? 0.56 : 0.2) - 0.24 * clamp01(u) + 0.12 * (noise2(x / 4, y, 52) - 0.5)), 1);
      return;
    }
    if (y > bowl || Math.abs(u) > 0.955) return;
    const v = (y - lip) / Math.max(1, bowl - lip), turn = Math.asin(Math.max(-1, Math.min(1, u / (0.98 - 0.35 * v * v)))), plate = Math.floor((turn + Math.PI / 2) / 0.42 + 0.3), seam = Math.abs(((turn + Math.PI / 2) / 0.42 + 0.3) % 1 - 0.02) < 0.05;
    const dent = noise2(x / 5, y / 4, 53), l = 0.72 - 0.4 * Math.sin(turn + 0.75) - 0.32 * v + 0.1 * (hash2(plate, 3, 54) - 0.5) + 0.26 * (dent - 0.5);
    const glow = v > 0.86 ? 0.1 : 0;
    set(b, px, py, part, seam ? 0.06 : clamp01((l > 0.62 ? 0.72 : l > 0.42 ? 0.5 : l > 0.24 ? 0.34 : 0.18) + glow), 1);
  });
  // rust weeps from a few rivets and dries out as broken stains
  for (const [x, long, wide] of [[290, 10, 2], [305, 6, 1], [325, 11, 2], [318, 4, 1]] as const) for (let y = 93; y < 93 + long; y++) for (let k = 0; k < wide; k++) { const i = idx(x + k + Math.round(1.4 * (noise2(y / 5, x, 56) - 0.5)), y); if (i >= 0 && b.part[i] === part && b.iron[i] && hash2(x + k, y, 57) > 0.25 + (0.6 * (y - 93)) / long) b.iron[i] = 2; }
}

/**
 * Her hands, cut pixel by pixel, for a hand this small shows every wrong one. The pan rests in her palms: the wrists are bent back, the
 * fingers run outward and up along its side, and both thumbs lie behind, out of sight, as they do when anyone carries a bowl overhead.
 * We look at the back of the near hand and at the edge of the far one. `f` is the lightest tone, `a` the darkest, `#` a line.
 */
const NEAR_HAND = [
  '....fe',
  '.f..fe..f',
  '.fd#fe..fe',
  '.fd#fd#.fd',
  '.fed.ed.fd..f',
  '..ed#ed#ed#.fe',
  '..fd#fd#ed#.ed',
  '...ed#ed#ed#ed',
  '...fd#ed#ed#ed',
  '....ed#ed#ed#ed',
  '....eed#ed#ededb',
  '.....eedeedeeddb',
  '......eedeeedddcb',
  '.......eeeddddccb',
  '........eeddddcccb',
  '.........eedddcccb',
  '..........eeddddccb',
  '...........edddcccb',
  '............edddccbb',
  '.............edddccb',
  '.............eddddc',
  '..............edddc',
  '..............eeddd',
] as const;
const FAR_HAND = [
  '.....................db',
  '.....................db',
  '....................ddb',
  '.................ccddbb',
  '................cccddb',
  '...............cccd#bb',
  '..............cccd##db',
  '............ceeed#eedb',
  '..........ceeedd#eedb',
  '.........eeeedd#eedb',
  '.......eeeeedd#eedbb',
  '.....eeeeeddeeeddbb',
  '...eeeeeeddeeeddbb',
  '..eeeeeddceeddbb',
  '..eeeedddcccbbb',
  '.eeeeddddccbb',
  '.eeedddccccb',
  'eeedddcccb',
  'eedddcccb',
  '.dddccbb',
  '.ddcccb',
  'ddcccbb',
] as const;
const CARVED: Readonly<Record<string, number>> = { f: 0.95, e: 0.84, d: 0.7, c: 0.54, b: 0.38, a: 0.25, '#': 0.12 };
function hand(b: Block, rows: readonly string[], x0: number, y0: number, part: number): void {
  rows.forEach((row, y) => [...row].forEach((ch, x) => { const tone = CARVED[ch]; if (tone) set(b, x0 + x, y0 + y, part, tone); }));
}

/**
 * A plait in low relief: it was never hair, it is the same rock as what it lies on, so it has no line round it and nothing shows behind it.
 * The mason cut two rows of slanting grooves and let the cloth beside it fall into shade. `broken`: its end is a rough break.
 */
function plait(b: Block, bones: readonly Bone[], lift: number, broken = false): void {
  const line = bones.map(inPixels), part = ++b.parts, near = new Float32Array(W * H).fill(9), shade: number[] = [], pitch = 7; let far = 0, [ox, oy] = along(line, 0) as [number, number, number];
  b.low.add(part);
  for (let t = 0; t <= 1; t += 0.002) {
    const [x, y, r] = along(line, t) as [number, number, number], [qx, qy] = along(line, Math.min(1, t + 0.02)) as [number, number, number], len = Math.hypot(qx - x, qy - y) || 1, dx = (qx - x) / len, dy = (qy - y) / len;
    far += Math.hypot(x - ox, y - oy); [ox, oy] = [x, y];
    for (let py = Math.floor(y - r - 2); py <= y + r + 2; py++) for (let px = Math.floor(x - r - 2); px <= x + r + 2; px++) {
      const i = idx(px, py), ax = px + 0.5 - x, ay = py + 0.5 - y, d = Math.hypot(ax, ay) / r, v = (ax * -dy + ay * dx) / -r, s = far + ax * dx + ay * dy, side = v < 0 ? 0 : 0.5;
      if (i < 0 || !b.part[i]) continue;
      const q = (((s / pitch + side - Math.abs(v) * 0.5) % 1) + 1) % 1, edge = 1 - 0.2 * Math.max(0, 1 - 4 * Math.min(q, 1 - q));
      if (d > edge) { if (d < edge + 0.34 && (ax > 0 || (broken && ay > r * 0.6)) && b.part[i] !== part) shade.push(i); continue; }
      if (d >= near[i]!) continue;
      if (broken && t > 0.985 && noise2(px / 2, py / 2, 71) > 0.5) continue;
      near[i] = d;
      set(b, px, py, part, clamp01(q < 0.15 ? 0.4 + lift : Math.abs(v) < 0.09 ? 0.5 + lift : plane(0.74 - 0.5 * q - 0.42 * v) + lift));
    }
  }
  // the bed it was cut out of: a step of shade along its right side
  for (const i of shade) if (b.part[i] !== part) b.tone[i] = Math.min(b.tone[i]!, 0.36);
}

const EDGE = (line: readonly Point[], y: number): number => { if (y <= line[0]![0]) return line[0]![1]; for (let i = 1; i < line.length; i++) if (y <= line[i]![0]) { const q = (k: number): number => line[Math.max(0, Math.min(line.length - 1, k))]![1]; return bend(q(i - 2), q(i - 1), q(i), q(i + 1), (y - line[i - 1]![0]) / (line[i]![0] - line[i - 1]![0])); } return line[line.length - 1]![1]; };

/** Her bodice: cloth that hangs wet from her shoulders and is gathered at the rope; above it her throat. Rows, then the left and the right edge. */
const BODY_L: readonly Point[] = [[112, 292], [117, 286], [122, 281], [130, 280], [140, 281], [150, 284], [160, 286], [168, 286]], BODY_R: readonly Point[] = [[112, 317], [117, 322], [122, 326], [130, 330], [138, 332.5], [145, 331], [152, 327.5], [160, 327], [168, 328.5]];
function bodice(b: Block, skin: number, part: number): void {
  over(276, 112, 334, 168, (x, y, px, py) => {
    const l = EDGE(BODY_L, y), r = EDGE(BODY_R, y), u = (x + 0.5 - l) / (r - l);
    if (u < 0 || u > 1) return;
    const deep = 141 - (x < 311 ? 0.024 : 0.07) * (x - 311) ** 2 - 0.5 * Math.abs(x - 311);
    if (y < deep) { if (b.part[idx(px, py)] === skin && y < 119 - 0.09 * (x - 305) ** 2) return; const lit = (0.42 - u) * 1.3; set(b, px, py, skin, plane(0.44 + lit * 0.7 - (x > 305 && y < 121 - 0.02 * (x - 312) ** 2 ? 0.5 : 0) + 0.12 * (noise2(x / 6, y / 4, 61) - 0.5))); return; }
    // the folds run from each shoulder in to the rope; under her breast they fall into shade
    const side = u < 0.66 ? -1 : 1, down = (y - 116) / 52, to = 0.68 + side * (0.05 + 0.3 * (Math.abs(u - 0.66) * 2)), lane = (u - to * down * 0.35) * 31 + 1.2 * noise2(y / 14, side + 3, 62), ridge = Math.sin(lane), breast = Math.hypot((u - (side < 0 ? 0.42 : 0.88)) / 0.25, (y - 139) / 13);
    let t = 0.46 + (0.44 - u) * 0.95 + 0.2 * ridge;
    if (breast < 1) t += 0.26 * (1 - breast) - 0.3 * clamp01((y - 141) / 9);
    else if (y > 146) t -= 0.26 * clamp01(1 - (y - 150) / 9);
    set(b, px, py, part, ridge < -0.8 && hash2(Math.floor(lane / 6.28), 3, 63) > 0.2 ? 0.2 : plane(t));
  });
}

/**
 * A wide sleeve, down to the elbow, so that shoulder and upper arm are one hanging shape of wet cloth. Its hem lies round the arm and its
 * mouth stands a little open; from the elbow the cloth sags in one long curve to her side, and its few folds follow that curve (folds that
 * fan out from the shoulder read as a sea shell). Corners: along the hem from the inside out, down the hanging edge, back over the shoulder.
 */
interface Sleeve { edge: readonly Point[]; hem: number; mouth: Bone; folds: readonly (readonly Point[])[]; light: number }
const SLEEVES: readonly Sleeve[] = [
  {
    edge: [[-26.4, 93], [-30, 95.6], [-36, 97.6], [-43, 98], [-49, 96.4], [-50.6, 100], [-49.4, 107], [-45, 117], [-38.4, 127.6], [-31, 137], [-25.4, 147], [-21, 160], [-14, 150], [-12, 116], [-17, 113], [-22.4, 107], [-25.6, 100]], hem: 5, mouth: [-37.8, 95, 11.8],
    folds: [[[-46, 103], [-42.4, 112], [-35.6, 122.4], [-28, 132.6], [-23.6, 143], [-21.6, 152]], [[-39, 102.6], [-35.6, 110], [-29.6, 118.4], [-24.4, 127], [-22, 135]], [[-31.4, 101], [-28.6, 107], [-23.4, 113.4]]], light: 0.76,
  },
  {
    edge: [[25, 93], [28.6, 95.4], [34, 97.2], [40, 97.4], [45, 96], [46.6, 99.6], [45.4, 106], [41.4, 116], [35.6, 126.4], [30, 136], [25.6, 146], [22, 158], [15, 150], [12, 116], [16.4, 113], [21, 107], [24, 100]], hem: 5, mouth: [35, 94.8, 10.4],
    folds: [[[42, 103], [38.6, 112], [32.6, 122], [27, 132], [23.6, 142]], [[35.4, 102], [32.4, 110], [27, 118], [23, 127]], [[29.4, 101], [27, 107], [22.6, 113]]], light: 0.52,
  },
];
function sleeve(b: Block, { edge, hem, mouth: [mx, my, wide], folds, light }: Sleeve, part: number): void {
  const at = edge.map(([out, y]): Point => [MIDDLE + out, y]), run = folds.map((f) => { const line: Point[] = []; for (let t = 0; t <= 1.001; t += 0.05) { const [out, y] = along(f, Math.min(1, t)) as [number, number]; line.push([MIDDLE + out, y]); } return line; });
  over(250, 90, 356, 162, (ax, ay, px, py) => {
    const x = ax + 0.5, y = ay + 0.5;
    if (!inside(at, x, y)) {
      // the open mouth, dark behind the arm
      if (Math.hypot((x - MIDDLE - mx) / wide, (y - my) / 2.8) < 1 && !b.part[idx(px, py)]) set(b, px, py, part, 0.16);
      return;
    }
    const lip = Math.min(...at.slice(0, hem - 1).map((q, k) => off(x, y, q, at[k + 1]!)));
    let t = light - 0.2 * clamp01((y - 118) / 26) + 0.12 * (fbm(x / 6, y / 9, 2, 67) - 0.5), groove = false;
    for (const line of run) {
      let near = 9, side = 0;
      for (let k = 1; k < line.length; k++) { const p = line[k - 1]!, q = line[k]!, d = off(x, y, p, q); if (d < near) { near = d; side = (x - p[0]) * (q[1] - p[1]) - (y - p[1]) * (q[0] - p[0]); } }
      if (near < 0.68) groove = true; else if (near < 3 && side < 0) t += 0.13; else if (near < 2.8 && side > 0) t -= 0.2;
    }
    if (lip < 1.8) t = light + 0.16; else if (lip < 2.8) t = light - 0.3;
    set(b, px, py, part, groove && lip > 2.8 ? 0.18 : plane(t * 1.5 - 0.42));
  });
}

/** Her robe: narrow at the rope, long folds that spread a little and go over into the raw rock. */
const ROBE_L: readonly Point[] = [[164, 286], [180, 285], [200, 282], [220, 278], [250, 272]], ROBE_R: readonly Point[] = [[164, 328], [180, 332], [200, 337], [220, 342], [250, 349]];
function robe(b: Block): void {
  const part = ++b.parts;
  over(268, 164, 352, 252, (x, y, px, py) => {
    const l = EDGE(ROBE_L, y), r = EDGE(ROBE_R, y), u = (x + 0.5 - l) / (r - l);
    if (u < 0 || u > 1) return;
    const down = (y - 164) / 88, bendy = u + 0.02 * Math.sin(y / 17 + u * 4), lane = (bendy + 0.05 * Math.sin(bendy * 11 + 1)) * 7, n = Math.floor(lane), f = lane - n, starts = hash2(n, 2, 64) * 0.28;
    const ridge = down < starts ? 0 : (f < 0.16 ? -1 : f < 0.52 ? 0.9 : f < 0.8 ? 0.1 : -0.5) * Math.min(1, (down - starts) * 7);
    const t = 0.5 + (0.4 - u) * 0.9 + 0.34 * ridge - 0.3 * clamp01(1 - (y - 169) / 5) + 0.14 * (fbm(x / 4, y / 16, 2, 65) - 0.5);
    set(b, px, py, part, f < 0.17 && down > starts + 0.04 && noise2(y / 14, n, 66) > 0.12 ? 0.16 : plane(t));
  });
}

/** The ship's rope round her waist, laid of three strands, its knot and one hanging end. */
function rope(b: Block): void {
  const lay = (bones: readonly Bone[], from: number): void => {
    const line = bones.map(inPixels), part = ++b.parts; let far = from, [ox, oy] = along(line, 0) as [number, number, number];
    for (let t = 0; t <= 1; t += 0.002) {
      const [x, y, r] = along(line, t) as [number, number, number]; far += Math.hypot(x - ox, y - oy); [ox, oy] = [x, y];
      const [qx, qy] = along(line, Math.min(1, t + 0.02)) as [number, number, number], len = Math.hypot(qx - x, qy - y) || 1, nx = -(qy - y) / len, ny = (qx - x) / len;
      for (let v = -1; v <= 1; v += 0.12) { const twist = (((far + v * r * 1.1) / 3.2) % 1 + 1) % 1, up = v * (nx * LIGHT[0] + ny * LIGHT[1]); set(b, Math.floor(x + nx * v * r), Math.floor(y + ny * v * r), part, twist < 0.3 ? 0.16 : clamp01(0.62 + 0.36 * up + (twist > 0.6 ? 0.14 : 0) - (x > 318.5 ? 0.16 : 0))); }
    }
  };
  lay([[284, 162, 3], [294, 166.5, 3.2], [308, 169, 3.3], [321, 168, 3.1], [330, 164, 2.8]], 0);
  // the end that hangs from the knot, and its tassel
  lay([[317, 171, 2.6], [318.6, 182, 2.5], [316.6, 194, 2.4], [318.6, 203, 2.3]], 1);
  limb(b, [[319, 205, 2.8], [319.6, 211, 2]], 0.05);
  limb(b, [[315, 167.5, 4], [320.6, 169, 3.8]], 0.1);
}

/** The raw boulder, slab by slab: its corners, how light it lies, and which way the brush ran on it. */
const SLABS: readonly { at: readonly Point[]; tone: number; run: Point }[] = [
  // what lies under them all, so that no gap shows the sea
  { at: [[228, 208], [272, 204], [352, 206], [377, 230], [381, 256], [382, 314], [240, 319], [240, 280], [228, 262]], tone: 0.4, run: [0.3, 1] },
  // the cliff at the pier's end: its worn top, the broad face that catches the light and spreads out over the deck, and past a slanting ridge its shade
  { at: [[227, 207], [233, 199], [246, 201], [258, 196], [272, 202], [284, 212], [268, 215], [254, 211], [240, 214], [228, 214]], tone: 0.84, run: [1, 0.1] },
  { at: [[221, 209], [240, 212], [266, 213], [260, 232], [250, 246], [252, 258], [239, 266], [222, 263], [224, 254], [215, 247], [221, 236], [217, 226], [224, 219]], tone: 0.6, run: [0.08, 1] },
  { at: [[264, 212], [284, 213], [288, 252], [270, 257], [252, 258], [250, 246], [259, 233]], tone: 0.3, run: [-0.3, 1] },
  // the block the stairs were cut round: its top, and its front in the shade
  { at: [[222, 260], [238, 254], [256, 254], [253, 264], [240, 269], [229, 267]], tone: 0.8, run: [1, 0.2] },
  { at: [[229, 266], [240, 268], [254, 263], [246, 279], [240, 292], [234, 281]], tone: 0.24, run: [0.2, 1] },
  // the boulder's right shoulder, the shade side
  { at: [[338, 232], [352, 204], [366, 214], [377, 230], [381, 256], [366, 250], [352, 242]], tone: 0.4, run: [0.7, 0.8] },
  { at: [[352, 242], [366, 250], [381, 256], [383, 290], [379, 314], [346, 320], [357, 283]], tone: 0.13, run: [0.25, 1] },
  { at: [[330, 226], [344, 207], [354, 202], [367, 214], [354, 226], [338, 240]], tone: 0.82, run: [1, -0.4] },
  { at: [[262, 236], [290, 238], [300, 256], [262, 256]], tone: 0.56, run: [0.4, 1] },
  // the front in few big planes: a pale shelf at her feet, a lit face to the left, one that turns away to the right, and the undercut foot
  { at: [[318, 262], [336, 240], [353, 241], [357, 283], [340, 270]], tone: 0.7, run: [0.5, 0.9] },
  { at: [[298, 268], [320, 260], [342, 268], [357, 283], [346, 320], [306, 320], [297, 292]], tone: 0.36, run: [0.35, 1] },
  { at: [[242, 283], [262, 262], [284, 256], [300, 270], [297, 293], [274, 303], [256, 297]], tone: 0.68, run: [0.5, 1] },
  { at: [[250, 270], [262, 252], [276, 248], [292, 246], [308, 253], [322, 262], [300, 271], [284, 262], [264, 265]], tone: 0.86, run: [1, -0.3] },
  { at: [[238, 320], [242, 282], [256, 296], [274, 302], [297, 292], [310, 320]], tone: 0.18, run: [0.2, 1] },
];
/**
 * How the rock is split (MI2's cliffs): long slivers down each slab, no two of one width, lit on the side of the sun and dark
 * on the other, with a deep crack between them that opens and closes, and each broken across here and there with a lit lip
 * under the break. Returns what the place is lighter or darker than its slab.
 */
export function split(x: number, y: number, [ax, ay]: Point, slab: number, tone: number): number {
  const len = Math.hypot(ax, ay), down = (x * ax + y * ay) / len, side = (x * ay - y * ax) / len + 7 * (noise2(down / 15, slab, 71) - 0.5) + 2 * (noise2(down / 4, slab, 72) - 0.5);
  const c = side / 14 + 1.5 * noise2(side / 15, slab, 73), id = Math.floor(c), f = c - id, own = 0.16 * (hash2(id, slab, 74) - 0.5);
  if (f < 0.13 && noise2(down / 8, id + slab * 9, 75) > 0.36) return 0.06 - tone;
  const across = down / 19 + hash2(id, slab, 76) + 0.04 * (side - 12 * id), g = across - Math.floor(across), broken = noise2(id * 3.1, Math.floor(across) + slab, 77) > 0.42;
  if (broken && g < 0.09) return 0.1 - tone;
  if (broken && g < 0.22) return own + 0.2;
  return own + (f < 0.46 ? 0.12 : f > 0.76 ? -0.2 : -0.03);
}
function boulder(b: Block): void {
  const worn = (x: number, y: number): Point => [x + 0.5 + 3.4 * (noise2(x / 9, y / 9, 81) - 0.5) + 1.4 * (noise2(x / 3, y / 3, 82) - 0.5), y + 0.5 + 3.4 * (noise2(x / 9, y / 9, 83) - 0.5) + 1.4 * (noise2(x / 3, y / 3, 84) - 0.5)];
  const part = ++b.parts;
  over(208, 190, 390, 322, (x, y, px0, py0) => {
    // it stands on a round floor: its foot curves up to the sides
    if (y > 321 - 13 * ((x - 300) / 80) ** 2) return;
    const [px, py] = worn(x, y);
    let s = -1;
    SLABS.forEach((q, k) => { if (inside(q.at, px, py)) s = k; });
    if (s < 0) return;
    const { at, tone, run: [ax, ay] } = SLABS[s]!, len = Math.hypot(ax, ay), go = (x * ax + y * ay) / len / 11, over = (y * ax - x * ay) / len / 2, sides = at.map((q, k) => off(px, py, q, at[(k + 1) % at.length]!)), edge = Math.min(...sides), k = sides.indexOf(edge), [qa, qb] = [at[k]!, at[(k + 1) % at.length]!], level = Math.abs(qb[0] - qa[0]) > Math.abs(qb[1] - qa[1]);
    let t = tone + 0.24 * (fbm(go + s * 9, over, 2, 85) - 0.5) + 0.14 * (fbm(x / 20, y / 20, 2, 86) - 0.5);
    if (tone < 0.8) t += split(x, y, SLABS[s]!.run, s, tone);
    // one stone, no paving: where two slabs meet the tone turns, here a pale worn lip, there for a while a dark crack
    const meet = noise2(x / 13, y / 13, 88);
    if (s && edge < 1 && meet > 0.56) t = 0.1; else if (s && level && edge < 1.7 && meet < 0.5) t += tone > 0.45 ? 0.22 : 0.16;
    set(b, px0, py0, part, clamp01(Math.round(t * 9) / 9));
  });
  // long cracks through the slabs, and the mason's short strokes
  for (const c of [[[299, 271], [296, 282], [299, 293], [308, 306], [307, 319]], [[362, 256], [366, 272], [361, 290], [365, 312]], [[244, 214], [240, 226], [243, 238], [236, 249]], [[342, 268], [345, 280], [343, 300]]] as Point[][]) cut(b, c, 0.1, 0.12);
  for (let k = 0; k < 11; k++) { const [mx, my, wide] = k < 6 ? [274, 272, 12] : [330, 276, 9], x = mx + wide * 2 * (hash2(k, 1, 89) - 0.5), y = my + 9 * (hash2(k, 2, 89) - 0.5); cut(b, [[x, y], [x - 1 - 2 * hash2(k, 4, 89), y + 3 + 5 * hash2(k, 3, 89)]], 0.3); }
}

/** She bows a little the way she looks: the higher a row of her head, the further to the right it lies. */
const bowed = (y: number): number => (102 - y) * 0.09;
/** Her face in three quarters: the near side from the hair to the chin, then up the far side past lips, cheek and the hollow of the eye. */
const FACE: readonly Point[] = [[294, 76], [290, 83], [288.6, 91], [290, 98], [293.6, 103.6], [299, 108.4], [303.4, 111.4], [307, 111.8], [309.8, 109.6], [311.4, 105.6], [313, 101.6], [315, 97.4], [315.8, 93.4], [314.6, 89.4], [315.6, 85.4], [314.6, 80], [311, 76]];
/** The mass of her hair behind neck and jaw: rock left standing between her head and her shoulders, with a few long grooves in it. */
function mane(b: Block): void {
  const part = ++b.parts, edge: readonly Point[] = [[284, 92], [281, 100], [280.6, 108], [282, 118], [292, 126], [322, 124], [325, 116], [324, 106], [322, 92]];
  b.low.add(part);
  over(278, 90, 328, 127, (x, y, px, py) => {
    if (!inside(edge, x + 0.5, y + 0.5)) return;
    const u = (x - 303) / (17 + (y - 92) * 0.12), lane = u * 6 + 0.5 * noise2(y / 9, 4, 96), f = ((lane % 1) + 1) % 1;
    set(b, px, py, part, f < 0.24 ? 0.3 : plane(0.4 - u * 0.45 - (Math.abs(u) < 0.62 ? 0.3 : 0) + (f < 0.5 ? 0.16 : 0)));
  });
}
/** The shade her face throws on hair and throat: it keeps the long line of her cheek and jaw. */
function jaw(b: Block, face: number): void {
  over(284, 80, 324, 118, (_, y, x, py) => {
    const i = idx(x, py), own = b.part[i]!;
    if (!own || own === face) return;
    const at = (dx: number, dy: number): boolean => b.part[idx(x + dx, py + dy)] === face;
    if (at(1, 0) || at(0, -1) || at(-1, 0)) b.tone[i] = y < 97 && at(1, 0) ? 0.42 : 0.2; else if (y > 100 && (at(0, -2) || at(-1, -2) || at(1, -2))) b.tone[i] = Math.min(b.tone[i]!, 0.38);
  });
}
/** Her head: hair parted under the wreath and swept back over the ear, a soft long face, the eyes closed, the trace of a smile. */
function head(b: Block): void {
  const hair = ++b.parts, face = ++b.parts;
  b.low.add(hair); b.low.add(face);
  over(278, 66, 327, 108, (x, y, px, py) => {
    const own = x - bowed(y), u = (own + 0.5 - 300.5) / (19 - 0.005 * Math.max(0, y - 90) ** 2), v = (y + 0.5 - 90) / 22;
    if (u * u + v * v > 1) return;
    // strands from the parting back and down to where the plait begins
    const strand = Math.sin(Math.atan2(y - 62, 322 - own) * 24 + 0.9 * noise2(own / 7, 1, 91));
    set(b, px, py, hair, strand < -0.78 ? 0.38 : plane(0.42 - u * 0.5 - v * 0.3 + 0.14 * strand));
  });
  over(286, 76, 322, 113, (x, y, px, py) => {
    const own = x - bowed(y);
    if (!inside(FACE, own + 0.5, y + 0.5)) return;
    // few and soft planes: the lit front, the near cheek turning back to the hair, the far cheek in half shade
    const back = 291.6 + 0.04 * (y - 93) ** 2 * (y > 93 ? 0.7 : 0.25), far = 312.2 - 0.022 * (y - 90) ** 2 * (y > 90 ? 1 : 0.2);
    let t = 0.86;
    if (own < back) t = 0.74; else if (own > far) t = 0.6;
    if (Math.hypot((own - 297.4) / 4.2, (y - 96) / 3) < 1) t = 0.95;
    if (y < 80) t -= 0.24; if (y > 109.4 - (306 - own) * 0.4 && own < 309) t = 0.66;
    set(b, px, py, face, t);
  });
  jaw(b, face);
  // from here on pixel by pixel, before she bows
  const dab = (tone: number, ...at: readonly (readonly [number, number, number?])[]): void => { for (const [x, y, n = 1] of at) for (let k = 0; k < n; k++) { const i = idx(x + k + Math.round(bowed(hy(y)) * U), y); if (b.part[i] === face) b.tone[i] = tone; } };
  // the brows: thin high arches, the near one running on into the nose
  dab(0.46, [300, 138], [301, 137, 4], [305, 138]); dab(0.46, [312, 137, 2], [314, 138]);
  // the sockets, then the lids, round and pale
  dab(0.76, [301, 139, 5], [307, 139], [312, 139, 3]); dab(0.96, [301, 141, 4], [300, 142, 6]); dab(0.86, [302, 143, 4]); dab(0.78, [312, 140, 3], [312, 141, 3]);
  // where they close: long lashes, bent down like a bowl
  dab(0.14, [299, 142], [300, 143, 2], [302, 144, 4], [306, 143]);
  dab(0.14, [312, 142], [313, 143, 2], [315, 142]);
  dab(0.72, [302, 146, 3]);
  // the nose: slim and straight, its far side in shade
  for (let y = 139; y < 148; y++) { const bow = bowed(hy(y)) * U, x = Math.round(308 + (y - 139) * 0.3 + bow) - Math.round(bow); dab(0.97, [x, y]); dab(y < 142 ? 0.62 : 0.5, [x + 1, y]); }
  dab(0.97, [310, 147, 2]); dab(0.3, [309, 148]); dab(0.52, [310, 148, 2]);
  // the lips: small and full, the corners lifted
  dab(0.58, [308, 150], [310, 150]); dab(0.24, [306, 150], [312, 150]); dab(0.16, [307, 151, 5]); dab(0.76, [308, 152, 3]); dab(0.58, [308, 153, 3]); dab(0.95, [308, 155, 2]);
}

/** One flower of the wreath as a carver cuts it: `o` its heart. */
const FLOWERS = [
  ['.h.h.', 'hhkhh', 'hkokh', 'mhkhm', '.m.m.'],
  ['..hh.', 'hhkh.', 'hkokh', '.hkhm', '..mm.'],
  ['.hh..', 'hhkhm', '.kokh', 'hhkhm', '.mm.m'],
] as const;
function wreath(b: Block): void {
  const spots: readonly (readonly [number, number, number, number])[] = [[285, 82, 1, -0.04], [321, 81, 1, -0.3], [287, 76, 0, 0.02], [320, 76, 2, -0.26], [293, 80, 2, 0.05], [316, 80, 0, -0.14], [301, 77, 1, 0.04], [309, 79, 2, -0.04]];
  const at = spots.map(([x, y, k, dark]) => ({ x: Math.floor(pxOf(x)), y: Math.floor(pyOf(y)) - 2, k, dark, wide: Math.abs(x - 303) > 14 ? 2 : 4 }));
  // leaves between the flowers
  for (const { x, y, k, dark, wide } of at) { const part = ++b.parts; for (const s of [-1, 1]) for (let t = 0; t < wide; t++) for (let v = -1; v <= (t < 3 ? 1 : 0); v++) set(b, x + s * (2 + t), y + 1 + Math.round((k - 1) * t * 0.4) + v, part, v < 0 ? 0.56 + dark : 0.32 + dark * 0.5); }
  for (const { x, y, k, dark } of at) { const part = ++b.parts; FLOWERS[k]!.forEach((row, j) => [...row].forEach((ch, i) => { const t = { h: 0.9, m: 0.66, k: 0.44, o: 0.16 }[ch]; if (t) set(b, x - 2 + i, y - 2 + j, part, clamp01(t + dark)); })); }
}

/** The row at which the boulder begins under her robe: lowest in front of her, high at both sides. */
const ROCK_RIM: readonly Point[] = [[268, 212], [278, 222], [290, 239], [304, 252], [318, 246], [330, 231], [342, 212], [352, 204]];
const EDGE_OF_ROCK = (x: number): number => EDGE(ROCK_RIM, x);

function carve(): { b: Block; stone: number } {
  const b: Block = { part: new Uint8Array(W * H), tone: new Float32Array(W * H), iron: new Uint8Array(W * H), parts: 0, low: new Set() };
  // the arms: from the shoulder out to the elbow and in again to the wrist under the pan; the robe's edge lies over them
  const arm = (bones: readonly Bone[], lift: number): number => limb(b, bones.map(([out, y, r]): Bone => [MIDDLE + out, y, r]), lift);
  // the far arm and hand first: the pan's bowl stands before them
  hand(b, FAR_HAND, 324, 97, arm([[17, 126, 6.8], [27, 115, 8.4], [35.4, 102, 7.6], [36.4, 90, 7], [33, 77, 5.8], [27.8, 67, 4.8], [24, 58, 4.1]], -0.16));
  pan(b);
  robe(b);
  hand(b, NEAR_HAND, 275, 97, arm([[-18.5, 127, 8.2], [-28.6, 115, 9.7], [-37, 102, 8.8], [-38, 90, 8.1], [-34, 77, 6.8], [-28, 67, 5.4], [-22.8, 59, 4.8]], 0.06));
  mane(b);
  const throat = limb(b, [[304.5, 102, 6.6], [304.5, 111, 6.6], [305.5, 117, 7.6]], -0.34);
  b.low.add(throat);
  const cloth = ++b.parts;
  for (const one of SLEEVES) sleeve(b, one, cloth);
  bodice(b, throat, cloth);
  rope(b);
  // both plaits lie on her: the near one broke off above the rope, the far one runs on down over rope and robe
  plait(b, [[287, 104, 4.6], [288, 113, 4.9], [290, 126, 5], [291, 136, 4.9], [291.6, 145, 4.7]], 0.02, true);
  plait(b, [[319, 104, 4.4], [321, 114, 4.7], [322.6, 128, 4.9], [321.6, 144, 4.8], [321.6, 160, 4.7], [324, 176, 4.3], [326, 190, 3.2], [326.6, 196, 1.8]], -0.08);
  head(b); wreath(b);
  // no pinholes: a lone pixel of sky between two parts is a cut in the stone
  for (let i = W; i < b.part.length - W; i++) if (!b.part[i] && b.part[i - 1] && b.part[i + 1] && b.part[i - W] && b.part[i + W]) { b.part[i] = b.part[i - 1]!; b.tone[i] = 0.16; b.iron[i] = b.iron[i - 1]!; }
  const base: Block = { part: new Uint8Array(W * H), tone: new Float32Array(W * H), iron: new Uint8Array(W * H), parts: b.parts, low: new Set() };
  boulder(base);
  b.parts = base.parts;
  // where the carving stops: her folds flatten, stroke by stroke, and are the raw boulder
  for (let i = 0; i < b.part.length; i++) {
    const y = hy(Math.floor(i / W) + Y0), x = hx((i % W) + X0);
    if (!base.part[i]) continue;
    const turned = b.part[i] ? clamp01((y - EDGE_OF_ROCK(x)) / 20 + 0.5 + 1.1 * (noise2(x / 3.2, y / 13, 92) - 0.5)) : 1;
    if (turned >= 0.72) { b.part[i] = base.part[i]!; b.tone[i] = base.tone[i]!; b.iron[i] = 0; } else if (turned > 0.2) b.tone[i] = b.tone[i]! + (base.tone[i]! - b.tone[i]!) * turned;
  }
  const stone = base.parts;
  return { b, stone };
}

/** The dark at the cliff's foot where it stands on the deck, open here and there. */
const footed = (x: number, y: number, t: number): number => (x < 232 && y > 210 && y < 264 && noise2(x / 3, y / 5, 97) > 0.36 ? 0.22 : t);
/** Weather on the stone: worn pits, lichen in lone specks, and dark weed low down where the sea comes up. */
function weathered(x: number, y: number, tone: number): number {
  const face = y > 80 && y < 112 && x > 288 && x < 318, t = noise2(x / 1.7, y / 1.7, 93) > 0.87 && !face ? tone - 0.12 : tone;
  if (y > 304 && noise2(x / 5, y / 4, 96) > 0.66 + (320 - y) * 0.02) return of(F.bush, 0.14 + 0.3 * t);
  if (y > 262 && t > 0.4 && noise2(x / 12 + 3, y / 9, 94) > 0.6 && hash2(x, y, 95) > 0.92) return of(F.far, 0.05 + 0.5 * t);
  return of(F.crag, clamp01(t));
}

/** Paints her; what lies behind must be there already. */
export function paintStatue(put: Put): void {
  const { b, stone } = carve();
  for (let y = Y0; y < Y0 + H; y++) for (let x = X0; x < X0 + W; x++) {
    const i = idx(x, y), own = b.part[i]!, mx = hx(x), my = hy(y);
    if (!own) continue;
    const beside = [x > X0 ? b.part[i - 1]! : 0, b.part[i + 1] ?? 0, b.part[i - W] ?? 0, b.part[i + W] ?? 0], run = b.iron[i] ? F.iron : F.crag;
    // no line where the pier runs into the rock: there stone goes over into stone
    if (beside.includes(0) && my < 318 && !(own === stone && mx < 274 && my < 264)) { put(x, y, b.iron[i] ? R.iron[0]! : R.crag[0]!); continue; }
    if (beside.some((p) => p > own && p !== stone && !b.low.has(p)) && own !== stone || (own === stone && beside.some((p) => p && p < own) && noise2(x / 6, y / 6, 98) > 0.45)) { put(x, y, b.iron[i] ? R.iron[0]! : of(F.crag, 0.1)); continue; }
    const t = b.tone[i]!;
    if (b.iron[i] === 2) { put(x, y, of(F.rust, clamp01(t * 0.9 + 0.12))); continue; }
    if (!b.iron[i]) { put(x, y, weathered(mx, my, own === stone && !beside[0] ? footed(mx, my, t) : t)); continue; }
    put(x, y, of(run, clamp01(t)));
  }
}
