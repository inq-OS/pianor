import { ART_DETAIL } from '../../../../core/layout/frame';
import type { Rect } from '../../../../core/layout/rect';
import { offTable, onTable, PAPER_FOOT, paperOnTable, tableOf, type Table } from '../../../../core/layout/table';
import type { Medal } from '../../../../core/learn/progress';
import type { SkyPhase } from '../../../../core/sky/skyPhase';
import { createBitmap, type Bitmap } from '../bitmap';
import { paintParchment, PARCHMENT_PALETTE, PARCHMENT_RUNS } from './parchment';
import { hash2 } from './noise';
import { PARCHMENT_SHADOW } from './parchmentScroll';
import { frameLines, inkFrame, inkLegend, inkTerrain, type Clear, type LegendMark } from './mapDecor';
import { CARTOUCHE, CORNER, inkCorner, type Wash, type Washes } from './mapCartouche';
import { inkStages, STAGE_INK, type StagePlace, type StagePrize } from './mapStages';

/**
 * The paper of the room's one map (ft_1_62, ft_1_45): the torn sheet the staff is read on (`parchment.ts`, d119), not a new
 * parchment, laid flat as on a table and seen from above at an angle (`core/layout/table.ts`), its foot running off the
 * bottom of the screen. Tucked, a small piece of it shows at the bottom middle; pulled out, a large one over the room's
 * lower middle. What is written on it (the title, the gates, the road) is the application's own look (d338) and is drawn
 * over it by the scenes, through the same plane.
 *
 * The sheet's desk is left out: only the torn skin is painted (place 0, clear, elsewhere), so the room shows round it, and a
 * near-black shadow the size of the sheet falls a little to its lower left on the floor, as the menus' scroll throws its own.
 */

/** How far in from the paper's sides, top and foot the torn edge lies on average, in fine pixels; the foot runs off. */
export const MAP_PAPER_EDGE = { side: 6, top: 5 } as const;
/** How far the shadow falls from the paper, in fine pixels: to the left and down, as the room's lamp at the upper right throws it. */
export const MAP_PAPER_SHADOW = { dx: -2, dy: 3 } as const;
/** The shadow's colours and strength: the menus' scroll's. */
export const MAP_SHADOW = PARCHMENT_SHADOW;
/** The chart's own inks, faded on old paper: a sepia, a lighter wash of it, and a red for the compass's north. */
const INK_COLOURS = { sepia: 0x6e4a2c, light: 0xc8a676, red: 0xa8432a } as const;
/**
 * A won stage's prize is painted in its medal (the maintainer's call): each medal's light, middle and dark, apart in
 * lightness as well as in hue (the maintainer reads colours with care): the middles about L* 82 silver, 64 gold, 42 bronze.
 */
export const MEDAL_PAINT: Readonly<Record<Medal, readonly [number, number, number]>> = {
  gold: [0xf0cf6a, 0xc8922a, 0x7a5210],
  silver: [0xf8fafc, 0xc8cdd4, 0x6c7480],
  bronze: [0xc98a58, 0x94522a, 0x5a2e12],
};
const MEDALS = ['gold', 'silver', 'bronze'] as const;
/** The cartouche's washes (`mapCartouche.ts`), the old colourists' tints over the engraving: light, middle, dark. */
export const WASH_PAINT: Readonly<Record<Wash, readonly [number, number, number]>> = {
  gilt: [0xf2da8e, 0xd2a548, 0x94682a],
  rose: [0xf0c2b2, 0xcf8676, 0x94493f],
  leaf: [0xccd69a, 0x93a85e, 0x5b6e36],
  sky: [0xc8d8e4, 0x8ea6c0, 0x55698c],
};
const WASHES = ['gilt', 'rose', 'leaf', 'sky'] as const;
/** The paper's colours by day: the staff's sheet's, then the chart's inks, then the medals' paints. */
export const MAP_PAPER_PALETTE: readonly number[] = [...PARCHMENT_PALETTE, INK_COLOURS.sepia, INK_COLOURS.light, INK_COLOURS.red, ...MEDALS.flatMap((m) => MEDAL_PAINT[m]), ...WASHES.flatMap((w) => WASH_PAINT[w])];
/** The inks' places in the palette. */
const INK = {
  sepia: PARCHMENT_PALETTE.length, light: PARCHMENT_PALETTE.length + 1, red: PARCHMENT_PALETTE.length + 2,
  medal: Object.fromEntries(MEDALS.map((m, k) => {
    const at = PARCHMENT_PALETTE.length + 3 + 3 * k;
    return [m, { light: at, mid: at + 1, dark: at + 2 }];
  })) as Record<Medal, { light: number; mid: number; dark: number }>,
  wash: Object.fromEntries(WASHES.map((w, k) => {
    const at = PARCHMENT_PALETTE.length + 3 + 3 * MEDALS.length + 3 * k;
    return [w, { light: at, mid: at + 1, dark: at + 2 }];
  })) as Washes,
} as const;
/**
 * How the room's light falls on the paper at each hour: the share of each of red, green and blue kept. By day it is the
 * staff's sheet; toward night it takes the warm low light of the candles and the stove, so it lies in the room instead of
 * shining out of it, and the ink on it still reads (AX-0: the darkest paper stays far lighter than the ink).
 */
export const MAP_PAPER_LIGHT: Readonly<Record<SkyPhase, readonly [number, number, number]>> = {
  day: [1, 1, 1],
  dawn: [0.95, 0.9, 0.86],
  dusk: [0.92, 0.84, 0.76],
  night: [0.82, 0.72, 0.62],
};

/** The paper's colours at `phase`. */
export function mapPaperPalette(phase: SkyPhase): readonly number[] {
  const [r, g, b] = MAP_PAPER_LIGHT[phase];
  if (r === 1 && g === 1 && b === 1) return MAP_PAPER_PALETTE;
  return MAP_PAPER_PALETTE.map((c) => (Math.round(((c >> 16) & 255) * r) << 16) | (Math.round(((c >> 8) & 255) * g) << 8) | Math.round((c & 255) * b));
}

/**
 * A stage of the road on the map's flat plan (layout cells): the middle of its mark, its state (an empty `circle` not
 * reached, the prize's `outline` worked on, `won` painted in its `medal`), its prize, whether the player's totem stands
 * there and whether its layer is still ahead (not built).
 */
export interface StageOnMap {
  readonly x: number;
  readonly y: number;
  readonly look: 'circle' | 'outline' | 'won';
  readonly prize: StagePrize;
  readonly medal?: Medal | null;
  readonly totem: boolean;
  readonly ahead?: boolean;
}

/**
 * How a sheet lies: its `table` (by default the big map's, `tableOf(flat)`), and whether it is the tucked map (the big
 * sheet swung down about its curled corner onto the floor, ft_1_62 rule 5): drawn on more lightly, its corner curled up
 * less (`TUCKED.curl`), and in the room's shade toward the screen's lower left corner.
 */
export interface MapLie {
  readonly table?: Table;
  readonly tucked?: { readonly curl: number };
  /** The big map's legend (`inkLegend`): its box in flat cells and what each of its rows shows. */
  readonly legend?: { readonly box: Rect; readonly marks: readonly LegendMark[] };
}

export interface MapPaper {
  /** The torn sheet in `PARCHMENT_PALETTE`, place 0 where the room shows. */
  picture: Bitmap;
  /** The shadow alone (place 1 where it falls), as big as the picture, laid `MAP_PAPER_SHADOW` from it. */
  shadow: Bitmap;
  palette: readonly number[];
}

/**
 * Paint the map's paper laid on its table (`lie.table`), in the screen box `mapPaperBox(flat, lie)`
 * (layout cells; cut at the screen's foot, where the paper runs off with no edge). The flat sheet is painted square on and
 * drawn on as a map (`drawAsMap`), and each pixel of the box takes the sheet's pixel its flat point lands on, so the torn
 * edges, the folds and the compass lie flat and turned with the paper.
 */
export function paintMapPaper(flat: Rect, stages: readonly StageOnMap[] = [], clear: readonly Rect[] = [], lie: MapLie = {}): MapPaper {
  const table = lie.table ?? tableOf(flat);
  const key = `${flat.x},${flat.y},${flat.w},${flat.h},${table.near},${table.middle},${table.turn},${table.pivot.x},${table.pivot.y},${lie.tucked?.curl ?? ''}:${lie.legend ? `${lie.legend.box.x},${lie.legend.box.y},${lie.legend.box.w},${lie.legend.box.h},${lie.legend.marks.join('|')}` : ''}:${stages.map((s) => `${s.x},${s.y},${s.look},${s.prize},${s.medal ?? ''},${s.totem ? 1 : 0}${s.ahead ? 'a' : ''}`).join(';')}:${clear.map((c) => `${c.x},${c.y},${c.w},${c.h}`).join(';')}`;
  const done = painted.get(key);
  if (done) return done;
  const drawn = mapPaperBox(flat, lie);
  const fw = flat.w * ART_DETAIL, fh = Math.ceil((flat.h + PAPER_FOOT) * ART_DETAIL);
  const sheet = paintParchment({ width: fw, height: fh, desk: { left: MAP_PAPER_EDGE.side, right: MAP_PAPER_EDGE.side, top: MAP_PAPER_EDGE.top, bottom: 0 }, turn: 0 });
  const fine = (r: Rect): Rect => ({ x: (r.x - flat.x) * ART_DETAIL, y: (r.y - flat.y) * ART_DETAIL, w: r.w * ART_DETAIL, h: r.h * ART_DETAIL });
  drawAsMap(sheet, flat.h * ART_DETAIL, stages.map((st) => ({ ...st, x: (st.x - flat.x) * ART_DETAIL, y: (st.y - flat.y) * ART_DETAIL })), clear.map(fine), lie.tucked ? -table.turn : null, lie.legend ? { box: fine(lie.legend.box), marks: lie.legend.marks } : null);
  const desk = new Set(PARCHMENT_RUNS.desk);
  const width = drawn.w * ART_DETAIL, height = drawn.h * ART_DETAIL;
  const picture = createBitmap(width, height);
  const shadow = createBitmap(width, height);
  const curl = curlOf(fw, flat.h * ART_DETAIL, lie.tucked?.curl);
  // the tucked map lies in the room's shade toward the screen's lower left corner: the skin steps darker there
  const dim = (x: number, y: number): number => {
    if (!lie.tucked) return 0;
    const sx = drawn.x + x / ART_DETAIL, sy = drawn.y + y / ART_DETAIL;
    const near = 1 - Math.hypot(sx / TUCKED_SHADE.reach.x, (table.near - sy) / TUCKED_SHADE.reach.y);
    return near <= 0 ? 0 : Math.floor(near * TUCKED_SHADE.steps + ((x + y) % 2) * 0.5 + (x % 2) * 0.25);
  };
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const at = offTable(table, drawn.x + (x + 0.5) / ART_DETAIL, drawn.y + (y + 0.5) / ART_DETAIL);
      const u = Math.floor((at.x - flat.x) * ART_DETAIL), v = Math.floor((at.y - flat.y) * ART_DETAIL);
      if (u < 0 || u >= fw || v < 0 || v >= fh) continue;
      if (u + v < curl.line) continue;
      const place = sheet.pixels[v * fw + u]!;
      if (desk.has(place)) continue;
      // the roll above throws a soft shade on the sheet just in from where it lifts
      const under = (u + v - curl.line) * Math.SQRT1_2;
      const lit = under < curl.radius * 1.6 ? shade(place, Math.round(4 * (1 - under / (curl.radius * 1.6)) + ((x + y) % 2) * 0.5)) : place;
      picture.pixels[y * width + x] = shade(lit, dim(x, y));
      shadow.pixels[y * width + x] = 1;
    }
  }
  // the curled corner: which pixel of the picture each face of it took (1 its top, 2 its underside), then a dark rim round it
  const faces = new Uint8Array(width * height);
  curlCorner(sheet, curl, (u, v, lift, place, face) => {
    // a point of the sheet at (u, v) on the flat plan, raised `lift` fine pixels off the table: where it is seen
    const seen = onTable(table, flat.x + u / ART_DETAIL, flat.y + v / ART_DETAIL);
    const x = Math.floor((seen.x - drawn.x) * ART_DETAIL), y = Math.floor((seen.y - drawn.y) * ART_DETAIL - lift * seen.scale * CURL.rise);
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    picture.pixels[y * width + x] = shade(place, dim(x, y));
    shadow.pixels[y * width + x] = 1;
    faces[y * width + x] = face;
  });
  const rim = picture.pixels.slice();
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const face = faces[y * width + x]!;
      if (face === 0) continue;
      const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => {
        const nx = x + dx!, ny = y + dy!;
        return nx < 0 || ny < 0 || nx >= width || ny >= height ? -1 : ny * width + nx;
      });
      if (near.some((i) => i < 0 || picture.pixels[i] === 0)) rim[y * width + x] = SKIN_FIRST + 6;
      if ((globalThis as { debugCurl?: boolean }).debugCurl) rim[y * width + x] = face === 1 ? 2 : SKIN_LAST;
    }
  }
  picture.pixels.set(rim);
  const paper = { picture, shadow, palette: MAP_PAPER_PALETTE };
  painted.set(key, paper);
  return paper;
}

/** Papers painted, by their flat plan: the room asks for the same one each time it is drawn. */
const painted = new Map<string, MapPaper>();

const SKIN = PARCHMENT_RUNS.skin;
const SKIN_FIRST = SKIN[0]!, SKIN_LAST = SKIN[SKIN.length - 1]!;
/** The skin's place `steps` darker (negative: lighter) than `place`, kept on the skin; other places stay as they are. */
function shade(place: number, steps: number): number {
  if (place < SKIN_FIRST || place > SKIN_LAST) return place;
  return Math.max(SKIN_FIRST, Math.min(SKIN_LAST, place - steps));
}

/**
 * The far left corner of the sheet curls up off the table, as old paper that was rolled does, and shows its underside to
 * the eye: the corner beyond the line `u + v = line` (fine pixels of the flat sheet, from its top left) is lifted and
 * rolled back toward the sheet's middle round a radius `radius`.
 */
interface Curl {
  line: number;
  radius: number;
}
/**
 * How big the curl is: the share of the shown sheet's height its line cuts off the corner, how far round it rolls, and
 * how much of a lift the slant shows. Big, so the far left corner stands up well over the paper's top edge (the
 * maintainer's sketch of the map across the whole lower screen).
 */
export const CURL = { reach: 0.5, roll: 1.9, rise: 1.8 } as const;

/** How the tucked map steps darker toward the screen's lower left corner: at most `steps` there, none past `reach` cells off it. */
export const TUCKED_SHADE = { steps: 26, reach: { x: 140, y: 95 } } as const;

function curlOf(width: number, seen: number, reach: number = CURL.reach): Curl {
  const line = Math.round(Math.min(width, seen) * reach);
  return { line, radius: line / Math.SQRT2 / CURL.roll };
}

/**
 * The screen box (whole cells) the map's paper is painted in: `paperOnTable(flat)` with room over it for the curled
 * corner, which stands up over the paper's top edge.
 */
export function mapPaperBox(flat: Rect, lie: MapLie = {}): Rect {
  const table = lie.table ?? tableOf(flat);
  const curl = curlOf(flat.w * ART_DETAIL, flat.h * ART_DETAIL, lie.tucked?.curl);
  // the highest the roll lifts a point, rolled `CURL.roll` round, drawn as small as the corner lies
  const far = onTable(table, flat.x, flat.y).scale;
  const lift = Math.ceil((curl.radius * (1 - Math.cos(Math.min(Math.PI, CURL.roll))) * CURL.rise * far) / ART_DETAIL) + 1;
  const box = paperOnTable(flat, table);
  return { x: box.x, y: box.y - lift, w: box.w, h: box.h + lift };
}

/**
 * Lay the curled corner's pixels: each point of the corner is carried round the roll and handed to `put` with its place
 * on the flat plan, its lift off the table, the place it is painted with and its face (1 the top, 2 the underside). They
 * come from the back of the roll to its front, so the nearer part covers the farther.
 */
function curlCorner(sheet: Bitmap, curl: Curl, put: (u: number, v: number, lift: number, place: number, face: 1 | 2) => void): void {
  const { width: w, pixels } = sheet;
  const desk = new Set(PARCHMENT_RUNS.desk);
  const out = -Math.SQRT1_2; // the corner's way out, (out, out), from the line
  const run = SKIN_LAST - SKIN_FIRST;
  const points: { u: number; v: number; lift: number; place: number; angle: number; face: 1 | 2 }[] = [];
  const step = 0.5;
  for (let v = 0; v < curl.line; v += step) {
    for (let u = 0; u + v < curl.line; u += step) {
      const place = pixels[Math.floor(v) * w + Math.floor(u)]!;
      if (place === 0 || desk.has(place)) continue;
      const s = (curl.line - (u + v)) * Math.SQRT1_2; // how far past the line, along the sheet
      const angle = s / curl.radius;
      const along = curl.radius * Math.sin(angle), lift = curl.radius * (1 - Math.cos(angle));
      // the line's point the corner leaves the table at, and where the point is carried round the roll
      const bu = u - s * out, bv = v - s * out;
      const at = { u: bu + along * out, v: bv + along * out };
      const dither = (Math.floor(u) + Math.floor(v)) % 2;
      if (angle < Math.PI / 2) {
        // the top face while it rises: turned toward the eye and the lamp, lighter the more it stands up
        points.push({ ...at, lift, place: shade(place, -Math.round((angle / (Math.PI / 2)) * 3) - dither), angle, face: 1 });
      } else {
        // the underside: a clean pale skin, lightest where it faces straight up, a darker torn rim at the tip
        const facing = Math.max(0, -Math.cos(angle));
        const rimmed = place - SKIN_FIRST < run * 0.55;
        const value = 0.55 + 0.2 * facing - (rimmed ? 0.18 : 0);
        points.push({ ...at, lift, place: SKIN_FIRST + Math.max(0, Math.min(run, Math.round(run * value) - dither)), angle, face: 2 });
      }
    }
  }
  points.sort((a, b) => a.angle - b.angle);
  for (const p of points) put(p.u, p.v, p.lift, p.place, p.face);
}

/** The skin's tooth, under the inks: a rough grain of single pixels a step or two off its tone, and short fibres along the sheet. */
function roughen(sheet: Bitmap): void {
  const { width: w, height: h, pixels } = sheet;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const place = pixels[i]!;
      if (place < SKIN_FIRST || place > SKIN_LAST) continue;
      const grain = hash2(x, y, 31);
      const fibre = hash2(Math.floor(x / 6), y, 32) < 0.035 && hash2(Math.floor((x + 3) / 6), y, 33) < 0.5;
      if (grain < 0.07 || fibre) pixels[i] = shade(place, grain < 0.025 ? 3 : 2);
      else if (grain > 0.95) pixels[i] = shade(place, -2);
    }
  }
}

/** How far apart the tucked map's land and sea marks lie, against the big map's: drawn on more lightly (the maintainer's call). */
const TUCKED_TERRAIN = 1.5;

/** Where the compass rose lies on the big sheet, in shares of its width and its shown height, and how big it is (a share of the height): high up between the middle stage and the last, clear of the low ones. */
const COMPASS = { x: 0.46, y: 0.27, r: 0.14, under: 2, least: 15 } as const;

/**
 * Where the big map's compass rose stands (fine pixels of the sheet `w` by `h` seen): under the legend's `box` and its cartouche
 * (the maintainer's call), as big as the paper under them leaves room for, at most `COMPASS.r` of the height; with no
 * legend, high in the middle.
 */
export function compassOf(w: number, h: number, box: Clear | null): { cx: number; cy: number; r: number } {
  const most = Math.round(h * COMPASS.r);
  if (!box) return { cx: Math.round(w * COMPASS.x), cy: Math.round(h * COMPASS.y), r: most };
  const top = box.y + box.h + CARTOUCHE.foot + COMPASS.under;
  const r = Math.max(COMPASS.least, Math.min(most, Math.floor((h - top) / 2) - 2));
  return { cx: Math.round(box.x + box.w / 2), cy: Math.round(Math.min(top + r, h - r - 2)), r };
}

/** The room the stages take on the sheet, kept clear of the terrain: each hill and its landmark, and the trail between them. */
function stageRoom(stages: readonly StagePlace[]): Clear[] {
  const rooms: Clear[] = stages.map((s) => {
    const half = s.look === 'circle' ? STAGE_INK.circle + 4 : STAGE_INK.hill, tall = s.look === 'circle' ? 14 : 80;
    return { x: s.x - half - 6, y: s.y + STAGE_INK.foot - STAGE_INK.rise - tall, w: 2 * half + 12, h: STAGE_INK.rise + tall + 6 };
  });
  stages.slice(1).forEach((b, i) => {
    const a = stages[i]!;
    const y = Math.min(a.y, b.y) + STAGE_INK.foot - 3 - STAGE_INK.zig - 6;
    rooms.push({ x: a.x, y, w: b.x - a.x, h: Math.abs(b.y - a.y) + 2 * STAGE_INK.zig + 14 });
  });
  return rooms;
}

/**
 * How the sheet is drawn on as an old sea chart, in the skin's own darker tones and two faded inks, so it reads as a map
 * and never as a blank sheet, while the marks written on it stay the darkest and boldest things on it (AX-0):
 * - tooth: the skin a little rough, a scatter of single pixels and short fibres a step or two off its tone;
 * - folds: the sheet was kept folded in three across and two down; each crease a dark line with a light one beside it;
 * - rhumb lines: sixteen faint dotted lines running out from the compass across the whole sheet, as the old charts draw;
 * - the compass rose (on the big sheet only): a ring and an eight-pointed star, each point half dark and half light, the north point red;
 * - a ring left by a mug, part of a round.
 * `seen` is how many of the sheet's rows (fine pixels) show above the screen's foot. `upright` (the tucked map) is how far its
 * marks turn on the sheet to stand upright on the screen.
 */
function drawAsMap(sheet: Bitmap, seen: number, stages: readonly StagePlace[], clear: readonly Clear[], upright: number | null = null, legend: { box: Clear; marks: readonly LegendMark[] } | null = null): void {
  const tucked = upright !== null;
  const { width: w, pixels } = sheet;
  const h = Math.min(sheet.height, Math.round(seen));
  const at = (x: number, y: number): number => (x >= 0 && y >= 0 && x < w && y < sheet.height ? y * w + x : -1);
  const paper = (i: number): boolean => i >= 0 && pixels[i]! >= SKIN_FIRST && pixels[i]! <= SKIN_LAST;
  const darken = (x: number, y: number, steps: number): void => {
    const i = at(Math.round(x), Math.round(y));
    if (paper(i)) pixels[i] = shade(pixels[i]!, steps);
  };
  const ink = (x: number, y: number, place: number): void => {
    const i = at(Math.round(x), Math.round(y));
    if (paper(i)) pixels[i] = place;
  };

  roughen(sheet);

  // the compass: on the big sheet under the legend (the maintainer's call); the small one shows too little of itself to
  // hold a rose, so only its rhumb lines fan in from past its lower right corner
  const big = !tucked && w > 360;
  const rose = big ? compassOf(w, h, legend?.box ?? null) : { cx: Math.round(w * 1.05), cy: h, r: 0 };
  const { cx, cy, r } = rose;

  // rhumb lines first, under everything
  rhumbLines(darken, w, h, cx, cy, r);

  // the folds: three panels across, two down; the crease dark, the paper beside it caught by the light
  const folds = [...[1, 2].map((n) => ({ x: Math.round((w * n) / 3), y: -1 })), { x: -1, y: Math.round(h * 0.42) }];
  for (const f of folds) {
    if (f.x >= 0) for (let y = 0; y < h; y++) { const wob = Math.round((hash2(Math.floor(y / 9), f.x, 5) - 0.5) * 1.4); darken(f.x + wob, y, 4); darken(f.x + wob + 1, y, -2); }
    else for (let x = 0; x < w; x++) { const wob = Math.round((hash2(Math.floor(x / 9), f.y, 6) - 0.5) * 1.4); darken(x, f.y + wob, 4); darken(x, f.y + wob + 1, -2); }
  }

  // a mug's ring on the lower middle panel, part of a round (not on the tucked map: what shows of it is its corner)
  const mx = Math.round(w * (big ? 0.58 : 0.6)), my = Math.round(h * (big ? 0.88 : 0.68)), mr = Math.max(6, Math.round(h * (big ? 0.11 : 0.16)));
  for (let k = 0; k < (tucked ? 0 : 220); k++) {
    const a = (k / 220) * Math.PI * 2;
    if (a > 4.4 && a < 5.3) continue;
    const wide = hash2(k, 3, 8) > 0.6 ? 1 : 0;
    darken(mx + Math.cos(a) * mr, my + Math.sin(a) * mr, 4);
    if (wide) darken(mx + Math.cos(a) * (mr + 1), my + Math.sin(a) * (mr + 1), 3);
  }

  // the ornaments and the terrain, kept off the marks written over the sheet, the stages, their trail and the compass; on
  // the tucked map drawn on more lightly, the land's and the sea's marks far apart
  if (big || tucked) {
    const kept = [...clear, ...stageRoom(stages)];
    // the big sheet's far left corner carries scrollwork to match the legend's, laid before the frame so it lies over it
    if (big) {
      const inner = frameLines(w);
      inkCorner({ ink, darken }, INK, inner.left, inner.top);
      kept.push({ x: 0, y: 0, w: inner.left + CORNER.reach, h: inner.top + CORNER.down + 12 });
    }
    inkFrame({ ink, darken }, INK, w, h, kept);
    inkTerrain({ ink, darken }, INK, w, h, big ? [...kept, { x: cx - r - 4, y: cy - r - 4, w: 2 * r + 8, h: 2 * r + 8 }] : kept, big ? 1 : TUCKED_TERRAIN, upright ?? 0);
  }
  inkStages({ ink, darken }, INK, stages);
  if (legend) inkLegend({ ink, darken }, INK, legend.box, legend.marks, frameLines(w));

  if (big) inkCompass(ink, cx, cy, r);
}

/** Sixteen rhumb lines over the sheet `w` by `h`: every second pixel, two tones darker, from the compass's ring (`r` round (`cx`, `cy`)) outward. */
function rhumbLines(darken: (x: number, y: number, steps: number) => void, w: number, h: number, cx: number, cy: number, r: number): void {
  const reach = Math.hypot(w, h);
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2, dx = Math.cos(a), dy = Math.sin(a);
    let inside = false;
    for (let t = r + 3; t < reach; t += 1) {
      const x = cx + dx * t, y = cy + dy * t;
      const on = x >= 0 && y >= 0 && x < w && y < h;
      if (!on) { if (inside) break; continue; }
      inside = true;
      if (Math.floor(t) % 3 !== 0) darken(x, y, k % 2 === 0 ? 3 : 2);
    }
  }
}

/** The compass rose at (`cx`, `cy`), `r` round: two rings, then an eight-pointed star over them, each point half dark and half light, the north point red. */
function inkCompass(ink: (x: number, y: number, place: number) => void, cx: number, cy: number, r: number): void {
  // the compass rose: two rings, then the star over them
  for (let k = 0; k < 360; k++) {
    const a = (k / 360) * Math.PI * 2;
    ink(cx + Math.cos(a) * r, cy + Math.sin(a) * r, INK.sepia);
    if (k % 2 === 0) ink(cx + Math.cos(a) * (r - 3), cy + Math.sin(a) * (r - 3), INK.sepia);
  }
  const point = (a: number, length: number, half: number, north: boolean) => {
    // a thin kite from the middle to its tip: the half to the left of its way dark, the other light
    const tip = { x: cx + Math.cos(a) * length, y: cy + Math.sin(a) * length };
    const side = { x: -Math.sin(a), y: Math.cos(a) };
    const box = Math.ceil(length) + 1;
    for (let y = -box; y <= box; y++) for (let x = -box; x <= box; x++) {
      const along = x * Math.cos(a) + y * Math.sin(a), across = x * side.x + y * side.y;
      if (along < 0 || along > length) continue;
      const room = half * (1 - along / length);
      if (Math.abs(across) > room) continue;
      ink(cx + x, cy + y, across < 0 ? (north ? INK.red : INK.sepia) : INK.light);
    }
    ink(tip.x, tip.y, INK.sepia);
  };
  // north is up the sheet: the four short points between the long ones first, the long ones over them
  for (let k = 0; k < 8; k++) {
    const a = -Math.PI / 2 + (k / 8) * Math.PI * 2;
    if (k % 2 === 1) point(a, r * 0.62, r * 0.14, false);
  }
  for (let k = 0; k < 4; k++) point(-Math.PI / 2 + (k / 4) * Math.PI * 2, r * 1.08, r * 0.2, k === 0);
  ink(cx, cy, INK.sepia);
}
