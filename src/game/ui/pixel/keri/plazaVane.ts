import { clamp01 } from '../paint/ease.ts';
import { F, of } from './plazaInks.ts';
import type { Put } from './plazaProps.ts';

/** The weathervane on the cinema's ridge: in a cock's place a sea serpent as the old northern sea charts drew them, beaten out of copper gone green, its fins and belly still gilt, on an iron rod with scrolled arms. Places are fine pixels from the rod's foot, y down. */

/** The body from the head's back to the tail's root: x, y, half its thickness. */
const BODY = [[-16, -38, 2.8], [-12, -35.5, 3], [-10.5, -30, 3.2], [-9, -24.5, 3.8], [-3, -20.5, 4.1], [3, -24, 3.8], [6, -29.5, 3.2], [10, -30, 2.7], [11.8, -25, 2.3], [15, -21.8, 1.9], [18, -25, 1.5], [17, -31, 1.1]] as const;
type Point = { x: number; y: number; r: number; nx: number; ny: number; s: number };
/** The body as close-set points along a smooth line; `n` looks to its back, `s` counts pixels from the head. */
function spine(): Point[] {
  const out: Point[] = [], at = (i: number): readonly [number, number, number] => BODY[Math.max(0, Math.min(BODY.length - 1, i))]!;
  let s = 0;
  for (let i = 0; i < BODY.length - 1; i++) for (let k = 0; k < 24; k++) {
    const t = k / 24, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], bend = (j: 0 | 1 | 2): number => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3);
    const x = bend(0), y = bend(1), last = out[out.length - 1], dx = x - (last?.x ?? x - 1), dy = y - (last?.y ?? y), l = Math.hypot(dx, dy) || 1;
    s += last ? l : 0;
    out.push({ x, y, r: bend(2), nx: dy / l, ny: -dx / l, s });
  }
  return out;
}
/** The head, its left upper corner at -30, -45: the jaws open, the tongue out. K is its line, the rest gets the outline round the whole creature. */
const HEAD = [
  '.....cc.........', '....cCCCcch.....', '...cCcKYKcch....', '.cCCccKKKchcc...', 'cKCccchhccchhc..', 'ccchKKKKhcchhh..', '.KKKKrrKhcchhh..', '..rrrrKcchhhh...', 'rr..Kcchhhh.....', '....chhhh.......',
] as const;
/** Its gilt horns and frill, and the tail's fluke, as cut sheets: corners. */
const GILT = [[[-20, -42], [-16, -50], [-16.5, -41]], [[-17.5, -41], [-10.5, -46], [-14, -38.5]], [[-15, -39], [-7, -41], [-12, -35]], [[16, -29], [12.5, -31.5], [9, -39], [16, -34.5], [18, -34.5], [23.5, -40], [21, -32], [18, -29]]] as const;
/** The rod under it: a gilt ball, two scrolled arms with leaf ends, the collar on the ridge. Its middle column is 12, its lowest row stands on the foot. */
const ROD = [
  '...........KiK...........', '..........KGgKK..........', '.........KGGggdK.........', '.........KGggddK.........', '..........KgddK..........', '...KKK.....KiK.....KKK...', '..KiiiK....KiK....KiiiK..', '.KiKKKiK.K.KiK.K.KiKKKiK.', 'KgKKiKKiKiKKiKKiKiKKiKKgK', 'GggKiKiiiiiiiiiiiiiKiKggd', 'KgK.KKKKKKKKiKKKKKKKK.KdK', '.K.........KiK.........K.', '...........KiK...........', '..........KiiKK..........', '.........KiiiiKK.........', '........KKKKKKKKK........',
] as const;

/** How far the creature sits to the left of its rod. */
const LEFT = 2;

type Cut = readonly (readonly [number, number])[];
const inside = (cut: Cut, x: number, y: number): boolean => cut.reduce((odd, [ax, ay], i) => { const [bx, by] = cut[(i + 1) % cut.length]!; return ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !odd : odd; }, false);
/** The spikes along the back, each leaning to the tail, smaller toward its end. */
const spikes = (line: readonly Point[], long: number): Cut[] => [6, 12.5, 19, 37].map((s) => {
  const p = line.find((q) => q.s >= s)!, high = 4.6 - 2 * (s / long), foot = p.r - 1, tx = -p.ny, ty = p.nx;
  return [[p.x + p.nx * foot - 2.4 * tx, p.y + p.ny * foot - 2.4 * ty], [p.x + p.nx * (p.r + high) + 2 * tx, p.y + p.ny * (p.r + high) + 2 * ty], [p.x + p.nx * foot + 1.6 * tx, p.y + p.ny * foot + 1.6 * ty]];
});
/** One place of the body, round as beaten sheet is and lit from the upper left: green scales, a gilt ringed belly. */
function hide(near: Point, i: number, j: number): number {
  const v = ((i - near.x) * near.nx + (j - near.y) * near.ny) / near.r, lit = clamp01(0.56 - (0.3 * (i - near.x) + 0.46 * (j - near.y)) / near.r), thick = near.r > 1.8, n = Math.round(near.s);
  if (v < -0.42 && thick) return of(F.tan, n % 3 === 0 ? 0.3 : lit > 0.4 ? 0.96 : 0.7);
  const scale = thick && (n + (v > 0.3 ? 2 : 0)) % 5 === 0;
  // old copper: dark and dull, only its ridge shines, bare brown metal at the lowest edge
  if (thick && lit < 0.16 && v < 0.3) return of(F.tan, 0.3);
  return of(F.hut, scale ? (lit > 0.56 ? 0.33 : 0) : lit > 0.86 ? 1 : lit > 0.56 ? 0.66 : 0.33);
}

/** Paints it with the rod's foot at `x`, `y`. */
export function vane(put: Put, x: number, y: number): void {
  const inks: Readonly<Record<string, number>> = { K: F.crag[0]!, C: of(F.hut, 1), c: of(F.hut, 0.66), h: of(F.hut, 0.33), G: of(F.tan, 1), g: of(F.tan, 0.75), d: of(F.tan, 0.3), i: of(F.crag, 0.5), r: of(F.tan, 0.75), Y: of(F.tan, 1) };
  const line = spine(), long = line[line.length - 1]!.s, cuts: Cut[] = [...GILT, ...spikes(line, long)], sheet = new Map<string, readonly [number, number, number]>();
  const set = (i: number, j: number, c: number): void => { sheet.set(`${i},${j}`, [i, j, c]); };
  for (let j = -52; j <= -14; j++) for (let i = -32; i <= 28; i++) {
    let near = line[0]!, d = 99;
    for (const p of line) { const e = Math.hypot(i - p.x, j - p.y) - p.r; if (e < d) { d = e; near = p; } }
    if (d <= 0) set(i, j, hide(near, i, j));
    // the sheet's left edges take the light
    else for (const cut of cuts) if (inside(cut, i, j)) set(i, j, of(F.tan, inside(cut, i - 1.5, j) ? 0.7 : 0.98));
  }
  HEAD.forEach((row, j) => [...row].forEach((c, i) => { if (inks[c] !== undefined) set(i - 30, j - 45, inks[c]!); }));
  ROD.forEach((row, j) => [...row].forEach((c, i) => { if (inks[c] !== undefined) put(x - 12 + i, y + 1 - ROD.length + j, inks[c]!); }));
  for (const [i, j, c] of sheet.values()) if (c !== inks['K']) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) if (!sheet.has(`${i + a},${j + b}`)) put(x - LEFT + i + a, y + j + b, F.crag[0]!);
  for (const [i, j, c] of sheet.values()) put(x - LEFT + i, y + j, c);
}
