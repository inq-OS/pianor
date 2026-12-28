/** Spacing of the brush's stamps along a stroke, in pixels. */
const STEP = 0.4;
/** The share of a roll's radius where its stroke ends. */
const ROLL_END = 0.12;
/** How far a stroke leans into its roll before it winds, in the roll's radii. */
const LEAD = 1.2;
/** A roll is flattened across its stroke's way to this share. */
const FLAT = 0.8;

/** A stamp of the brush: a filled disc. */
export interface Dot { x: number; y: number; d: number }
export type Point = readonly [number, number];
/** A rolled stroke: its stamps, and the line of its curl. */
export interface Roll { dots: Dot[]; seam: Point[] }

const smooth = (u: number): number => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

/**
 * A stroke that rolls up: from (`x`, `y`), heading along the angle `heading`, it first leans into its turn (its bend
 * tightens over `LEAD` radii, so a head grows out of its streamer and does not sit on it like a ball on a string) and
 * then winds `turns` round a middle on its `side` (-1 the left of its way, which is up for a stroke going right). It
 * begins `thick` wide and comes to the width at which its turns close on one another, so the roll is solid; `seam` is
 * where one turn lies on the last, the curl's line.
 */
export function roll(x0: number, y0: number, heading0: number, side: number, size: number, turns: number, thick: number): Roll {
  const pitch = (1 - ROLL_END) / turns;
  // the middle line's first radius, so that the roll's rim is `size` from its middle
  const radius = size / (1 + pitch / 2), band = radius * pitch + 1;
  // worked out along the stroke's own way (x along it, y across it), then flattened and turned into place
  const dots: Dot[] = [], seam: Point[] = [];
  let x = 0, y = 0, heading = 0;
  const lead = Math.ceil((LEAD * radius) / STEP);
  for (let i = 0; i < lead; i++) {
    heading += side * ((i + 0.5) / lead) * (STEP / radius);
    x += Math.cos(heading) * STEP;
    y += Math.sin(heading) * STEP;
    dots.push({ x, y, d: thick });
  }
  const cx = x + radius * Math.cos(heading + side * Math.PI / 2), cy = y + radius * Math.sin(heading + side * Math.PI / 2);
  const a0 = heading - side * Math.PI / 2, sweep = 2 * Math.PI * turns;
  const steps = Math.ceil((sweep * radius) / STEP);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, r = radius * (1 - (1 - ROLL_END) * t), a = a0 + side * sweep * t;
    const d = thick + (band - thick) * smooth((t * turns) / 0.4);
    dots.push({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a), d });
    if (t * turns > 0.5) seam.push([cx + (r + d / 2 - 0.5) * Math.cos(a), cy + (r + d / 2 - 0.5) * Math.sin(a)]);
  }
  const cos = Math.cos(heading0), sin = Math.sin(heading0);
  const place = (px: number, py: number): Point => [x0 + px * cos - py * FLAT * sin, y0 + px * sin + py * FLAT * cos];
  return {
    dots: dots.map((p) => { const [px, py] = place(p.x, p.y); return { x: px, y: py, d: p.d }; }),
    seam: seam.map(([px, py]) => place(px, py)),
  };
}
