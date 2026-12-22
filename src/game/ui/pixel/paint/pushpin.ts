import type { SpotStage } from '../../../../core/learn/spots';
import type { SkyPhase } from '../../../../core/sky/skyPhase';
import { createBitmap, type Bitmap } from '../bitmap';
import { MAP_PAPER_LIGHT } from './mapPaper';

/**
 * A pushpin stuck in the piece map at a stage with counted mistakes (ft_1_67 rule 10), its round head in the stage's colour:
 * red for Notes, blue for Pulse, amber for Tempo. The map carries nothing unnatural (ft_1_62 rule 5), so it is a pin and its
 * count is inked on the paper beside it. Standing, it is painted square on, as the totem and the brass note are, and takes
 * the room's light. Pure data. TODO(painter, R2) in ft_1_62: a plain pin until painted.
 */

/** Each pin's size in fine pixels: its head's radius, and its whole height; its tip is the middle of its bottom row. */
export const PUSHPIN = { map: { r: 6.5, h: 24 }, tucked: { r: 4.5, h: 15 } } as const;
export type PushpinSize = keyof typeof PUSHPIN;

const CLEAR = 0, OUTLINE = 1, DARK = 2, MID = 3, LIGHT = 4, SHINE = 5, STEEL = 6, STEEL_DARK = 7;

/** The head's dark, middle and light in each stage's colour. */
const HEAD: Readonly<Record<SpotStage, readonly [number, number, number]>> = {
  notes: [0x8e1b2c, 0xd0283f, 0xf0707a],
  pulse: [0x1c3f8f, 0x2f6bd8, 0x86b2f4],
  tempo: [0x9a5410, 0xe08a18, 0xf8c268],
};

/** The pin's colours for `stage` at `phase`, in the room's light as the map's paper takes it. */
export function pushpinPalette(stage: SpotStage, phase: SkyPhase): readonly number[] {
  const [r, g, b] = MAP_PAPER_LIGHT[phase];
  return [0x000000, 0x261a12, ...HEAD[stage], 0xfff6e8, 0xc9c4ba, 0x6f675c]
    .map((c) => (Math.round(((c >> 16) & 255) * r) << 16) | (Math.round(((c >> 8) & 255) * g) << 8) | Math.round((c & 255) * b));
}

const painted = new Map<PushpinSize, Bitmap>();

/** Paint the pin of `size` once: a ball lit at its upper left on a steel needle, outlined, its tip on the bottom row. */
export function paintPushpin(size: PushpinSize): Bitmap {
  const kept = painted.get(size);
  if (kept) return kept;
  const { r, h } = PUSHPIN[size];
  const w = Math.ceil(2 * r) + 2;
  const out = createBitmap(w, h);
  const cx = w / 2, cy = r + 1;
  const set = (x: number, y: number, place: number): void => {
    if (x >= 0 && y >= 0 && x < w && y < h) out.pixels[y * w + x] = place;
  };
  const left = Math.floor(cx) - 1;
  for (let y = Math.floor(cy); y < h; y++) {
    // the needle, two pixels broad and one at its tip
    set(left, y, y === h - 1 ? CLEAR : STEEL);
    set(left + 1, y, STEEL_DARK);
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (x + 0.5 - cx) / r, dy = (y + 0.5 - cy) / r;
      const d = Math.hypot(dx, dy);
      if (d > 1.12) continue;
      if (d > 0.88) {
        set(x, y, OUTLINE);
        continue;
      }
      const lit = Math.hypot(dx + 0.35, dy + 0.4);
      set(x, y, lit < 0.2 ? SHINE : lit < 0.55 ? LIGHT : lit < 1.05 ? MID : DARK);
    }
  }
  painted.set(size, out);
  return out;
}
