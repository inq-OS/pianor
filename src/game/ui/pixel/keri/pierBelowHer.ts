import { clamp01 } from '../paint/ease.ts';
import { hash2, noise2 } from '../paint/noise.ts';
import { mix, type V3 } from '../paint/stage.ts';
import { cut, limb, set, type Block, type Point } from './carving.ts';
import { ball, bar, her, melt, sculpt, spot, type Shape } from './pierSculpt.ts';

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
const FACE = melt(0.3, egg([0, -0.1, 0.16], [0.66, 1.08, 0.8]), ball([0, -0.98, 0.58], 0.2), ball([0.3, -0.28, 0.5], 0.33), ball([-0.3, -0.28, 0.5], 0.33));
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
export function headBelow(b: Block): { face: number; hair: number; throat: number } {
  const throat = ++b.parts, hair = ++b.parts, face = ++b.parts;
  sculpt(b, THROAT, [270, 330, 380, 480], throat, -0.12);
  sculpt(b, (x, y, z) => SKULL(...inHead(x, y, z)), [255, 215, 395, 420], hair, 0.05, 0, (p, tone) => {
    const [l, u, f] = inHead(...p);
    if (bare(l, u, f)) return { part: face, tone: SKIN(tone) };
    // strands from the parting back and down, as the mason's grooves
    const strand = Math.sin(Math.atan2(u - 1.15, Math.hypot(l, 0.25) * 1.2) * 22 + 1.4 * noise2(l * 6, u * 5, 91));
    return { tone: strand < -0.72 ? 0.3 : clamp01(tone + 0.1 * strand) };
  });
  for (const p of [throat, hair, face]) b.low.add(p);
  // the features, cut in lines: places on her face, laid a little out from the skin
  const at = (l: number, u: number): Point => { let f = 1.5; while (f > 0 && FEATURES(l, u, f) > 0.004) f -= 0.004; const [x, y] = spot(onHead(l, u, f)); return [x, y]; };
  const line = (tone: number, places: readonly Point[], thick = 1): void => { const run = places.map(([l, u]) => at(l, u)); for (let k = 0; k < thick; k++) cut(b, run.map(([x, y]): Point => [x, y + k]), tone); };
  for (const g of [-1, 1]) {
    line(0.4, [[g * 0.13, 0.36], [g * 0.24, 0.43], [g * 0.38, 0.43], [g * 0.54, 0.34]], 2);
    line(0.54, [[g * 0.14, 0.1], [g * 0.22, 0.2], [g * 0.36, 0.21], [g * 0.49, 0.1]]);
    line(0.14, [[g * 0.13, 0.06], [g * 0.22, -0.01], [g * 0.35, -0.015], [g * 0.52, 0.09]], 2);
    line(0.18, [[g * 0.05, -0.36], [g * 0.11, -0.355]], 2);
  }
  line(0.14, [[-0.22, -0.585], [-0.12, -0.65], [0, -0.635], [0.12, -0.645], [0.25, -0.55]], 2);
  line(0.5, [[-0.12, -0.82], [0, -0.84], [0.12, -0.82]]);
  return { face, hair, throat };
}

// ---- the pan, her arms and her hands

/** The pan's middle, the height of its mouth and how far it reaches; how high its underside lies at a distance from the middle. */
export const BOWL = { x: 0.15, z: 0.1, rim: 15.85, wide: 3.08 } as const;
export const bowlAt = (r: number): number => 15.55 - 1.43 * Math.max(0, 1 - (r / 2.93) ** 2.3) ** 0.72;
/** One hand: the pan rests in its palm, the fingers run outward along the pan's side, the thumb lies along it toward the front. `g`: -1 her right, 1 her left. */
function handOf(g: number): { hand: Shape; wrist: V3; elbow: V3; shoulder: V3; lines: Point[][]; nails: Point[] } {
  const wrist = her(g * 1.42, 13.55, 0.12), out = Math.atan2(wrist[2] - BOWL.z, wrist[0] - BOWL.x);
  const on = (r: number, turn: number, down: number): V3 => { const a = out + turn; return [BOWL.x + r * Math.cos(a), bowlAt(r) - down, BOWL.z + r * Math.sin(a)]; };
  const at = (r: number, across: number, down: number): V3 => on(r, across / r, down);
  // four fingers, the middle ones longest, side by side and bent a little toward each other; each in two bones
  const fingers = [-0.36, -0.12, 0.12, 0.35].map((s, k) => { const long = [0.9, 1.1, 1.06, 0.82][g < 0 ? k : 3 - k]!; return melt(0.09, bar(at(1.78, s * 0.95, 0.15), at(1.78 + long * 0.55, s * 1.14, 0.16), 0.13, 0.12), bar(at(1.78 + long * 0.55, s * 1.14, 0.16), at(1.78 + long, s * 1.12, 0.1), 0.12, 0.082)); });
  const palm = melt(0.24, bar(at(1.82, -0.26, 0.16), at(1.45, -0.16, 0.2), 0.17, 0.2), bar(at(1.82, 0.26, 0.16), at(1.45, 0.16, 0.2), 0.17, 0.2), bar(at(1.8, 0, 0.17), at(1.4, 0, 0.22), 0.18, 0.22), bar(at(1.5, 0, 0.22), [wrist[0], wrist[1] + 0.12, wrist[2]], 0.23, 0.2));
  const side = g < 0 ? 1 : -1, thumb = melt(0.08, bar(at(1.34, side * 0.2, 0.24), at(1.52, side * 0.5, 0.2), 0.16, 0.13), bar(at(1.52, side * 0.52, 0.2), at(2.12, side * 0.94, 0.12), 0.13, 0.085));
  // what the chisel adds: the gaps between the fingers up to the knuckles, and the nails
  const flat = (p: V3): Point => { const [x, y] = spot(p); return [x, y]; }, reach = (k: number): number => [0.9, 1.1, 1.06, 0.82][g < 0 ? k : 3 - k]!;
  const lines = [0, 1, 2].map((k) => { const s = [-0.24, 0, 0.235][k]!, end = 1.78 + Math.min(reach(k), reach(k + 1)); return [0.1, 0.4, 0.7, 1].map((t) => flat(at(1.78 + (end - 1.78) * t, s * (1 + 0.16 * t), 0.24 - 0.06 * t))); });
  const nails = [-0.36, -0.12, 0.12, 0.35].map((s, k) => flat(at(1.7 + reach(k), s * 1.12, 0.17)));
  return { lines, nails, hand: melt(0.06, palm, thumb, ...fingers), wrist, elbow: her(g * 2.06, 11.85, 0.42), shoulder: her(g * 1.15, 10.7, 0.1) };
}
export function armBelow(b: Block, g: number, lift: number): number {
  const part = ++b.parts, { hand, wrist, elbow, shoulder, lines, nails } = handOf(g), swell = mix(elbow, wrist, 0.28);
  sculpt(b, melt(0.22, hand, bar(wrist, swell, 0.2, 0.35), bar(swell, elbow, 0.35, 0.36), bar(elbow, shoulder, 0.38, 0.46)), g < 0 ? [170, 130, 330, 460] : [330, 130, 470, 460], part, lift + (g < 0 ? 0.1 : 0), 0.09);
  for (const l of lines) cut(b, l, g < 0 ? 0.2 : 0.12);
  if (g < 0) for (const [x, y] of nails) for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1], [-1, 0]] as const) set(b, Math.floor(x) + dx, Math.floor(y) + dy, part, 0.98);
  return part;
}

// ---- her wreath

/** One flower as a mason cuts it: five round petals about a deep heart, `r` pixels wide each way, turned by `turn`. */
function flower(b: Block, x0: number, y0: number, r: number, turn: number, dark: number): void {
  const part = ++b.parts;
  for (let y = Math.floor(y0 - r); y <= y0 + r; y++) for (let x = Math.floor(x0 - r); x <= x0 + r; x++) {
    const dx = (x + 0.5 - x0) / r, dy = (y + 0.5 - y0) / r, d = Math.hypot(dx, dy), petal = Math.abs(Math.cos(2.5 * (Math.atan2(dy, dx) + turn)));
    if (d > 0.6 + 0.42 * petal ** 0.7) continue;
    set(b, x, y, part, clamp01((d < 0.2 ? (dx + dy < -0.08 ? 0.62 : 0.2) : d < 0.34 ? 0.42 : petal < 0.3 ? 0.44 : dx + dy > 0.55 ? 0.66 : dx + dy < -0.5 ? 0.97 : 0.86) + dark));
  }
}
export function wreathBelow(b: Block): void {
  const ring = (a: number, up = 0): readonly [number, number, number] => spot(onHead(1.03 * Math.sin(a), 0.5 + up, 1.02 * Math.cos(a) - 0.06));
  const turns = [-1.75, -1.32, -0.92, -0.55, -0.16, 0.22, 0.6, 1.0, 1.4].map((a, k) => ({ a, k, up: 0.09 * (hash2(k, 1, 301) - 0.5) + (k % 2 ? 0.08 : -0.05) }));
  // laurel leaves between them, two to each side, a rib down each
  for (const { a, k, up } of turns) for (const g of [-1, 1]) {
    const [x, y] = ring(a + g * 0.2, up + 0.1 * (hash2(k, g + 3, 302) - 0.4)), [x1, y1] = ring(a + g * 0.42, up + 0.24 * (hash2(k, g + 5, 303) - 0.5)), part = ++b.parts;
    limb(b, [[x, y, 2.4], [(x + x1) / 2, (y + y1) / 2, 3.6], [x1, y1, 0.8]], -0.25 - 0.18 * Math.max(0, a), part);
    cut(b, [[x, y], [x1, y1]], 0.24);
  }
  for (const { a, k, up } of [...turns].sort((p, q) => Math.abs(q.a) - Math.abs(p.a))) { const [x, y] = ring(a, up); flower(b, x, y, 8.6 - 1.2 * Math.abs(a) + 1.5 * hash2(k, 2, 304), k * 1.9, a > 0.8 ? -0.26 : a > 0.3 ? -0.12 : 0); }
}
