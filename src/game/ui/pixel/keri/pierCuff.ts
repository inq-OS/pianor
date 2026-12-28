import { clamp01 } from '../paint/ease.ts';
import { add, dot, mul, norm, sub, type V3 } from '../paint/stage.ts';
import { blockAt, type Block } from './carving.ts';
import { limb, type Arm } from './pierHold.ts';
import { carried, sculpt, type Look, type Shape, type Sight } from './pierSculpt.ts';

/**
 * Her bracelets: a broad cuff round each wrist, cut from the same stone as she is. It is worked as her belt is
 * (`pierBelt.ts`), a thin rope along each edge, and round it stand small discs of rings in rings, the sign on the chalice's
 * foot. The cuff lies where the hand, posed for each view on its own, meets the arm.
 */

/** Metres along the arm from the wrist, toward the hand (below 0) and toward the elbow; how thick it is at the hand's end and at the elbow's; and how broad its ropes are. */
const FROM = -0.08, TO = 0.46, THIN = 0.285, WIDE = 0.315, ROPE = 0.09;
/** The discs round it, and how many metres each is across. */
const DISCS = 6, DISC = 0.27;

/** Lays the cuff of an arm over the block, only where one of the parts `on` lies, or nothing; `up` metres nearer the hand, `plain` with only its two edges, so much lighter, where too little of it shows. */
export function cuff(b: Block, look: Look, held: Sight, arm: Arm, on: readonly number[], up = 0, plain?: number): void {
  const { wrist: at, elbow, full } = arm, joint = carried(look, held, at), skin = limb(joint, arm), down = norm(sub(elbow, joint)), wrist = sub(joint, mul(down, up)), side = norm([down[1], -down[0], 0]), front: V3 = [down[1] * side[2] - down[2] * side[1], down[2] * side[0] - down[0] * side[2], down[0] * side[1] - down[1] * side[0]];
  const middle = (FROM + TO) / 2, half = (TO - FROM) / 2, thick = (s: number): number => full * (THIN + ((WIDE - THIN) * (s - FROM)) / (TO - FROM));
  // a drum round the arm, its two ropes standing out a little from the band between them
  const drum: Shape = (x, y, z) => {
    const p: V3 = [x - wrist[0], y - wrist[1], z - wrist[2]], s = dot(p, down), edge = half - Math.abs(s - middle), out = Math.sqrt(Math.max(0, dot(p, p) - s * s));
    return Math.max(out - thick(s) - 0.035 * Math.sqrt(clamp01(1 - (edge / (ROPE / 2) - 1) ** 2)), -edge) * 0.9;
  };
  // where the arm comes toward the viewer it stands before the cuff's end
  const shape: Shape = (x, y, z) => Math.min(drum(x, y, z), skin(x, y, z));
  const [cx, cy, metre] = look.spot(add(wrist, mul(down, middle))), px = 1 / metre, reach = 0.6 * metre, own = blockAt(b.x0, b.y0, b.w, b.h), part = ++b.parts;
  sculpt(own, look, shape, [Math.floor(cx - reach), Math.floor(cy - reach), Math.ceil(cx + reach), Math.ceil(cy + reach)], 1, 0.04, 0, (q, tone) => {
    const p = sub(q, wrist), s = dot(p, down), edge = half - Math.abs(s - middle), turn = Math.atan2(dot(p, front), dot(p, side)) / (2 * Math.PI) + 1, round = turn * 2 * Math.PI * thick(s);
    if (skin(...q) < drum(...q)) return { part: 0, tone };
    if (plain !== undefined) return { tone: edge < 0.12 ? tone + plain : edge < 0.12 + px ? 0.12 : tone * 0.8 };
    if (edge < ROPE) { const twist = (round + edge * 0.8) / Math.max(0.11, 3.4 * px); return { tone: twist - Math.floor(twist) < 0.3 ? tone * 0.45 : tone + 0.1 }; }
    if (edge < ROPE + 1.2 * px) return { tone: 0.12 };
    return { tone: discAt(Math.hypot((((turn * DISCS) % 1) - 0.5) * ((2 * Math.PI * thick(s)) / DISCS), s - middle), px, tone) };
  });
  own.part.forEach((hit, i) => { if (hit && (!b.part[i] || on.includes(b.part[i]!))) { b.part[i] = part; b.tone[i] = own.tone[i]!; b.iron[i] = 0; } });
}
/** A disc of rings in rings, `d` metres from its middle. */
function discAt(d: number, px: number, tone: number): number {
  const r = DISC / 2, line = (at: number): boolean => Math.abs(d - at) < 0.55 * px;
  if (line(r) || line(r * 0.5)) return tone * 0.3;
  return clamp01(d < r ? tone + 0.12 : tone - 0.12);
}
