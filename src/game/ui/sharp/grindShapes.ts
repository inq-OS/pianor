import type { SpotStage } from '../../../core/learn/spots';
import { TREBLE_CLEF_STROKE } from '../staff/glyphs';
import { timesMark } from '../../../core/text/marks';
import { C } from '../pixel/palette';
import { ellipse, line, polygon, pt, rect, text, type SharpIcon, type SharpPart } from './shapes';

/**
 * The grind of the mistakes in the application's look (ft_1_67 rules 10 and 11, d338): each stage by its prize's symbol and
 * its pin's colour, the chips of the row under the staff, the rings of the laps held, and the two choices a gate with mistakes
 * offers.
 */

/** Each stage's colour, as its pin's on the map: Notes red, Pulse blue, Tempo amber. */
export const STAGE_COLOUR: Readonly<Record<SpotStage, number>> = { notes: C.red, pulse: C.blue, tempo: C.orangeDark };

/** What a tag on the staff counts: a stage's mistakes, or the plays the student stopped in before that note (core_10 rule 5). */
export type TagSign = SpotStage | 'stop';

export const tagColour = (sign: TagSign): number => (sign === 'stop' ? C.brownDark : STAGE_COLOUR[sign]);

/** What the staff's clef takes in staff spaces: its stroke's own box. */
const CLEF = {
  x: Math.min(...TREBLE_CLEF_STROKE.map((p) => p.x)), w: Math.max(...TREBLE_CLEF_STROKE.map((p) => p.x)) - Math.min(...TREBLE_CLEF_STROKE.map((p) => p.x)),
  y: Math.min(...TREBLE_CLEF_STROKE.map((p) => p.y)), h: Math.max(...TREBLE_CLEF_STROKE.map((p) => p.y)) - Math.min(...TREBLE_CLEF_STROKE.map((p) => p.y)),
};

/** How wide a stage's symbol is for its height. */
export const SYMBOL_WIDTH = 0.6;

/**
 * The symbol of a stage's prize, `h` tall in a box `SYMBOL_WIDTH` of it wide at (x, y): Notes the clef, Pulse the piece's time
 * signature, Tempo the metronome.
 */
export function stageSymbol(stage: SpotStage, x: number, y: number, h: number, meter: { num: number; den: number }, ink: number = C.ink): SharpPart[] {
  const w = h * SYMBOL_WIDTH, cx = x + w / 2;
  if (stage === 'notes') {
    const k = (h * 0.94) / CLEF.h, thick = h * 0.09;
    return [line(TREBLE_CLEF_STROKE.map((p) => pt(cx + (p.x - CLEF.x - CLEF.w / 2) * k, y + h * 0.03 + (p.y - CLEF.y) * k)), thick, ink)];
  }
  if (stage === 'pulse') return [text(String(meter.num), cx, y + h * 0.03, h * 0.43, ink), text(String(meter.den), cx, y + h * 0.54, h * 0.43, ink)];
  const top = y + h * 0.06, foot = y + h * 0.94, half = w * 0.46;
  return [
    polygon([pt(cx - half * 0.45, top), pt(cx + half * 0.45, top), pt(cx + half, foot), pt(cx - half, foot)], ink),
    line([pt(cx - half * 0.15, foot - h * 0.2), pt(cx + half * 0.75, top + h * 0.08)], h * 0.1, C.white),
    rect(cx - half * 0.75, foot - h * 0.2, half * 1.5, h * 0.08, C.white),
  ];
}

/** A chip of the row: its stage's symbol and its count; gold while worked on, green with ✓ once cleared, else paper in its stage's edge. */
export function chipShape(size: { w: number; h: number }, chip: { stage: SpotStage; count: number; current: boolean; cleared: boolean }, meter: { num: number; den: number }): SharpIcon {
  const { w, h } = size;
  const edge = chip.cleared ? C.leafDark : STAGE_COLOUR[chip.stage];
  const fill = chip.cleared ? C.leafLight : chip.current ? C.goldLight : C.cream;
  const symbol = h - 5;
  const room = 2.5 + symbol * SYMBOL_WIDTH, cap = chip.count > 9 ? 5.2 : 6.4;
  return {
    width: w, height: h,
    parts: [
      rect(0, 0, w, h, edge, 2.5), rect(1, 1, w - 2, h - 2, fill, 1.8),
      ...stageSymbol(chip.stage, 2.5, 2.5, symbol, meter),
      ...(chip.cleared ? tick(w * 0.68, h / 2, h * 0.5, C.leafDark) : misses(chip.count, room + (w - 2 - room - missesWidth(chip.count, cap)) / 2, h / 2, cap)),
    ],
  };
}

/** A count of mistakes: a red ✗ and the number, `cap` tall about the middle `cy`, from `x` on. */
function misses(count: number, x: number, cy: number, cap: number): SharpPart[] {
  const a = cap * 0.27, cx = x + a;
  return [line([pt(cx - a, cy - a), pt(cx + a, cy + a)], cap * 0.2, C.red), line([pt(cx + a, cy - a), pt(cx - a, cy + a)], cap * 0.2, C.red), text(String(count), x + cap * 0.76, cy - cap / 2, cap, C.ink, 'left')];
}

const missesWidth = (count: number, cap: number): number => cap * (0.76 + String(count).length * 0.82);

const tick = (cx: number, cy: number, size: number, ink: number): SharpPart[] => [line([pt(cx - size / 2, cy), pt(cx - size * 0.12, cy + size * 0.36), pt(cx + size / 2, cy - size * 0.4)], size * 0.2, ink)];

/** The rings of the laps held in a row: a full green one with ✓ each, an empty one each lap to go. */
export function ringsShape(rings: readonly { cx: number; cy: number; r: number }[], held: number): SharpPart[] {
  return rings.flatMap(({ cx, cy, r }, i) => (i < held
    ? [ellipse(cx, cy, r, r, { fill: C.leafDark }), ...tick(cx, cy, r * 1.1, C.white)]
    : [ellipse(cx, cy, r - 0.5, r - 0.5, { fill: C.brownDark, stroke: C.cream, width: 1 })]));
}

/** The arrow that turns the row to the chips before (-1) or after (1): a plain triangle, no plate, so it is not taken for ▶. */
export function arrowShape({ w, h }: { w: number; h: number }, way: -1 | 1): SharpIcon {
  const cx = w / 2, cy = h / 2, a = Math.min(w, h) * 0.38;
  return { width: w, height: h, parts: [polygon([pt(cx - way * a * 0.7, cy - a), pt(cx + way * a * 0.8, cy), pt(cx - way * a * 0.7, cy + a)], C.cream)] };
}

/** ▶ on a round plate `size` across, its rim gold when it is the lit choice. */
export function playShape(size: number, lit: boolean): SharpIcon {
  const c = size / 2, a = size * 0.21;
  return { width: size, height: size, parts: [...plate(size, lit), polygon([pt(c - a * 0.8, c - a), pt(c + a * 1.1, c), pt(c - a * 0.8, c + a)], C.cream)] };
}

/** A→B on a round plate `size` across, the grind of `count` mistakes: its rim gold, the count in a badge of its stage's colour. */
export function grindShape(size: number, count: number, stage: SpotStage): SharpIcon {
  const c = size / 2, cap = size * 0.2, badge = size * 0.36, bx = size - badge / 2, label = String(count);
  return {
    width: size, height: size,
    parts: [
      ...plate(size, true),
      text('A', size * 0.25, c - cap / 2, cap, C.cream), text('B', size * 0.75, c - cap / 2, cap, C.cream),
      line([pt(size * 0.38, c), pt(size * 0.56, c)], size * 0.045, C.cream, 'butt'), polygon([pt(size * 0.54, c - size * 0.07), pt(size * 0.64, c), pt(size * 0.54, c + size * 0.07)], C.cream),
      ellipse(bx, badge / 2, badge / 2, badge / 2, { fill: C.white }), ellipse(bx, badge / 2, badge / 2 - 0.7, badge / 2 - 0.7, { fill: STAGE_COLOUR[stage] }),
      text(label, bx, badge / 2 - (badge * 0.42) / 2, badge * (label.length > 2 ? 0.3 : 0.42), C.white),
    ],
  };
}

const plate = (size: number, lit: boolean): SharpPart[] => {
  const c = size / 2;
  return [ellipse(c, c, c, c, { fill: lit ? C.goldLight : C.ink }), ellipse(c, c, c - (lit ? 1.2 : 0.8), c - (lit ? 1.2 : 0.8), { fill: C.brownDark })];
};

/** An hourglass, `h` tall in a box `SYMBOL_WIDTH` of it wide at (x, y): the music stood still here. */
function hourglass(x: number, y: number, h: number, ink: number = C.ink): SharpPart[] {
  const w = h * SYMBOL_WIDTH, cx = x + w / 2, top = y + h * 0.1, foot = y + h * 0.9, half = w * 0.38, mid = y + h / 2;
  return [
    polygon([pt(cx - half, top), pt(cx + half, top), pt(cx, mid)], ink), polygon([pt(cx, mid), pt(cx + half, foot), pt(cx - half, foot)], ink),
    line([pt(cx - w * 0.45, top), pt(cx + w * 0.45, top)], h * 0.1, ink), line([pt(cx - w * 0.45, foot), pt(cx + w * 0.45, foot)], h * 0.1, ink),
  ];
}

/** The hourglass alone, `h` tall in `ink`, beside what it is the reason for. */
export const hourglassShape = (h: number, ink: number): SharpIcon => ({ width: h * SYMBOL_WIDTH, height: h, parts: hourglass(0, 0, h, ink) });

/** How many times: "×3", where nothing was wrong. */
const timesOver = (count: number, x: number, cy: number, cap: number): SharpPart[] => [text(timesMark(count), x, cy - cap / 2, cap, C.ink, 'left')];

/** The tag over a mistake or a stop on the staff, `h` tall: its symbol and the count on a paper plate in its edge. */
export function tagShape(h: number, sign: TagSign, count: number, current: boolean, meter: { num: number; den: number }): SharpIcon {
  const cap = h * 0.44, pad = h * 0.16, symbol = h * 0.8;
  const width = tagWidth(h, count);
  return {
    width, height: h,
    parts: [
      rect(0, 0, width, h, tagColour(sign), h * 0.2), rect(h * 0.07, h * 0.07, width - h * 0.14, h * 0.86, current ? C.goldLight : C.cream, h * 0.15),
      ...(sign === 'stop' ? hourglass(pad, h * 0.1, symbol) : stageSymbol(sign, pad, h * 0.1, symbol, meter)),
      ...(sign === 'stop' ? timesOver : misses)(count, pad * 1.6 + symbol * SYMBOL_WIDTH, h / 2, cap),
    ],
  };
}

/** How wide the tag of `count` mistakes is at `h` tall. */
export function tagWidth(h: number, count: number): number {
  return h * (0.16 * 2.6 + 0.8 * SYMBOL_WIDTH) + missesWidth(count, h * 0.44);
}
