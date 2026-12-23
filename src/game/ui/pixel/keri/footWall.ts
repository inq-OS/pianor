import { clamp01, smoothstep } from '../paint/ease.ts';
import { fbm, hash2, noise2 } from '../paint/noise.ts';
import { anchorShade, archTone, underRung } from './footArch.ts';
import { brushed, F, of } from './footInks.ts';
import { bent, DOOR, FIELD_STONES, footView, HOOPS, reach, saltOf, type Side, SUN, TOP, WINDOW } from './footSet.ts';
import { seen } from '../paint/stage.ts';

/**
 * The lighthouse's wall seen from its foot, as it stands since its repair: even courses of pale limestone, no two stones of
 * one tone, sound joints of paler mortar, thin steel hoops. No cracks, no gaps and no moss. It is painted, not
 * modelled: a stone is a dab of a warm or a cool tone, few joints are drawn, and the light steps from stone to stone.
 */

/** How many rows of the picture a metre of the wall takes at a height, straight before the viewer. */
const rowsAt = (() => {
  const view = footView(), row = (y: number): number => seen(view, bent([reach(y) * Math.cos(DOOR), y, reach(y) * Math.sin(DOOR)]))[1];
  return (y: number): number => Math.max(12, (row(y) - row(y + 0.4)) / 0.4);
})();
/** The heights of the courses' joints: thin and thick by turns, on the picture half as high under the lip as at the foot: the wall goes up and away, yet no row thins to a line. */
const COURSES: readonly number[] = (() => {
  const at = [0];
  for (let i = 0; at[at.length - 1]! < TOP + 1; i++) { const y = at[at.length - 1]!; at.push(y + (17 + 13 * hash2(i, 1, 611)) * (1 - 0.5 * clamp01(y / TOP)) / rowsAt(Math.min(y, TOP - 1))); }
  return at;
})();
/** A course's stones grow longer as it stands higher, by the same rule. */
const LONG: readonly number[] = COURSES.map((y) => (rowsAt(0.5) / rowsAt(Math.min(y, TOP - 1))) * (1 - 0.5 * clamp01(y / TOP)));

/**
 * The stones as a hand draws them on a round wall: they keep nearly their width to its very edge and their rows bend less than
 * the hoops do, where a true wall's would crowd into slivers. Gives a place's turn and height on the stones' own sheet.
 */
const AWAY = 1.735;
export const sheetTurn = (turn: number): number => { const off = turn - DOOR; return DOOR + 0.2 * off + 0.8 * 0.735 * Math.sin(off) / (AWAY - Math.cos(off)); };
const sheetHeight = (turn: number, y: number): number => (y < 1.75 ? y : 1.75 + (y - 1.75) * ((AWAY - 1) / (AWAY - Math.cos(turn - DOOR))) ** 0.3);

/** The stone at a place: which one, its middle's turn, and how far the place is from its edges in metres. */
interface Stone { id: number; row: number; turn: number; left: number; right: number; under: number; over: number }
function stoneAt(turn: number, height: number): Stone {
  // laid by hand, drawn by hand: a course wanders, a joint leans, and no two stones are of a width
  const y = Math.max(0, height + 0.035 * (noise2(turn * 5, height * 0.7, 613) - 0.5) + 0.02 * (noise2(turn * 23, height * 2.4, 614) - 0.5));
  let row = 0;
  while (COURSES[row + 1]! < y) row++;
  const low = COURSES[row]!, high = COURSES[row + 1]!, wide = (0.4 + 0.3 * hash2(row, 2, 615)) * (0.45 + 0.55 * LONG[row]!) / 8.2, shift = hash2(row, 3, 615) * 7, along = turn / wide + shift, k = Math.floor(along);
  const joint = (i: number): number => i + 0.7 * (hash2(i, row, 616) - 0.5) + 0.12 * (hash2(i, row, 617) - 0.5) * ((y - low) / (high - low));
  let id = along < joint(k) ? k - 1 : along > joint(k + 1) ? k + 1 : k, under = row ? y - low : 1, over = high - y;
  const a = joint(id), z = joint(id + 1), left = (along - a) * wide * 8.2, right = (z - along) * wide * 8.2, middle = ((a + z) / 2 - shift) * wide;
  // here and there two thin stones fill the place of one
  if (hash2(id, row, 618) > 0.86 && high - low > 24 / rowsAt(low)) {
    const half = (high - low) * (0.4 + 0.2 * hash2(id, row, 619));
    if (under < half) over = half - under; else { under -= half; id += 5000; }
  }
  return { id, row, turn: middle, left, right, under, over };
}

/** What the wall is asked at a pixel: its place, the size of a pixel there in metres across and up, and whether something's shade lies on it. */
export interface WallSpot { turn: number; y: number; wide: number; tall: number; cast: boolean; side: Side }

/** The sun on a face that looks `turn`. */
const sunOn = (turn: number): number => Math.cos(turn) * SUN[0] + Math.sin(turn) * SUN[2] + 0.03;

/** The arched window: small panes in a dark frame, deep in the wall, with a stone sill; or null beside it. */
function windowTone({ turn, y, cast }: WallSpot): number | null {
  const u = (turn - DOOR) / WINDOW.half, a = Math.abs(u), top = WINDOW.spring + WINDOW.rise * (1 - u * u);
  const stone = (t: number): number => of(cast ? F.dusky : F.crag, t);
  if (a < 1.3 && y < WINDOW.from && y > WINDOW.from - 0.2) return stone(y > WINDOW.from - 0.13 ? 0.95 : 0.24);
  if (a > 1 || y < WINDOW.from || y > top) {
    // the arch's own stones, set on edge
    const ring = a < 1.22 && y > WINDOW.spring - 0.05 && y < top + 0.36 + (a > 1 ? 0.1 : 0);
    const wedge = (u + 1.22) / 0.407;
    return ring ? stone(wedge % 1 < 0.1 ? 0.4 : 0.8 + 0.16 * (hash2(Math.floor(wedge), 1, 620) - 0.5)) : null;
  }
  // the wall's thickness: dark over the window and on the sun's side, lit on the other
  if (top - y < 0.26 || u > 0.8) return of(F.dusky, 0.06);
  if (u < -0.84) return of(F.crag, 0.62);
  const v = (y - WINDOW.from) / (WINDOW.spring - WINDOW.from), x = (u + 0.84) / 1.64;
  if (x < 0.1 || x > 0.9 || v < 0.07 || Math.abs(x - 0.5) < 0.05 || Math.abs(v - 0.37) < 0.035 || Math.abs(v - 0.67) < 0.035) return of(F.iron, 0.12);
  return of(F.sky, 0.12 + 0.5 * v + (x > 0.5 ? 0.1 : 0)); // the sky in the panes
}

/** How high a hoop hangs at a turn: it sags between its clamps. */
const hoopAt = (hoop: number, turn: number): number => hoop + 0.03 * (noise2(turn * 4.2, hoop, 634) - 0.5);
/** A hoop: a thin band of steel with a bright upper edge, joined here and there by a pair of clamps. */
function hoopTone({ turn: at, y, tall, side }: WallSpot, lit: boolean): number | null {
  const turn = at + saltOf(side);
  for (const [k, hoop] of HOOPS.entries()) {
    const up = y - hoopAt(hoop, at), clamp = Math.abs((((turn + 0.09 * k) / 0.3) % 1) - 0.5) < 0.055, half = clamp ? 0.075 : 0.026 + 0.03 * noise2(turn * 9, k, 632);
    // out of the sun it is lost here and there
    if (!lit && !clamp && noise2(turn * 6, k * 3, 633) > 0.52) continue;
    if (Math.abs(up) > Math.max(half, tall)) continue;
    if (clamp && Math.abs((((turn + 0.09 * k) / 0.3) % 1) - 0.5) < 0.012) return of(F.iron, 0.9);
    return of(F.iron, up > half - Math.max(0.028, tall) ? (lit ? 0.84 : 0.46) : lit ? 0.42 : 0.2);
  }
  return null;
}
/** The thin shade a hoop throws on the stones under it. */
const underHoop = (turn: number, y: number): boolean => HOOPS.some((h) => { const at = hoopAt(h, turn); return y < at && y > at - 0.1; });

/** The row of rounded field stones, bedded in mortar: a stone's tone, or null for the mortar between them. */
function fieldStone(turn: number, y: number, dark: boolean): number | null {
  const wide = 0.034, at = turn / wide, k = Math.floor(at), h = (n: number): number => hash2(k, n, 630), high = (y - FIELD_STONES.from) / (FIELD_STONES.to - FIELD_STONES.from) - 0.5 - 0.24 * (h(5) - 0.5);
  // broken boulders: more square than round, no two of a size, some left out
  const x = Math.abs(at - k - 0.5 - 0.1 * (h(6) - 0.5)) / (0.4 + 0.12 * h(1)), v = Math.abs(high) / (0.38 + 0.14 * h(7));
  if (x ** 3 + v ** 3 + 0.5 * (noise2(turn * 110, y * 13, 631) - 0.5) > 1 || h(2) > 0.84) return null;
  return of(dark ? F.dusky : F.crag, (high < -0.2 ? -0.16 : 0) + (dark ? 0.2 : 0.46) + 0.16 * high + 0.16 * (h(4) - 0.3));
}

/** How large the brush is at a height, so that a stroke keeps its size on the picture; it changes at a hoop. */
const brushAt = (y: number): number => (y < HOOPS[0] ? 1 : y < HOOPS[1] ? 0.7 : y < HOOPS[2] ? 0.5 : 0.36);

/**
 * The value plan of the round wall, three big flat shapes as the 1991 mansion's tower has them (mi2-bg-1-053): a broad lit
 * side right of the middle, a middle tone, a deep brown-violet side at the left; a strip of the sky's light along the dark
 * edge and a narrow turn at the lit one.
 */
type Light = 'bright' | 'middle' | 'dark' | 'glow';
function lightAt(turn: number, y: number, cast: boolean, side: Side): Light {
  const own = turn + saltOf(side);
  // -1 at the wall's left edge, 1 at its right. The borders are cut in a few long strokes that lean with the courses; low
  // down one sees less of the round, so the shade comes in nearer
  const stroke = 0.2 * (noise2(own * 1.7 + 0.5 * y, y * 0.4, 624) - 0.5) + 0.13 * (noise2(own * 5, y * 1.9, 623) - 0.5), off = (turn - DOOR) / 0.97;
  const a = off * (off < 0 ? 1.2 + 1.0 * smoothstep(7, 0.5, y) : 1 + 0.4 * smoothstep(6, 0.5, y)) + stroke;
  if (a < -1.08 - 0.3 * smoothstep(7, 0.5, y)) return 'glow';
  // by the door the shade runs up to the doorway's own
  if (cast || a < -0.42 + (side === 'arch' ? 0.2 : 0.44) * smoothstep(2.9, 2.1, y + 6 * (off + 0.12))) return 'dark';
  return a < 0.04 || a > 0.88 ? 'middle' : 'bright';
}
/** Each light's tone, how far its stones stray from it, its stone's run, and how many of them (0 to 1) are of the cool bed. None is ochre: a single one reads as a stain. */
const LIGHTS: Readonly<Record<Light, { tone: number; stray: number; run: readonly number[]; cool: number }>> = {
  bright: { tone: 0.85, stray: 0.2, run: F.crag, cool: 0.045 },
  middle: { tone: 0.6, stray: 0.22, run: F.crag, cool: 0.13 },
  dark: { tone: 0.29, stray: 0.26, run: F.dusky, cool: 0.12 },
  glow: { tone: 0.42, stray: 0.14, run: F.dusky, cool: 0.4 },
};

/** The shade under the lip, scalloped by the stones it falls on. */
const underLip = (turn: number, y: number, own: number): boolean => y > TOP - 0.75 - 0.5 * own - 0.5 * noise2(turn * 6, 1, 671);

/** A few courses together have weathered a shade deeper, or have been washed pale. */
function weather(turn: number, y: number, own: number): number {
  const patch = noise2(turn * 4.2, y * 0.95, 663) + 0.16 * (own - 0.5);
  return patch > 0.6 ? -0.13 : patch < 0.32 ? 0.08 : 0;
}

/** A joint's tone: a little paler than the stones it parts where the sun lies on them, or a thin shade; dark out of the sun. */
const jointAt = (light: Light, own: number): number => (light === 'bright' ? (own > 0.5 ? 0.94 : 0.68) : light === 'middle' ? (own > 0.5 ? 0.72 : 0.46) : 0.12);

/** How much darker a stone is for the thin shade of a hoop, or of the anchor that leans there. */
const shadeAt = (turn: number, y: number, side: Side): number => (underHoop(turn, y) || (side === 'arch' && anchorShade(turn, y)) ? 0.16 : 0);

export function wallTone(spot: WallSpot): number {
  const { turn, y, wide, tall, side } = spot, k = brushAt(y), flat = sheetTurn(turn) + saltOf(side), along = flat * 26 * k, up = y * 16 * k, s = stoneAt(flat, sheetHeight(turn, y)), h = (n: number): number => hash2(s.id * 7 + n, s.row, 625);
  // the light's border bends a little to the stones it crosses
  const cast = spot.cast || underLip(turn, y, h(6)) || (side === 'arch' && underRung(turn, y)), light = lightAt(turn + 0.35 * (s.turn - flat), y, cast, side), dark = light === 'dark' || light === 'glow';
  const other = (side === 'arch' ? archTone(turn, y) : windowTone({ ...spot, cast })) ?? hoopTone(spot, !dark);
  if (other !== null) return other;
  // a stone is of one colour, and nearly all of them of one family
  const { tone, stray, run: body, cool } = LIGHTS[light], run = dark && h(4) < cool ? F.slate : body;
  if (y > FIELD_STONES.from && y < FIELD_STONES.to) return fieldStone(turn + saltOf(side), y, dark) ?? of(body, clamp01(tone - 0.06));
  let t = tone + weather(turn + saltOf(side), y, h(11)) + stray * (h(2) - 0.5) - (h(4) < cool ? (dark ? 0.08 : 0.07) : 0) - shadeAt(turn, y, side) - 0.16 * smoothstep(0.6, 0.05, y + 0.4 * (noise2(turn * 20, y * 3, 628) - 0.5));
  // joints: paler mortar in the light, and only some are drawn; elsewhere the stones' own tones part them
  const drawn = fbm(turn * 9 * k, y * 1.5, 2, 646), thick = (0.008 + 0.02 * noise2(turn * 34 * k, y * 6 * k, 647)) / k;
  if ((drawn > 0.46 && s.under < Math.max(thick, tall * 0.52)) || (drawn > 0.52 && s.left < Math.max(thick, wide * 0.52))) return of(dark ? F.dusky : F.crag, jointAt(light, h(12)));
  // a dab of light on a stone's shoulder, a dab of shade at its foot, never on every stone
  const rag = 0.03 * (noise2(turn * 60 * k, y * 8 * k, 645) - 0.5) / k;
  if (h(7) > 0.4 && s.over + rag < 0.04 / k && noise2(along, y * 3, 648) > 0.4) t += dark ? 0.09 : 0.14;
  else if (h(8) > 0.35 && s.under + rag < 0.045 / k) t -= 0.14;
  else if (h(9) > 0.55 && s.right + rag < 0.05 / k) t -= 0.1;
  // strokes that follow the stone, hardly any on some
  return of(run, brushed(clamp01(t), along * 0.8 + 3 * h(3), up * 1.1 + (h(3) - 0.5) * along * 0.3, 654, 10, h(10) > 0.4 ? 2.2 : 0.7));
}

/** The iron lip on the wall's top, in curved plates: its underside. */
const LIP_PLATE = 0.46;
export function underTone(turn: number, y: number): number {
  const at = turn / LIP_PLATE + 0.26 * Math.sin(turn * 5.3), over = at - Math.floor(at);
  if (over < 0.013) return of(F.iron, 0);
  // the pale wall throws some light up on it, in strokes
  return of(F.iron, brushed(0.1 + 0.12 * (hash2(Math.floor(at), 1, 641) - 0.3), turn * 12, y * 3, 642, 12, 1));
}
/** Its face, which the sun reaches: a lap and two bolts where plates meet, a worn pale upper edge that comes and goes. */
export function rimTone(turn: number, y: number): number {
  const at = turn / LIP_PLATE + 0.26 * Math.sin(turn * 5.3), over = at - Math.floor(at), sun = sunOn(turn) + 0.7 * (noise2(turn * 14, y * 5, 645) - 0.5);
  if (over < 0.013) return of(F.iron, 0.04);
  if (y > 15.89 && y < 15.93) return of(F.iron, 0.04); // the plate's own shade
  if (y > 15.93) return of(F.iron, turn > DOOR + 0.42 && noise2(turn * 7, 1, 646) > 0.4 ? 0.95 : sun > 0.2 ? 0.46 : 0.3);
  return of(F.iron, brushed((sun > 0.45 ? 0.36 : 0.18) + 0.14 * (hash2(Math.floor(at), 3, 643) - 0.5), turn * 22, y * 10, 644, 8, 2));
}
