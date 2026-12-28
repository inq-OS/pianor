import type { TuneKind } from '../../../core/band/tune';
import type { VoiceInstrument } from '../../../core/sound/sceneVoices';
import { C } from '../pixel/palette';
import { ellipse, line, loop, polygon, pt, rect, text, type SharpIcon, type SharpPart } from './shapes';

/**
 * What a host of the student's band wishes for (ft_1_83, "Events"), as pictures: an instrument and a kind of tune. One drawing
 * each, shown sharp on the band's page (d338) and on the pixel grid in the adventure (`wishArt.ts`). AX-3 provisional: first
 * sketches from shapes; the painter draws the adventure's own (TODO(painter, R4) in ft_1_83).
 */
export const WISH_BOX = { w: 22, h: 18 } as const;
const RIM = 0.9;
const icon = (...parts: SharpPart[]): SharpIcon => ({ width: WISH_BOX.w, height: WISH_BOX.h, parts });
/** A filled shape with its ink line round it. */
const shape = (points: readonly (readonly [number, number])[], fill: number): SharpPart[] => { const p = points.map(([x, y]) => pt(x, y)); return [polygon(p, fill), loop(p, RIM, C.ink)]; };
const stroke = (points: readonly (readonly [number, number])[], width: number, colour: number): SharpPart => line(points.map(([x, y]) => pt(x, y)), width, colour);
/** A tube from one end to the other, its ink line round it. */
const tube = (points: readonly (readonly [number, number])[], width: number, colour: number): SharpPart[] => [stroke(points, width + 2 * RIM, C.ink), stroke(points, width, colour)];

const INSTRUMENTS: Record<VoiceInstrument, SharpIcon> = {
  harmonica: icon(
    ...shape([[2.5, 5], [19.5, 5], [20.5, 7], [20.5, 11], [19.5, 13], [2.5, 13], [1.5, 11], [1.5, 7]], C.silver),
    rect(1.6, 7.6, 18.8, 2.8, C.redDark),
    ...Array.from({ length: 7 }, (_, i) => rect(3 + i * 2.4, 8, 1.4, 2, C.ink)),
    stroke([[4, 6.2], [18, 6.2]], 0.6, C.white),
  ),
  accordion: icon(
    ...[0, 1, 2, 3].flatMap((i) => shape([[6.5 + i * 2.3, 3.5], [7.6 + i * 2.3, 2.6], [8.8 + i * 2.3, 3.5], [8.8 + i * 2.3, 14.5], [7.6 + i * 2.3, 15.4], [6.5 + i * 2.3, 14.5]], C.cream)),
    ...shape([[1.5, 3], [6.5, 3], [6.5, 15], [1.5, 15]], C.red),
    ...shape([[15.7, 3], [20.5, 3], [20.5, 15], [15.7, 15]], C.red),
    ...[5, 7.7, 10.4, 13].flatMap((y) => [ellipse(3, y, 0.7, 0.7, { fill: C.white }), ellipse(5.1, y, 0.7, 0.7, { fill: C.white }), ellipse(18.1, y, 0.9, 0.9, { fill: C.goldLight })]),
  ),
  clarinet: icon(
    ...shape([[2, 13], [5.4, 16.6], [7.4, 12.6], [5.6, 11]], C.umberDark),
    ...tube([[6, 12.4], [16.6, 3.8]], 1.8, C.umberDark),
    ...tube([[17, 3.4], [19.6, 1.6]], 0.5, C.dim),
    ...[0.15, 0.35, 0.55, 0.75].map((s) => ellipse(6 + s * 10.6, 12.4 - s * 8.6, 0.8, 0.8, { fill: C.white })),
    stroke([[8.4, 8.4], [12.4, 5.2]], 0.7, C.dim),
  ),
  flute: icon(
    ...tube([[2, 13.6], [20, 4.4]], 2.2, C.silver),
    ...[0.08, 0.2, 0.32, 0.44, 0.56].map((s) => ellipse(2 + s * 18, 13.6 - s * 9.2, 0.75, 0.75, { fill: C.ink })),
    stroke([[16, 5.2], [18, 4.2]], 1, C.ink), stroke([[13.2, 7.9], [14, 7.5]], 2.2, C.silverDark),
  ),
  fiddle: icon(
    ...tube([[11, 7.4], [18.6, 2.4]], 1.1, C.umberDark),
    ellipse(5.6, 11.6, 4.3, 3.9, { fill: C.orange, stroke: C.ink, width: RIM }), ellipse(10, 8.6, 3.2, 3, { fill: C.orange, stroke: C.ink, width: RIM }),
    ellipse(6.4, 11, 3, 2.6, { fill: C.orange }), ellipse(9.2, 9.2, 2.4, 2.1, { fill: C.orange }),
    stroke([[4.4, 12.6], [18, 3]], 0.6, C.ink),
    stroke([[9.2, 16.2], [20.4, 8.6]], 1, C.brown), stroke([[9.6, 14.8], [20, 7.6]], 0.4, C.white),
  ),
  harp: icon(
    ...[6.6, 8.8, 11, 13.2, 15.4].map((x, i) => stroke([[x, 4.4 - Math.sin((i + 1) * 0.55)], [x, 14.6 - i * 1.6]], 0.5, C.ink)),
    ...tube([[4.4, 2.6], [4.4, 15.4]], 1.3, C.goldDark),
    ...tube([[4.4, 2.8], [8, 3.6], [12, 1.8], [17, 3.2]], 1.3, C.gold),
    ...tube([[4.6, 15.6], [17.4, 4.4]], 2, C.brown),
  ),
  nylon: icon(
    ...tube([[11.4, 7.6], [18.4, 3]], 1.3, C.brownDark), ...tube([[18.4, 3], [20.6, 1.6]], 2, C.umberDark),
    ellipse(6, 11.6, 4.6, 4.3, { fill: C.gold, stroke: C.ink, width: RIM }), ellipse(10.2, 8.8, 3.3, 3.1, { fill: C.gold, stroke: C.ink, width: RIM }),
    ellipse(6.8, 11, 3.2, 2.8, { fill: C.gold }), ellipse(9.4, 9.3, 2.5, 2.2, { fill: C.gold }),
    ellipse(8.4, 9.9, 1.5, 1.5, { fill: C.umberDark }),
    stroke([[4.6, 12.4], [18.4, 3]], 0.5, C.white), stroke([[3.6, 11.4], [5.8, 14]], 0.9, C.umberDark),
  ),
  saxophone: icon(
    ...tube([[2.2, 3.4], [4.6, 2.2], [6.6, 3]], 1, C.gold),
    ...shape([[5.8, 2.6], [7.4, 2.2], [11.6, 11.4], [13.2, 12.4], [14.6, 11.4], [14.2, 7.4], [12.8, 5], [20, 5], [18.8, 7.4], [18.6, 12.6], [15.8, 16], [11.4, 16], [8.6, 13.4]], C.gold),
    stroke([[13.8, 5], [19, 5]], 1, C.goldLight),
    ...[0.2, 0.42, 0.64, 0.86].map((s) => ellipse(6.6 + s * 4, 2.6 + s * 10, 0.8, 0.8, { fill: C.white })),
    stroke([[1.4, 3.9], [3, 3]], 1.4, C.umberDark),
  ),
  trumpet: icon(
    ...tube([[1.6, 7], [16, 7]], 1.1, C.gold),
    ...tube([[5.4, 7], [4.6, 9.8], [5.6, 12.6], [12.6, 12.6], [13.6, 9.8], [12.8, 7]], 1.1, C.gold),
    ...shape([[14.6, 6], [17.4, 5], [20.4, 2.4], [20.4, 11.6], [17.4, 9], [14.6, 8]], C.goldLight),
    ...[7.2, 9.2, 11.2].flatMap((x) => [...tube([[x, 5.2], [x, 11.4]], 0.7, C.goldLight), rect(x - 0.9, 2.8, 1.8, 1, C.ink)]),
  ),
};

/** Two people dancing hand in hand, one leg of each off the ground. */
const dancer = (x: number, way: 1 | -1, coat: number): SharpPart[] => [
  ...tube([[x, 11], [x - way * 1.8, 16.4]], 0.9, C.umberDark), ...tube([[x, 11], [x - way * 0.2 + way * 2, 13.4], [x + way * 0.8, 16]], 0.9, C.umberDark),
  ...tube([[x, 7.6], [x + way * 3.6, 5.4]], 0.9, coat), ...tube([[x, 7.6], [x - way * 2.6, 9.6]], 0.9, coat),
  ...tube([[x, 7.4], [x, 10.8]], 2.2, coat),
  ellipse(x, 3.8, 1.9, 1.9, { fill: C.skin, stroke: C.ink, width: RIM }),
];
const pennant = (x: number, y: number, colour: number): SharpPart[] => shape([[x, y], [x + 4, y + 0.4], [x + 1.8, y + 6]], colour);
const wave = (y: number): SharpPart => line(Array.from({ length: 21 }, (_, i) => pt(1 + i, y + 0.8 * Math.sin((i * Math.PI) / 3))), 1.1, C.blue);

const KINDS: Record<TuneKind, SharpIcon> = {
  sea: icon(
    ...shape([[11.6, 1.4], [11.6, 9.4], [17.6, 9.4]], C.white), ...shape([[10, 3.4], [10, 9.4], [5.4, 9.4]], C.cream),
    ...shape([[3.4, 10.6], [18.8, 10.6], [16.4, 14], [6, 14]], C.brown),
    wave(14.4), wave(16.6),
  ),
  dance: icon(...dancer(6.4, 1, C.red), ...dancer(15.6, -1, C.blue)),
  quiet: icon(
    ellipse(11, 9, 7, 7, { fill: C.gold, stroke: C.ink, width: RIM }), ellipse(14, 7, 5.8, 5.8, { fill: C.blueDark }),
    ellipse(11, 9, 8.6, 8.6, { stroke: C.blueDark, width: 2.2 }),
    polygon([pt(15, 3.8), pt(16, 6.4), pt(18.6, 7.4), pt(16, 8.4), pt(15, 11), pt(14, 8.4), pt(11.4, 7.4), pt(14, 6.4)], C.goldLight),
  ),
  feast: icon(
    stroke([[0.8, 3], [6, 5.4], [11, 6.2], [16, 5.4], [21.2, 3]], 0.9, C.ink),
    ...pennant(1.6, 3.6, C.red), ...pennant(6.6, 5.8, C.gold), ...pennant(11.6, 5.8, C.leaf), ...pennant(16, 4.6, C.blue),
  ),
};

/** The picture of an instrument; null for one no musician of the band plays yet. */
export const instrumentShape = (instrument: VoiceInstrument): SharpIcon => INSTRUMENTS[instrument];
export const kindShape = (kind: TuneKind): SharpIcon => KINDS[kind];

/** `part` at `scale`, moved to (x, y). Arcs and letters stay out of the pictures above. */
function placed(part: SharpPart, x: number, y: number, scale: number): SharpPart {
  const at = (p: { x: number; y: number }) => pt(x + p.x * scale, y + p.y * scale);
  switch (part.kind) {
    case 'rect': return { ...part, x: x + part.x * scale, y: y + part.y * scale, w: part.w * scale, h: part.h * scale };
    case 'polygon': return { ...part, points: part.points.map(at), ...(part.holes ? { holes: part.holes.map((hole) => hole.map(at)) } : {}) };
    case 'line': return { ...part, points: part.points.map(at), width: part.width * scale };
    case 'ellipse': return { ...part, cx: x + part.cx * scale, cy: y + part.cy * scale, rx: part.rx * scale, ry: part.ry * scale, ...(part.width === undefined ? {} : { width: part.width * scale }) };
    case 'arc': case 'text': throw new Error(`no ${part.kind} in a wish`);
  }
}

/** The evening ahead as the band's page tells it: the wishes, and beside the student a seat for each musician who may come, in the colour of the one who has it. */
export interface EveningAhead {
  /** The days until then; null once the band is awaited. */
  readonly days: number | null;
  readonly kind: TuneKind;
  readonly instrument: VoiceInstrument | null;
  readonly met: { readonly kind: boolean; readonly with: boolean | null };
  readonly seats: readonly (number | null)[];
}

const PLATE = { h: 18, pad: 3, gap: 4 } as const;
const PICTURE = 0.8;
const LEAF = { w: 13, h: 14, head: 3.6, cap: 6 } as const;
const SEAT = { w: 7, h: 11, gap: 2.5, line: 0.9 } as const;
/** Between the wishes and the seats, with a thin line in its middle: the seats are no wish. */
const PART = 7;
/** The box in the corner of a wish, empty until the band as it is set brings it, then ticked; (x, y) is its top-left. */
export const wishBox = (x: number, y: number, met: boolean): SharpPart[] => {
  const points = [pt(x + 1, y + 3), pt(x + 3, y + 5.2), pt(x + 7, y - 0.8)];
  return [rect(x, y, 7, 7, C.ink), rect(x + RIM, y + RIM, 7 - 2 * RIM, 7 - 2 * RIM, C.white), ...(met ? [line(points, 3, C.white), line(points, 1.8, C.leafDark)] : [])];
};

/** A chair of the evening: in the color of the musician who has it, empty (null), or, for one who has no seat, crossed out. */
export function chairShape(who: number | null, out = false): SharpIcon {
  const { w, h, line: thin } = SEAT, wood = out ? C.dim : (who ?? C.cream), at = (points: readonly (readonly [number, number])[]) => shape(points, wood);
  return {
    width: w, height: h, parts: [
      line([pt(1.1, 6.6), pt(1.1, h - 0.4)], 1.1, C.ink), line([pt(w - 1.1, 6.6), pt(w - 1.1, h - 0.4)], 1.1, C.ink),
      ...at([[0.6, 0.6], [2.4, 0.6], [2.4, 5.6], [w - 0.6, 5.6], [w - 0.6, 7.6], [0.6, 7.6]]),
      ...(out ? [line([pt(0.4, h - 1), pt(w - 0.4, 0.8)], thin + 1.6, C.white), line([pt(0.4, h - 1), pt(w - 0.4, 0.8)], thin + 0.5, C.red)] : []),
    ],
  };
}

/** The evening ahead on a plate of paper (ft_1_83, "Events"): in how many days, the instrument and the kind of tune wished for, each with a box that is ticked once the band as it is set brings it, then the chairs. */
export function eveningPlate({ days, kind, instrument, met, seats }: EveningAhead): SharpIcon {
  const parts: SharpPart[] = [];
  let x: number = PLATE.pad;
  if (days !== null) {
    const y = (PLATE.h - LEAF.h) / 2;
    parts.push(rect(x, y, LEAF.w, LEAF.h, C.ink, 1), rect(x + 0.8, y + 0.8, LEAF.w - 1.6, LEAF.h - 1.6, C.white), rect(x + 0.8, y + 0.8, LEAF.w - 1.6, LEAF.head, C.red), text(String(days), x + LEAF.w / 2, y + LEAF.head + 2.2, LEAF.cap, C.ink));
    x += LEAF.w + PLATE.gap;
  }
  const picture = (icon: SharpIcon, done: boolean) => {
    parts.push(...icon.parts.map((part) => placed(part, x, (PLATE.h - icon.height * PICTURE) / 2, PICTURE)));
    x += icon.width * PICTURE;
    parts.push(...wishBox(x - 4, PLATE.h - 8.6, done));
    x += PLATE.gap;
  };
  const played = instrument === null ? null : instrumentShape(instrument);
  if (played) picture(played, met.with === true);
  picture(kindShape(kind), met.kind);
  x += PART / 2 - 1;
  parts.push(rect(x, 3, 0.6, PLATE.h - 6, C.dim));
  x += PART / 2;
  for (const who of seats) {
    parts.push(...chairShape(who).parts.map((part) => placed(part, x, (PLATE.h - SEAT.h) / 2, 1)));
    x += SEAT.w + SEAT.gap;
  }
  const width = x - SEAT.gap + PLATE.pad + 1;
  return { width, height: PLATE.h, parts: [rect(0, 0, width, PLATE.h, C.ink, 2), rect(0.8, 0.8, width - 1.6, PLATE.h - 1.6, C.cream, 1.4), ...parts] };
}
