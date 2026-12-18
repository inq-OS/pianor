import { COMPLEXITY_STARS, GRADE_INSIGNIA, type Grade, type InsigniaMetal } from '../../../core/properties/complexity';
import { C } from '../pixel/palette';
import type { Pt } from '../staff/glyphs';
import { line, loop, polygon, pt, type SharpIcon, type SharpPart } from './shapes';

/**
 * A grade's insignia (ft_1_12 rule 7, d338 sharp layer): five stars, three over two, in the grade's metal, filled from
 * the left by the stars inside the grade; a laurel sprig upright on each side from Intermediate, a pair of wings outside
 * them from Expert (`GRADE_INSIGNIA`). The sprigs stand beside the stars and never join under them. Fixed size, so every
 * card's signs line up whatever the grade. AX-3 provisional: the shapes and colours, a sketch the painter may refine.
 */
export const INSIGNIA_WIDTH = 43;
export const INSIGNIA_HEIGHT = 16;

const METAL: Readonly<Record<InsigniaMetal, { body: number; edge: number }>> = {
  bronze: { body: C.orangeDark, edge: C.brownDark },
  silver: { body: C.downShade, edge: C.silverDark },
  gold: { body: C.gold, edge: C.goldDark },
};
/** A star not filled: paler than the parchment, so it reads as blank beside any metal, its outline in the metal. */
const EMPTY = C.cream;
const STAR_R = 4.4;
const STAR_STEP = 8.9;
/** The stars' centres: three in the top row, two set between them below, like interlocking rings. */
const STAR_AT: readonly Pt[] = [-1, 0, 1].map((k) => pt(INSIGNIA_WIDTH / 2 + k * STAR_STEP, 5.6))
  .concat([-0.5, 0.5].map((k) => pt(INSIGNIA_WIDTH / 2 + k * STAR_STEP, 10.6)));
const EDGE = 0.55;

/** A five-pointed star's outline, point up, `r` its outer radius. */
export function starPoints(c: Pt, r: number): Pt[] {
  return Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? r : r * 0.45;
    return pt(c.x + rr * Math.cos(a), c.y + rr * Math.sin(a));
  });
}

/** The part of polygon `points` left of `x` (Sutherland-Hodgman against one edge); empty when none is. */
export function clipLeftOf(points: readonly Pt[], x: number): Pt[] {
  const out: Pt[] = [];
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length]!;
    const pIn = p.x <= x, qIn = q.x <= x;
    if (pIn) out.push(p);
    if (pIn !== qIn) out.push(pt(x, p.y + ((q.y - p.y) * (x - p.x)) / (q.x - p.x)));
  });
  return out;
}

/** A leaf or a feather: a pointed lens `length` long and `width` wide from `base`, at angle `a` (radians, 0 = right, y down). */
function lens(base: Pt, length: number, width: number, a: number): Pt[] {
  const along = (t: number, side: number): Pt => {
    const w = Math.sin(t * Math.PI) * width / 2 * side;
    return pt(base.x + t * length * Math.cos(a) - w * Math.sin(a), base.y + t * length * Math.sin(a) + w * Math.cos(a));
  };
  const steps = [0, 0.25, 0.5, 0.75, 1];
  return [...steps.map((t) => along(t, 1)), ...steps.slice(1, -1).reverse().map((t) => along(t, -1))];
}

/** An upright laurel sprig at `x`, its leaves in pairs up a gently bowed stem; `side` -1 left, 1 right (the bow outward). */
function sprig(x: number, side: number): SharpPart[] {
  const bottom = 15.2, top = 2.6;
  const stemAt = (t: number) => pt(x + side * Math.sin(t * Math.PI) * 0.8, bottom - t * (bottom - top));
  const parts: SharpPart[] = [line([0, 0.25, 0.5, 0.75, 1].map(stemAt), 0.5, C.leafDark)];
  for (let i = 0; i < 4; i++) {
    const at = stemAt(0.12 + i * 0.25);
    for (const o of [-1, 1]) {
      const leaf = lens(at, 2.5, 1.2, -Math.PI / 2 + o * 0.85);
      parts.push(polygon(leaf, C.leaf), loop(leaf, 0.3, C.leafDark));
    }
  }
  const tip = lens(stemAt(1), 2.2, 1.1, -Math.PI / 2);
  parts.push(polygon(tip, C.leaf), loop(tip, 0.3, C.leafDark));
  return parts;
}

/** A wing of three feathers fanning up and out from `root`; `side` -1 left, 1 right. */
function wing(root: Pt, side: number, metal: InsigniaMetal): SharpPart[] {
  const { body, edge } = METAL[metal];
  return [0, 1, 2].flatMap((i) => {
    const a = side < 0 ? Math.PI + 0.55 + i * 0.32 : -0.55 - i * 0.32;
    const feather = lens(pt(root.x, root.y + i * 1.3), 4.6 - i * 0.8, 2.5, a);
    return [polygon(feather, i === 1 ? C.white : body), loop(feather, 0.45, edge)];
  });
}

/** The insignia of `grade` with `stars` (0 to 5, in parts) filled; no grade (difficulty not known) is five empty bronze stars. */
export function insigniaIcon(grade: Grade | null, stars: number): SharpIcon {
  const look = grade === null ? { metal: 'bronze' as const, laurel: false, wings: false } : GRADE_INSIGNIA[grade];
  const { body, edge } = METAL[look.metal];
  const parts: SharpPart[] = [];
  if (look.wings) parts.push(...wing(pt(4.4, 7.6), -1, look.metal), ...wing(pt(INSIGNIA_WIDTH - 4.4, 7.6), 1, look.metal));
  if (look.laurel) parts.push(...sprig(6.6, -1), ...sprig(INSIGNIA_WIDTH - 6.6, 1));
  STAR_AT.slice(0, COMPLEXITY_STARS).forEach((c, i) => {
    const outline = starPoints(c, STAR_R);
    const filled = Math.max(0, Math.min(1, stars - i));
    parts.push(polygon(outline, filled >= 1 ? body : EMPTY));
    if (filled > 0 && filled < 1) {
      // filled in part from the left: a quarter star is a quarter of its width
      const left = c.x - STAR_R * Math.sin((2 * Math.PI) / 5);
      parts.push(polygon(clipLeftOf(outline, left + filled * 2 * STAR_R * Math.sin((2 * Math.PI) / 5)), body));
    }
    parts.push(loop(outline, EDGE, edge));
  });
  return { width: INSIGNIA_WIDTH, height: INSIGNIA_HEIGHT, parts };
}
