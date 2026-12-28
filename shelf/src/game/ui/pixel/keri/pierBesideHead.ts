import { clamp01 } from '../paint/ease.ts';
import { noise2 } from '../paint/noise.ts';
import { hand, type Block } from './carving.ts';
import { HAIR, posed, THROAT, wreathBelow } from './pierBelowHer.ts';
import { FACE_ASIDE } from './pierBesideFace.ts';
import { lookFrom, sculpt } from './pierSculpt.ts';

/** From beside her, as high as the ledge the climb begins on: her right side, her face turned to the picture's right. */
export const BESIDE = lookFrom({ far: 11.5, high: 5.9, aside: -76, up: 20, k: 640, w: 640, h: 920, horizon: 644 });

/**
 * The worshipper's head from beside her (`pierBeside.ts`): a Greek goddess's profile. She holds her chin up, proud,
 * and turns her head a little further away than in the look up from the platform, so that brow, nose, lips and chin stand clear.
 */
const HEAD = posed((22 * Math.PI) / 180, (-6 * Math.PI) / 180), ALL = [0, 0, BESIDE.w, BESIDE.h] as const;
/** Where the flowers sit round her head: none of the far ones is seen, and her near arm hides those behind. */
const FLOWERS = [-1.34, -0.95, -0.55, -0.16, 0.2] as const;

/** Lays her throat, her hair in long waves drawn back from the parting to the nape, and her face; the parts they are. */
export function headAside(b: Block): { throat: number; hair: number; face: number } {
  const throat = ++b.parts, hair = ++b.parts, face = ++b.parts;
  sculpt(b, BESIDE, THROAT, ALL, throat, -0.12);
  sculpt(b, BESIDE, (x, y, z) => HAIR(...HEAD.to(x, y, z)), ALL, hair, 0.05, 0, (p, tone) => {
    const [, u, f] = HEAD.to(...p), away = Math.hypot(f + 0.5, u + 0.9), wave = Math.sin(Math.atan2(f + 0.5, u + 0.9) * 24 + 1.1 * Math.sin(away * 8.5) + 0.8 * noise2(f * 4, u * 4, 92));
    return { tone: wave < -0.74 ? 0.28 : clamp01(tone + 0.14 * wave) };
  });
  hand(b, FACE_ASIDE.rows, FACE_ASIDE.x, FACE_ASIDE.y, face);
  for (const p of [throat, hair, face]) b.low.add(p);
  return { throat, hair, face };
}
export const wreathAside = (b: Block): void => wreathBelow(b, BESIDE, FLOWERS, (l, u, f) => HEAD.on(l, u + 0.2, f - 0.04));
