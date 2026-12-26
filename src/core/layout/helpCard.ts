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
  /** The same for the title over everything lit, which looks for the emptiest place. */
  edge: 1,
  /** Between a note's edge and its words. */
  pad: 6,
  /** The arrow between the note and the light, along its way and across it. */
  arrow: { long: 7, wide: 9 },
  /** Between the arrow and what it stands between. */
  gap: 1,
  /** How finely the screen is searched for the title's place. */
  step: 4,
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
 * what it speaks of; of the places with room the one that hides the least of `others`. Where no
 * side has room for it the note lies over as little of the thing as it can, for a whole staff at the foot of the screen.
 */
export function helpNote(screen: Size, spot: Rect, box: Size, others: readonly Rect[] = []): HelpNote {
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
  const free = places.filter((p) => inside(p.box)).map((place) => ({ place, hides: hidden(place.box, others) })).sort((a, b) => a.hides - b.hides)[0]?.place;
  if (free) return { light, shades, ...free };
  const atFoot = { x, y: screen.h - margin - box.h, ...box }, off = helpPanel(screen, [light], box);
  return { light, shades, box: off.hides < hidden(atFoot, [light]) ? off.box : atFoot, arrow: null };
}

const shared = (a: Rect, b: Rect): number => Math.max(0, Math.min(rectRight(a), rectRight(b)) - Math.max(a.x, b.x)) * Math.max(0, Math.min(rectBottom(a), rectBottom(b)) - Math.max(a.y, b.y));

/** How much of `things` a box at `at` hides, in cells. */
const hidden = (at: Rect, things: readonly Rect[]): number => things.reduce((sum, thing) => sum + shared(at, thing), 0);

/** Where the screen's title of size `box` stands with everything lit: where it hides the least of `lights`, as near the middle as that allows; and how much that is. */
export function helpPanel(screen: Size, lights: readonly Rect[], box: Size): { readonly box: Rect; readonly hides: number } {
  const { edge: margin, step } = HELP_LAYOUT;
  const along = (room: number, size: number): number[] => {
    const last = Math.max(margin, room - margin - size), middle = Math.round(clamp((room - size) / 2, margin, last));
    return [middle, ...Array.from({ length: Math.floor((last - margin) / step) + 1 }, (_, i) => margin + i * step), last].sort((a, b) => Math.abs(a - middle) - Math.abs(b - middle));
  };
  const xs = along(screen.w, box.w), ys = along(screen.h, box.h);
  let best = { x: xs[0]!, y: ys[0]!, ...box }, least = hidden(best, lights), off = 0;
  for (const y of ys) for (const x of xs) {
    const at = { x, y, ...box }, hides = hidden(at, lights), away = Math.hypot(x - xs[0]!, y - ys[0]!);
    if (hides < least || (hides === least && away < off)) { best = at; least = hides; off = away; }
  }
  return { box: best, hides: least };
}

/** The dark parts of the screen round all of `lights`, which may lie over one another: bands of rows, each cell in one part at most. */
export function shadesRound(screen: Size, lights: readonly Rect[]): Rect[] {
  const cuts = [...new Set([0, screen.h, ...lights.flatMap((l) => [l.y, rectBottom(l)])])].filter((y) => y >= 0 && y <= screen.h).sort((a, b) => a - b);
  return cuts.slice(1).flatMap((foot, i) => {
    const top = cuts[i]!, dark: Rect[] = [];
    let from = 0;
    for (const light of lights.filter((l) => l.y < foot && rectBottom(l) > top).sort((a, b) => a.x - b.x)) {
      if (light.x > from) dark.push({ x: from, y: top, w: light.x - from, h: foot - top });
      from = Math.max(from, rectRight(light));
    }
    if (from < screen.w) dark.push({ x: from, y: top, w: screen.w - from, h: foot - top });
    return dark;
  });
}
