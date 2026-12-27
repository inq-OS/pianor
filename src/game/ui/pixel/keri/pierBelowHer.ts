import { clamp01 } from '../paint/ease.ts';
import { hash2, noise2 } from '../paint/noise.ts';
import { mix, type V3 } from '../paint/stage.ts';
import { cut, hand, limb, set, type Block, type Point } from './carving.ts';
import { FAR_HAND, NEAR_HAND } from './pierBelowHands.ts';
import { ball, bar, BELOW, her, type Look, melt, sculpt, type Shape } from './pierSculpt.ts';

/**
 * The worshipper of the seas from under her: her head, arms and hands (`pierBelow.ts` paints the picture). She looks down
 * at whoever stands at her feet, so her face is seen well even from here.
 */

// ---- her head

/** The middle of her head, how far she turns it and how deep she bows it. */
const HEAD: V3 = [0.1, 12.05, 0.3], YAW = (14 * Math.PI) / 180, BOW = (17 * Math.PI) / 180;
const [CY, SY, CB, SB] = [Math.cos(YAW), Math.sin(YAW), Math.cos(BOW), Math.sin(BOW)];
/** A place on her head: `l` toward her left ear, `u` up to her crown, `f` out of her face; and back. */
const onHead = (l: number, u: number, f: number): V3 => { const y = u * CB - f * SB, out = u * SB + f * CB; return [HEAD[0] + l * CY + out * SY, HEAD[1] + y, HEAD[2] + out * CY - l * SY]; };
const inHead = (x: number, y: number, z: number): V3 => { const dx = x - HEAD[0], dy = y - HEAD[1], dz = z - HEAD[2], l = dx * CY - dz * SY, out = dx * SY + dz * CY; return [l, dy * CB + out * SB, out * CB - dy * SB]; };
const egg = ([a, b, c]: V3, [ra, rb, rc]: V3): Shape => (x, y, z) => { const k = Math.hypot((x - a) / ra, (y - b) / rb, (z - c) / rc); return (k - 1) * Math.min(ra, rb, rc) * (k > 1.4 ? 1 : 0.95); };
const FACE = melt(0.3, egg([0, -0.1, 0.16], [0.66, 1.08, 0.8]), ball([0, -1, 0.68], 0.21), ball([0.3, -0.28, 0.5], 0.33), ball([-0.3, -0.28, 0.5], 0.33));
const FEATURES = melt(0.1, FACE, bar([0, 0.24, 0.93], [0, -0.26, 1.14], 0.055, 0.08), ball([0, -0.28, 1.12], 0.1), ball([0.095, -0.3, 1.02], 0.07), ball([-0.095, -0.3, 1.02], 0.07),
  bar([0.12, 0.34, 0.92], [0.52, 0.3, 0.68], 0.07, 0.04), bar([-0.12, 0.34, 0.92], [-0.52, 0.3, 0.68], 0.07, 0.04), egg([0.31, 0.08, 0.72], [0.2, 0.13, 0.2]), egg([-0.31, 0.08, 0.72], [0.2, 0.13, 0.2]),
  bar([-0.17, -0.6, 0.86], [0.17, -0.6, 0.86], 0.06), bar([-0.12, -0.71, 0.86], [0.12, -0.71, 0.86], 0.07));
const HAIR = egg([0, 0.22, -0.1], [0.98, 1.14, 1.0]);
const SKULL = melt(0.05, FEATURES, HAIR);
const THROAT = melt(0.3, bar([0.1, 11.4, 0.05], [0.12, 10.2, 0.1], 0.5, 0.62), bar([0.1, 10.4, 0.0], [0.12, 9.6, 0.3], 0.7, 0.9));

/** Her face takes fewer and softer planes than the rest: she is polished there. */
const SKIN = (tone: number): number => (tone > 0.8 ? 0.95 : tone > 0.6 ? 0.88 : tone > 0.45 ? 0.76 : tone > 0.3 ? 0.62 : 0.5);
/** The face's own edge under the hair. */
const bare = (l: number, u: number, f: number): boolean => f > 0 && (l / 0.72) ** 2 + ((u + 0.2) / 0.92) ** 2 < 1;
/** One plane of her face: its middle in the picture, how much lighter it is than its slope alone makes it, and whether the tool's strokes show on it (round nose and mouth they would read as hair). */
export interface FacePlane { at: Point; lift: number; rough: boolean }
/** The planes a sculptor cuts a face in, each by its middle and its lift: down the midline, then one of each pair to a side (the lift toward the light, the lift away from it). */
const MIDLINE = [[0.55, 0], [0.12, 0.12], [-0.08, 0.1], [-0.25, 0.14], [-0.47, 0.06], [-0.78, -0.08], [-1, 0.08]] as const;
const PAIRS = [[0.34, 0.55, 0, 0], [0.3, 0.29, 0.04, -0.04], [0.33, 0.07, 0, 0], [0.16, -0.08, -0.16, -0.16], [0.17, -0.27, -0.08, -0.14], [0.42, -0.2, 0.1, 0.1], [0.66, -0.05, 0, -0.05], [0.66, 0.36, -0.06, -0.06], [0.27, -0.42, -0.02, -0.04], [0.52, -0.46, 0, -0.06], [0.2, -0.66, -0.04, -0.08], [0.36, -0.82, 0.04, 0]] as const;
export function headOf(b: Block, look: Look, { throat: neck, head, back = false }: Readonly<Record<'throat' | 'head', readonly [number, number, number, number]>> & { readonly back?: boolean }): { face: number; hair: number; throat: number; planes: FacePlane[] } {
  const throat = ++b.parts, hair = ++b.parts, face = ++b.parts;
  sculpt(b, look, THROAT, neck, throat, -0.12);
  sculpt(b, look, (x, y, z) => SKULL(...inHead(x, y, z)), head, hair, 0.05, 0, (p, tone) => {
    const [l, u, f] = inHead(...p);
    if (bare(l, u, f)) return { part: face, tone: SKIN(tone) };
    // strands from the parting back and down, as the mason's grooves; `back`: from her side one sees them drawn back over the ear into the plait
    const strand = back ? Math.sin(Math.atan2(f + 0.12, u + 0.95) * 25 + 1.6 * noise2(f * 4, u * 4, 92)) : Math.sin(Math.atan2(u - 1.15, Math.hypot(l, 0.25) * 1.2) * 22 + 1.4 * noise2(l * 6, u * 5, 91));
    return { tone: strand < -0.72 ? 0.3 : clamp01(tone + 0.1 * strand) };
  });
  for (const p of [throat, hair, face]) b.low.add(p);
  // the features, cut in lines: places on her face, laid a little out from the skin
  const at = (l: number, u: number): Point => { let f = 1.5; while (f > 0 && FEATURES(l, u, f) > 0.004) f -= 0.004; const [x, y] = look.spot(onHead(l, u, f)); return [x, y]; };
  const line = (tone: number, places: readonly Point[], thick = 1): void => { const run = places.map(([l, u]) => at(l, u)); for (let k = 0; k < thick; k++) cut(b, run.map(([x, y]): Point => [x, y + k]), tone); };
  // closed lids and lips are cut into the stone, not inked on it: the bed of the cut in shade, the lip under it in the light
  const groove = (places: readonly Point[]): void => { const run = places.map(([l, u]) => at(l, u)); for (const [k, tone] of [0.3, 0.2, 0.96].entries()) cut(b, run.map(([x, y]): Point => [x, y + k]), tone); };
  for (const g of [-1, 1]) {
    line(0.4, [[g * 0.13, 0.36], [g * 0.24, 0.43], [g * 0.38, 0.43], [g * 0.54, 0.34]], 2);
    line(0.54, [[g * 0.14, 0.1], [g * 0.22, 0.2], [g * 0.36, 0.21], [g * 0.49, 0.1]]);
    groove([[g * 0.13, 0.06], [g * 0.22, -0.01], [g * 0.35, -0.015], [g * 0.52, 0.09]]);
    line(0.18, [[g * 0.05, -0.36], [g * 0.11, -0.355]], 2);
  }
  groove([[-0.22, -0.585], [-0.12, -0.65], [0, -0.635], [0.12, -0.645], [0.25, -0.55]]);
  line(0.5, [[-0.12, -0.82], [0, -0.84], [0.12, -0.82]]);
  return { face, hair, throat, planes: [...MIDLINE.map(([u, lift]) => ({ at: at(0, u), lift, rough: false })), ...PAIRS.flatMap(([l, u, near, away]) => [{ at: at(-l, u), lift: near, rough: l > 0.4 }, { at: at(l, u), lift: away, rough: l > 0.4 }])] };
}

// ---- the pan, her arms and her hands

/** The pan's middle, the height of its mouth and how far it reaches; how high its underside lies at a distance from the middle. */
export const BOWL = { x: 0.15, z: 0.1, rim: 15.85, wide: 3.08 } as const;
export const bowlAt = (r: number): number => 15.55 - 1.43 * Math.max(0, 1 - (r / 2.93) ** 2.3) ** 0.72;
/** Her arm from the wrist down into the sleeve, and the hand on it. `g`: -1 her right, 1 her left. */
export function armBelow(b: Block, g: number, lift: number): number {
  const part = ++b.parts, wrist: V3 = g < 0 ? [-1.22, 13.86, 0.62] : [1.53, 13.93, -0.53], heel: V3 = g < 0 ? [-1.3, 14.06, 0.68] : [1.68, 14.08, -0.5], elbow = her(g * 2.06, 11.85, 0.42), swell = mix(elbow, wrist, 0.35), { x, y, rows } = g < 0 ? NEAR_HAND : FAR_HAND;
  sculpt(b, BELOW, melt(0.2, bar(heel, wrist, 0.19, 0.21), bar(wrist, swell, 0.2, 0.34), bar(swell, elbow, 0.35, 0.37), bar(elbow, her(g * 1.15, 10.7, 0.1), 0.38, 0.46)), g < 0 ? [170, 230, 330, 460] : [330, 230, 470, 460], part, lift, 0.09);
  hand(b, rows, x, y, part);
  return part;
}

// ---- her wreath

/** One flower as a mason cuts it: five round petals about a deep heart, `r` pixels wide each way, turned by `turn`. */
function flower(b: Block, x0: number, y0: number, r: number, turn: number, dark: number): void {
  const part = ++b.parts;
  for (let y = Math.floor(y0 - r); y <= y0 + r; y++) for (let x = Math.floor(x0 - r); x <= x0 + r; x++) {
    const dx = (x + 0.5 - x0) / r, dy = (y + 0.5 - y0) / r, d = Math.hypot(dx, dy), petal = Math.abs(Math.cos(2.5 * (Math.atan2(dy, dx) + turn)));
    if (d > 0.6 + 0.42 * petal ** 0.7) continue;
    set(b, x, y, part, clamp01((d < 0.27 ? (dx + dy < -0.2 ? 0.5 : 0.16) : d < 0.38 ? 0.46 : petal < 0.34 ? 0.36 : dx + dy > 0.55 ? 0.66 : dx + dy < -0.5 ? 0.97 : 0.86) + dark));
  }
}
/** Where the flowers sit round her head for the look up from the platform; and for the look from her side, which sees none of the far ones. */
const FRONT = [-1.75, -1.32, -0.92, -0.55, -0.16, 0.22, 0.6, 1.0, 1.4] as const;
export const SIDE = [-2.5, -2.1, -1.72, -1.34, -0.95, -0.55, -0.16, 0.2] as const;
export function wreathBelow(b: Block, look: Look = BELOW, places: readonly number[] = FRONT): void {
  const ring = (a: number, up = 0): readonly [number, number, number] => look.spot(onHead(1.03 * Math.sin(a), 0.5 + up, 1.02 * Math.cos(a) - 0.06));
  const turns = places.map((a, k) => ({ a, k, up: 0.09 * (hash2(k, 1, 301) - 0.5) + (k % 2 ? 0.08 : -0.05) }));
  // laurel leaves between them, two to each side, a rib down each
  for (const { a, k, up } of turns) for (const g of [-1, 1]) {
    const [x, y] = ring(a + g * 0.2, up + 0.1 * (hash2(k, g + 3, 302) - 0.4)), [x1, y1] = ring(a + g * 0.42, up + 0.24 * (hash2(k, g + 5, 303) - 0.5)), part = ++b.parts;
    limb(b, [[x, y, 2.4], [(x + x1) / 2, (y + y1) / 2, 3.6], [x1, y1, 0.8]], -0.25 - 0.18 * Math.max(0, a), part);
    cut(b, [[x, y], [x1, y1]], 0.24);
  }
  for (const { a, k, up } of [...turns].sort((p, q) => Math.abs(q.a) - Math.abs(p.a))) { const [x, y] = ring(a, up); flower(b, x, y, 8.6 - 1.2 * Math.abs(a) + 1.5 * hash2(k, 2, 304), k * 1.9, a > 0.8 ? -0.26 : a > 0.3 ? -0.12 : 0); }
}
