import { hash2 } from './noise';
import { penOf, type Inker, type Inks, type Pen } from './mapStages';

/**
 * The room's one map's ornaments and terrain (ft_1_62, the maintainer's call): what makes the sheet a strategic map and not a
 * page of marks. An inked frame round it with a scale band and a jewel on its top rule, then small features scattered
 * over what the marks leave free: waves, a ship and a sea serpent in the upper band, ridges, trees and tufts of grass below.
 * All in the chart's two faded inks on the flat sheet, before it is laid on the table. Pure data, no Phaser.
 */

/** A box on the flat sheet, in its fine pixels, that the ornaments keep clear of (a title, a gate and its words, the compass). */
export interface Clear {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** How far in from the sheet's sides and top the frame runs, its band's breadth, the grid the features are scattered on (fine pixels), the sea's share of the height, and how much larger a feature is drawn, taller than wide, so the table's view does not squash it flat (the sea's most, lying furthest off). */
export const DECOR = { inset: 13, band: 5, tick: 10, cellW: 34, cellH: 24, sea: 0.4, look: { x: 1.2, y: 1.8 }, seaLook: { x: 1.4, y: 2.4 } } as const;

/**
 * Where the frame's inner rules run on a sheet `w` wide (fine pixels): along the top, its band drawn twice as tall as the
 * sides' (the table's view squashes the sheet's rows to half and less, so the top would read as a dashed line), and down
 * both sides. What is drawn at the frame's corner (the legend) joins these.
 */
export function frameLines(w: number): { top: number; left: number; right: number } {
  const { inset, band } = DECOR;
  return { top: inset + 2 * band + 4, left: inset + band + 2, right: w - 1 - inset - band - 2 };
}

/**
 * Frame the sheet `w` wide, of which `seen` rows show above the screen's foot (the frame runs off there with the paper): on
 * every edge the same two rules with a scale band between them. It runs behind nothing: what is written stands inside it.
 * `clear` is kept only by the jewel on the top rule.
 */
export function inkFrame(inker: Inker, inks: Inks, w: number, seen: number, clear: readonly Clear[] = []): void {
  const { inset, band, tick } = DECOR;
  const l = inset, r = w - 1 - inset, t = inset;
  const inner = frameLines(w);
  const pen = penOf(inker, inks, { x: 0, y: 0 }, 1);
  // the outer rule, two pixels broad (four along the top), and the inner one; between them a scale band of alternate blocks
  pen.line(l, t, r, t, inks.sepia);
  pen.line(l, t + 2, r, t + 2, inks.sepia);
  pen.line(l, t, l, seen + 4, inks.sepia);
  pen.line(r, t, r, seen + 4, inks.sepia);
  for (let x = inner.left; x <= inner.right; x++) { inker.ink(x, inner.top, inks.sepia); inker.ink(x, inner.top + 1, inks.sepia); }
  for (let y = inner.top; y < seen + 4; y++) { inker.ink(inner.left, y, inks.sepia); inker.ink(inner.right, y, inks.sepia); }
  for (let x = inner.left; x < inner.right; x++) if (Math.floor((x - l) / tick) % 2 === 0) for (let k = 4; k < inner.top - t - 1; k++) inker.ink(x, t + k, inks.light);
  for (let y = inner.top + 2; y < seen + 4; y++) {
    if (Math.floor((y - t) / tick) % 2 !== 0) continue;
    for (let k = 2; k <= band; k++) { inker.ink(l + k, y, inks.light); inker.ink(r - k, y, inks.light); }
  }
  // an ornament on the top rule's middle, between the title and the legend, clear of what is written
  const jx = Math.round(w / 2), jy = t + Math.round((inner.top - t) / 2) + 1;
  if (!clear.some((c) => jx + 46 >= c.x && jx - 46 < c.x + c.w && jy + 8 >= c.y && jy - 8 < c.y + c.h)) ornament(pen, jx, jy);
}

/** A jewel on the rule at (`x`, `y`): a red lozenge in a sepia one, a scroll curling away from it on each side. */
function ornament(pen: Pen, x: number, y: number): void {
  const { sepia, light, red } = pen.inks;
  for (let k = -6; k <= 6; k++) { const d = 6 - Math.abs(k); pen.dot(x + k, y - d, sepia); pen.dot(x + k, y + d, sepia); }
  for (let k = -3; k <= 3; k++) { const d = 3 - Math.abs(k); pen.line(x + k, y - d, x + k, y + d, red); }
  for (const way of [-1, 1]) {
    for (let k = 0; k < 60; k++) {
      const a = (k / 60) * Math.PI * 2.4, r = 2 + (k / 60) * 5;
      pen.dot(x + way * (18 - Math.cos(a) * r), y + 2 + Math.sin(a) * r * 0.7, k < 20 ? light : sepia);
    }
    for (let k = 0; k < 20; k++) pen.dot(x + way * (26 + k), y + Math.round(Math.sin(k / 3) * 1.2), sepia);
  }
}

/**
 * Scatter the features over the sheet `w` by `seen`: on a loose grid inside the frame, each cell gives one feature or none,
 * kept off every box of `clear`, the grid `spread` times looser (the tucked map is drawn on more lightly), each feature turned `turn` radians (to stand upright on a sheet lying turned). A coast runs across the sheet (`DECOR.sea` of its height down); above it the sea's: waves,
 * a ship and a serpent; below it the land's: ridges, trees and grass.
 */
export function inkTerrain(inker: Inker, inks: Inks, w: number, seen: number, clear: readonly Clear[], spread = 1, turn = 0): void {
  const { inset, band } = DECOR;
  const cellW = Math.round(DECOR.cellW * spread), cellH = Math.round(DECOR.cellH * spread);
  const inner = inset + band + 6;
  const free = (x: number, y: number) => !clear.some((c) => x >= c.x && x < c.x + c.w && y >= c.y && y < c.y + c.h);
  // the coast between the sea and the land: a wandering line, hatched in short strokes on its sea side, behind what is written
  const coast = (x: number) => Math.round(seen * DECOR.sea + Math.sin(x / 37) * 5 + Math.sin(x / 13 + 1) * 2);
  for (let x = inner; x < w - inner; x++) {
    const y = coast(x);
    if (!free(x, y)) continue;
    inker.ink(x, y, inks.sepia); inker.ink(x, y + 1, inks.sepia);
    if (x % 4 === 0) for (let k = 3; k <= 6; k++) if (free(x, y - k)) inker.ink(x, y - k, inks.light);
  }
  const sea: { x: number; y: number }[] = [];
  for (let gy = inner + 6; gy + cellH / 2 < seen; gy += cellH) {
    for (let gx = inner + 4; gx + cellW / 2 < w - inner; gx += cellW) {
      const roll = hash2(gx, gy, 51);
      const x = Math.round(gx + (hash2(gx, gy, 52) - 0.5) * cellW * 0.4), y = Math.round(gy + (hash2(gx, gy, 53) - 0.5) * cellH * 0.3);
      const box = { x: x - 16, y: y - 26, w: 32, h: 32 };
      if (clear.some((c) => box.x < c.x + c.w && c.x < box.x + box.w && box.y < c.y + c.h && c.y < box.y + box.h)) continue;
      const pen = penOf(inker, inks, { x, y }, DECOR.look, turn);
      if (y < coast(x) - 12) sea.push({ x, y });
      else if (y < coast(x) + 16) continue;
      else if (roll < 0.3) ridge(pen, x, y);
      else if (roll < 0.62) trees(pen, x, y);
      else if (roll < 0.92) grass(pen, x, y);
    }
  }
  // the sea: a ship a third of the way along it, a serpent further on, waves between in every other place
  const ship = Math.floor(sea.length * 0.3), serpent = Math.floor(sea.length * 0.75);
  sea.forEach(({ x, y }, i) => {
    const pen = penOf(inker, inks, { x, y }, DECOR.seaLook, turn);
    if (i === ship) shipOf(pen, x, y);
    else if (i === serpent && serpent !== ship) serpentOf(pen, x, y);
    else if (i % 2 === 0) waves(pen, x, y);
  });
}

/** Two short rows of waves, each three humps. */
function waves(pen: Pen, x: number, y: number): void {
  for (const [dx, dy] of [[-8, -3], [0, 3]] as const) {
    for (let k = 0; k < 3; k++) for (let j = 0; j <= 4; j++) pen.dot(x + dx + k * 5 + j, y + dy - Math.round(Math.sin((j / 4) * Math.PI) * 2), pen.inks.sepia);
  }
}

/** A small ship under sail: a dark hull, a pale sail on its mast, a red pennant. */
function shipOf(pen: Pen, x: number, y: number): void {
  const { sepia, light, red } = pen.inks;
  pen.line(x - 9, y, x + 9, y, sepia); pen.line(x - 7, y + 3, x + 7, y + 3, sepia); pen.line(x - 9, y, x - 7, y + 3, sepia); pen.line(x + 9, y, x + 7, y + 3, sepia);
  pen.line(x, y - 1, x, y - 15, sepia);
  pen.fill(x - 7, y - 13, x - 2, y - 3, light); pen.line(x - 7, y - 3, x - 2, y - 13, sepia);
  pen.line(x + 1, y - 15, x + 6, y - 14, red);
  waves(pen, x + 2, y + 8);
}

/** A sea serpent's humps out of the water and its head, as the old charts draw in their empty seas. */
function serpentOf(pen: Pen, x: number, y: number): void {
  const { sepia, light, red } = pen.inks;
  for (const hump of [-10, -2, 6]) for (let j = 0; j <= 6; j++) pen.dot(x + hump + j, y - Math.round(Math.sin((j / 6) * Math.PI) * 5), sepia);
  pen.line(x + 13, y, x + 15, y - 8, sepia); pen.line(x + 15, y - 8, x + 20, y - 7, sepia);
  pen.dot(x + 16, y - 7, light); pen.dot(x + 20, y - 6, red);
  waves(pen, x - 4, y + 4);
}

/** A ridge of two peaks, hatched on its right. */
function ridge(pen: Pen, x: number, y: number): void {
  const { sepia, light } = pen.inks;
  for (const [dx, h] of [[-6, 9], [4, 12]] as const) {
    pen.line(x + dx - 7, y, x + dx, y - h, sepia); pen.line(x + dx, y - h, x + dx + 7, y, sepia);
    for (let k = 2; k < h; k += 3) pen.line(x + dx + 1, y - h + k, x + dx + Math.round(k * 0.55), y - h + k + 2, light);
  }
}

/** A clump of three round trees. */
function trees(pen: Pen, x: number, y: number): void {
  const { sepia, light } = pen.inks;
  for (const [dx, r] of [[-6, 3], [5, 3], [0, 4]] as const) {
    const cy = y - 6 - r;
    pen.line(x + dx, y, x + dx, cy + r, sepia);
    for (let k = 0; k < 24; k++) { const a = (k / 24) * Math.PI * 2; pen.dot(x + dx + Math.cos(a) * r, cy + Math.sin(a) * r, sepia); }
    pen.dot(x + dx - 1, cy - 1, light);
  }
}

/** Tufts of grass: short strokes in fans of three. */
function grass(pen: Pen, x: number, y: number): void {
  for (const dx of [-7, 0, 7]) {
    pen.line(x + dx, y, x + dx - 2, y - 4, pen.inks.light);
    pen.line(x + dx, y, x + dx, y - 5, pen.inks.sepia);
    pen.line(x + dx, y, x + dx + 2, y - 4, pen.inks.light);
  }
}

/** What a row of the map's legend shows: the swap's bundle of sheets, or nothing yet (a row kept for what the map will do). */
export type LegendMark = 'swap' | null;

/**
 * The map's legend (ft_1_62 rule 6, the maintainer's sketch): a box inked at the sheet's top right, ruled into `marks.length`
 * rows, each row one thing the map does, shown by its mark alone, no word (the maintainer's call; the scene presses it).
 * `box` is in the flat sheet's fine pixels. Drawn taller than wide as the terrain is (`DECOR.look`), so the table's view
 * does not squash its marks flat.
 */
export function inkLegend(inker: Inker, inks: Inks, box: Clear, marks: readonly LegendMark[], frame: { top: number; right: number } | null = null): void {
  const l = Math.round(box.x), b = Math.round(box.y + box.h) - 1;
  // set in the frame's corner it grows out of the frame: its top and right are the frame's inner rules
  const onTop = frame !== null && box.y - frame.top < LEGEND_JOIN, onRight = frame !== null && frame.right - (box.x + box.w) < LEGEND_JOIN * 2;
  const t = onTop ? frame!.top : Math.round(box.y), r = onRight ? frame!.right : Math.round(box.x + box.w) - 1;
  const pen = penOf(inker, inks, { x: 0, y: 0 }, 1);
  // the rule two pixels broad on the sides the frame does not give, a light one inside it
  if (!onTop) pen.line(l, t, r - 1, t, inks.sepia);
  if (!onRight) pen.line(r - 1, t, r - 1, b - 1, inks.sepia);
  pen.line(l, b - 1, r - 1, b - 1, inks.sepia);
  pen.line(l, t, l, b - 1, inks.sepia);
  const inner = 4;
  for (let x = l + inner; x <= r - (onRight ? 1 : inner); x++) inker.ink(x, b - inner, inks.light);
  for (let y = t + (onTop ? 2 : inner); y <= b - inner; y++) inker.ink(l + inner, y, inks.light);
  vines(inker, inks, l, t, r, b, onRight);
  // the rows: a light rule between them, each row's mark in its middle; a row that waits for its use stays empty
  const top0 = Math.round(box.y) + inner, rowH = (b - inner - top0) / Math.max(1, marks.length);
  marks.forEach((mark, i) => {
    const top = top0 + i * rowH;
    if (i > 0) for (let x = l + inner; x <= r - (onRight ? 1 : inner); x++) inker.ink(x, Math.round(top), inks.light);
    if (mark === 'swap') sheets(inker, inks, (l + r) / 2, Math.round(top + rowH * 0.04), rowH * 0.92);
  });
}

/** How close (fine pixels) the legend must come to the frame's top rule to grow out of it (twice that for its right rule). */
const LEGEND_JOIN = 16;

/**
 * The swap's mark: two sheets of the map's own kind, the one behind turned up to the left, the front one shaded in light ink
 * with a dashed trail and a stage on it; `h` fine pixels tall, centred on `cx`, from `y`. Inked bold, two pixels a stroke,
 * so it survives the table's view.
 */
function sheets(inker: Inker, inks: Inks, cx: number, y: number, h: number): void {
  const pen = penOf(inker, inks, { x: 0, y: 0 }, 1);
  const sh = Math.round(h * 0.8), sw = Math.round(sh * 1.9);
  const back = { x: Math.round(cx - sw * 0.75), y, w: sw, h: sh };
  const front = { x: Math.round(cx - sw * 0.25), y: y + h - sh, w: sw, h: sh };
  const inFront = (px: number, py: number): boolean => px >= front.x - 1 && px <= front.x + front.w + 2 && py >= front.y - 1 && py <= front.y + front.h + 2;
  // the sheet behind: its rim only, where the front one leaves it showing
  const rim = (b: { x: number; y: number; w: number; h: number }, hide: boolean): void => {
    const dot = (px: number, py: number): void => { if (!hide || !inFront(px, py)) for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) inker.ink(px + dx, py + dy, inks.sepia); };
    for (let px = b.x; px <= b.x + b.w; px++) { dot(px, b.y); dot(px, b.y + b.h); }
    for (let py = b.y; py <= b.y + b.h; py++) { dot(b.x, py); dot(b.x + b.w, py); }
  };
  rim(back, true);
  // the front sheet: shaded, rimmed, a dashed trail across it to a stage's ring
  for (let py = front.y + 2; py <= front.y + front.h - 1; py++) for (let px = front.x + 2; px <= front.x + front.w - 1; px++) if ((px + py) % 2 === 0) inker.ink(px, py, inks.light);
  rim(front, false);
  for (let k = 0; k < front.w - 10; k += 4) pen.dot(front.x + 4 + k, Math.round(front.y + front.h * 0.62 - Math.sin(k / 5) * front.h * 0.15), inks.sepia);
  for (let a = 0; a < 24; a++) inker.ink(Math.round(front.x + front.w * 0.76 + Math.cos((a / 24) * Math.PI * 2) * 3), Math.round(front.y + front.h * 0.35 + Math.sin((a / 24) * Math.PI * 2) * 4), inks.sepia);
}

/** How far out from the legend's box its vines run (fine pixels of the flat sheet): left of it and under it. */
export const LEGEND_VINE = { side: 18, foot: 24 } as const;

/**
 * The old engraved maps' scrollwork round the legend (the maintainer's sketch): from a curl at its top left corner a vine
 * runs down its left side, turns in a loop at the corner below and runs along its foot to a curl at the right, leaves
 * off it on alternate sides. Drawn bold and taller than wide, as the table's view thins and squashes the sheet's rows.
 */
function vines(inker: Inker, inks: Inks, l: number, t: number, r: number, b: number, intoRight: boolean): void {
  const tall = 2;
  // a stroke three pixels broad, so it survives the table's view
  const blob = (x: number, y: number, place: number): void => {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx * dx + dy * dy < 2) inker.ink(Math.round(x + dx), Math.round(y + dy), place);
  };
  // a scroll: a spiral of `turns` round (`cx`, `cy`), growing out to `r` across, taller by `tall`, from the angle `from`
  const spiral = (cx: number, cy: number, r: number, turns: number, from: number, way: 1 | -1): void => {
    const n = Math.round(turns * 80);
    for (let k = 0; k <= n; k++) {
      const a = from + way * (k / 80) * Math.PI * 2, rad = 1.5 + (r - 1.5) * (k / n);
      blob(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad * tall, inks.sepia);
    }
  };
  // a leaf off the vine at (`x`, `y`) toward (`dx`, `dy`): a pointed oval in light ink, rimmed and ribbed in sepia
  const leaf = (x: number, y: number, dx: number, dy: number): void => {
    const len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len, long = 18, wide = 5;
    for (let k = 0; k <= long; k += 0.5) {
      const half = Math.sin((k / long) * Math.PI) * wide;
      for (let j = -half; j <= half; j += 0.5) {
        const px = x + ux * k - uy * j, py = y + (uy * k + ux * j) * tall;
        inker.ink(Math.round(px), Math.round(py), Math.abs(j) > half - 1.2 || Math.abs(j) < 0.6 ? inks.sepia : inks.light);
      }
    }
  };
  const side = l - LEGEND_VINE.side / 2, foot = b + LEGEND_VINE.foot / 2;
  // a spiral that ends (its widest) at the angle `end`: so its tail meets a rule there
  const scroll = (cx: number, cy: number, r: number, turns: number, end: number, way: 1 | -1): void => spiral(cx, cy, r, turns, end - way * turns * Math.PI * 2, way);
  // the top left curl, hanging from the rule over it, opening into the vine that runs down
  scroll(side - 4, t + 2 + 12 * tall, 12, 1.5, -Math.PI / 2, -1);
  // down the left side, wavering, a leaf out every few rows on alternate sides
  let n = 0;
  for (let y = t + 12 * tall * 2; y <= foot - 14; y += 0.5) {
    const x = side + Math.sin(y / 14) * 3;
    blob(x, y, inks.sepia);
    if (Math.abs(((y - t) % 34) - 17) < 0.25) leaf(x, y, n++ % 2 === 0 ? -1 : 1, -1.1);
  }
  // the loop at the corner below, then along the foot to a curl past the right corner
  spiral(side + 6, foot - 8, 10, 1.25, Math.PI, 1);
  for (let x = side + 16; x <= r - (intoRight ? 22 : 12); x += 0.5) {
    const y = foot + Math.sin(x / 13) * 3;
    blob(x, y, inks.sepia);
    if (Math.abs(((x - l) % 44) - 22) < 0.25) leaf(x, y, 1, n++ % 2 === 0 ? -0.7 : 0.7);
  }
  // at the right a curl, which with the frame there runs into its rule
  if (intoRight) scroll(r - 12, foot - 2, 11, 1.5, 0, 1);
  else spiral(r - 4, foot - 9, 11, 1.5, Math.PI * 0.5, -1);
  // a small curl off the foot's middle, as the engravers liked
  spiral(Math.round((l + r) / 2), foot + 10, 7, 1.3, -Math.PI * 0.5, 1);
}
