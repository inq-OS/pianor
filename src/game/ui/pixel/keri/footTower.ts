import { clamp01 } from '../paint/ease.ts';
import { hash2, noise2 } from '../paint/noise.ts';
import { add, Build, mul, norm, type Corner, type V3 } from '../paint/stage.ts';
import { brushed, F, of } from './footInks.ts';
import { DEG, DOOR, IRON_FROM, lathe, MADE, rail, TO_TOWER } from './footSet.ts';

/**
 * The red iron tower on the lighthouse's stone drum, after the real one (`docs/keri.md`, section 3): a riveted column with a
 * small window, a gallery on openwork brackets, a watch room with its little door, a lamp room of ten panes with a railing of
 * hoops round it, a ribbed dome with a vent. The fog bell hangs at its left, the lattice of the daymark stands at its right.
 * Its iron is painted red and dark; nothing on it is rusty.
 *
 * Metres of its own from its foot (`footSet.ts` draws them onto the picture).
 */

/** The heights where one part ends and the next begins. */
const BRACKET = 3.7, FLOOR = 5.1, WATCH = 6.72, GLASS = 6.86, EAVE = 8.36;
const PANES = 10, PANE = (Math.PI * 2) / PANES, FIRST = DOOR - PANE * 0.62;
const PART = { column: 5, floor: 6, watch: 8, under: 9, ring: 10, eave: 12, dome: 13, vent: 14, soffit: 15, bracket: 20, mullion: 40, arm: 60, lattice: 70, lamps: 80 } as const;

const at = (turn: number, r: number, y: number): V3 => [r * Math.cos(turn), y + IRON_FROM, r * Math.sin(turn)];

/** A thing of flat sides about the tower's upright, as the lamp room is: `u` counts the sides and tells how far across one. */
function sided(b: Build, rings: readonly (readonly [number, number])[], made: number, part: number): void {
  for (let i = 1; i < rings.length; i++) for (let k = 0; k < PANES; k++) {
    const [r0, y0] = rings[i - 1]!, [r1, y1] = rings[i]!, a = FIRST + k * PANE, z = a + PANE, m = a + PANE / 2;
    const c = (turn: number, r: number, y: number, u: number): Corner => ({ p: at(turn, r, y), u, v: y, n: norm([(y1 - y0) * Math.cos(m), r0 - r1, (y1 - y0) * Math.sin(m)]) });
    b.quad(c(a, r0, y0, k), c(z, r0, y0, k + 0.999), c(z, r1, y1, k + 0.999), c(a, r1, y1, k), made, part);
  }
}

export function layTower(b: Build): void {
  const up = (rings: readonly (readonly [number, number])[]): (readonly [number, number])[] => rings.map(([r, y]) => [r, y + IRON_FROM] as const);
  lathe(b, up([[1.62, 0], [1.44, 0.4], [1.36, 1], [1.32, 2], [1.28, FLOOR]]), MADE.iron, PART.column);
  lathe(b, up([[1.28, FLOOR], [2.1, FLOOR + 0.02]]), MADE.iron, PART.under, true);
  lathe(b, up([[2.1, FLOOR], [2.14, FLOOR + 0.03], [2.14, FLOOR + 0.2], [2.04, FLOOR + 0.22], [1.2, FLOOR + 0.23]]), MADE.iron, PART.floor, true);
  // the brackets: a bowed bar, an upright on the column, and a ring in the corner between them
  for (let i = 0; i < 10; i++) {
    const a = DOOR + (i + 0.42) * 36 * DEG, part = PART.bracket + i;
    b.pole([at(a, 1.33, BRACKET), at(a, 1.38, 4.2), at(a, 1.52, 4.6), at(a, 1.76, 4.88), at(a, 2.1, FLOOR)], (t) => 0.095 - 0.03 * t, MADE.iron, part, 6);
    b.pole([at(a, 1.33, BRACKET - 0.05), at(a, 1.33, FLOOR)], () => 0.055, MADE.iron, part, 6);
    b.pole(Array.from({ length: 11 }, (_, k) => at(a, 1.56 + 0.13 * Math.cos((k / 10) * Math.PI * 2), 4.9 + 0.13 * Math.sin((k / 10) * Math.PI * 2))), () => 0.042, MADE.iron, part, 5, false);
  }
  rail(b, 2.08, IRON_FROM + FLOOR + 0.2, 0.95, 32, 7, 0.028);
  lathe(b, up([[1.3, FLOOR + 0.2], [1.3, WATCH - 0.1], [1.42, WATCH - 0.04], [1.42, WATCH + 0.06], [1.1, WATCH + 0.08]]), MADE.iron, PART.watch);
  // the lamp room's railing: four hoops that swell outward, on a few stays
  for (const [r, y] of [[1.5, 0.22], [1.61, 0.52], [1.6, 0.98]] as const) b.pole(Array.from({ length: 49 }, (_, i) => at(DOOR + (i / 24 - 1) * 1.62, r, WATCH + y + (y > 0.5 && y < 0.6 ? 0.1 * Math.sin(i / 9 + 2.4) : 0.025 * Math.sin(i / 7 + y * 9)))), () => 0.032, MADE.rail, PART.ring, 5, false);
  for (let i = 0; i < 12; i++) { const a = (i + 0.3 + 0.3 * (hash2(i, 5, 695) - 0.5)) * 30 * DEG; if (Math.cos(a - DOOR) < 0) continue; b.pole([at(a, 1.38, WATCH), at(a, 1.58, WATCH + 0.42), at(a, 1.6, WATCH + 0.98)], () => 0.025, MADE.rail, PART.ring, 5); }
  for (const a of [DOOR - 1.6, DOOR + 1.6]) b.pole([at(a, 1.4, WATCH), at(a, 1.6, WATCH + 0.5), at(a, 1.6, WATCH + 0.98)], () => 0.025, MADE.rail, PART.ring, 5);
  // the lamp room, the eave over it, the ribbed dome, the vent
  sided(b, [[1.16, GLASS - 0.06], [1.16, EAVE]], MADE.glass, 11);
  for (let i = 0; i < PANES; i++) { const a = FIRST + i * PANE; b.pole([at(a, 1.18, GLASS - 0.06), at(a, 1.18, EAVE)], () => 0.038, MADE.iron, PART.mullion + i, 6); }
  sided(b, [[1.1, EAVE - 0.12], [1.46, EAVE - 0.14]], MADE.iron, PART.soffit);
  sided(b, [[1.46, EAVE - 0.14], [1.5, EAVE - 0.08], [1.46, EAVE + 0.06], [1.08, EAVE + 0.3]], MADE.iron, PART.eave);
  sided(b, [[1.08, EAVE + 0.3], [1.0, EAVE + 0.52], [0.78, EAVE + 0.82], [0.46, EAVE + 1.02], [0.16, EAVE + 1.1]], MADE.iron, PART.dome);
  lathe(b, up([[0.17, EAVE + 1.06], [0.15, EAVE + 1.38], [0.31, EAVE + 1.4], [0.33, EAVE + 1.45], [0.1, EAVE + 1.62], [0.05, EAVE + 1.64], [0.04, EAVE + 1.8]]), MADE.iron, PART.vent, true);
  hung(b);
}

/** What hangs on the tower and stands by it: the bell on its arm, the daymark's lattice, two signal lamps on a post. */
function hung(b: Build): void {
  const f = mul(TO_TOWER, -1), left: V3 = [-TO_TOWER[2], 0, TO_TOWER[0]], to = (out: number, y: number, near = 0.6): V3 => add(mul(left, out), add(mul(f, near), [0, IRON_FROM + y, 0]));
  b.pole([to(0.9, 2.2), to(1.4, 2.26), to(1.86, 2.2), to(2.12, 2.02)], (t) => 0.065 - 0.02 * t, MADE.iron, PART.arm, 6);
  b.pole([to(1.22, 2.66), to(1.84, 2.22)], () => 0.028, MADE.iron, PART.arm + 1, 6);
  b.pole([2.2, 2.04, 1.88, 1.68, 1.46, 1.24, 1.1].map((y, i) => to(1.88 + 0.012 * i, y)), (t) => [0.07, 0.15, 0.27, 0.31, 0.35, 0.42, 0.54][Math.round(t * 6)]!, MADE.lamp, PART.arm + 2, 14);
  b.pole([to(1.96, 1.2), to(1.97, 0.94)], () => 0.08, MADE.lamp, PART.arm + 3, 8);
  const mark = (out: number, y: number): V3 => to(-1.52 - out, y, 0.2 - 0.5 * out);
  for (const out of [0, 0.42]) b.pole([mark(out, -0.25 - 0.5 * out), mark(out, 2.75 + 0.3 * out)], () => 0.035, MADE.iron, PART.lattice, 6);
  for (let k = 0; k < 7; k++) {
    const y = 0.01 + 0.39 * k;
    b.pole([mark(0, y), mark(0.42, y + 0.44)], () => 0.024, MADE.iron, PART.lattice + 1, 5);
    b.pole([mark(0, y + 0.39), mark(0.42, y + 0.05)], () => 0.024, MADE.iron, PART.lattice + 1, 5);
  }
  for (const y of [0.8, 2.2]) b.pole([to(-1.2, y, 0.2), mark(0, y)], () => 0.03, MADE.iron, PART.lattice + 2, 5);
  // the two lamps look different ways, one up and one down
  b.pole([to(2.95, -0.7, 0.9), to(2.9, 0.4, 0.9), to(3.02, 0.92, 0.9)], () => 0.05, MADE.iron, PART.lamps, 6);
  b.pole([to(1.3, 0.42, 0.9), to(2.9, 0.34, 0.9)], () => 0.03, MADE.iron, PART.lamps, 6);
  b.pole([to(2.94, 0.88, 0.8), to(3.18, 1.02, 1.05), to(3.27, 1.07, 1.16)], (t) => (t > 0.6 ? 0.21 : 0.14), MADE.iron, PART.lamps + 1, 10);
  b.pole([to(2.94, 0.34, 0.8), to(3.12, 0.16, 1.05), to(3.18, 0.1, 1.16)], (t) => (t > 0.6 ? 0.16 : 0.11), MADE.iron, PART.lamps + 1, 10);
}

/** The light on a round red part, `a` from -1 at its left edge to 1 at its right: flat tones with one drawn border between each two. */
function redAt(turn: number, y: number, wide: number): number {
  const a = (turn - DOOR) / wide + 0.07 * Math.sin(y * 1.7 + 0.6) + 0.1 * (noise2(turn * 4, y * 1.6, 692) - 0.5) + 0.07 * (noise2(turn * 24, y * 1.5, 693) - 0.5);
  return a < -0.34 ? 0.14 : a < 0.14 ? 0.36 : 0.61;
}

/** Two rows of rivets beside a lap at `d` metres from it, `along` metres along it: 0 none, 1 a head, -1 the lap itself. */
const lapAt = (d: number, along: number): number => (Math.abs(d) < 0.013 ? -1 : Math.abs(Math.abs(d) - 0.075) < 0.017 && (((along / 0.13) % 1) + 1) % 1 < 0.38 ? 1 : 0);

/** The column's skin: plates and rivets, the shade the gallery throws on it, a small window at its dark side. */
function columnTone(turn: number, y: number): number {
  const a = turn - DOOR;
  const x = Math.abs(a + 0.94), sill = y > 2.6 && y < 2.7;
  if (sill && x < 0.27) return of(F.paint, 0.72);
  if (x < 0.23 && y > 2.6 && y < 3.52) return x > 0.17 || y > 3.45 ? of(F.paint, 0) : x > 0.135 || Math.abs((y - 2.7) % 0.25) < 0.035 ? of(F.slate, 0.6) : of(F.zenith, y > 3.2 ? 0.1 : 0.42);
  const cast = y > FLOOR - 0.62 - 0.34 * a - 0.12 * Math.abs(Math.sin(a * 5 + 0.9)), base = cast ? 0.08 : redAt(turn, y, 1.35);
  const ring = [1.2, 2.45, 3.62].reduce((best, r) => (Math.abs(y - r) < Math.abs(best) ? y - r : best), 9), row = y < 1.2 ? 0 : y < 2.45 ? 1 : y < 3.62 ? 2 : 3;
  const seam = ((((a + 0.35 * (row & 1)) / 0.7) % 1) + 1.5) % 1 - 0.5, lap = lapAt(ring, a * 1.3) || (Math.abs(seam) < 0.015 ? -1 : seam > 0 ? lapAt(seam * 0.91, y) : 0);
  if (lap < 0) return of(F.paint, clamp01(base - 0.16));
  if (lap > 0 && base > 0.3 && (Math.abs(ring) < 0.1 || (row & 1))) return of(F.paint, clamp01(base + 0.13));
  // each plate a shade of its own
  return of(F.paint, clamp01(base + 0.05 * (hash2(Math.floor((a + 0.35 * (row & 1)) / 0.7 + 0.5), row, 696) - 0.5)));
}

/** The watch room: its little door with a grated hatch, the shade of the lamp room's floor along its top. */
function watchTone(turn: number, y: number): number {
  const a = turn - DOOR, base = redAt(turn, y, 1.35), x = a + 0.02, v = (y - FLOOR - 0.24) / 1.1;
  if (y > WATCH - 0.1) return of(F.paint, y > WATCH + 0.03 ? clamp01(base + 0.2) : 0.06);
  if (Math.abs(x) < 0.23 && v < 1) {
    if (Math.abs(x) > 0.2 || v > 0.95) return of(F.paint, 0.02);
    if (Math.abs(x) < 0.12 && v > 0.52 && v < 0.84) return of(F.paint, (x * 24 + 9) % 1 < 0.4 || (v * 14) % 1 < 0.3 ? 0.03 : clamp01(base + 0.06));
    return of(F.paint, x > 0.13 && Math.abs(v - 0.42) < 0.05 ? 0.9 : clamp01(base + 0.08));
  }
  if (y > WATCH - 0.32 - 0.12 * a) return of(F.paint, 0.08);
  const seam = ((((a + 0.4) / 0.55) % 1) + 1.5) % 1 - 0.5, lap = lapAt(seam * 0.72, y);
  if (lap !== 0) return of(F.paint, clamp01(base + (lap < 0 ? -0.18 : 0.16)));
  return of(F.paint, base);
}

/** Where each bracket stands, turned from the viewer. */
const SEEN = Array.from({ length: 10 }, (_, i) => { const a = (i + 0.42) * 36; return (a > 180 ? a - 360 : a) * DEG; });

/** The light on one flat side of the lamp room, its eave or its dome. */
const SIDES = [0.34, 0.6, 0.76, 0.5, 0.3, 0.2, 0.14, 0.1, 0.12, 0.18] as const;
const sideOf = (u: number): number => SIDES[Math.floor(u) % PANES]!;

/** What is made of bars: the brackets, the lamp room's uprights, the bell's arm, the lattice, the signal lamps. */
function barTone(part: number, sun: number): number {
  if (part >= PART.lamps) return of(F.iron, part > PART.lamps && sun > 0.2 ? 0.62 : sun > 0.1 ? 0.4 : 0.12);
  if (part >= PART.lattice) return part > PART.lattice ? of(F.iron, 0.24) : of(F.slate, sun > 0 ? 0.86 : 0.44);
  if (part >= PART.arm) return of(F.paint, 0.1);
  if (part >= PART.mullion) return of(F.slate, sun > 0.2 ? 0.95 : sun > -0.2 ? 0.7 : 0.4);
  // each bracket takes the light of the side it stands on
  const lit = clamp01(redAt(DOOR + SEEN[(part - PART.bracket) % 10]!, 0, 1.35) + 0.04);
  return of(F.paint, sun > 0.2 ? clamp01(lit + 0.12) : sun > -0.25 ? lit * 0.7 : 0.03);
}

/** The red iron, part by part. */
export function towerTone(part: number, u: number, v: number, sun: number): number {
  const round = v - IRON_FROM;
  if (part >= PART.bracket) return barTone(part, sun);
  switch (part) {
    case PART.column: return columnTone(u, round);
    case PART.watch: return watchTone(u, round);
    case PART.under: return of(F.paint, Math.abs((((u - DOOR) / (18 * DEG)) % 1)) < 0.06 ? 0 : 0.06);
    case PART.floor: return of(F.paint, round > FLOOR + 0.17 ? 0.84 : clamp01(redAt(u, 0, 1.4) + 0.04));
    case PART.soffit: return of(F.paint, 0.03);
    case PART.eave: return of(F.paint, v > EAVE + 0.05 ? clamp01(sideOf(u) + 0.06) : v > EAVE - 0.04 ? clamp01(sideOf(u) + 0.24) : clamp01(sideOf(u) - 0.16));
    case PART.dome: { // a rib stands along each edge, bright on its sunny side
      const over = u - Math.floor(u);
      return of(F.paint, over < 0.07 ? 0.04 : over > 0.92 ? clamp01(sideOf(u) + 0.2) : brushed(clamp01(sideOf(u) + (v > EAVE + 0.8 ? 0.12 : 0)), u * 7, v * 3, 698, 12, 1.6));
    }
    default: return of(F.paint, sun > 0.3 ? 0.7 : sun > -0.05 ? 0.42 : 0.12);
  }
}

/** The lamp room's panes: the sky stands in the lower part, the dark roof in the upper; a white glint slants over the sunny ones, and the lamp shows inside. */
export function paneTone(u: number, v: number): number {
  const k = Math.floor(u), over = u - k, y = (v - GLASS) / (EAVE - GLASS), light = sideOf(u);
  if (y < 0.05) return of(F.paint, 0.05);
  if (Math.abs(y - 0.42) < 0.018) return of(F.iron, 0.1);
  // the lamp on its foot, behind the pane before the viewer
  const x = u - 0.62;
  if (Math.abs(x) < 0.09 && y < 0.3) return of(F.iron, x > 0 ? 0.5 : 0.2);
  if (Math.hypot(x / 0.17, (y - 0.43) / 0.17) < 1) return of(F.slate, x > 0.05 ? 1 : x > -0.08 ? 0.82 : 0.6);
  const slant = over + 0.55 * y;
  if (light > 0.4 && ((slant > 0.72 && slant < 0.86) || (slant > 0.93 && slant < 0.98))) return of(F.slate, 0.98);
  return y < 0.42 ? of(F.sky, clamp01(0.5 + 0.5 * light)) : of(F.zenith, y > 0.86 ? 0 : clamp01(0.7 * light));
}
