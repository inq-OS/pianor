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

/** Frame the sheet `w` wide, of which `seen` rows show above the screen's foot (the frame runs off there with the paper), behind the boxes of `clear`. */
export function inkFrame(given: Inker, inks: Inks, w: number, seen: number, clear: readonly Clear[] = []): void {
  const { inset, band, tick } = DECOR;
  // the frame passes behind what is written over the sheet, never through it
  const inker: Inker = {
    ink: (x, y, place) => { if (!clear.some((c) => x >= c.x && x < c.x + c.w && y >= c.y && y < c.y + c.h)) given.ink(x, y, place); },
    darken: (x, y, steps) => given.darken(x, y, steps),
  };
  const l = inset, r = w - 1 - inset, t = inset;
  const pen = penOf(inker, inks, { x: 0, y: 0 }, 1);
  // the outer rule, two pixels broad, and the inner one, light; between them a scale band of alternate blocks
  pen.line(l, t, r, t, inks.sepia);
  pen.line(l, t, l, seen + 4, inks.sepia);
  pen.line(r, t, r, seen + 4, inks.sepia);
  for (let x = l + band + 2; x <= r - band - 2; x++) inker.ink(x, t + band + 2, inks.sepia);
  for (let y = t + band + 2; y < seen + 4; y++) { inker.ink(l + band + 2, y, inks.sepia); inker.ink(r - band - 2, y, inks.sepia); }
  for (let x = l + band + 2; x < r - band - 2; x++) if (Math.floor((x - l) / tick) % 2 === 0) for (let k = 2; k <= band; k++) inker.ink(x, t + k, inks.light);
  for (let y = t + band + 2; y < seen + 4; y++) {
    if (Math.floor((y - t) / tick) % 2 !== 0) continue;
    for (let k = 2; k <= band; k++) { inker.ink(l + k, y, inks.light); inker.ink(r - k, y, inks.light); }
  }
  // an ornament on the top rule's middle, between the title and the swap (the corners hold the title and the prizes)
  ornament(pen, Math.round(w / 2), t + Math.round(band / 2) + 1);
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
