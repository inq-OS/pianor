import { clamp01 } from '../paint/ease.ts';
import { fbm, hash2, noise2 } from '../paint/noise.ts';
import { F, of, R } from './pierInks.ts';

/**
 * The worshipper of the seas at the end of the pier (`shelf/docs/keri/scene-port.md`): a woman carved out of one huge
 * boulder, calm above and storm below. Her eyes are closed and she lifts the firepan clear of her head; round her knees
 * the stone breaks in waves, and under them it is the raw boulder still. Drawn as a carver works, part by part, each
 * round thing in a few flat planes (art-direction rule 12), in the pixels of the pier's picture. The light comes from the upper left.
 */

type Put = (x: number, y: number, colour: number) => void;
type Point = readonly [number, number];
/** A point of a limb: its column, its row and the limb's half width there. */
type Bone = readonly [number, number, number];

/** The part of the picture she fills. */
const X0 = 200, Y0 = 0, W = 210, H = 340;
const LIGHT = [-0.62, -0.6, 0.5] as const;

/** What each pixel of her is: which part, how light (0 to 1), and whether it is iron. */
interface Block { part: Uint8Array; tone: Float32Array; iron: Uint8Array; parts: number }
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

/** A limb along its bones: a lit side, a broad face, a shaded side, their borders brushed along it. */
function limb(b: Block, bones: readonly Bone[], lift = 0, part = ++b.parts): number {
  const near = new Float32Array(W * H).fill(9);
  for (let t = 0; t <= 1; t += 0.003) {
    const [x, y, r] = along(bones, t) as [number, number, number], [qx, qy] = along(bones, Math.min(1, t + 0.02)) as [number, number, number], len = Math.hypot(qx - x, qy - y) || 1, dx = (qx - x) / len, dy = (qy - y) / len;
    for (let py = Math.floor(y - r); py <= y + r + 1; py++) for (let px = Math.floor(x - r); px <= x + r + 1; px++) {
      const i = idx(px, py), nx = (px + 0.5 - x) / r, ny = (py + 0.5 - y) / r, d = Math.hypot(nx, ny);
      if (i < 0 || d > 1 || d >= near[i]!) continue;
      near[i] = d;
      const over = nx * -dy + ny * dx, k = d < 0.4 ? 0.35 : 0.86 / (d || 1) * Math.min(1, 0.55 + d * 0.5), ax = nx * k, ay = ny * k, az = Math.sqrt(Math.max(0, 1 - ax * ax - ay * ay));
      const brush = 0.3 * (fbm((px * dx + py * dy) / 9 + part * 7, over * r / 2.2, 2, 31) - 0.5);
      set(b, px, py, part, clamp01(plane(ax * LIGHT[0] + ay * LIGHT[1] + az * LIGHT[2] + lift + brush)));
    }
  }
  return part;
}

/** A line cut into the stone, `tone` deep; it lies on whatever part is there. */
function cut(b: Block, line: readonly Point[], tone: number, broken = 0): void {
  for (let t = 0; t <= 1; t += 0.002) {
    const [x, y] = along(line, t) as [number, number], i = idx(Math.floor(x), Math.floor(y));
    if (i >= 0 && b.part[i] && hash2(Math.floor(x / 2), Math.floor(y / 2), 41) >= broken) b.tone[i] = tone;
  }
}

/** The firepan: hammered iron seen a little from below, a thick rolled rim with rivets, the bowl in plates, charred wood over its edge. */
function pan(b: Block): void {
  const part = ++b.parts, cx = 308, rim = 20;
  // what is left of the last fire: a few charred ends
  for (const [x0, y0, x1, y1, r] of [[292, 18, 284, 11, 3.2], [306, 18, 299, 8, 3.6], [312, 18, 325, 10, 3.4]] as const) limb(b, [[x0, y0, r], [x1, y1, r * 0.8]], -0.75);
  for (let y = 13; y <= 51; y++) for (let x = 250; x <= 366; x++) {
    const u = (x + 0.5 - cx) / 56, lip = rim + 3.2 * Math.sqrt(Math.max(0, 1 - u * u)) - 2.4 + 0.5 * (noise2(x / 9, 2, 51) - 0.5);
    if (Math.abs(u) > 1) continue;
    const back = rim - 3.4 * Math.sqrt(1 - u * u) - 1, bowl = lip + 4 + 26 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u) / 0.955, 2.3)), 0.72);
    if (y < back) continue;
    if (y < lip) { set(b, x, y, part, 0.12, 1); continue; }
    if (y < lip + 4.4) {
      // the rolled rim, its upper edge catching the sky
      const v = (y - lip) / 4.4, rivet = Math.abs(((x + 400) % 11) - 5) < 1 && v > 0.3 && v < 0.75;
      set(b, x, y, part, rivet ? (((x + 400) % 11) < 5.5 ? 0.98 : 0.6) : clamp01((v < 0.24 ? 0.92 : v < 0.66 ? 0.56 : 0.2) - 0.24 * clamp01(u) + 0.12 * (noise2(x / 4, y, 52) - 0.5)), 1);
      continue;
    }
    if (y > bowl || Math.abs(u) > 0.955) continue;
    const v = (y - lip) / Math.max(1, bowl - lip), turn = Math.asin(Math.max(-1, Math.min(1, u / (0.98 - 0.35 * v * v)))), plate = Math.floor((turn + Math.PI / 2) / 0.42 + 0.3), seam = Math.abs(((turn + Math.PI / 2) / 0.42 + 0.3) % 1 - 0.02) < 0.05;
    const dent = noise2(x / 5, y / 4, 53), l = 0.66 - 0.42 * Math.sin(turn + 0.75) - 0.34 * v + 0.1 * (hash2(plate, 3, 54) - 0.5) + 0.26 * (dent - 0.5);
    const glow = v > 0.86 ? 0.1 : 0;
    set(b, x, y, part, seam ? 0.06 : clamp01((l > 0.62 ? 0.72 : l > 0.42 ? 0.5 : l > 0.24 ? 0.34 : 0.18) + glow), 1);
  }
  // rust weeps from the rivets
  for (let k = 0; k < 13; k++) { const x = 262 + k * 7.6 + 3 * hash2(k, 1, 55), long = 4 + 13 * hash2(k, 2, 55); if (hash2(k, 5, 55) > 0.72) for (let y = 25; y < 25 + long; y++) { const i = idx(Math.round(x + 0.6 * noise2(y / 4, k, 56)), y); if (i >= 0 && b.part[i] === part && b.iron[i]) b.iron[i] = 2; } }
}

/** A hand under the pan: the palm, four fingers spread out and up along the bowl, the thumb the other way. */
function hand(b: Block, x: number, y: number, way: 1 | -1, arm: number): void {
  const p = (dx: number, dy: number, r: number): Bone => [x + way * dx, y + dy, r];
  limb(b, [p(-4, 1, 2.2), p(-9, 0.5, 2), p(-12, -2.5, 1.5)], 0);
  limb(b, [p(-2, 4, 5), p(2, 1, 5.4), p(5, -0.5, 4.2)], way < 0 ? 0.05 : -0.1, arm);
  for (const [a, c, d] of [[-3, -7, 0.08], [-1, -5, -0.02], [1.2, -2.6, 0.05], [3, 0.4, -0.12]] as const) limb(b, [p(5, a, 1.9), p(11, c + 0.8, 1.9), p(17 - Math.abs(c + 4) * 0.5, c - 0.4, 1.4)], d);
}

/** A plait: fat strands laid over one another left and right, each a leaf of stone with two grooves. */
function plait(b: Block, line: readonly Bone[], beads: number, lift: number): void {
  for (let k = beads - 1; k >= 0; k--) {
    const t = (k + 0.5) / beads, [x, y, r] = along(line, t) as [number, number, number], [qx, qy] = along(line, Math.min(1, t + 0.03)) as [number, number, number], side = k % 2 ? 1 : -1;
    const ang = Math.atan2(qy - y, qx - x) - side * 0.62, c = Math.cos(ang), s = Math.sin(ang), part = ++b.parts, ox = x + side * r * 0.42 * Math.sin(ang + side * 0.62), oy = y - side * r * 0.42 * Math.cos(ang + side * 0.62);
    for (let py = Math.floor(oy - r * 1.4); py <= oy + r * 1.4; py++) for (let px = Math.floor(ox - r * 1.4); px <= ox + r * 1.4; px++) {
      const dx = px + 0.5 - ox, dy = py + 0.5 - oy, u = (dx * c + dy * s) / (r * 1.25), v = (-dx * s + dy * c) / (r * 0.78), d = u * u + v * v;
      if (d > 1) continue;
      const nx = dx / r * 0.8, ny = dy / r * 0.8, groove = Math.abs(v - 0.34 * (1 - u * u)) < 0.13 || Math.abs(v + 0.34 * (1 - u * u)) < 0.13;
      const l = plane(nx * LIGHT[0] + ny * LIGHT[1] + 0.8 * LIGHT[2] + lift);
      set(b, px, py, part, clamp01(l - (groove ? 0.2 : 0)));
    }
  }
}

const EDGE = (line: readonly Point[], y: number): number => { if (y <= line[0]![0]) return line[0]![1]; for (let i = 1; i < line.length; i++) if (y <= line[i]![0]) { const q = (k: number): number => line[Math.max(0, Math.min(line.length - 1, k))]![1]; return bend(q(i - 2), q(i - 1), q(i), q(i + 1), (y - line[i - 1]![0]) / (line[i]![0] - line[i - 1]![0])); } return line[line.length - 1]![1]; };

/** Her bodice: cloth that hangs wet from her shoulders and is gathered at the rope; above it her throat. Rows, then the left and the right edge. */
const BODY_L: readonly Point[] = [[112, 292], [117, 286], [122, 281], [130, 279.5], [140, 280], [150, 283], [160, 285], [168, 285]], BODY_R: readonly Point[] = [[112, 318], [117, 324], [122, 329], [130, 330.5], [140, 330], [150, 328], [160, 328], [168, 329]];
function bodice(b: Block): void {
  const part = ++b.parts, skin = ++b.parts;
  for (let y = 112; y < 168; y++) for (let x = 276; x < 334; x++) {
    const l = EDGE(BODY_L, y), r = EDGE(BODY_R, y), u = (x + 0.5 - l) / (r - l);
    if (u < 0 || u > 1) continue;
    const deep = 141 - 0.036 * (x - 303) ** 2 - 0.5 * Math.abs(x - 303);
    if (y < deep) { const turned = (0.42 - u) * 1.3; set(b, x, y, skin, plane(0.44 + turned * 0.7 - (y < 119 ? 0.6 : 0) + 0.12 * (noise2(x / 6, y / 4, 61) - 0.5))); continue; }
    // the folds run from each shoulder in to the rope; under her breast they fall into shade
    const side = u < 0.5 ? -1 : 1, down = (y - 116) / 52, to = 0.5 + side * (0.05 + 0.3 * (Math.abs(u - 0.5) * 2)), lane = (u - to * down * 0.35) * 31 + 1.2 * noise2(y / 14, side + 3, 62), ridge = Math.sin(lane), breast = Math.hypot((u - (side < 0 ? 0.3 : 0.7)) / 0.25, (y - 139) / 13);
    let t = 0.46 + (0.44 - u) * 0.95 + 0.2 * ridge;
    if (breast < 1) t += 0.26 * (1 - breast) - 0.3 * clamp01((y - 141) / 9);
    else if (y > 146) t -= 0.26 * clamp01(1 - (y - 150) / 9);
    set(b, x, y, part, ridge < -0.8 && hash2(Math.floor(lane / 6.28), 3, 63) > 0.2 ? 0.2 : plane(t));
  }
}

/** Her robe: narrow at the rope, long folds that spread a little and stand in the waves. */
const ROBE_L: readonly Point[] = [[164, 286], [180, 285], [200, 282], [220, 278], [250, 272]], ROBE_R: readonly Point[] = [[164, 328], [180, 332], [200, 337], [220, 342], [250, 349]];
function robe(b: Block): void {
  const part = ++b.parts;
  for (let y = 164; y < 252; y++) for (let x = 268; x < 352; x++) {
    const l = EDGE(ROBE_L, y), r = EDGE(ROBE_R, y), u = (x + 0.5 - l) / (r - l);
    if (u < 0 || u > 1) continue;
    const down = (y - 164) / 88, bendy = u + 0.02 * Math.sin(y / 17 + u * 4), lane = (bendy + 0.05 * Math.sin(bendy * 11 + 1)) * 7, n = Math.floor(lane), f = lane - n, starts = hash2(n, 2, 64) * 0.28;
    const ridge = down < starts ? 0 : (f < 0.16 ? -1 : f < 0.52 ? 0.9 : f < 0.8 ? 0.1 : -0.5) * Math.min(1, (down - starts) * 7);
    const t = 0.5 + (0.4 - u) * 0.9 + 0.34 * ridge - 0.3 * clamp01(1 - (y - 169) / 5) + 0.14 * (fbm(x / 3, y / 16, 2, 65) - 0.5);
    set(b, x, y, part, f < 0.12 && down > starts + 0.04 && noise2(y / 14, n, 66) > 0.12 ? 0.16 : plane(t));
  }
}

/** The ship's rope round her waist, laid of three strands, its knot and two hanging ends. */
function rope(b: Block): void {
  const lay = (line: readonly Bone[], from: number): void => {
    const part = ++b.parts; let far = from, [ox, oy] = along(line, 0) as [number, number, number];
    for (let t = 0; t <= 1; t += 0.002) {
      const [x, y, r] = along(line, t) as [number, number, number]; far += Math.hypot(x - ox, y - oy); [ox, oy] = [x, y];
      const [qx, qy] = along(line, Math.min(1, t + 0.02)) as [number, number, number], len = Math.hypot(qx - x, qy - y) || 1, nx = -(qy - y) / len, ny = (qx - x) / len;
      for (let v = -1; v <= 1; v += 0.12) { const twist = (((far + v * r * 1.1) / 3.6) % 1 + 1) % 1, up = v * (nx * LIGHT[0] + ny * LIGHT[1]); set(b, Math.floor(x + nx * v * r), Math.floor(y + ny * v * r), part, twist < 0.3 ? 0.16 : clamp01(0.62 + 0.36 * up + (twist > 0.6 ? 0.14 : 0) - (x > 318 ? 0.16 : 0))); }
    }
  };
  lay([[283, 163, 3], [292, 167.5, 3.2], [306, 169, 3.3], [320, 167.5, 3.2], [330, 163, 3]], 0);
  lay([[309, 171, 2], [311, 182, 2], [309, 194, 1.9], [312, 203, 1.9]], 1); lay([[314, 171, 2], [318, 180, 2], [317, 190, 1.8]], 2);
  for (const [x, y] of [[312, 206], [317, 193]] as const) limb(b, [[x, y - 1, 2.4], [x + 0.5, y + 4, 1.6]], 0.05);
  limb(b, [[309, 167, 4], [315, 169, 4.2]], 0.1);
}

/**
 * A wave cut in stone, rolled up at its crest as the clouds over Keri are (`curlCloud.ts`), so that it reads as water and never
 * as a paw: `back` is its outer line from the foot over the crest to the top of the roll, `belly` the inner one to the
 * roll's side, `roll` the roll's middle and radius. Flow lines run up it and wind into the roll.
 */
interface Wave { back: readonly Point[]; belly: readonly Point[]; roll: Bone; froth: number; lift: number; seed: number }
const WAVES: readonly Wave[] = [
  { back: [[362, 262], [364, 240], [361, 219], [350, 201], [334, 192]], belly: [[322, 262], [338, 247], [346, 231], [346, 216], [340, 206]], roll: [331, 204.5, 12.5], froth: 13, lift: -0.14, seed: 1 },
  { back: [[297, 262], [293, 240], [287, 221], [276, 205], [262, 196.5]], belly: [[254, 262], [268, 248], [275, 234], [275, 220], [269, 210]], roll: [259.5, 208, 11.5], froth: 9, lift: 0.02, seed: 2 },
  { back: [[376, 296], [374, 276], [369, 257], [360, 241], [345, 231.5]], belly: [[338, 296], [350, 282], [356, 268], [356, 256], [351, 247]], roll: [341.5, 243.5, 12], froth: 8, lift: -0.1, seed: 4 },
  { back: [[338, 290], [331, 263], [322, 240], [308, 222], [289, 213]], belly: [[276, 290], [294, 270], [303, 253], [303, 239], [296, 229]], roll: [285, 228, 15], froth: 15, lift: 0.06, seed: 3 },
];
function wave(b: Block, w: Wave): void {
  const part = ++b.parts, [cx, cy, cr] = w.roll, at = (t: number, m: number): Point => { const [ax, ay] = along(w.back, t) as [number, number], [bx, by] = along(w.belly, t) as [number, number]; return [ax + (bx - ax) * m, ay + (by - ay) * m]; };
  const put = (x: number, y: number, tone: number): void => { const i = idx(x, y); if (i >= 0 && b.part[i] !== part) set(b, x, y, part, clamp01(tone)); };
  // the hollow under the roll, where the sheet turns away from the light
  const foot = at(0.3, 1), hollow: Point[] = [[cx - cr * 0.3, cy + cr * 0.7], [cx + cr * 0.9, cy], ...[0.85, 0.7, 0.55, 0.4].map((t) => at(t, 1)), foot, [cx + cr * 0.75, cy + cr * 1.9], [cx + cr * 0.35, cy + cr * 1.35]];
  for (let t = 0; t <= 1; t += 0.0016) for (let m = 0; m <= 1; m += 0.01) {
    const [x, y] = at(t, m), top = clamp01((t - 0.3) / 0.4), swell = Math.sin(m * 15 + w.seed);
    // its back lies in the light near the crest; toward the hollow it turns dark
    put(Math.floor(x), Math.floor(y), plane(0.3 + 0.36 * top * (1 - m) + 0.2 * swell + 0.12 * (1 - m) - 0.62 * clamp01((m - 0.66) / 0.34) * (0.45 + 0.55 * top) + w.lift));
  }
  // the roll: one round thing, lit from above
  for (let y = Math.floor(cy - cr); y <= cy + cr; y++) for (let x = Math.floor(cx - cr); x <= cx + cr; x++) {
    const dx = (x + 0.5 - cx) / cr, dy = (y + 0.5 - cy) / cr, d = Math.hypot(dx, dy);
    if (d <= 1) set(b, x, y, part, plane(0.36 + 0.5 * (dx * LIGHT[0] + dy * LIGHT[1]) + 0.16 * (1 - d) + w.lift));
  }
  for (let y = Math.floor(cy); y < cy + cr * 2.4; y++) for (let x = Math.floor(cx - cr); x < cx + cr * 1.6; x++) if (inside(hollow, x + 0.5, y + 0.5)) put(x, y, 0.2 + 0.1 * noise2(x / 3, y / 5, 74));
  // the flow lines, up the sheet and over the crest; two of them wind on into the roll
  for (const m of [0.14, 0.29, 0.45, 0.6, 0.75]) cut(b, [0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => at(t, m + 0.02 * Math.sin(t * 9 + w.seed))), m > 0.6 ? 0.1 : 0.22, 0.05);
  for (let t = 0; t <= 1; t += 0.002) {
    const a = -Math.PI * 0.42 - t * 2 * Math.PI * 1.35, far = cr * (0.84 - 0.74 * t), i = idx(Math.floor(cx + far * Math.cos(a)), Math.floor(cy + far * Math.sin(a)));
    if (i >= 0 && b.part[i] === part) b.tone[i] = 0.16;
    const lit = idx(Math.floor(cx + (far - 1.4) * Math.cos(a)), Math.floor(cy + (far - 1.4) * Math.sin(a)));
    if (Math.sin(a) > 0.1 && lit >= 0 && b.part[lit] === part && b.tone[lit]! > 0.2) b.tone[lit] = clamp01(b.tone[lit]! + 0.06);
  }
  // froth along the crest, a row of small round drops as an old carver cuts foam: biggest at the lip
  for (let k = 0; k < w.froth; k++) {
    const u = k / w.froth, a = -Math.PI * (0.62 + 0.62 * (1 - u * 1.9)), on = u < 0.53, [bx, by] = along(w.back, 1 - (u - 0.53) * 0.95) as [number, number];
    const x = on ? cx + (cr + 0.4) * Math.cos(a) : bx, y = on ? cy + (cr + 0.4) * Math.sin(a) : by, q = 2.7 - 1.3 * u + 0.5 * hash2(k, w.seed, 73);
    for (let py = Math.floor(y - q); py <= y + q; py++) for (let px = Math.floor(x - q); px <= x + q; px++) { const dx = (px + 0.5 - x) / q, dy = (py + 0.5 - y) / q; if (Math.hypot(dx, dy) <= 1) set(b, px, py, part, dx + dy > 0.95 ? 0.3 : plane(0.72 + 0.3 * (dx * LIGHT[0] + dy * LIGHT[1]) + w.lift)); }
  }
}

/** The raw boulder, slab by slab: its corners, how light it lies, and which way the brush ran on it. */
const SLABS: readonly { at: readonly Point[]; tone: number; run: Point }[] = [
  // what lies under them all, so that no gap shows the sea
  { at: [[228, 208], [272, 204], [352, 206], [377, 230], [381, 256], [382, 314], [240, 319], [240, 280], [228, 262]], tone: 0.4, run: [0.3, 1] },
  // the cliff at the pier's end, cut from the same stone
  { at: [[225, 206], [233, 199], [246, 201], [258, 196], [272, 202], [280, 212], [268, 214], [254, 210], [240, 213], [227, 212]], tone: 0.88, run: [1, 0.1] },
  { at: [[226, 211], [240, 212], [243, 238], [239, 264], [227, 262], [224, 238]], tone: 0.66, run: [0.08, 1] },
  { at: [[240, 212], [254, 209], [268, 213], [282, 213], [284, 250], [262, 256], [239, 264], [243, 238]], tone: 0.4, run: [0.1, 1] },
  { at: [[226, 261], [240, 257], [254, 256], [252, 270], [242, 283], [230, 276]], tone: 0.8, run: [1, 0.5] },
  // the boulder's right shoulder, the shade side
  { at: [[338, 232], [352, 204], [366, 214], [377, 230], [381, 256], [366, 250], [352, 242]], tone: 0.5, run: [0.7, 0.8] },
  { at: [[352, 242], [366, 250], [381, 256], [383, 290], [379, 314], [346, 320], [357, 283]], tone: 0.24, run: [0.25, 1] },
  { at: [[318, 262], [336, 240], [353, 241], [357, 283], [340, 262]], tone: 0.72, run: [0.5, 0.9] },
  { at: [[310, 276], [319, 261], [340, 261], [357, 283], [346, 320], [340, 290]], tone: 0.5, run: [0.3, 1] },
  { at: [[299, 284], [298, 270], [311, 274], [341, 289], [346, 320], [331, 320]], tone: 0.62, run: [0.9, 0.6] },
  { at: [[282, 299], [300, 282], [332, 320], [280, 320]], tone: 0.36, run: [-0.5, 1] },
  { at: [[252, 268], [262, 252], [274, 248], [284, 255], [281, 262], [264, 264], [243, 282]], tone: 0.9, run: [1, -0.5] },
  { at: [[279, 260], [284, 253], [300, 271], [299, 284], [283, 300]], tone: 0.86, run: [0.3, 1] },
  { at: [[242, 281], [263, 262], [281, 262], [284, 300], [262, 284]], tone: 0.56, run: [0.6, 0.9] },
  { at: [[243, 280], [263, 284], [283, 299], [281, 320], [238, 320]], tone: 0.34, run: [0.2, 1] },
];
function boulder(b: Block): void {
  const worn = (x: number, y: number): Point => [x + 0.5 + 3.4 * (noise2(x / 9, y / 9, 81) - 0.5) + 1.4 * (noise2(x / 3, y / 3, 82) - 0.5), y + 0.5 + 3.4 * (noise2(x / 9, y / 9, 83) - 0.5) + 1.4 * (noise2(x / 3, y / 3, 84) - 0.5)];
  const part = ++b.parts;
  for (let y = 190; y < 322; y++) for (let x = 218; x < 390; x++) {
    // it stands on a round floor: its foot curves up to the sides
    if (y > 321 - 13 * ((x - 300) / 80) ** 2) continue;
    const [px, py] = worn(x, y);
    let s = -1;
    SLABS.forEach((q, k) => { if (inside(q.at, px, py)) s = k; });
    if (s < 0) continue;
    const { at, tone, run: [ax, ay] } = SLABS[s]!, len = Math.hypot(ax, ay), go = (x * ax + y * ay) / len / 11, over = (y * ax - x * ay) / len / 2, sides = at.map((q, k) => off(px, py, q, at[(k + 1) % at.length]!)), edge = Math.min(...sides), k = sides.indexOf(edge), [qa, qb] = [at[k]!, at[(k + 1) % at.length]!], level = Math.abs(qb[0] - qa[0]) > Math.abs(qb[1] - qa[1]);
    let t = tone + 0.24 * (fbm(go + s * 9, over, 2, 85) - 0.5) + 0.14 * (fbm(x / 20, y / 20, 2, 86) - 0.5);
    // ledges broken out of the slab, a lit lip along its upper edges
    const step = fbm(x / 13 + s * 3, y / 7, 2, 87);
    if (Math.abs(step - 0.5) < 0.012 && tone < 0.8) t -= 0.24; else if (step > 0.5 && step < 0.56 && tone < 0.8) t += 0.14;
    // one stone, no paving: where two slabs meet the tone turns, here a pale worn lip, there for a while a dark crack
    const meet = noise2(x / 13, y / 13, 88);
    if (s && edge < 0.9 && meet > 0.56) t = 0.1; else if (s && level && edge < 1.7 && meet < 0.5) t += tone > 0.45 ? 0.22 : 0.16;
    set(b, x, y, part, clamp01(Math.round(t * 9) / 9));
  }
  // long cracks through the slabs, and the mason's short strokes under the waves
  for (const c of [[[268, 270], [272, 282], [266, 296], [271, 318]], [[318, 290], [322, 300], [317, 310]], [[362, 256], [366, 272], [361, 290], [365, 312]], [[248, 216], [251, 230], [247, 244]], [[342, 268], [345, 280], [343, 300]]] as Point[][]) cut(b, c, 0.1, 0.12);
  for (let k = 0; k < 46; k++) { const x = 252 + 92 * hash2(k, 1, 89), y = 262 + 0.09 * Math.abs(x - 285) + 17 * hash2(k, 2, 89) ** 1.5; cut(b, [[x, y], [x - 1.5, y + 3 + 2 * hash2(k, 3, 89)]], 0.2); }
}

/** Her head: hair parted under the wreath, the face lifted a little, the eyes closed. */
function head(b: Block): void {
  const hair = ++b.parts, face = ++b.parts;
  for (let y = 68; y < 104; y++) for (let x = 282; x < 327; x++) {
    const u = (x + 0.5 - 304) / (19 - 0.004 * Math.max(0, y - 92) ** 2), v = (y + 0.5 - 91) / 22.5;
    if (u * u + v * v > 1) continue;
    const strand = Math.sin((Math.atan2(x - 304, 118 - y) * 34) + 0.8 * noise2(y / 6, 1, 91));
    set(b, x, y, hair, strand < -0.72 ? 0.2 : plane(0.3 - u * 0.62 - v * 0.3 + 0.18 * strand - (Math.abs(u) > 0.5 && y > 88 ? 0.16 : 0)));
  }
  for (let y = 77; y < 113; y++) for (let x = 288; x < 319; x++) {
    const v = (y + 0.5 - 92) / (y < 92 ? 16 : 19), wide = 13.4 * (y < 94 ? 1 : 1 - 0.36 * ((y - 94) / 17) ** 1.7), u = (x + 0.5 - 303) / wide;
    if (Math.abs(u) ** 2.5 + Math.abs(v) ** 2.6 > 1) continue;
    // her brow, her cheeks and her jaw as planes; the side away from the light is one dark plane
    let t = 0.88 - 0.1 * Math.max(0, u) - 0.1 * clamp01((v - 0.35) * 2);
    if (u > 0.4 + 0.1 * Math.sin(v * 5)) t = 0.62; if (u > 0.7 + 0.05 * Math.sin(v * 6)) t = 0.44; if (u < -0.8) t = 0.74;
    if (v < -0.66) t -= 0.26; if (v > 0.8) t -= 0.18;
    set(b, x, y, face, t);
  }
  const dab = (tone: number, ...at: readonly (readonly [number, number, number?])[]): void => { for (const [x, y, n = 1] of at) for (let k = 0; k < n; k++) { const i = idx(x + k, y); if (b.part[i] === face) b.tone[i] = tone; } };
  // under the brows
  dab(0.68, [292, 86, 8], [291, 87, 3], [299, 87, 2]); dab(0.5, [306, 86, 8], [305, 87, 3], [313, 87, 2]);
  dab(0.34, [291, 85, 2], [293, 84, 2], [295, 83, 3], [298, 84, 2], [300, 85]); dab(0.24, [306, 85], [307, 84, 2], [309, 83, 3], [312, 84, 2], [314, 85, 2]);
  // the lids, round and pale, and where they close
  dab(0.95, [293, 88, 5], [292, 89, 7]); dab(0.8, [292, 90, 8]); dab(0.78, [307, 88, 5], [306, 89, 6]); dab(0.62, [306, 90, 8]);
  dab(0.12, [291, 90], [292, 91, 2], [294, 92, 4], [298, 91, 2], [300, 90]); dab(0.1, [305, 90], [306, 91, 2], [308, 92, 4], [312, 91, 2], [314, 90]);
  dab(0.7, [293, 94, 5]); dab(0.46, [308, 94, 5]);
  // the nose: a lit ridge, one dark side
  for (let y = 85; y < 98; y++) { dab(0.97, [302, y]); dab(y > 88 ? 0.5 : 0.62, [304 + (y > 93 ? 1 : 0), y]); if (y > 90) dab(0.84, [303, y]); }
  dab(0.97, [301, 96, 3], [301, 97, 3]); dab(0.84, [300, 97]); dab(0.44, [305, 97, 2], [306, 96]); dab(0.2, [301, 98], [304, 98, 2]); dab(0.52, [302, 98, 2], [302, 99, 2]);
  // the mouth, shut and at rest, the corners a hair up
  dab(0.5, [299, 101, 3], [303, 101, 4]); dab(0.6, [302, 101]); dab(0.14, [297, 101], [298, 102, 4], [302, 103], [303, 102, 5], [308, 101]);
  dab(0.92, [300, 104, 4]); dab(0.66, [304, 104, 3], [299, 103, 3], [303, 103, 4]); dab(0.42, [300, 106, 6]); dab(0.94, [299, 108, 4]);
}

/** One flower of the wreath as a carver cuts it: `o` its heart. */
const FLOWERS = [
  ['..hh...', '.hhh.hh', 'hhhkhhh', '.hkokh.', 'mhhkhm.', '.mm.mm.', '..m....'],
  ['...hh..', '.hhhhm.', 'hhkkhm.', 'hhkokhm', '.mhkhhm', '..mmmm.', '...m...'],
  ['.hh.h..', '.hhhhh.', '..kohh.', 'hhkkhm.', 'mhhhmm.', '..mm...'],
] as const;
function wreath(b: Block): void {
  const spots: readonly (readonly [number, number, number, number])[] = [[283, 81, 1, -0.04], [325, 82, 1, -0.3], [288, 76, 0, 0.02], [321, 76, 2, -0.26], [294, 80, 2, 0.05], [315, 79, 0, -0.14], [300, 77, 1, 0.04], [308, 80, 2, -0.06]];
  // leaves between the flowers
  for (const [x, y, k, dark] of spots) { const part = ++b.parts; for (const s of [-1, 1]) for (let t = 0; t < 6; t++) for (let v = -1; v <= 1; v++) if (Math.abs(v) < 2.2 - Math.abs(t - 2.5) * 0.6) set(b, x + s * (2 + t), y + 2 + Math.round((k - 1) * t * 0.4) + v, part, v < 0 ? 0.56 + dark : 0.32 + dark * 0.5); }
  for (const [x, y, k, dark] of spots) { const part = ++b.parts; FLOWERS[k]!.forEach((row, j) => [...row].forEach((ch, i) => { const t = { h: 0.9, m: 0.66, k: 0.4, o: 0.16 }[ch]; if (t) set(b, x - 3 + i, y - 3 + j, part, clamp01(t + dark)); })); }
}

function carve(): { b: Block; stone: number } {
  const b: Block = { part: new Uint8Array(W * H), tone: new Float32Array(W * H), iron: new Uint8Array(W * H), parts: 0 };
  pan(b);
  // the plait that broke: it ends over the boulder's side
  plait(b, [[290, 104, 5.6], [281, 118, 6], [276.5, 134, 6], [276, 148, 5.8], [278, 161, 5.4], [279, 173, 4.8]], 9, -0.02);
  robe(b);
  // the arms: from the shoulder out to the elbow and up to the pan; the robe's edge lies over them
  const left = limb(b, [[285, 125, 7.6], [274, 114, 9.2], [263, 101, 8.8], [263, 90, 8.6], [267, 76, 7.4], [272, 62, 5.6], [275, 50, 4.8]], 0.06), right = limb(b, [[326, 126, 7.6], [336, 115, 9], [344, 102, 8.6], [345, 90, 8.4], [344, 76, 7.4], [344, 62, 5.6], [343, 50, 4.8]], -0.16);
  cut(b, [[257, 103], [262, 107], [268, 106]], 0.36); cut(b, [[338, 106], [343, 108], [349, 106]], 0.22);
  hand(b, 273, 46, -1, left); hand(b, 345, 46, 1, right);
  bodice(b);
  limb(b, [[304, 104, 7.4], [304, 113, 7.4], [304, 118, 8.4]], -0.34);
  head(b); wreath(b);
  rope(b);
  plait(b, [[318, 103, 5.4], [325, 114, 6], [325, 130, 6.4], [321, 146, 6.2], [323, 162, 6], [329, 178, 5], [332, 188, 3.4]], 13, -0.06);
  const base: Block = { part: new Uint8Array(W * H), tone: new Float32Array(W * H), iron: new Uint8Array(W * H), parts: b.parts };
  wave(b, WAVES[0]!); wave(b, WAVES[1]!);
  boulder(base);
  // the boulder lies over the feet of the two waves behind, under the two before it
  for (let i = 0; i < b.part.length; i++) { const y = Math.floor(i / W), x = (i % W) + X0, rim = 243 + 9 * (noise2(x / 9, 4, 92) - 0.5) + (x > 330 ? -4 : 0) + (x < 262 ? 10 : 0); if (base.part[i] && (!b.part[i] || y > rim)) { b.part[i] = base.part[i]!; b.tone[i] = base.tone[i]!; b.iron[i] = 0; } }
  b.parts = base.parts;
  const stone = base.parts;
  wave(b, WAVES[2]!); wave(b, WAVES[3]!);
  // the waves were cut only so far down: under a ragged line it is the raw boulder again
  for (let i = 0; i < b.part.length; i++) { const y = Math.floor(i / W), x = (i % W) + X0; if (base.part[i] && y > 262 + 0.0035 * (x - 306) ** 2 + 13 * (noise2(x / 6, 3, 96) - 0.5) + 9 * (noise2(x / 2, y / 9, 97) - 0.5)) { b.part[i] = base.part[i]!; b.tone[i] = base.tone[i]!; } }
  return { b, stone };
}

/** Paints her; what lies behind must be there already. */
export function paintStatue(put: Put): void {
  const { b, stone } = carve();
  for (let y = Y0; y < Y0 + H; y++) for (let x = X0; x < X0 + W; x++) {
    const i = idx(x, y), own = b.part[i]!;
    if (!own) continue;
    const beside = [x > X0 ? b.part[i - 1]! : 0, b.part[i + 1] ?? 0, b.part[i - W] ?? 0, b.part[i + W] ?? 0], run = b.iron[i] ? F.iron : F.crag;
    if (beside.includes(0) && y < 318) { put(x, y, b.iron[i] ? R.iron[0]! : R.crag[0]!); continue; }
    if (beside.some((p) => p > own && p !== stone) && own !== stone || (own === stone && y < 262 && beside.some((p) => p > own))) { put(x, y, b.iron[i] ? R.iron[0]! : of(F.crag, 0.1)); continue; }
    let t = b.tone[i]!;
    if (b.iron[i] === 2) { put(x, y, of(F.rust, clamp01(t * 0.9))); continue; }
    if (!b.iron[i]) {
      // weather: worn pits, and lichen where the rain sits, more of it the lower and rawer the stone
      if (noise2(x / 1.7, y / 1.7, 93) > 0.87 && !(y > 80 && y < 112 && x > 288 && x < 318)) t -= 0.12;
      const wet = y > 262 ? 0.74 : 9;
      if (t > 0.3 && noise2(x / 12 + 3, y / 9, 94) > wet && noise2(x / 1.8, y / 1.4, 95) > 0.44) { put(x, y, of(F.far, 0.05 + 0.5 * t)); continue; }
    }
    put(x, y, of(run, clamp01(t)));
  }
}
