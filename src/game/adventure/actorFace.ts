import type { ActorDef } from '../../core/scene/actor';
import type { RgbaArt } from '../ui/pixel/PixelObjects';
import { actorFrames } from './actorSheets';

const faces = new Map<string, RgbaArt>();

/**
 * The head and shoulders of `actor` in a square of `side` fine pixels, by day and with nothing in hand (a rod would stand
 * higher than its head); null when the game has no art for it.
 */
export function actorFace(actor: ActorDef, side: number): RgbaArt | null {
  const key = `${actor.id},${side}`, known = faces.get(key);
  if (known) return known;
  const bare: ActorDef = actor.template ? { ...actor, id: `${actor.id}#face`, template: { ...actor.template, features: { ...actor.template.features, held: 'none' } } } : actor;
  const frame = actorFrames(bare, 'idle', 'day')?.[0];
  if (!frame || !('rgba' in frame)) return null;
  const { width, height, rgba } = frame, solid = (x: number, y: number) => rgba[(y * width + x) * 4 + 3]! > 0;
  const rows = Array.from({ length: height }, (_, y) => Array.from({ length: width }, (_, x) => x).filter((x) => solid(x, y)));
  const top = Math.max(0, rows.findIndex((xs) => xs.length > 0)), head = rows.slice(top, top + Math.round(side / 2)).flat();
  const middle = Math.round(head.reduce((sum, x) => sum + x, 0) / Math.max(1, head.length));
  const out = new Uint8ClampedArray(side * side * 4), left = middle - Math.floor(side / 2);
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
    const from = { x: x + left, y: y + top };
    if (from.x < 0 || from.x >= width || from.y >= height) continue;
    out.set(rgba.subarray((from.y * width + from.x) * 4, (from.y * width + from.x) * 4 + 4), (y * side + x) * 4);
  }
  const face = { width: side, height: side, rgba: out };
  faces.set(key, face);
  return face;
}
