import type { PlaySettings } from '../../../core/judge/playSettings';
import { barNumbersToShow, type BarNumberMode } from '../../../core/layout/barNumbers';
import type { DurationMark } from '../../../core/layout/durationHelp';
import type { StaffSettings } from '../../../core/layout/staffSettings';
import { keySignaturePositions } from '../../../core/layout/staff';
import type { NotePalette } from '../../../core/layout/noteColours';
import { C, NOTE_PALETTE_ART } from '../pixel/palette';
import { ACCIDENTAL_STROKES, BRACE_PATH, QUARTER_REST_STROKE, smoothPath, type Pt } from '../staff/glyphs';
import type { LearnHands } from '../../../core/learn/plan';
import { LEARN_HANDS_PICTURE } from '../pixel/settingArt';
import { arc, ellipse, line, polygon, pt, rect, text, type SharpIcon, type SharpPart } from './shapes';

/**
 * The settings' pictures as sharp shapes (d338): each choice drawn as in `settingArt.ts`, in the same box and colours, but
 * with the practice staff's own shapes, so a picture looks like what the student sees in play: note heads as the staff's
 * ellipses (0.65 by 0.5 of a staff space), its brace and quarter rest (`glyphs.ts`), thin staff lines and the numbers in the
 * staff's font. Coordinates follow the pixel pictures' rows and columns, so the two stay side by side to compare.
 */
const W = 34;
const H = 22;
const INK = C.ink;
/** A staff line: thinner than a stem, as on the practice staff. */
const STAFF_LINE = 0.6;
const STEM = 0.65;
/** A drawn line of a picture (an arrow, a cross, a sound arc). */
const MARK = 0.9;

type Parts = SharpPart[];

const picture = (parts: Parts): SharpIcon => ({ width: W, height: H, parts: [rect(0, 0, W, H, C.cream), ...parts] });

/** The pixel row `row` from column `x0` to `x1`, both in, as a thin line through the row's middle. */
const hline = (x0: number, x1: number, row: number, colour: number = INK, width = STAFF_LINE): SharpPart => line([pt(x0, row + 0.5), pt(x1 + 1, row + 0.5)], width, colour, 'butt');
const vline = (col: number, y0: number, y1: number, colour: number = INK, width = STAFF_LINE): SharpPart => line([pt(col + 0.5, y0), pt(col + 0.5, y1 + 1)], width, colour, 'butt');

const staff = (top: number, { x0 = 1, x1 = W - 2, lines = 5, gap = 3 } = {}): Parts => Array.from({ length: lines }, (_, i) => hline(x0, x1, top + gap * i));

/**
 * A note head on the pixel picture's place (x, y) (its middle pixel), stem up on the right `stem` rows long. `small` for a
 * staff two rows apart. The head is the practice staff's: 1.3 times as wide as tall.
 */
const note = (x: number, y: number, colour: number = INK, stem = 7, small = false): Parts => {
  const ry = small ? 1 : 1.5, rx = ry * 1.3;
  const cx = x + 1, cy = y + 0.5;
  return [ellipse(cx, cy, rx, ry, { fill: colour }), ...(stem > 0 ? [line([pt(cx + rx - STEM / 2, cy), pt(cx + rx - STEM / 2, y - stem)], STEM, colour, 'butt')] : [])];
};

/** Digits in the staff's font where the pixel picture has its 3 x 5 digits from column `x`, row `y`. */
const digits = (x: number, y: number, value: string, colour: number = INK): SharpPart => text(value, x + (value.length * 4 - 1) / 2, y, 5, colour);

/** A cross 4 pixels square from (x, y): a miss. */
const cross = (x: number, y: number): Parts => [line([pt(x + 0.5, y + 0.5), pt(x + 3.5, y + 3.5)], MARK, C.red), line([pt(x + 3.5, y + 0.5), pt(x + 0.5, y + 3.5)], MARK, C.red)];

/** The ring over a note missed again, round the pixel ring's middle (x + 1, y). */
const ring = (x: number, y: number): SharpPart => ellipse(x + 1, y, 1.5, 1.5, { stroke: C.red, width: 0.7 });

/** A red cross over the picture: the thing in it is off. */
const struck = (): Parts => [line([pt(6.5, 3.5), pt(22.5, 19.5)], 1, C.red), line([pt(22.5, 3.5), pt(6.5, 19.5)], 1, C.red)];

/** A two-headed arrow from `a` to `b` (one of x or y the same), in blue. */
const doubleArrow = (a: Pt, b: Pt): Parts => {
  const across = a.y === b.y;
  const head = (tip: Pt, sign: number): SharpPart => line(across ? [pt(tip.x + 2 * sign, tip.y - 2), tip, pt(tip.x + 2 * sign, tip.y + 2)] : [pt(tip.x - 2, tip.y + 2 * sign), tip, pt(tip.x + 2, tip.y + 2 * sign)], MARK, C.blue);
  return [line([a, b], MARK, C.blue), head(a, 1), head(b, -1)];
};

/** One to three sound arcs of one size side by side, bulging right, as `settingArt`'s. */
const soundArcs = (volume: number): Parts => Array.from({ length: volume }, (_, i) => {
  const points = Array.from({ length: 11 }, (_, k) => {
    const y = k - 5;
    return pt(23 + i * 4 - (y * y) / 12, 11.5 + y);
  });
  return line(smoothPath(points, 3), 1.6, C.blue);
});

export function scoreShape(view: PlaySettings['scoreView']): SharpIcon {
  const top = view === 'number' ? 8 : 6;
  const colours = view === 'colour' ? [C.leaf, C.gold, C.red] : [INK, INK, INK];
  const scores = ['9', '6', '0'];
  return picture([
    ...staff(top),
    ...[6, 15, 24].flatMap((x, i) => [...note(x, top + 9 - 3 * i, colours[i]), ...(view === 'number' ? [digits(x, 0, scores[i]!)] : [])]),
  ]);
}

export function notePaletteShape(palette: NotePalette): SharpIcon {
  const { right, retried, mistimed, wrong } = NOTE_PALETTE_ART[palette];
  return picture([...staff(6), ...[right, retried, mistimed, wrong].flatMap((colour, i) => note(4 + 8 * i, 15 - 3 * (i % 2), colour))]);
}

export function staffGapShape(gap: 'short' | 'wide'): SharpIcon {
  const middle = 11;
  const apart = gap === 'short' ? 4 : 12;
  const upper = middle - Math.floor(apart / 2) - 9;
  const lower = middle + Math.ceil(apart / 2) - 1;
  // far apart, the staves reach past the picture, cut at its edges as the pixel picture's are
  const top = Math.max(0, upper), bottom = Math.min(H, lower + 9);
  const rows = (first: number) => Array.from({ length: 5 }, (_, i) => first + 2 * i).filter((row) => row >= 0 && row < H);
  return picture([
    ...[...rows(upper), ...rows(lower)].map((row) => hline(5, W - 2, row)),
    vline(4, top, bottom - 1),
    line(BRACE_PATH.map((p) => pt(1.4 + p.x * 2.2, top + 0.5 + p.y * (bottom - top - 1))), 0.9, INK),
  ]);
}

/** Thin scraps of staff with their bar line, as `linesSymbol`'s. */
const scrap = (top: number, count: number, x1: number): Parts => [...staff(top, { x0: 2, x1, gap: 2, lines: count }), vline(2, top, top + 2 * (count - 1))];

export function linesShape(lines: StaffSettings['lines']): SharpIcon {
  const counted = (tops: number[], count: number): Parts => [...tops.flatMap((top) => scrap(top, count, W - 9)), digits(W - 6, Math.floor((H - 5) / 2), String(tops.length))];
  if (lines === 1) return picture(counted([7], 5));
  if (lines === 2) return picture(counted([1, 12], 5));
  if (lines === 3) return picture(counted([1, 9, 17], 3));
  if (lines === 4) return picture(counted([1, 7, 13, 19], 2));
  return picture([...[0, 7, 14].flatMap((top) => scrap(top, 4, W - 9)), ...doubleArrow(pt(W - 3.5, 1.5), pt(W - 3.5, H - 1.5))]);
}

export function followShape(follow: 'hidden' | 1 | 2 | 3): SharpIcon {
  const x1 = W - 9;
  const two = (top: number, colour: number): Parts => [hline(2, x1, top, colour), hline(2, x1, top + 2, colour), vline(2, top, top + 2, colour)];
  if (follow === 'hidden') {
    const x = W - 3.5;
    return picture([...[2, 7, 12].flatMap((top) => two(top, INK)), ...two(17, C.blue), line([pt(x, 4.5), pt(x, 19.5)], MARK, C.blue), line([pt(x - 2, 17.5), pt(x, 19.5), pt(x + 2, 17.5)], MARK, C.blue)]);
  }
  return picture([...two(2, C.blue), ...Array.from({ length: follow }, (_, k) => two(2 + 5 * (k + 1), INK)).flat(), digits(W - 6, Math.floor((H - 5) / 2), String(follow))]);
}

export function durationShape(mark: DurationMark, forHand: 'RH' | 'LH'): SharpIcon {
  const parts: Parts = [];
  for (const [hand, top] of [['RH', 1], ['LH', 12]] as const) {
    const y = top + 2;
    const help = hand === forHand ? mark : 'off';
    if (help === 'band' || help === 'both') parts.push(rect(8, y - 1, 16, 3, C.blueLight));
    parts.push(...staff(top, { lines: 3, gap: 4 }));
    if (help === 'ghost' || help === 'both') parts.push(ellipse(17, y + 0.5, 1.95, 1.5, { fill: C.blue }));
    // the half note: open, its stem on the right
    parts.push(ellipse(6, y + 0.5, 1.55, 1.1, { fill: C.cream, stroke: INK, width: 0.8 }));
    parts.push(line([pt(7.65, y + 0.5), pt(7.65, hand === 'RH' ? 0 : y - 6)], STEM, INK, 'butt'));
    // a quarter rest on beat 3, the staff's own
    parts.push(line(QUARTER_REST_STROKE.map((p) => pt(26 + p.x * 2, top + 1 + p.y * (5 / 3))), 0.8, INK));
  }
  return picture(parts);
}

const barLine = (x: number, top: number): SharpPart => vline(x, top, top + 12);

export function learnStepShape(bars: 1 | 2): SharpIcon {
  const top = 5;
  return picture([
    ...staff(top),
    ...[1, W - 2, 12, 22].map((x) => barLine(x, top)),
    ...note(4, top + 9), ...note(8, top + 6),
    ...(bars === 2 ? [...note(15, top + 9), ...note(19, top + 6)] : []),
  ]);
}

export function markersShape(on: boolean): SharpIcon {
  const top = 7;
  return picture([...staff(top), ...note(10, top + 9), ...note(22, top + 6), ...(on ? [ring(23, top - 5)] : [])]);
}

export function markersFromShape(misses: number): SharpIcon {
  const top = 9;
  return picture([
    ...staff(top, { x0: 22 }),
    ...note(26, top + 9),
    ring(27, top - 5),
    ...Array.from({ length: misses }, (_, i) => cross(2 + (i % 3) * 6, i < 3 ? 4 : 12)).flat(),
  ]);
}

export function learnHandsShape(mode: LearnHands): SharpIcon {
  const upper = 1, lower = 12;
  const { columns, bars } = LEARN_HANDS_PICTURE[mode];
  return picture([
    ...staff(upper, { x0: 5, gap: 2 }),
    ...staff(lower, { x0: 5, gap: 2 }),
    vline(4, upper, lower + 8),
    ...columns.flatMap((hands, i) => [...(hands !== 'LH' ? note(9 + 9 * i, upper + 5, INK, 4, true) : []), ...(hands !== 'RH' ? note(9 + 9 * i, lower + 5, INK, 4, true) : [])]),
    ...[13, 22].flatMap((x) => Array.from({ length: bars }, (_, k) => vline(x + 2 * k, upper, lower + 8))),
  ]);
}

export function namingShape(naming: 'B' | 'H'): SharpIcon {
  return picture([...staff(2, { gap: 2 }), ...note(10, 6, INK, 5, true), text(naming, 23, 11, 10, C.blue)]);
}

export function fingersShape(shown: 'off' | 'top' | 'all'): SharpIcon {
  const finger = (x: number, y: number, digit: string): Parts => [rect(x - 1, y - 1, 5, 7, C.cream), digits(x, y, digit, C.blue)];
  const chords: readonly [number, number, number, string, string][] = [[5, 16, 10, '1', '5'], [20, 13, 7, '1', '3']];
  return picture([
    ...staff(4),
    ...chords.flatMap(([x, low, high, lowFinger, highFinger]) => [
      ...note(x, low, INK, low - high + 7),
      ...note(x, high),
      ...(shown !== 'off' ? finger(x + 5, high - 2, highFinger) : []),
      ...(shown === 'all' ? finger(x + 5, low - 2, lowFinger) : []),
    ]),
  ]);
}

export function chordLabelsShape(shown: 'notes' | 'name' | 'both'): SharpIcon {
  return picture([
    ...staff(2, { lines: 3 }),
    ...[8, 5, 2].flatMap((y) => note(15, y, INK, 0)),
    ...(shown !== 'name' ? [text('CEG', 16.5, 11, 5, C.blue)] : []),
    ...(shown === 'name' ? [text('C', 16.5, 11, 5, C.blue)] : []),
    ...(shown === 'both' ? [text('C', 16.5, 17, 5, C.blue)] : []),
  ]);
}

export function barNumbersShape(mode: BarNumberMode): SharpIcon {
  const top = 10, width = 6, bars = 5;
  return picture([
    ...staff(top, { x0: 1, x1: 1 + width * bars, gap: 2 }),
    ...Array.from({ length: bars + 1 }, (_, i) => vline(1 + width * i, top, top + 8)),
    ...barNumbersToShow(mode, bars).map(({ index, number }) => digits(2 + width * index, 3, String(number), C.blue)),
  ]);
}

export function liveTempoShape(on: boolean): SharpIcon {
  return picture([rect(0, 0, W, 8, C.panel), ...(on ? [digits(24, 1, '90', C.cream)] : []), ...staff(10, { gap: 3, lines: 4 }), ...note(8, 16), ...note(20, 13)]);
}

export function beatLaneShape(place: 'above' | 'between' | 'off'): SharpIcon {
  const thin = { x0: 2, x1: W - 3, gap: 2, lines: 4 };
  const y = place === 'above' ? 1 : 12;
  const dots: Parts = [];
  for (let x = 3; x <= W - 4; x += 2) {
    const beat = (x - 3) % 8 === 0;
    const wave = place !== 'off' && x === 19;
    const top = y - (wave ? 1 : 0);
    dots.push(beat || wave ? ellipse(x + 1, top + 1, 1, 1, { fill: INK }) : ellipse(x + 0.5, top + 0.5, 0.5, 0.5, { fill: C.dim }));
  }
  const zigzag = Array.from({ length: (W - 2) / 2 }, (_, k) => pt(1 + 2 * k, y + (k % 2 === 0 ? 0.4 : 1.6)));
  return picture([...staff(4, thin), ...staff(15, thin), ...dots, ...(place === 'off' ? [line(zigzag, 0.7, C.red)] : [])]);
}

export function paceClickShape(on: boolean): SharpIcon {
  const speaker = polygon([pt(8, 9), pt(11, 9), pt(16, 5.5), pt(16, 17.5), pt(11, 14), pt(8, 14)], INK);
  return picture([speaker, ...(on ? [3, 6, 9].map((r) => arc(14, 11.5, r + 3.5, -0.75, 0.75, 1, C.blue)) : struck())]);
}

export function barsShape(bars: StaffSettings['barsPerLine']): SharpIcon {
  const top = 10, left = 1, right = W - 2;
  const count = bars === 'auto' ? 3 : bars;
  return picture([
    ...staff(top, { x0: left, x1: right, gap: 2 }),
    ...Array.from({ length: count + 1 }, (_, i) => vline(left + Math.round(((right - left) * i) / count), top, top + 8)),
    ...(bars === 'auto' ? doubleArrow(pt(left + 0.5, 4.5), pt(right + 0.5, 4.5)) : [digits(Math.floor(W / 2) - 1, 2, String(bars), C.blue)]),
  ]);
}

/** A scrap of the keyboard from column `left`, as `settingArt`'s: white keys, the black keys two then three, the middle one gold when `lit`. */
const keys = (left: number, lit: boolean): Parts => {
  const top = 3, bottom = H - 3, key = 4, count = Math.floor((W - 1 - left) / key);
  const litKey = Math.floor(count / 2);
  const parts: Parts = [rect(left, top, count * key + 1, bottom - top + 1, INK, 0.6)];
  for (let k = 0; k < count; k++) parts.push(rect(left + k * key + 0.8, top + 1, key - 0.6, bottom - top - 1, lit && k === litKey ? C.gold : C.white, 0.3));
  for (let k = 1; k < count; k++) if (k % 7 !== 3 && k % 7 !== 0) parts.push(rect(left + k * key - 0.8, top, 2.6, 10, INK, 0.4));
  return parts;
};

export function keyLightsShape(on: boolean): SharpIcon {
  return picture(keys(1, on));
}

export function keyLightsAfterShape(misses: number): SharpIcon {
  return picture([...keys(misses === 0 ? 1 : 13, true), ...Array.from({ length: misses }, (_, i) => cross(2 + (i % 2) * 5, 3 + Math.floor(i / 2) * 7)).flat()]);
}

export function effectsShape(volume: 0 | 1 | 2 | 3): SharpIcon {
  const bell = polygon(smoothPath([pt(3, 14), pt(4.6, 12.6), pt(5.2, 9.5), pt(6.4, 7.2), pt(9, 6.2), pt(11.6, 7.2), pt(12.8, 9.5), pt(13.4, 12.6), pt(15, 14)], 4), INK);
  return picture([ellipse(9, 5.9, 0.9, 0.9, { fill: INK }), bell, rect(3, 13.4, 12, 1, INK, 0.3), ellipse(9, 14.6, 1, 0.9, { fill: INK }), ...soundArcs(volume), ...(volume === 0 ? struck() : [])]);
}

export function musicShape(volume: 0 | 1 | 2 | 3): SharpIcon {
  const heads: Parts = ([[4, 15], [13, 13]] as const).flatMap(([x, y]) => [ellipse(x, y + 0.5, 2, 1.5, { fill: INK }), line([pt(x + 1.6, y + 0.5), pt(x + 1.6, y - 10)], 0.8, INK, 'butt')]);
  return picture([...heads, polygon([pt(5.2, 5), pt(15, 3), pt(15, 5), pt(5.2, 7)], INK), ...soundArcs(volume), ...(volume === 0 ? struck() : [])]);
}

export function ambienceShape(volume: 0 | 1 | 2 | 3): SharpIcon {
  const gull = [line(smoothPath([pt(2.6, 5.6), pt(4, 4.4), pt(6.2, 5.3), pt(8.5, 7.4)], 4), 1.6, INK), line(smoothPath([pt(8.5, 7.4), pt(10.8, 5.3), pt(13, 4.4), pt(14.4, 5.6)], 4), 1.6, INK)];
  const wave = line(Array.from({ length: 33 }, (_, k) => pt(1.2 + k / 2, 16 + Math.sin((k / 32) * 2 * Math.PI) * 2)), 1.6, C.blue);
  return picture([...gull, wave, ...soundArcs(volume), ...(volume === 0 ? struck() : [])]);
}

/**
 * The strokes of a staff glyph (`ACCIDENTAL_STROKES`), `space` art pixels to a staff space, centred on (cx, cy), in `colour`;
 * `wide` times as wide as on the staff, so a small sign beside bold digits reads as one.
 */
function glyph(strokes: readonly { points: readonly Pt[]; width: number }[], cx: number, cy: number, space: number, colour: number, wide = 1.5): Parts {
  // a stroke thinner than this is lost at a small zoom
  const min = 0.65;
  return strokes.map((s) => line(s.points.map((p) => pt(cx + p.x * space * wide, cy + p.y * space)), Math.max(min, s.width * space), colour, 'butt'));
}

/** The sharp, flat and natural as signs (`lengthArt`'s `ACCIDENTAL_ICONS`, white): the staff's own strokes, in the pixel sign's box. */
export function accidentalShape(kind: 'sharp' | 'flat' | 'natural'): SharpIcon {
  const box = { sharp: { w: 5, h: 7, cx: 2.5, cy: 3.5, space: 2.4 }, flat: { w: 4, h: 7, cx: 1.3, cy: 4.95, space: 2.6 }, natural: { w: 3, h: 7, cx: 1.5, cy: 3.5, space: 2.2 } }[kind];
  return { width: box.w, height: box.h, parts: glyph(ACCIDENTAL_STROKES[kind], box.cx, box.cy, box.space, C.white, kind === 'natural' ? 1.2 : 1.5) };
}

/** A key signature's sharps or flats as `signatureIcon` places them, drawn with the staff's own strokes. */
export function signatureShape(fifths: number): SharpIcon {
  const places = fifths === 0 ? [] : keySignaturePositions(fifths, 'treble');
  const parts = places.flatMap(({ alter, position }, i) => {
    const middle = Math.round((9 - position) / 2) + 3;
    return alter === 1 ? glyph(ACCIDENTAL_STROKES.sharp, i * 5 + 2, middle + 0.5, 1.9, C.white) : glyph(ACCIDENTAL_STROKES.flat, i * 5 + 1.3, middle + 0.5, 2, C.white);
  });
  return { width: Math.max(1, places.length * 5 - 1), height: 10, parts };
}
