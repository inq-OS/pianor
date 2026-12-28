import { createBitmap, type Bitmap } from '../bitmap.ts';
import { noise2 } from '../paint/noise.ts';
import { paintParchmentScroll, PARCHMENT_SCROLL_PALETTE, SCROLL_SLOPE } from '../paint/parchmentScroll.ts';
import { NAME_STROKES, smoothRun } from './mapName.ts';
import { F, of } from './mapTopInks.ts';

/** What makes the island map's top half a chart: the parchment with the island's name, and the compass. They lie on the map, not in the scenery. */

export interface MapScroll { x: number; y: number; picture: Bitmap; shadow: Bitmap; palette: readonly number[] }

/** The shared parchment scroll in the sea's upper left, "Keri" inked on it in dark red, its letters tilted with the sheet. */
export function mapTopScroll(): MapScroll {
  const s = paintParchmentScroll(58, 44), out = createBitmap(s.picture.width, s.picture.height), first = PARCHMENT_SCROLL_PALETTE.length;
  out.pixels.set(s.picture.pixels);
  const palette = [...PARCHMENT_SCROLL_PALETTE, 0x4a1216, 0x8a2420, 0xb0503a], tall = 30, left = 37, top = 70;
  const dot: readonly (readonly [number, number, number])[] = [[2.13, 0.14, 0.09], [2.19, 0.16, 0.09]];
  for (const stroke of [...NAME_STROKES, dot]) for (const [x, y, half] of smoothRun(stroke)) {
    // the swash is drawn shorter than on the open sea: it keeps to the sheet
    const px = left + Math.min(x, 2.3) * tall * 0.8, py = top + y * tall - (px - left) * SCROLL_SLOPE * 1.6, r = Math.max(0.7, half * tall * 0.9);
    for (let dy = Math.floor(-r); dy <= r; dy++) for (let dx = Math.floor(-r); dx <= r; dx++) {
      if (Math.hypot(dx, dy) > r) continue;
      const X = Math.round(px + dx), Y = Math.round(py + dy), i = Y * out.width + X;
      // the pen ran dry here and there
      if (out.pixels[i]) out.pixels[i] = first + (noise2(X / 3, Y / 3, 750) > 0.74 ? 1 : 0) + (noise2(X / 2, Y / 5, 751) > 0.88 ? 1 : 0);
    }
  }
  return { x: -9, y: 14, picture: out, shadow: s.shadow, palette };
}

/** The compass at `cx`, `cy`: four long points, four short, each half in light; the red one shows north, which is on the left here. */
export function compass(put: (x: number, y: number, colour: number) => void, cx: number, cy: number, reach: number): void {
  const points = [...[1, 3, 5, 7].map((k) => ({ turn: k * 45, long: reach * 0.5, wide: 0.2, run: F.boards })), ...[0, 90, 180].map((turn) => ({ turn, long: reach, wide: 0.17, run: F.thatch })), { turn: 270, long: reach * 1.2, wide: 0.19, run: F.red }];
  const laid = new Map<string, number>();
  for (const p of points) {
    const a = (p.turn * Math.PI) / 180, ux = Math.sin(a), uy = -Math.cos(a), half = p.long * p.wide;
    for (let y = -40; y <= 40; y++) for (let x = -40; x <= 40; x++) {
      const along = x * ux + y * uy, over = -x * uy + y * ux;
      // a point is widest a fifth of the way out
      const room = along < 0 ? -1 : along < p.long * 0.2 ? (half * along) / (p.long * 0.2) : (half * (p.long - along)) / (p.long * 0.8);
      if (Math.abs(over) <= room) laid.set(`${x},${y}`, of(p.run, over * (uy - ux) > 0 ? 0.9 : 0.36));
    }
  }
  for (const key of laid.keys()) { const [x, y] = key.split(',').map(Number) as [number, number]; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1]] as const) if (!laid.has(`${x + dx},${y + dy}`)) put(cx + x + dx, cy + y + dy, of(F.crag, 0)); }
  // the seaman's N beside the red point, on a dark edge
  const letter = ['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#'], nx = cx - Math.round(reach * 1.2) - 8;
  for (const edge of [true, false]) letter.forEach((row, y) => [...row].forEach((dot, x) => {
    if (dot !== '#') return;
    if (edge) for (const [ex, ey] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) put(nx + x + ex, cy - 3 + y + ey, of(F.crag, 0));
    else put(nx + x, cy - 3 + y, of(F.thatch, 0.95));
  }));
  for (const [key, c] of laid) { const [x, y] = key.split(',').map(Number) as [number, number]; put(cx + x, cy + y, c); }
}
