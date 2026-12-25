import type { RadarLayout, Point } from '../../../core/layout/skillChart';
import { SKILL_SYMBOL } from '../../../core/layout/skillChart';
import { radarLayout } from '../../../core/layout/skillChart';
import type { SkillAxisId, SkillChart } from '../../../core/progression/skillChart';
import { blit, createBitmap, type Bitmap } from './bitmap';
import { ICONS } from './iconArt';
import { C } from './palette';
import { SIGHT_ICONS } from './sightArt';
import { TOOL_ICONS } from './toolArt';

/**
 * The skill chart drawn (ft_1_47): the layout's rings and spokes in dim, the best values as a hatched gold shape with a
 * gold edge, the current values as a dotted white ring, and each axis's symbol outside the rim, brighter when the axis has
 * evidence and dim when it has none. No words in it (d312); the numbers beside the symbols are written by the screen. Pure
 * pixels, so a test and a preview tool can draw it without the engine.
 */

/** The symbol of each axis: a note on the staff, the running note (Tempo), a hand, an ear, an open book, a song book. */
const SYMBOLS: Readonly<Record<SkillAxisId, () => Bitmap>> & Readonly<Record<string, (() => Bitmap) | undefined>> = {
  reading: () => SIGHT_ICONS.noteOnStaff,
  // reading music never seen (ft_1_49), an axis the content adds: the eye
  sight: () => SIGHT_ICONS.eye,
  rhythm: () => TOOL_ICONS.tempo,
  technique: () => TOOL_ICONS.handRight,
  ear: () => ICONS.ear,
  theory: () => TOOL_ICONS.bookOpen,
  repertoire: () => TOOL_ICONS.songs,
  // the concept ladders' rows on the player's card (d361): note values as the rhythm axis, steps and leaps as two notes apart,
  // the hands together as a hand beside a hand
  values: () => TOOL_ICONS.tempo,
  intervals: () => SIGHT_ICONS.intervals,
  hands: () => TOOL_ICONS.handsPair,
};

type Canvas = { width: number; height: number; pixels: Uint8Array };

function plot(canvas: Canvas, x: number, y: number, colour: number): void {
  if (x >= 0 && y >= 0 && x < canvas.width && y < canvas.height) canvas.pixels[y * canvas.width + x] = colour;
}

/** A line of whole pixels (Bresenham), each pixel kept when `keep(step)` says so: a dotted line keeps every other one. */
function line(canvas: Canvas, a: Point, b: Point, colour: number, keep: (step: number) => boolean = () => true): void {
  let x = a.x, y = a.y, step = 0;
  const dx = Math.abs(b.x - a.x), dy = -Math.abs(b.y - a.y);
  const sx = a.x < b.x ? 1 : -1, sy = a.y < b.y ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    if (keep(step++)) plot(canvas, x, y, colour);
    if (x === b.x && y === b.y) return;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x += sx; }
    if (e2 <= dx) { err += dx; y += sy; }
  }
}

function outline(canvas: Canvas, corners: readonly Point[], colour: number, keep?: (step: number) => boolean): void {
  corners.forEach((p, i) => line(canvas, p, corners[(i + 1) % corners.length]!, colour, keep));
}

/** Whether (x, y) lies inside the polygon (even-odd rule). */
function inside(corners: readonly Point[], x: number, y: number): boolean {
  let in_ = false;
  for (let i = 0, j = corners.length - 1; i < corners.length; j = i++) {
    const a = corners[i]!, b = corners[j]!;
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) in_ = !in_;
  }
  return in_;
}

/** An axis's symbol in the look's colours: bright with evidence, faint without. */
export function symbolBitmap(axis: string, measured: boolean, look: SkillLook): Bitmap {
  const colour = LOOKS[look];
  // an axis added by content alone, with no symbol drawn yet, shows the open book until the painter draws one
  const icon = (SYMBOLS[axis] ?? SYMBOLS.theory)();
  const out = createBitmap(icon.width, icon.height);
  blit(out, icon, 0, 0);
  for (let p = 0; p < out.pixels.length; p++) if (out.pixels[p] === C.white) out.pixels[p] = measured ? colour.icon : colour.none;
  return out;
}

/** The colours of the chart: light on the dark card, ink on the teacher's paper. */
export type SkillLook = 'card' | 'paper';
const LOOKS: Readonly<Record<SkillLook, { ring: number; spoke: number; fill: number; edge: number; now: number; icon: number; none: number }>> = {
  card: { ring: C.cream, spoke: C.dim, fill: C.goldDark, edge: C.gold, now: C.white, icon: C.white, none: C.dim },
  paper: { ring: C.umber, spoke: C.umber, fill: C.redDark, edge: C.ink, now: C.ink, icon: C.ink, none: C.umber },
};

/** The chart as one bitmap of the layout's size. `measured[i]` is whether axis i has evidence. */
export function skillChartBitmap(layout: RadarLayout, measured: readonly boolean[], look: SkillLook = 'card'): Bitmap {
  const colour = LOOKS[look];
  const canvas = createBitmap(layout.w, layout.h);
  // the guide rings and the spokes
  layout.rings.forEach((ring, i) => outline(canvas, ring, colour.ring, i === 0 ? (s) => s % 2 === 0 : undefined));
  for (const axis of layout.axes) line(canvas, layout.centre, axis.spoke, colour.spoke, (s) => s % 2 === 0);
  // the best values: a hatched shape with a gold edge
  const best = layout.axes.map((a) => a.best);
  for (let y = 0; y < layout.h; y++) for (let x = 0; x < layout.w; x++) if ((x + y) % 2 === 0 && inside(best, x, y)) plot(canvas, x, y, colour.fill);
  outline(canvas, best, colour.edge);
  // today's values: a dotted white ring over it
  outline(canvas, layout.axes.map((a) => a.now), colour.now, (s) => s % 2 === 0);
  // the symbols, centred in their boxes
  layout.axes.forEach((axis, i) => {
    const icon = symbolBitmap(axis.axis, measured[i] === true, look);
    blit(canvas, icon, axis.symbol.x + Math.floor((SKILL_SYMBOL - icon.width) / 2), axis.symbol.y + Math.floor((SKILL_SYMBOL - icon.height) / 2));
  });
  return canvas;
}

/** The chart of a player as the screens draw it: the layout, its picture, and the axes' numbers by their symbols. */
export interface SkillChartView {
  layout: RadarLayout;
  bitmap: Bitmap;
  /** Each axis's symbol on its own, for a list beside the chart. */
  symbols: Bitmap[];
  /** Per axis: the number to write, by the best value ("-" with no evidence), and the symbol's box in the picture. */
  numbers: { text: string; now: number | null; best: number | null; box: RadarLayout['axes'][number]['symbol']; side: 'left' | 'right' }[];
}

export function skillChartView(chart: SkillChart, radius: number, look: SkillLook = 'card'): SkillChartView {
  const layout = radarLayout(chart.axes, radius);
  return {
    layout,
    bitmap: skillChartBitmap(layout, chart.axes.map((a) => a.best !== null), look),
    symbols: chart.axes.map((a) => symbolBitmap(a.axis, a.best !== null, look)),
    numbers: chart.axes.map((a, i) => ({ text: a.best === null ? '-' : String(a.best), now: a.now, best: a.best, box: layout.axes[i]!.symbol, side: layout.axes[i]!.side })),
  };
}

/** From this size on a half gold dot has a ring round it, still told from the next level's empty one. */
const RINGED = 5;

/** A concept ladder's dots on the player's card (d361): one square of `size` per level, `gap` apart; gold up to `earned`, its lower half gold for a level found but not yet earned (ft_1_74; ringed too where the dot is large enough), a gold ring for the next, umber after. */
export function ladderDots(reached: number, top: number, size = 3, gap = 1, earned = reached): Bitmap {
  const out = createBitmap(Math.max(1, top * (size + gap) - gap), size);
  for (let i = 0; i < top; i++) {
    const x0 = i * (size + gap);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const edge = x === 0 || y === 0 || x === size - 1 || y === size - 1;
      out.pixels[y * out.width + x0 + x] = i < earned ? C.gold : i < reached ? (y >= Math.floor(size / 2) || (edge && size >= RINGED) ? C.gold : size >= RINGED ? C.clear : C.umber) : i === reached ? (edge ? C.gold : C.clear) : C.umber;
    }
  }
  return out;
}
