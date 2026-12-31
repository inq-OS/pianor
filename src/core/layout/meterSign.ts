import { groupPulses, pulsesPerBar } from '../chart/time.ts';

interface Pt {
  x: number;
  y: number;
}

/**
 * Pulse's prize for the whole piece (ft_1_64 rule 9): the time signature C as a jewel, never two numbers. Its shape is the one
 * the old notation gave each time: a half circle, today's C, and for a bar of three beats the full circle, once the sign of
 * three; cut through for 2/2. A gem stands on its broad stroke for each beat of the bar as the click counts it (`pulsesPerBar`, d332: two in
 * 6/8), in the order the pen draws it; the ones that start a group are big (the first, and the fourth in 5/4). Pure: the views only draw it, in units of half its height about its centre. `AX-3 provisional:` the sizes.
 */
export interface MeterSign {
  shape: 'half' | 'circle';
  /** A line down through it: the half note is the beat (2/2, the cut C; 3/2). */
  cut: boolean;
  gems: { x: number; y: number; r: number; strong: boolean }[];
}

/** The strokes' inner edge: an ellipse set in the outer circle, off its middle in the half circle, so its back is broad. */
const INNER = { half: { cx: 0.1, rx: 0.46, ry: 0.64 }, circle: { cx: 0, rx: 0.5, ry: 0.6 } } as const;
/** The full circle's inner edge, about its middle. */
export const METER_HOLE = INNER.circle;
/** Where the half circle's pen starts (at the ball) and ends, in degrees from the right, up and round by the left; and the stretch over which it thins to its end. */
const PEN = { from: -48, to: -322, thin: 75 } as const;
/** The ball the half circle starts with. */
export const METER_BALL = { x: 0.6, y: -0.56, r: 0.23 } as const;
/** The cut's half length and half width. */
export const METER_CUT = { h: 1.28, w: 0.07 } as const;

const at = (degrees: number, rx: number, ry: number, cx = 0): Pt => ({ x: cx + rx * Math.cos((degrees * Math.PI) / 180), y: ry * Math.sin((degrees * Math.PI) / 180) });

export function meterSign(num: number, den: number): MeterSign {
  const beats = pulsesPerBar({ num, den });
  const leads = [0, ...groupPulses({ num, den })];
  const shape = beats === 3 ? 'circle' : 'half';
  const inner = INNER[shape];
  const r = beats <= 5 ? { strong: 0.17, weak: 0.11 } : beats <= 7 ? { strong: 0.14, weak: 0.085 } : { strong: 0.11, weak: 0.05 };
  const gems = Array.from({ length: beats }, (_, beat) => {
    const degrees = shape === 'circle' ? -90 + (360 * beat) / beats : -84 - (196 * (beat + 0.5)) / beats;
    const out = at(degrees, 1, 1), hole = at(degrees, inner.rx, inner.ry, inner.cx);
    const strong = leads.includes(beat);
    return { x: (out.x + hole.x) / 2, y: (out.y + hole.y) / 2, r: strong ? r.strong : r.weak, strong };
  });
  return { shape, cut: den === 2, gems };
}

/** The sign's body as solid outlines, `grow` wider all round (its rim): the half circle's one stroke, or the circle in two halves that meet. */
export function meterOutline(shape: MeterSign['shape'], grow = 0): Pt[][] {
  const { cx, rx, ry } = INNER[shape];
  const band = (from: number, to: number, thin: number): Pt[] => {
    const steps = 48;
    const angles = Array.from({ length: steps + 1 }, (_, i) => from + ((to - from) * i) / steps);
    const outer = angles.map((a) => at(a, 1 + grow, 1 + grow));
    const inner = angles.map((a) => {
      const hole = at(a, rx - grow, ry - grow, cx), edge = at(a, 0.96 - grow, 0.96 - grow);
      const t = thin === 0 ? 0 : Math.max(0, 1 - Math.abs(to - a) / thin);
      const share = t * t * (3 - 2 * t);
      return { x: hole.x + (edge.x - hole.x) * share, y: hole.y + (edge.y - hole.y) * share };
    });
    return [...outer, ...inner.reverse()];
  };
  return shape === 'half' ? [band(PEN.from, PEN.to, PEN.thin)] : [band(-90.5, 90.5, 0), band(89.5, 270.5, 0)];
}

/** The light along the body's upper left, a thin sliver just inside its outer edge. */
export function meterShine(): Pt[] {
  const angles = Array.from({ length: 13 }, (_, i) => -128 - 5 * i);
  return [...angles.map((a) => at(a, 0.93, 0.93)), ...angles.map((a, i) => at(a, 0.93 - 0.09 * Math.sin((Math.PI * i) / 12), 0.93 - 0.09 * Math.sin((Math.PI * i) / 12))).reverse()];
}
