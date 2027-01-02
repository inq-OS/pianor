import type { StaffLayout, SystemLayout } from './staffTypes';

/**
 * Where the sign of why a learning run is asked again stands (ft_1_32 rule 22): just past the first note to play, where the eye
 * is as the run starts, in the free paper nearest the staff, never on ink, the beat lane's dots, a name or a finger. Pure: the
 * view only draws it. Sizes in staff spaces. `AX-3 provisional:` the sizes and the gaps.
 */
export const AGAIN_PLACE = {
  /** The picture's heights tried, biggest first. */
  heights: [2.4, 2, 1.7, 1.4] as const,
  /** The pill's room round the picture. */
  pad: 0.4,
  /** The gap kept to everything drawn. */
  clear: 0.25,
  /** The pill's left edge this far past the first note's column, beyond the cursor's box and arrow. */
  past: 1.6,
} as const;

export interface PlaceBox {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** How many boxes stand for a slur, each round a part of its curve. */
const SLUR_PARTS = 8;

/** The slurs and hairpins of the given lines, in layout pixels: covered only where the paper has no other room, for they name no note. */
function signBoxes(layout: StaffLayout, lines: ReadonlySet<number>): PlaceBox[] {
  const slurs = layout.slurs.filter((s) => lines.has(s.system)).flatMap((s) => {
    const at = (i: number) => {
      const t = i / SLUR_PARTS;
      return { x: s.x1 + t * (s.x2 - s.x1), y: (1 - t) * (1 - t) * s.y1 + 2 * (1 - t) * t * s.controlY + t * t * s.y2 };
    };
    return Array.from({ length: SLUR_PARTS }, (_, i) => {
      const a = at(i), b = at(i + 1);
      return { left: a.x, right: b.x, top: Math.min(a.y, b.y), bottom: Math.max(a.y, b.y) };
    });
  });
  const pins = (layout.hairpins ?? []).filter((p) => lines.has(p.system)).map((p) => ({ left: p.x1, right: p.x2, top: p.y - Math.max(p.open1, p.open2) / 2, bottom: p.y + Math.max(p.open1, p.open2) / 2 }));
  return [...slurs, ...pins];
}

/** Everything else drawn on the given lines that a pill may not cover, in layout pixels. */
function inkBoxes(layout: StaffLayout, lines: ReadonlySet<number>): PlaceBox[] {
  const S = layout.staffSpace;
  const here = (g: { system: number }) => lines.has(g.system);
  const box = (x: number, y: number, rx: number, ry: number): PlaceBox => ({ left: x - rx, right: x + rx, top: y - ry, bottom: y + ry });
  return [
    // the staves of a line with the room between them
    ...layout.systems.filter((s) => lines.has(s.index)).map((s) => ({ left: 0, right: layout.width, top: s.chords ? s.chords.y - 0.8 * S : s.topLineY, bottom: s.bottomLineY })),
    ...layout.notes.filter(here).flatMap((n) => [
      box(n.x, n.y, n.headRx, n.headRy),
      ...(n.stem ? [{ left: n.stem.x, right: n.stem.x, top: Math.min(n.stem.y1, n.stem.y2), bottom: Math.max(n.stem.y1, n.stem.y2) }] : []),
      ...n.ledgerLines.map((l) => ({ left: l.x1, right: l.x2, top: l.y, bottom: l.y })),
      ...(n.label === '' ? [] : [box(n.column, n.labelY, 0.6 * S, 0.6 * S)]),
      ...(n.finger === null ? [] : [box(n.x, n.fingerY, 0.5 * S, 0.6 * S)]),
      ...(n.dynamic ? [box(n.dynamic.x, n.dynamic.y, S, 0.7 * S)] : []),
    ]),
    ...layout.notes.filter(here).flatMap((n) => (n.accidental ? [{ left: n.accidentalLeft ?? n.accidental.x, right: n.x, top: n.accidental.y - 1.4 * S, bottom: n.accidental.y + 1.4 * S }] : [])),
    ...layout.ties.filter(here).map((t) => ({ left: t.x1, right: t.x2, top: t.up ? t.y - t.height : t.y, bottom: t.up ? t.y : t.y + t.height })),
    ...layout.beams.filter(here).map((b) => ({ left: b.x1, right: b.x2, top: b.y - 0.5 * S, bottom: b.y + 0.5 * S })),
    ...layout.tuplets.filter(here).map((t) => ({ ...box(t.number.x, t.number.y, S, 0), top: t.top, bottom: t.bottom })),
    ...[...(layout.articulations ?? []), ...(layout.ornaments ?? [])].filter(here).map((a) => box(a.x, a.y, a.width / 2, a.height / 2)),
    ...(layout.endings ?? []).filter(here).map((e) => ({ left: e.x1, right: e.x2, top: e.y, bottom: e.y + 1.2 * S })),
  ];
}

/** The pill's box and the picture's height in it, in layout pixels. */
export interface AgainPlace {
  x: number;
  y: number;
  w: number;
  h: number;
  height: number;
}

/** The pill past column `from` at the biggest height that has room between `boxes`, nearest the staves of `line`. */
function placeAmong(boxes: readonly PlaceBox[], line: SystemLayout, from: number, ratio: number, S: number, view: number): AgainPlace | null {
  const { clear, pad, past } = AGAIN_PLACE;
  for (const height of AGAIN_PLACE.heights) {
    const w = (height * ratio + 2 * pad) * S, h = (height + 2 * pad) * S;
    const x = Math.min(from + past * S, line.right - w);
    // the free stretches of paper over the pill's width, from the sheet's top to its foot
    const taken = boxes.filter((b) => b.right > x - clear * S && b.left < x + w + clear * S).sort((a, b) => a.top - b.top);
    const gaps: { top: number; bottom: number }[] = [];
    let top = 0;
    for (const b of [...taken, { top: view, bottom: view }]) {
      if (b.top - top >= h + 2 * clear * S) gaps.push({ top: top + clear * S, bottom: b.top - clear * S });
      top = Math.max(top, b.bottom);
    }
    // as near the staves as the gap lets it: at its foot over them, at its top under them
    const spots = gaps.map((g) => (g.bottom <= line.topLineY ? { y: g.bottom - h, far: line.topLineY - g.bottom } : { y: g.top, far: g.top < line.topLineY ? Infinity : g.top - line.bottomLineY }));
    const best = spots.reduce<{ y: number; far: number } | null>((a, b) => (b.far < (a?.far ?? 6 * S) ? b : a), null);
    if (best) return { x, y: best.y, w, h, height: height * S };
  }
  return null;
}

/**
 * The pill of a picture `ratio` times as wide as high, by the first note at column `from` of line `system`: at the biggest
 * height with room, in the gap nearest that line's staves. A page with no free paper there gives it the room of its slurs
 * and hairpins, then of its other lines, whose bars are not next; the run's own line is never covered, and null when that alone leaves none.
 * `dots`: the beat lane's; `avoid`: whatever else stands there (a loop's frame, a run's mark, the mistake rings); `view`: the sheet's height.
 */
export function againPlace(layout: StaffLayout, at: { system: number; from: number }, ratio: number, dots: readonly { system: number; y: number }[], avoid: readonly PlaceBox[], view: number): AgainPlace | null {
  const S = layout.staffSpace;
  const line = layout.systems[at.system];
  if (!line) return null;
  const page = layout.systems.filter((s) => s.page === line.page).map((s) => s.index);
  const all = new Set(page), own = new Set([line.index]);
  for (const [lines, signs] of [[all, all], [all, null], [own, own], [own, null]] as const) {
    const boxes = [
      ...inkBoxes(layout, lines), ...(signs ? signBoxes(layout, signs) : []), ...avoid,
      ...dots.filter((d) => lines.has(d.system)).map((d) => ({ left: 0, right: layout.width, top: d.y - 0.25 * S, bottom: d.y + 0.25 * S })),
    ];
    const place = placeAmong(boxes, line, at.from, ratio, S, view);
    if (place) return place;
  }
  return null;
}
