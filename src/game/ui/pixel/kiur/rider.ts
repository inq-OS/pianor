import type { SkyPhase } from '../../../../core/sky/skyPhase.ts';
import { figureFrames } from '../actors/figure';

/**
 * The student as Kiur carries them (ft_1_66 rule 14): the student's own figure (d154), grown small, sitting on his back, in the
 * colours of the room's picture so the window's frame cuts both alike.
 */
export interface Rider {
  /** The student as the bird under them faces `yaw`: on the room's palette, 0 where there is nothing, and the point they sit on. */
  readonly from: (yaw: number) => { readonly w: number; readonly h: number; readonly pixels: Uint8Array; readonly seat: { readonly x: number; readonly y: number } };
}

/** How small: a little lower than Kiur, sitting. AX-3 provisional. */
const SMALL = 0.5;

/** The colour of `palette` nearest to `rgb` (its first is clear and never picked). */
function nearest(palette: readonly number[], rgb: number): number {
  const off = (a: number, shift: number): number => ((a >> shift) & 255) - ((rgb >> shift) & 255);
  let best = 1, least = Infinity;
  for (let i = 1; i < palette.length; i++) {
    const c = palette[i]!, d = 2 * off(c, 16) ** 2 + 4 * off(c, 8) ** 2 + 3 * off(c, 0) ** 2;
    if (d < least) { least = d; best = i; }
  }
  return best;
}

export function rider(features: Readonly<Record<string, string>>, hour: SkyPhase, palette: readonly number[]): Rider {
  const inks = new Map<number, number>();
  const cast = (mirrored: boolean): ReturnType<Rider['from']> => {
    const { w, h, rgba, anchor } = figureFrames(features, 'idle', { scale: SMALL, fine: true, seat: 'ledge', hour, pose: 0 })[0]!;
    const pixels = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (rgba[i + 3]! < 128) continue;
      const rgb = (rgba[i]! << 16) | (rgba[i + 1]! << 8) | rgba[i + 2]!;
      let ink = inks.get(rgb);
      if (ink === undefined) inks.set(rgb, (ink = nearest(palette, rgb)));
      pixels[y * w + (mirrored ? w - 1 - x : x)] = ink;
    }
    return { w, h, pixels, seat: { x: mirrored ? w - 1 - anchor.x : anchor.x, y: anchor.y } };
  };
  const right = cast(false), left = cast(true);
  return { from: (yaw) => (Math.sin((yaw * Math.PI) / 180) >= 0 ? right : left) };
}
