import { clamp01 } from '../paint/ease.ts';
import { fbm, hash2, noise2 } from '../paint/noise.ts';

/**
 * The carver's tools: how a figure is cut out of stone, part by part, each round thing in a few flat planes (art-direction
 * rule 12), with the light from the upper left. All places are in the picture's pixels. The worshipper of the seas is cut
 * with them, seen from the sea (`pierStatue.ts`) and from under her (`pierArrival.ts`).
 */

export type Point = readonly [number, number];
/** A point of a limb: its column, its row and the limb's half width there. */
export type Bone = readonly [number, number, number];
export const LIGHT = [-0.62, -0.6, 0.5] as const;


/** The part of the picture a figure fills, and what each pixel of it is: which part, how light (0 to 1), and whether it is iron. `low`: the parts in low relief, cut with no line round them. */
export interface Block { x0: number; y0: number; w: number; h: number; part: Uint8Array; tone: Float32Array; iron: Uint8Array; parts: number; low: Set<number> }
export const blockAt = (x0: number, y0: number, w: number, h: number, parts = 0): Block => ({ x0, y0, w, h, part: new Uint8Array(w * h), tone: new Float32Array(w * h), iron: new Uint8Array(w * h), parts, low: new Set() });
export const idx = (b: Block, x: number, y: number): number => (x < b.x0 || y < b.y0 || x >= b.x0 + b.w || y >= b.y0 + b.h ? -1 : (y - b.y0) * b.w + x - b.x0);

export const bend = (a: number, b: number, c: number, d: number, f: number): number => 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f * f * f);
/** The place at `t` (0 to 1) along a line of places, smooth from one to the next. */
export function along(line: readonly (readonly number[])[], t: number): number[] {
  const n = line.length - 1, i = Math.min(n - 1, Math.floor(t * n)), f = t * n - i, q = (k: number): readonly number[] => line[Math.max(0, Math.min(n, k))]!;
  return line[0]!.map((_, k) => bend(q(i - 1)[k]!, q(i)[k]!, q(i + 1)[k]!, q(i + 2)[k]!, f));
}
export const inside = (cut: readonly Point[], x: number, y: number): boolean => {
  let odd = false;
  for (let i = 0, j = cut.length - 1; i < cut.length; j = i++) { const [ax, ay] = cut[i]!, [bx, by] = cut[j]!; if (ay > y !== by > y && x < ax + ((y - ay) * (bx - ax)) / (by - ay)) odd = !odd; }
  return odd;
};
export const off = (x: number, y: number, [ax, ay]: Point, [bx, by]: Point): number => { const t = clamp01(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 || 1)); return Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)); };

/** The flat tones a carver's planes take, by how a place is turned to the light. */
export const plane = (l: number): number => (l > 0.86 ? 0.95 : l > 0.62 ? 0.84 : l > 0.34 ? 0.7 : l > 0.04 ? 0.54 : l > -0.28 ? 0.38 : 0.25);

export function set(b: Block, x: number, y: number, part: number, tone: number, iron = 0): void {
  const i = idx(b, x, y);
  if (i < 0) return;
  b.part[i] = part; b.tone[i] = tone; b.iron[i] = iron;
}


/** A limb along its bones: a lit side, a broad face, a shaded side, their borders brushed along it. */
export function limb(b: Block, bones: readonly Bone[], lift = 0, part = ++b.parts): number {
  const near = new Float32Array(b.w * b.h).fill(9);
  for (let t = 0; t <= 1; t += 0.003) {
    const [x, y, r] = along(bones, t) as [number, number, number], [qx, qy] = along(bones, Math.min(1, t + 0.02)) as [number, number, number], len = Math.hypot(qx - x, qy - y) || 1, dx = (qx - x) / len, dy = (qy - y) / len;
    for (let py = Math.floor(y - r); py <= y + r + 1; py++) for (let px = Math.floor(x - r); px <= x + r + 1; px++) {
      const i = idx(b, px, py), nx = (px + 0.5 - x) / r, ny = (py + 0.5 - y) / r, d = Math.hypot(nx, ny);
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
export function cut(b: Block, line: readonly Point[], tone: number, broken = 0): void {
  for (let t = 0; t <= 1; t += 0.002) {
    const [x, y] = along(line, t) as [number, number], i = idx(b, Math.floor(x), Math.floor(y));
    if (i >= 0 && b.part[i] && hash2(Math.floor(x / 2), Math.floor(y / 2), 41) >= broken) b.tone[i] = tone;
  }
}


export const CARVED: Readonly<Record<string, number>> = { f: 0.95, E: 0.9, e: 0.84, D: 0.77, d: 0.7, C: 0.62, c: 0.54, B: 0.46, b: 0.38, A: 0.31, a: 0.25, '#': 0.12 };
export function hand(b: Block, rows: readonly string[], x0: number, y0: number, part: number): void {
  rows.forEach((row, y) => [...row].forEach((ch, x) => { const tone = CARVED[ch]; if (tone) set(b, x0 + x, y0 + y, part, tone); }));
}

/**
 * A plait in low relief: it was never hair, it is the same rock as what it lies on, so it has no line round it and nothing shows behind it.
 * The mason cut two rows of slanting grooves and let the cloth beside it fall into shade. `broken`: its end is a rough break.
 */
export function plait(b: Block, line: readonly Bone[], lift: number, pitch: number, broken = false): void {
  const part = ++b.parts, near = new Float32Array(b.w * b.h).fill(9), shade: number[] = []; let far = 0, [ox, oy] = along(line, 0) as [number, number, number];
  b.low.add(part);
  for (let t = 0; t <= 1; t += 0.002) {
    const [x, y, r] = along(line, t) as [number, number, number], [qx, qy] = along(line, Math.min(1, t + 0.02)) as [number, number, number], len = Math.hypot(qx - x, qy - y) || 1, dx = (qx - x) / len, dy = (qy - y) / len;
    far += Math.hypot(x - ox, y - oy); [ox, oy] = [x, y];
    for (let py = Math.floor(y - r - 2); py <= y + r + 2; py++) for (let px = Math.floor(x - r - 2); px <= x + r + 2; px++) {
      const i = idx(b, px, py), ax = px + 0.5 - x, ay = py + 0.5 - y, d = Math.hypot(ax, ay) / r, v = (ax * -dy + ay * dx) / -r, s = far + ax * dx + ay * dy, side = v < 0 ? 0 : 0.5;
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
