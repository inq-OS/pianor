import { ART_DETAIL } from '../../../../core/layout/frame';
import type { Medal } from '../../../../core/learn/progress';
import type { Rect } from '../../../../core/layout/rect';

/**
 * The stages of the room's one map (ft_1_62) inked on its sheet as an old chart draws its places (the maintainer's pick,
 * look A), joined by a dashed trail that zig-zags. Each stage shows its layer's prize, in three states (the maintainer's
 * call): a stage not reached yet is an empty circle; the stage worked on is the prize's outline in ink, on a hill; a won
 * stage is the prize painted in its medal's colours. Notes' prize is the treble clef, Pulse's a lighthouse built as a
 * metronome (the beacon). The player's totem stands on the hill beside the next stage's prize (`totem.ts`); the stage's
 * number is the application's mark over it (d338). Drawn on the flat sheet before it is laid on the table, so they lie
 * flat and turned with the paper.
 */

/** How the sheet is inked: a place set where the skin is, or the skin there `steps` darker. */
export interface Inker {
  ink(x: number, y: number, place: number): void;
  darken(x: number, y: number, steps: number): void;
}

/** The inks' places: the dark sepia, its lighter wash and the red, and each medal's paint, light, middle and dark. */
export interface Inks {
  readonly sepia: number;
  readonly light: number;
  readonly red: number;
  readonly medal: Readonly<Record<Medal, { readonly light: number; readonly mid: number; readonly dark: number }>>;
}

/** Which prize a stage shows: Notes' clef, Pulse's beacon, Tempo's metronome mark, Performance's final barline; a layer with no prize drawn yet shows a disc. */
export type StagePrize = 'clef' | 'beacon' | 'mark' | 'barline' | 'disc';

/**
 * One stage on the flat sheet, in its fine pixels: the middle of its mark; its state (`circle` not reached, `outline`
 * worked on, `won` in its `medal`); its prize; whether the totem stands there and whether its layer is still ahead (not
 * built, never pressed; the trail to it dotted).
 */
export interface StagePlace {
  readonly x: number;
  readonly y: number;
  readonly look: 'circle' | 'outline' | 'won';
  readonly prize: StagePrize;
  readonly medal?: Medal | null;
  readonly totem: boolean;
  readonly ahead?: boolean;
}

/**
 * The sizes, in fine pixels: the hill's half width and height, how far its foot lies under the stage's middle, the trail's
 * dash, how far it zig-zags to each side and how long a leg of it is; the empty circle's radius; how many fine pixels
 * across and down one cell of a prize's hand grid takes (taller than wide: the table's view squashes the sheet's rows);
 * how far the totem stands left of the hill's top and the prize right of it on the stage worked on.
 */
export const STAGE_INK = { hill: 30, rise: 16, foot: 14, dash: 5, gap: 3, zig: 7, leg: 22, circle: 16, cell: { x: 2, y: 2.6 }, beside: { totem: 16, prize: 7 } } as const;

/** Where a stage's hill top lies for its mark `box` (layout cells): the middle of the box, a little lower. */
export function hillTop(box: Rect): { x: number; y: number } {
  return { x: box.x + box.w / 2, y: box.y + box.h / 2 + (STAGE_INK.foot - STAGE_INK.rise) / ART_DETAIL };
}

/** Where the totem's foot stands on the stage worked on, `box` (layout cells): on the hill's left shoulder, beside the prize. */
export function totemFoot(box: Rect): { x: number; y: number } {
  const top = hillTop(box), t = STAGE_INK.beside.totem / STAGE_INK.hill;
  return { x: top.x - STAGE_INK.beside.totem / ART_DETAIL, y: top.y + (STAGE_INK.rise * t * t) / ART_DETAIL };
}

/** The treble clef of brass on its top, drawn by hand: its loop, the spiral round its stem, the hook at its foot (the totem's top, and Notes' prize on the map). */
export const CLEF = [
  '.....##..',
  '....#..#.',
  '....#..#.',
  '....#.#..',
  '....##...',
  '...##....',
  '..#.#....',
  '.#..#....',
  '#...###..',
  '#..#.#.#.',
  '#..#.#..#',
  '.#...#..#',
  '..##.#.#.',
  '....###..',
  '.....#...',
  '.....#...',
  '..##.#...',
  '.#..##...',
  '.#...#...',
  '..###....',
] as const;

/**
 * Pulse's prize, the beacon: a lighthouse built as a metronome (the maintainer's call). Its lamp room and gallery on top of
 * a tapering metronome's body, banded as a lighthouse, the pendulum's rod and weight across its face, on the metronome's
 * plinth. A hand grid: `o` the body, `l` its lit left side, `d` its shaded right side, `r` a band, `w` the lamp's glass,
 * `#` ink drawn in every state.
 */
export const BEACON = [
  '.......#.......',
  '......lod......',
  '.....llodd.....',
  '....#######....',
  '.....lwwwd.....',
  '.....lwwwd.....',
  '...#########...',
  '.....loo#d.....',
  '.....loo#d.....',
  '....looo#dd....',
  '....rrrr#rr....',
  '....rrr#rrr....',
  '....lo###dd....',
  '...loo###odd...',
  '...looo#oodd...',
  '...looo#oodd...',
  '...rrrr#rrrr...',
  '..lrrr#rrrrdd..',
  '..looo#oooodd..',
  '..looo#oooodd..',
  '..looo#oooodd..',
  '.#############.',
  '.loooooooooodd.',
  '.loooooooooodd.',
] as const;

/**
 * Tempo's prize (ft_1_35 rule 13), the metronome mark as a score writes it, ♩ =: a quarter note as a solid thing, its head
 * a leaning egg lit at the upper left, its stem a square rod up the head's right, and the equals sign's two bars, each lit
 * on its upper edge. A hand grid as the beacon's.
 */
export const MARK = [
  '......lod..........',
  '......lod..........',
  '......lod..........',
  '......lod..........',
  '......lod..........',
  '......lod..........',
  '......lod..........',
  '......lod..........',
  '......lod...llllllo.',
  '......lod...looooodd',
  '......lod....ddddddd',
  '......lod..........',
  '......lod..........',
  '......lod...llllllo.',
  '......lod...looooodd',
  '..lllllod....ddddddd',
  '.lwwllood..........',
  'llwlooood..........',
  'llloooodd..........',
  'looooodd...........',
  '.ooooddd...........',
  '..dddd.............',
] as const;

/**
 * Performance's prize (ft_1_67 rule 8), the piece's final double barline as a score ends: the staff's five lines run into a
 * thin post and a thick one standing on the hill, both capped, lit at their left. A hand grid as the beacon's.
 */
export const BARLINE = [
  '...loddlwwlooddd',
  '...loddllllooddd',
  ...Array.from({ length: 17 }, (_, row) => (row % 4 === 0 ? '----lod.llooodd-' : '....lod.llooodd.')),
  '...loddllllooddd',
  '..looddllooooddd',
] as const;

export interface Pen {
  line(x0: number, y0: number, x1: number, y1: number, place: number): void;
  fill(x0: number, y0: number, x1: number, y1: number, place: number): void;
  dot(x: number, y: number, place: number): void;
  inks: Inks;
}

/**
 * Ink the stages on the sheet: the trail first, then each stage in its state: an empty circle, or a hill with the prize on
 * it, outlined or painted. On the stage worked on the totem stands beside the prize (the scene draws it), so the prize
 * moves a little right. The hills narrow when the stages stand close, so a trail always shows between them.
 */
export function inkStages(inker: Inker, inks: Inks, stages: readonly StagePlace[]): void {
  // each stage as wide as its nearer neighbour leaves room for, so a trail always shows between them
  const halves = stages.map((s, i) => {
    const near = Math.min(i > 0 ? s.x - stages[i - 1]!.x : Infinity, i < stages.length - 1 ? stages[i + 1]!.x - s.x : Infinity);
    return Math.min(s.look === 'circle' ? STAGE_INK.circle + 2 : STAGE_INK.hill, Math.floor(near * 0.3));
  });
  stages.slice(1).forEach((b, i) => trail(inker, inks, stages[i]!, b, halves[i]!, halves[i + 1]!));
  stages.forEach((s, i) => {
    const foot = s.y + STAGE_INK.foot, top = foot - STAGE_INK.rise + 2;
    if (s.look === 'circle') {
      // on the tucked map every stage is a circle, a won one filled with its medal's paint
      circle(inker, inks, s.x, foot - STAGE_INK.circle + 2, s.medal ? inks.medal[s.medal] : null);
      return;
    }
    hill(inker, inks, s.x, foot, halves[i]!);
    const x = s.totem ? s.x + STAGE_INK.beside.prize : s.x;
    const paint = s.look === 'won' && s.medal ? inks.medal[s.medal] : null;
    if (s.prize === 'disc') disc(inker, inks, x, top, paint);
    else prizeGrid(inker, inks, s.prize === 'clef' ? clefGrid() : s.prize === 'mark' ? MARK : s.prize === 'barline' ? BARLINE : BEACON, x, top, paint);
    if (s.prize === 'beacon') rays(inker, inks, x, top);
  });
}

/**
 * A stage not reached: an empty circle lying on the sheet, its ring in ink with a lighter wash just inside; with `paint`
 * (a won stage on the tucked map) filled with the medal's paint, lit from the upper left.
 */
function circle(inker: Inker, inks: Inks, cx: number, cy: number, paint: Inks['medal'][Medal] | null = null): void {
  const r = STAGE_INK.circle;
  if (paint) {
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
      const d = Math.hypot(x, y);
      if (d > r - 1) continue;
      const lit = (-x - y) / r + ((x + y) & 1) * 0.15;
      inker.ink(cx + x, cy + y, lit > 0.5 ? paint.light : lit < -0.6 ? paint.dark : paint.mid);
    }
  }
  for (let k = 0; k < 160; k++) {
    const a = (k / 160) * Math.PI * 2, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    inker.ink(x, y, inks.sepia); inker.ink(x + 1, y, inks.sepia); inker.ink(x, y + 1, inks.sepia);
    if (!paint) inker.ink(cx + Math.cos(a) * (r - 2.5), cy + Math.sin(a) * (r - 2.5) + 1, inks.light);
  }
}

/** The clef as a prize grid: its strokes the body, a cell broader to the right in the body's shade, so it holds its paint. */
function clefGrid(): string[] {
  return CLEF.map((row) => [...row, '.'].map((c, x, all) => (c === '#' ? 'o' : all[x - 1] === '#' ? 'd' : '.')).join(''));
}

/**
 * A prize drawn from its hand grid, standing with its foot's middle at (`x`, `y`): every cell of it `STAGE_INK.cell` fine
 * pixels. With `paint` (a won stage) its cells take the medal's light, middle and dark, the bands its dark; without, it is
 * the prize's outline (the stage worked on): the ring of cells round its shape and its own `#` lines in ink, the shape
 * inside washed in the light ink only. A `-` cell is a bare thin line of ink, with no outline round it.
 */
function prizeGrid(inker: Inker, inks: Inks, grid: readonly string[], x: number, y: number, paint: Inks['medal'][Medal] | null): void {
  const { x: cw, y: ch } = STAGE_INK.cell;
  const w = Math.max(...grid.map((r) => r.length)), h = grid.length;
  const at = (gx: number, gy: number): string => grid[gy]?.[gx] ?? '.';
  const left = Math.round(x - (w * cw) / 2), top = Math.round(y - h * ch);
  // a cell's rows: a fraction of a pixel tall rounds row by row, so the grid keeps its height
  const cell = (gx: number, gy: number, place: number) => {
    for (let y = Math.round(gy * ch); y < Math.round((gy + 1) * ch); y++) for (let dx = 0; dx < cw; dx++) inker.ink(left + gx * cw + dx, top + y, place);
  };
  const tone: Record<string, number | undefined> = paint ? { o: paint.mid, l: paint.light, d: paint.dark, r: paint.dark, w: paint.light } : { r: inks.light, d: inks.light };
  for (let gy = -1; gy <= h; gy++) {
    for (let gx = -1; gx <= w; gx++) {
      const c = at(gx, gy);
      const place = c === '#' || c === '-' ? inks.sepia : c !== '.' ? tone[c] : NEIGHBOURS.some(([dx, dy]) => !'.-'.includes(at(gx + dx, gy + dy))) ? inks.sepia : undefined;
      if (place !== undefined) cell(gx, gy, place);
    }
  }
}
/** The four cells beside a cell: a cell outside a prize beside one of these is its outline. */
const NEIGHBOURS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

/** A prize of a layer whose own symbol is not drawn yet: a round seal on the hill, painted in its medal once won. */
function disc(inker: Inker, inks: Inks, x: number, y: number, paint: Inks['medal'][Medal] | null): void {
  const grid = Array.from({ length: 7 }, (_, gy) => Array.from({ length: 9 }, (_, gx) => {
    const d = Math.hypot((gx - 4) / 4.5, (gy - 3) / 3.5);
    return d > 1 ? '.' : gx < 3 ? 'l' : gx > 5 ? 'd' : 'o';
  }).join(''));
  prizeGrid(inker, inks, grid, x, y, paint);
}

/** The beacon's light: short rays from its lamp to each side, in the light wash. */
function rays(inker: Inker, inks: Inks, x: number, y: number): void {
  const { y: ch } = STAGE_INK.cell;
  const lamp = { x, y: y - (BEACON.length - 4.5) * ch };
  for (const [dx, dy] of [[-1, 0], [1, 0], [-0.8, -0.55], [0.8, -0.55], [-0.8, 0.45], [0.8, 0.45]] as const) {
    for (let t = 20; t < 30; t++) { inker.ink(lamp.x + dx * t, lamp.y + dy * t * 1.4, inks.light); inker.ink(lamp.x + dx * t, lamp.y + dy * t * 1.4 + 1, inks.light); }
  }
}

/**
 * The pen draws two pixels broad: laid on the table the sheet is seen on fewer rows than it has (a far stage on about two
 * thirds), and a line one pixel broad would break up there. It draws `scale` times larger about `at`, taller than wide where
 * the table's view would squash a drawing flat, and turned `turn` radians about `at` (on a sheet lying turned, so the drawing
 * still stands upright on the screen).
 */
export function penOf(inker: Inker, inks: Inks, at: { x: number; y: number }, scale: number | { x: number; y: number }, turn = 0): Pen {
  const sx = typeof scale === 'number' ? scale : scale.x, sy = typeof scale === 'number' ? scale : scale.y;
  const c = Math.cos(turn), s = Math.sin(turn);
  const P = (x: number, y: number) => {
    const dx = (x - at.x) * sx, dy = (y - at.y) * sy;
    return { x: at.x + dx * c - dy * s, y: at.y + dx * s + dy * c };
  };
  const stamp = (x: number, y: number, place: number): void => {
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) inker.ink(x + dx, y + dy, place);
  };
  return {
    inks,
    dot: (x, y, place) => { const p = P(x, y); stamp(p.x, p.y, place); },
    line(x0, y0, x1, y1, place) {
      const a = P(x0, y0), b = P(x1, y1);
      const n = Math.ceil(Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y), 1));
      for (let k = 0; k <= n; k++) stamp(a.x + ((b.x - a.x) * k) / n, a.y + ((b.y - a.y) * k) / n, place);
    },
    fill(x0, y0, x1, y1, place) {
      if (turn === 0) {
        const l = Math.round(P(Math.min(x0, x1), 0).x), r = Math.round(P(Math.max(x0, x1), 0).x + sx - 1);
        const t = Math.round(P(0, Math.min(y0, y1)).y), b = Math.round(P(0, Math.max(y0, y1)).y + sy - 1);
        for (let y = t; y <= b; y++) for (let x = l; x <= r; x++) inker.ink(x, y, place);
        return;
      }
      // turned: every half pixel of the box carried round
      for (let y = Math.min(y0, y1); y <= Math.max(y0, y1) + 1 - 0.5 / sy; y += 0.5 / sy) for (let x = Math.min(x0, x1); x <= Math.max(x0, x1) + 1 - 0.5 / sx; x += 0.5 / sx) { const p = P(x, y); inker.ink(p.x, p.y, place); }
    },
  };
}

/**
 * The trail from one stage's hill to the next: dashes zig-zagging from side to side of the straight way, a leg at a time
 * (the maintainer's call), a light wash under each dash; to a stage still ahead only dots.
 */
function trail(inker: Inker, inks: Inks, a: StagePlace, b: StagePlace, halfA: number, halfB: number): void {
  const from = { x: a.x + halfA + 2, y: a.y + STAGE_INK.foot - 3 }, to = { x: b.x - halfB - 2, y: b.y + STAGE_INK.foot - 3 };
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  if (length < 2) return;
  const legs = Math.max(2, Math.round(length / STAGE_INK.leg));
  const across = { x: -(to.y - from.y) / length, y: (to.x - from.x) / length };
  const corners = Array.from({ length: legs + 1 }, (_, k) => {
    const side = k === 0 || k === legs ? 0 : k % 2 === 1 ? -1 : 1;
    return { x: from.x + ((to.x - from.x) * k) / legs + across.x * side * STAGE_INK.zig, y: from.y + ((to.y - from.y) * k) / legs + across.y * side * STAGE_INK.zig };
  });
  let walked = 0;
  corners.slice(1).forEach((c, k) => {
    const p0 = corners[k]!, leg = Math.hypot(c.x - p0.x, c.y - p0.y), steps = Math.ceil(leg * 2);
    for (let j = 0; j < steps; j++) {
      const x = p0.x + ((c.x - p0.x) * j) / steps, y = p0.y + ((c.y - p0.y) * j) / steps;
      walked += leg / steps;
      if (b.ahead) {
        if (walked % 6 < 1.2) { inker.ink(x, y, inks.sepia); inker.ink(x + 1, y, inks.sepia); inker.ink(x, y + 1, inks.light); }
        continue;
      }
      if (walked % (STAGE_INK.dash + STAGE_INK.gap) >= STAGE_INK.dash) continue;
      inker.ink(x, y + 2, inks.light);
      inker.ink(x, y, inks.sepia);
      inker.ink(x, y + 1, inks.sepia);
    }
  });
}

/** A hill `half` wide each way: a mound's outline in sepia, a shaded band under its brow, hatched on its right side in the light wash, a short stroke of ground at each foot. */
function hill(inker: Inker, inks: Inks, cx: number, foot: number, half: number): void {
  const { rise } = STAGE_INK;
  for (let i = -half; i <= half; i++) {
    const y = foot - rise * (1 - (i / half) ** 2);
    inker.ink(cx + i, y, inks.sepia);
    inker.ink(cx + i, y + 1, inks.sepia);
    // a band of the wash under its brow, and hatching down its right side
    for (let k = 2; k <= 4; k++) if (y + k < foot) inker.darken(cx + i, y + k, 3);
    if (i > -half / 3 && i < half - 4 && i % 3 === 0) for (let k = 2; k <= 7; k++) if (y + k + 1 < foot) { inker.ink(cx + i + k / 2, y + k + 1, inks.light); }
  }
  for (const side of [-1, 1]) for (let k = 2; k <= 7; k++) { inker.ink(cx + side * (half + k), foot, inks.sepia); inker.ink(cx + side * (half + k), foot + 1, k % 3 === 0 ? inks.light : inks.sepia); }
}
