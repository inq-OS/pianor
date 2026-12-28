import type { Bitmap } from '../bitmap.ts';
import { paintParchmentScroll, PARCHMENT_SCROLL_PALETTE } from '../paint/parchmentScroll.ts';
import { F, of } from './mapTopInks.ts';

/** What makes the island map's top half a chart: the parchment with the island's name, and the compass. They lie on the map, not in the scenery. */

export interface MapScroll { x: number; y: number; picture: Bitmap; shadow: Bitmap; palette: readonly number[] }

/** The shared parchment scroll in the sea's upper left. The island's name is laid on it by the game (`ui/lettering/mapName.ts`), its line starting at `MAP_NAME_AT` (`keriMap.ts`). */
export function mapTopScroll(): MapScroll {
  const { picture, shadow } = paintParchmentScroll(58, 44);
  return { x: -9, y: 26, picture, shadow, palette: PARCHMENT_SCROLL_PALETTE };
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
