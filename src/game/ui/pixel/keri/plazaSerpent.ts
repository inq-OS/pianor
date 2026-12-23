import { clamp01 } from '../paint/ease.ts';
import { F, of } from './plazaInks.ts';
import type { Put } from './plazaProps.ts';

/** The ironwork two of the plaza's roofs end in, as old northern roofs end in dragons' heads: sea serpents, clearly a smith's work and no living beast. Riveted iron plates, a gilt comb, a blank gilt eye, a ring hung in the shut jaws, a scroll for a tail, a brace to the roof. The roof's edge is the back, the neck leans out at the corner. Places are fine pixels from that corner, y down. */

type Cut = readonly (readonly [number, number])[];
interface Beast {
  /** The body from the head's back to the tail's scroll: x, y, half its thickness. */
  body: readonly (readonly [number, number, number])[];
  /** Its head in letters (see `inksOf`), and where its left upper corner lies. */
  head: readonly string[]; at: readonly [number, number];
  /** The ring in its jaws: middle and radius. */
  ring: readonly [number, number, number];
  /** Horns cut from gilt sheet, and the comb's teeth along the back in pixels from the head. */
  horns: readonly Cut[]; teeth: readonly number[];
  /** Iron straps and braces that hold it to the house: from, to, half the thickness. */
  braces: readonly (readonly [number, number, number, number, number])[];
  /** Rivets on the straps. */
  rivets: readonly (readonly [number, number])[];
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
/** On the cinema's ridge end, close to the viewer: the neck leans out low over the road. */
const NEAR: Beast = {
  body: [[-20, -13, 3], [-15, -13.5, 3.3], [-9.5, -10.5, 3.9], [-5.5, -4.5, 4.6], [0, 1, 5], [9, 2, 4.4], [21, 2, 3.7], [35, 2.6, 3], [46, 2.6, 2.3], [53, 1, 1.8], [55.5, -3.5, 1.5], [52, -6.5, 1.3], [48.8, -4, 1.1]],
  head: ['.....MMM........', '...MMLLLLMM.....', '..MLLMGGMMMD....', '.MLLMMGGMMMDD...', 'MLKMMMMMMMMMDD..', 'MMMMMMMMDMMMDD..', '.KKKKKKKKMMMDD..', '..MLMMMMMMMDDD..', '...MMMMDDDDDD...', '.....DDDDDD.....'], at: [-34, -20], ring: [-30, -7, 4.2],
  horns: [[[-23, -17], [-18, -24.5], [-19, -15.5]], [[-20.5, -16], [-12.5, -21], [-16.5, -13.5]]], teeth: [9, 15.5, 27, 33.5, 40, 46.5, 53, 59.5],
  braces: [[2, 5, 4, 24, 1.8], [1, 15, -11, -5, 0.9]], rivets: [[2, 10], [3, 16], [4, 22]],
};
/** On the side building's near corner, farther off and smaller: it lies along the gable's edge and stands up straight at the corner, between the ball posts and the roof. */
const FAR: Beast = {
  body: [[2.5, -29, 2.2], [5.5, -25.5, 2.4], [5.5, -19, 2.7], [1.5, -12.5, 3], [-1, -6, 3.3], [2, -0.5, 3.5], [8, -2.6, 3.1], [16, -8, 2.7], [30, -17.5, 2.2], [40, -24.5, 1.8], [46.5, -30, 1.5], [47, -35.5, 1.3], [42.5, -37, 1.2], [40.5, -33.5, 1]],
  head: ['...MMM.....', '..MLLLMM...', '.MLMGMMMD..', 'MKMMMMMMDD.', 'MMMMMMMMDD.', '.KKKKKMMDD.', '..MMMMMDD..', '...DDDD....'], at: [-9, -34], ring: [-6, -25.4, 2.6],
  horns: [[[-1, -32], [2, -39.5], [3, -31]], [[2, -32], [9, -35], [6, -28.5]]], teeth: [9, 14.5, 41, 47, 53, 59, 65],
  braces: [[6, -17, 14, -15, 0.7]], rivets: [],
};
const inside = (cut: Cut, x: number, y: number): boolean => cut.reduce((odd, [ax, ay], i) => { const [bx, by] = cut[(i + 1) % cut.length]!; return ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !odd : odd; }, false);
/** The comb: even teeth, cut from one sheet, straight up from the back. */
const comb = (teeth: readonly number[], line: readonly Point[]): Cut[] => teeth.map((s) => {
  const p = line.find((q) => q.s >= s)!, foot = p.r - 1, tip = p.r + (line[0]!.r > 2.5 ? 3.8 : 3), tx = -p.ny, ty = p.nx;
  return [[p.x + p.nx * foot - 2.2 * tx, p.y + p.ny * foot - 2.2 * ty], [p.x + p.nx * tip, p.y + p.ny * tip], [p.x + p.nx * foot + 2.2 * tx, p.y + p.ny * foot + 2.2 * ty]];
});
/** Dark iron with one hard streak of light, as a bent sheet mirrors the sky: `lit` runs from the shaded edge to the lit one. */
const iron = (lit: number): number => of(F.crag, lit > 0.88 ? 0.33 : lit > 0.7 ? 0.8 : lit > 0.4 ? 0.33 : 0.17);
/** How long a plate is, from seam to seam. */
const PLATE = 11;
/** One place of the body: plate after plate, a black seam between, a gilt rivet in the middle of each. */
function plate(near: Point, i: number, j: number): number {
  const v = ((i - near.x) * near.nx + (j - near.y) * near.ny) / near.r, n = near.s % PLATE;
  if (n < 1 && near.r > 1.6) return F.crag[0]!;
  if (near.r > 2 && Math.abs(n - PLATE / 2 - 0.5) < 0.9 && Math.abs(v * near.r + 1) < 0.9) return of(F.tan, 0.98);
  return iron(clamp01(0.52 - (0.26 * (i - near.x) + 0.46 * (j - near.y)) / near.r));
}
/** How far a place lies from a strap's middle line. */
function off([ax, ay, bx, by]: Beast['braces'][number], x: number, y: number): number {
  const t = clamp01(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2));
  return Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay));
}
const inksOf = (): Readonly<Record<string, number>> => ({ K: F.crag[0]!, L: of(F.crag, 0.8), M: of(F.crag, 0.33), D: of(F.crag, 0.17), G: of(F.tan, 0.98) });

/** Paints one with the roof's corner at `x`, `y`. */
function beast(put: Put, x: number, y: number, b: Beast): void {
  const dark = F.crag[0]!, inks = inksOf(), line = spine(b.body), cuts: Cut[] = [...b.horns, ...comb(b.teeth, line)], sheet = new Map<string, readonly [number, number, number]>();
  const set = (i: number, j: number, c: number): void => { sheet.set(`${i},${j}`, [i, j, c]); };
  const at = (i: number, j: number): void => {
    let near = line[0]!, d = 99;
    for (const p of line) { const e = Math.hypot(i - p.x, j - p.y) - p.r; if (e < d) { d = e; near = p; } }
    const strap = b.braces.find((q) => off(q, i, j) <= q[4]), gilt = cuts.find((one) => inside(one, i, j));
    if (d <= 0) set(i, j, plate(near, i, j));
    else if (gilt) set(i, j, of(F.tan, inside(gilt, i - 1.5, j) ? 0.7 : 0.98));
    else if (strap) set(i, j, of(F.crag, off(strap, i - 1, j - 0.6) < off(strap, i, j) ? 0.17 : 0.5));
  };
  for (let j = -50; j <= 28; j++) for (let i = -36; i <= 68; i++) at(i, j);
  b.head.forEach((row, j) => [...row].forEach((c, i) => { if (inks[c] !== undefined) set(b.at[0] + i, b.at[1] + j, inks[c]!); }));
  for (const [i, j] of b.rivets) set(i, j, of(F.tan, 0.98));
  for (const [i, j] of sheet.values()) for (const [h, k] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) if (!sheet.has(`${i + h},${j + k}`)) put(x + i + h, y + j + k, dark);
  for (const [i, j, c] of sheet.values()) put(x + i, y + j, c);
  const [rx, ry, r] = b.ring;
  for (let j = Math.floor(-r - 2); j <= r + 2; j++) for (let i = Math.floor(-r - 2); i <= r + 2; i++) {
    const d = Math.hypot(i, j) - r;
    if (Math.abs(d) < 0.62) put(x + Math.round(rx) + i, y + Math.round(ry) + j, of(F.tan, i + j < 0 ? 0.98 : 0.7));
    else if ((d > 0 ? d < 1.5 : r > 3 && d > -1.5) && j > -r + 1) put(x + Math.round(rx) + i, y + Math.round(ry) + j, dark);
  }
}

/** Both, each at its roof's corner. */
export function serpents(put: Put): void {
  beast(put, 487, 280, FAR);
  beast(put, 292, 327, NEAR);
}
