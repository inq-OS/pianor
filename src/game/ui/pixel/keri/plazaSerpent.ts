import { clamp01 } from '../paint/ease.ts';
import { F, of } from './plazaInks.ts';
import type { Put } from './plazaProps.ts';

/** The sea serpents two of the plaza's roofs end in, as old northern roofs end in dragons' heads and as the old northern sea charts drew the beast: beaten out of copper gone green, horns, fins and belly still gilt. The roof's edge is the back: the tail rises out of the roof, the neck leans out at the corner. Places are fine pixels from that corner, y down. */

type Cut = readonly (readonly [number, number])[];
interface Beast {
  /** The body from the head's back to the tail's end: x, y, half its thickness. */
  body: readonly (readonly [number, number, number])[];
  /** Its head in letters (K its line, the rest gets the outline round the whole creature), and where its left upper corner lies. */
  head: readonly string[]; at: readonly [number, number];
  /** Horns, cut from gilt sheet, and the spikes' places along the back in pixels from the head. */
  horns: readonly Cut[]; spikes: readonly number[];
  /** Copper that runs down the corner under it. */
  root: Cut;
  /** From where to where the roof closes over the tail. */
  sinks: readonly [number, number];
  /** The roof's own dark, its line where it lies on the roof. */
  line: number;
}
type Point = { x: number; y: number; r: number; nx: number; ny: number; s: number };
/** The body as close-set points along a smooth line; `n` looks to its back, `s` counts pixels from the head. */
function spine(body: Beast['body']): Point[] {
  const out: Point[] = [], at = (i: number): readonly [number, number, number] => body[Math.max(0, Math.min(body.length - 1, i))]!;
  let s = 0;
  for (let i = 0; i < body.length - 1; i++) for (let k = 0; k < 24; k++) {
    const t = k / 24, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], bend = (j: 0 | 1 | 2): number => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3);
    const x = bend(0), y = bend(1), last = out[out.length - 1], dx = x - (last?.x ?? x - 1), dy = y - (last?.y ?? y), l = Math.hypot(dx, dy) || 1;
    s += last ? l : 0;
    out.push({ x, y, r: bend(2), nx: dy / l, ny: -dx / l, s });
  }
  return out;
}
/** On the cinema's ridge end, close to the viewer: the neck leans out low over the road, the jaws are open. */
const NEAR: Beast = {
  body: [[-20, -13, 3], [-15, -13.5, 3.3], [-9.5, -10.5, 3.9], [-5.5, -4.5, 4.7], [0, 1.5, 5.4], [9, 3.2, 5], [21, 3.6, 4.3], [35, 4.6, 3.6], [50, 5.8, 2.8], [66, 7, 2]],
  head: [
    '.....cc.........', '....cCCCcch.....', '...cCcKYKcch....', '.cCCccKKKchcc...', 'cKCccchhccchhc..', 'ccchKKKKhcchhh..', '.KKKKrrKhcchhh..', '..rrrrKcchhhh...', 'rr..Kcchhhh.....', '....chhhh.......',
  ], at: [-34, -20],
  horns: [[[-23, -17], [-18, -24.5], [-19, -15.5]], [[-20.5, -16], [-12.5, -21], [-16.5, -13.5]]], spikes: [8, 14.5, 21, 28, 35, 42.5, 50, 58],
  root: [[-1, 3], [11, 5], [5.5, 10], [3, 17], [1.5, 26], [0, 26]], sinks: [4, 51], line: F.tile[0]!,
};
/** On the side building's near corner, farther off and smaller: it lies down along the gable's edge and rears up at the corner, between the ball posts and the roof. */
const FAR: Beast = {
  body: [[2.5, -29, 2.2], [5.5, -25.5, 2.4], [5.5, -19, 2.7], [1.5, -12.5, 3], [-1, -6, 3.4], [2, -0.5, 3.6], [8, -2.6, 3.3], [16, -8, 2.9], [30, -17.5, 2.4], [46, -28.5, 1.9], [60, -38.5, 1.5]],
  head: ['...ccc.....', '..cCCCch...', '.cCcKYKch..', 'cKCcKKcchh.', 'cchKKchhhh.', '.KKrKchhhh.', '.rrKcchhh..', '...cchh....'], at: [-9, -34],
  horns: [[[-1, -32], [2, -39.5], [3, -31]], [[2, -32], [9, -35], [6, -28.5]]], spikes: [8, 14, 40, 47, 54, 61, 68], root: [], sinks: [14, 52], line: F.tin[0]!,
};

const inside = (cut: Cut, x: number, y: number): boolean => cut.reduce((odd, [ax, ay], i) => { const [bx, by] = cut[(i + 1) % cut.length]!; return ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !odd : odd; }, false);
/** The spikes along the back, each leaning to the tail, smaller toward its end. */
const spikes = (places: readonly number[], line: readonly Point[], long: number): Cut[] => places.map((s) => {
  const p = line.find((q) => q.s >= s)!, high = (line[0]!.r > 2.5 ? 5 : 4) - 2.4 * (s / long), foot = p.r - 1, tx = -p.ny, ty = p.nx;
  return [[p.x + p.nx * foot - 2.4 * tx, p.y + p.ny * foot - 2.4 * ty], [p.x + p.nx * (p.r + high) + 2 * tx, p.y + p.ny * (p.r + high) + 2 * ty], [p.x + p.nx * foot + 1.6 * tx, p.y + p.ny * foot + 1.6 * ty]];
});
/** One place of the body, round as beaten sheet is and lit from the upper left: green scales, a gilt ringed belly. */
function hide(near: Point, i: number, j: number): number {
  const v = ((i - near.x) * near.nx + (j - near.y) * near.ny) / near.r, lit = clamp01(0.56 - (0.3 * (i - near.x) + 0.46 * (j - near.y)) / near.r), thick = near.r > 1.8, n = Math.round(near.s);
  if (v < -0.42 && thick && i < 1) return of(F.tan, n % 3 === 0 ? 0.3 : lit > 0.4 ? 0.96 : 0.7);
  const scale = thick && (n + (v > 0.3 ? 2 : 0)) % 5 === 0;
  // old copper: dark and dull, only its ridge shines, bare brown metal at the lowest edge
  if (thick && lit < 0.16 && v < 0.3) return of(F.tan, 0.3);
  return of(F.hut, scale ? (lit > 0.56 ? 0.33 : 0) : lit > 0.86 ? 1 : lit > 0.56 ? 0.66 : 0.33);
}

/** Where the roof closes over the tail: scale by scale, the copper draws back to the roof's edge. */
const sunk = ([from, to]: Beast['sinks'], near: Point, i: number, j: number): boolean => {
  const v = ((i - near.x) * near.nx + (j - near.y) * near.ny) / near.r, into = clamp01((i - from) / (to - from));
  return i > to - 4 || (i > from && v < -1 + 2 * into + 0.36 * Math.abs(Math.sin((i * Math.PI) / 7)));
};

/** Paints one with the roof's corner at `x`, `y`. */
function beast(put: Put, x: number, y: number, b: Beast): void {
  const dark = F.crag[0]!, inks: Readonly<Record<string, number>> = { K: dark, C: of(F.hut, 1), c: of(F.hut, 0.66), h: of(F.hut, 0.33), r: of(F.tan, 0.75), Y: of(F.tan, 1) };
  const line = spine(b.body), long = line[line.length - 1]!.s, cuts: Cut[] = [...b.horns, ...spikes(b.spikes, line, long)], sheet = new Map<string, readonly [number, number, number]>();
  const set = (i: number, j: number, c: number): void => { sheet.set(`${i},${j}`, [i, j, c]); };
  for (let j = -50; j <= 28; j++) for (let i = -36; i <= 68; i++) {
    let near = line[0]!, d = 99;
    for (const p of line) { const e = Math.hypot(i - p.x, j - p.y) - p.r; if (e < d) { d = e; near = p; } }
    if (d <= 0) { if (!sunk(b.sinks, near, i, j)) set(i, j, hide(near, i, j)); }
    else if (inside(b.root, i, j)) set(i, j, of(F.hut, i < 2 ? 0.66 : j % 5 === 0 ? 0 : 0.33));
    // the sheet's left edges take the light
    else for (const one of cuts) if (inside(one, i, j)) set(i, j, of(F.tan, inside(one, i - 1.5, j) ? 0.7 : 0.98));
  }
  b.head.forEach((row, j) => [...row].forEach((c, i) => { if (inks[c] !== undefined) set(b.at[0] + i, b.at[1] + j, inks[c]!); }));
  // its line against the plaza is black, against its own roof only that roof's darkest tone
  for (const [i, j, c] of sheet.values()) if (c !== dark) for (const [h, k] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) if (!sheet.has(`${i + h},${j + k}`)) put(x + i + h, y + j + k, i > b.sinks[0] && k >= 0 ? b.line : dark);
  for (const [i, j, c] of sheet.values()) put(x + i, y + j, c);
}

/** Both, each at its roof's corner. */
export function serpents(put: Put): void {
  beast(put, 487, 280, FAR);
  beast(put, 292, 327, NEAR);
}
