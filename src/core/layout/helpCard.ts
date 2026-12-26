import { rectBottom, rectRight, type Rect } from './rect';
import { lightIn } from './spotlight';
import type { Size } from './talk';

/**
 * Where the parts of the help go (ft_1_97): the card that says what a screen is for, and the note beside each thing it points
 * at. Pure, in layout cells of the whole screen; the overlay only draws it.
 */
export const HELP_LAYOUT = {
  /** Room left between the card or a note and the screen's edges. */
  margin: 4,
  /** Between a note's edge and its words. */
  pad: 6,
  /** The arrow between the note and the light, along its way and across it. */
  arrow: { long: 7, wide: 9 },
  /** Between the arrow and what it stands between. */
  gap: 1,
} as const;

export type ArrowWay = 'up' | 'down' | 'left' | 'right';

export interface HelpNote {
  /** The one bright part of the screen, and the dark ones round it. */
  readonly light: Rect;
  readonly shades: readonly Rect[];
  /** The note with its words. */
  readonly box: Rect;
  /** The arrow from the note to the light, and the way it points; null where the light leaves the note no room outside it. */
  readonly arrow: (Rect & { readonly points: ArrowWay }) | null;
}

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

/**
 * The note of size `box` beside `spot`: under it where there is room, else over it, right or left of it, so it never covers
 * what it speaks of. Where the thing fills the screen (a whole staff) the note stands at the foot of the screen over it.
 */
export function helpNote(screen: Size, spot: Rect, box: Size): HelpNote {
  const { margin, gap, arrow } = HELP_LAYOUT;
  const { light, shades } = lightIn({ x: 0, y: 0, w: screen.w, h: screen.h }, spot);
  const away = arrow.long + 2 * gap;
  const cx = light.x + light.w / 2, cy = light.y + light.h / 2;
  const x = Math.round(clamp(cx - box.w / 2, margin, screen.w - margin - box.w)), y = Math.round(clamp(cy - box.h / 2, margin, screen.h - margin - box.h));
  const across = { x: Math.round(clamp(cx - arrow.wide / 2, 0, screen.w - arrow.wide)), w: arrow.wide, h: arrow.long };
  const along = { y: Math.round(clamp(cy - arrow.wide / 2, 0, screen.h - arrow.wide)), w: arrow.long, h: arrow.wide };
  const right = rectRight(light), foot = rectBottom(light);
  const places: readonly { box: Rect; arrow: Rect & { points: ArrowWay } }[] = [
    { box: { x, y: foot + away, ...box }, arrow: { ...across, y: foot + gap, points: 'up' } },
    { box: { x, y: light.y - away - box.h, ...box }, arrow: { ...across, y: light.y - gap - arrow.long, points: 'down' } },
    { box: { x: right + away, y, ...box }, arrow: { ...along, x: right + gap, points: 'left' } },
    { box: { x: light.x - away - box.w, y, ...box }, arrow: { ...along, x: light.x - gap - arrow.long, points: 'right' } },
  ];
  const inside = (r: Rect) => r.x >= margin && r.y >= margin && rectRight(r) <= screen.w - margin && rectBottom(r) <= screen.h - margin;
  const free = places.find((p) => inside(p.box));
  return { light, shades, ...(free ?? { box: { x, y: screen.h - margin - box.h, ...box }, arrow: null }) };
}
