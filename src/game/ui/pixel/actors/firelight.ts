import type { Bitmap } from '../bitmap';
import type { RgbaArt } from '../PixelObjects';

/**
 * A person by an open fire in the dark (light-and-heat.md, "An open flame"): the edge that looks at the fire goes warm in two flat steps, and
 * the rest keeps its night. What was near black stays near black. Pure.
 */

/** How deep the two steps of light go into a figure from its edge, in its own pixels, and how much of the warm each lays on. AX-3 provisional. */
const STEPS = [{ to: 5, warm: 0.62 }, { to: 11, warm: 0.3 }] as const;
/** The warm of a tone by how light it is (0 to 1): from this lightness up. */
const WARM = [{ from: 0.42, rgb: [255, 200, 104] }, { from: 0.24, rgb: [240, 140, 52] }, { from: 0.1, rgb: [168, 72, 30] }] as const;

/** `art` with the fire's light on its left or right edge, a new picture; `strength` (0 to 1) is less where it stands farther off or the hour is lighter. */
export function byFirelight(art: Bitmap | RgbaArt, fromRight: boolean, strength: number): Bitmap | RgbaArt {
  if (!('rgba' in art) || strength <= 0) return art;
  const { width: w, height: h } = art, rgba = new Uint8Array(art.rgba);
  for (let y = 0; y < h; y++) {
    let deep = -1;
    for (let k = 0; k < w; k++) {
      const i = (y * w + (fromRight ? w - 1 - k : k)) * 4;
      if (deep < 0 && !rgba[i + 3]) continue;
      deep += 1;
      const step = STEPS.find(({ to }) => deep < to);
      if (!step) break;
      if (!rgba[i + 3]) continue;
      const light = (0.3 * rgba[i]! + 0.59 * rgba[i + 1]! + 0.11 * rgba[i + 2]!) / 255, warm = WARM.find(({ from }) => light >= from);
      if (warm) warm.rgb.forEach((c, n) => { rgba[i + n] = Math.round(rgba[i + n]! + (c - rgba[i + n]!) * step.warm * strength); });
    }
  }
  return { ...art, rgba };
}
