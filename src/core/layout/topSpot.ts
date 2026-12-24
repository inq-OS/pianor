/**
 * Where the auto-player's hand stands along the top (ft_1_57 rule 5): the centre when nothing the screen draws there is in
 * its way, else the nearest free stretch beside what is. Pure: art pixels in, art pixels out.
 */

/** A stretch of the top a screen has drawn on: a line of marks, the hearts, a lesson's numbered steps. */
export interface TopSpan {
  readonly x: number;
  readonly width: number;
}

export interface TopSpotInput {
  /** The screen's width; the hand's own width, and that of the hand with what stands right of it while the game plays (the grade, the stop). */
  readonly width: number;
  readonly hand: number;
  readonly playing: number;
  /** The room between the top's corners. */
  readonly left: number;
  readonly right: number;
  /** Kept free on each side of what is drawn. */
  readonly gap: number;
  readonly taken: readonly TopSpan[];
}

/** The hand's left edge. With no stretch wide enough for `playing` one for the hand alone will do; with none at all, the centre. */
export function topSpot({ width, hand, playing, left, right, gap, taken }: TopSpotInput): number {
  const centre = Math.round(width / 2 - hand / 2);
  const spans = taken.filter((s) => s.width > 0);
  const free = (x: number, room: number) => x >= left && x + room <= right && spans.every((s) => x + room + gap <= s.x || x >= s.x + s.width + gap);
  for (const room of [playing, hand]) {
    const places = [centre, ...spans.map((s) => Math.ceil(s.x + s.width + gap)), ...spans.map((s) => Math.floor(s.x - gap - room))].filter((x) => free(x, room));
    // the first of equals: the centre, then right of what is drawn
    if (places.length > 0) return places.reduce((best, x) => (Math.abs(x - centre) < Math.abs(best - centre) ? x : best));
  }
  return centre;
}
