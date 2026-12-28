/**
 * The strip along the top of an exchange's parchment (ft_1_21.AC26, ft_1_52 rule 8), kept free of the staff: the concept
 * character's level on the left (its mark on a small staff, the student's level as a number, a dot a level of the ladder), the
 * tally of tokens on the right, so neither ever stands over a note. Under it, the oak leaf over the first bar of a made
 * question, with ▲ beside it for one of the next level's. Pure; pixels from the parchment's top left corner, the leaf's from
 * the staff's.
 */
import type { Move } from '../exchange/moveIds.ts';
import type { Rect } from './rect.ts';
import type { DotState } from '../exchange/concept';
import { GLYPH } from './staff.ts';
import type { StaffLayout } from './staffTypes.ts';

/** The parchment's size. */
export interface Parchment {
  readonly width: number;
  readonly height: number;
}

export interface PlateDot {
  readonly x: number;
  readonly y: number;
  readonly r: number;
  /** A level reached, the next one, or one after it. */
  readonly state: DotState;
}

export interface ConceptPlate {
  /** Where the whole plate ends. */
  readonly right: number;
  /** The small staff's lines and the mark's heads on it. */
  readonly lines: readonly { readonly x1: number; readonly x2: number; readonly y: number }[];
  readonly heads: readonly { readonly x: number; readonly y: number; readonly rx: number; readonly ry: number; readonly open: boolean }[];
  /** The stems of the heads that have one. */
  readonly stems: readonly { readonly x: number; readonly y1: number; readonly y2: number }[];
  /** The clef that is the whole mark of reading: its box's left top corner and the small staff's line space. */
  readonly clef: { readonly x: number; readonly y: number; readonly space: number } | null;
  /** The level's number: its left edge, its middle and its font size. */
  readonly number: { readonly x: number; readonly y: number; readonly size: number };
  readonly dots: readonly PlateDot[];
}

/** A token's place in the tally. */
export interface Ring {
  readonly x: number;
  readonly y: number;
  readonly r: number;
}

export interface MadeMark {
  /** The leaf's outline and its rib, and the box they lie in. */
  readonly leaf: readonly { readonly x: number; readonly y: number }[];
  readonly rib: { readonly x1: number; readonly y1: number; readonly x2: number; readonly y2: number };
  readonly box: { readonly x: number; readonly y: number; readonly w: number; readonly h: number };
  /** ▲ beside it (its tip and foot), only for a question of the next level's. */
  readonly up: { readonly x: number; readonly top: number; readonly bottom: number; readonly half: number } | null;
}

/** Sizes in the strip's unit, a share of the parchment's height, so the strip is the same whatever pair is asked. */
const STRIP = { unit: 1 / 20, height: 2.5, middle: 1.5, side: 2.2, staff: 1.3, ring: 0.85, pitch: 1.95, between: 1.4 } as const;
/** The leaf's size, its gap to the notes under it, and how far it may shrink where they reach high. */
const LEAF = { size: 1.65, gap: 0.35, smallest: 0.55 } as const;

const unitOf = (parchment: Pick<Parchment, 'height'>): number => parchment.height * STRIP.unit;

/** The strip's height: the staff is laid out under it. */
export const exchangeStrip = (height: number): number => Math.round(STRIP.height * unitOf({ height }));

/** One note of a concept's mark: its place on the small staff (0 the bottom line, 1 the space over it), and its shape where the shape is the concept. */
export interface MarkNote {
  readonly at: number;
  readonly open?: boolean;
  readonly stem?: boolean;
}

/** A concept's mark by its ladder: a step up and a leap up; a whole, a half and a quarter note. */
export const CONCEPT_MARKS: Readonly<Record<string, readonly MarkNote[]>> = {
  intervals: [{ at: 0 }, { at: 1 }, { at: 4 }],
  values: [{ at: 1, open: true }, { at: 1, open: true, stem: true }, { at: 1, stem: true }],
};
/** The concept of reading is marked by the clef alone, on a staff this many units wide. */
export const CLEF_MARK: Readonly<Record<string, number>> = { reading: 1.3 };
/** The clef's size on the small staff, so that its tail stays in the strip. */
const CLEF_SCALE = 0.84;
/** A mark's stem, in steps of the small staff. */
const MARK_STEM = 6;

/** The highest ink of line `system`'s first staff between `from` and `to` (every note's head and stem, and the staff's top line). */
function inkTop(layout: StaffLayout, system: number, from: number, to: number): number {
  const tops = layout.notes.filter((n) => n.system === system && n.staff === 0 && n.x + n.headRx >= from && n.x - n.headRx <= to)
    .map((n) => Math.min(n.y - n.headRy, n.stem ? Math.min(n.stem.y1, n.stem.y2) : Infinity));
  return Math.min(layout.systems[system]!.topLineY, ...tops);
}

/** The lowest ink of the line over `system` between `from` and `to`, or the layout's top for the first line. */
function inkOver(layout: StaffLayout, system: number, from: number, to: number): number {
  const over = layout.systems[system - 1];
  if (!over) return 0;
  const feet = layout.notes.filter((n) => n.system === system - 1 && n.x + n.headRx >= from && n.x - n.headRx <= to)
    .map((n) => Math.max(n.y + n.headRy, n.stem ? Math.max(n.stem.y1, n.stem.y2) : -Infinity));
  return Math.max(over.bottomLineY, ...feet);
}

/** The plate of the concept on `ladder`: its mark, the room for the level's number and its dots (`conceptDots`). */
export function conceptPlate(parchment: Parchment, ladder: string, dotStates: readonly DotState[]): ConceptPlate {
  const u = unitOf(parchment);
  const left = STRIP.side * u;
  const middle = STRIP.middle * u;
  const h = STRIP.staff * u;
  const step = h / 8, space = h / 4;
  const mark = CONCEPT_MARKS[ladder] ?? [];
  const heads = mark.map(({ at, open = false }, i) => ({ x: left + (0.6 + i * 0.85) * u, y: middle + h / 2 - at * step, rx: step * 1.6, ry: step * 1.05, open }));
  const clef = CLEF_MARK[ladder];
  const w = (clef ?? mark.length * 0.85 + 0.4) * u;
  const number = { x: left + w + 0.6 * u, y: middle, size: Math.round(1.7 * u) };
  // room for two digits, so the dots stand still from level 9 to 10
  const dotsFrom = number.x + 2.7 * u;
  const pitch = 0.95 * u;
  const dots = dotStates.map((state, i): PlateDot => ({ x: dotsFrom + i * pitch, y: middle, r: 0.3 * u, state }));
  return {
    right: dotsFrom + (dots.length - 1) * pitch + 0.3 * u,
    lines: Array.from({ length: 5 }, (_, i) => ({ x1: left, x2: left + w, y: middle - h / 2 + (i * h) / 4 })),
    heads,
    stems: heads.flatMap(({ x, y, rx }, i) => (mark[i]!.stem ? [{ x: x + rx, y1: y, y2: y - MARK_STEM * step }] : [])),
    clef: clef === undefined ? null : {
      x: left + (w - GLYPH.trebleClef.width * CLEF_SCALE * space) / 2,
      // its curl stays round the G line
      y: middle - h / 2 + (3 - (3 + GLYPH.trebleClef.above) * CLEF_SCALE) * space, space: CLEF_SCALE * space,
    },
    number,
    dots,
  };
}

/** The tally's rings at the strip's right end, `count` a side: the visitor's, then the student's; smaller where so many would reach the turn's blocks. */
export function tallyRings(parchment: Parchment, count: number): { readonly visitor: readonly Ring[]; readonly student: readonly Ring[] } {
  const strip = unitOf(parchment), right = parchment.width - STRIP.side * strip;
  const wide = (2 * STRIP.ring + (2 * count - 1) * STRIP.pitch + STRIP.between) * strip;
  const u = strip * Math.min(1, (right - parchment.width / 2 - (BLOCK.w + 2 * BLOCK.gap) * strip) / wide);
  const pitch = STRIP.pitch * u;
  const last = right - STRIP.ring * u;
  const row = (end: number): Ring[] => Array.from({ length: count }, (_, i) => ({ x: end - (count - 1 - i) * pitch, y: STRIP.middle * strip, r: STRIP.ring * u }));
  return { visitor: row(last - count * pitch - STRIP.between * u), student: row(last) };
}

/** One playing of a turn, as the strip shows it: whose, how long, and its lane; `dark` for notes that go dark as they are played. */
export interface TurnBlock extends Rect {
  readonly who: 'visitor' | 'student';
  /** Its place in the turn's order; two with the same place are two answers to choose from. */
  readonly step: number;
  readonly dark: boolean;
}

/** Each turn's blocks by the character's move (ft_1_21.AC37): who plays (v, s), how many halves of the pair; `2` two answers to choose from. */
const TURN_ORDER: Readonly<Record<Move | 'plain', readonly (readonly ['v' | 's' | '2', number])[]>> = {
  plain: [['v', 1], ['s', 1]], lead: [['s', 1], ['v', 1]], whole: [['s', 2], ['v', 2]], known: [['v', 1], ['2', 1]], heard: [['v', 2], ['2', 1]], ahead: [['v', 1], ['s', 1]],
  onward: [['v', 0.5], ['s', 1.5]], closing: [['s', 1.5], ['v', 0.5]],
};
const BLOCK = { w: 2, h: 0.95, gap: 0.35, tear: 1.6 } as const;

/** The turn in blocks in the middle of the strip: who plays when, the character's and the student's in their order from the left. */
export function turnBlocks(parchment: Parchment, move: Move | undefined): TurnBlock[] {
  const u = unitOf(parchment), order = TURN_ORDER[move ?? 'plain'], gap = BLOCK.gap * u;
  const widths = order.map(([, halves]) => halves * BLOCK.w * u);
  // two answers lie on two sheets: right of the tear between them, in every phase of such a turn
  let x = order.some(([who]) => who === '2') ? parchment.width / 2 + BLOCK.tear * u : (parchment.width - widths.reduce((a, b) => a + b, 0) - gap * (order.length - 1)) / 2;
  return order.flatMap(([who], step) => {
    const w = widths[step]!, at = x, middle = STRIP.middle * u, h = BLOCK.h * u;
    x += w + gap;
    const block = (y: number, high: number): TurnBlock => ({ x: at, y, w, h: high, who: who === 'v' ? 'visitor' : 'student', step, dark: move === 'ahead' && who === 's' });
    if (who !== '2') return [block(middle - h / 2, h)];
    const half = h * 0.8, apart = 0.12 * u;
    return [block(middle - apart - half, half), block(middle + apart, half)];
  });
}

/** The again button after a lost exchange, on the picture right over the middle of the parchment, from its top left corner. */
export function againButton(parchment: Parchment): Ring {
  const u = unitOf(parchment), r = 2.4 * u;
  return { x: parchment.width / 2, y: -r - 0.6 * u, r };
}

/** Half an oak leaf's outline, foot to tip: how far along the rib and how far out from it, in shares of its length. */
const LOBES: readonly (readonly [number, number])[] = [[0.14, 0.05], [0.24, 0.2], [0.36, 0.22], [0.42, 0.12], [0.52, 0.29], [0.66, 0.28], [0.7, 0.15], [0.8, 0.22], [0.92, 0.1]];

/**
 * The leaf over the question's first note on `layout`, a staff laid out under the strip, or over the line of the note `over`
 * (one a warm-up changed, ft_1_52 rule 4): clear of the notes under it, and of the line above.
 */
export function madeMark(layout: StaffLayout, parchment: Pick<Parchment, 'height'>, up: boolean, over?: number): MadeMark {
  const u = unitOf(parchment);
  const note = over === undefined ? undefined : layout.notes.find((n) => n.index === over);
  const system = note?.system ?? 0;
  const first = note ? note.x + (LEAF.size * u) / 2 : layout.notes.filter((n) => n.system === 0 && n.staff === 0).reduce((x, n) => Math.min(x, n.x), layout.bars[0]!.x + layout.bars[0]!.width);
  const [from, to] = [first - LEAF.size * u, first + LEAF.size * u];
  const room = inkTop(layout, system, from, to) - LEAF.gap * u;
  const size = Math.max(LEAF.smallest * LEAF.size * u, Math.min(LEAF.size * u, room - inkOver(layout, system, from, to)));
  const x = first - size;
  const width = size * (up ? 1.9 : 1);
  const y = room - size;
  const foot = { x: x + 0.08 * size, y: y + 0.94 * size };
  const tip = { x: x + 0.9 * size, y: y + 0.08 * size };
  const along = { x: tip.x - foot.x, y: tip.y - foot.y };
  // a point `at` along the rib and `out` to one side of it
  const point = (at: number, out: number) => ({ x: foot.x + along.x * at - along.y * out, y: foot.y + along.y * at + along.x * out });
  const leaf = [point(0.1, 0), ...LOBES.map(([at, out]) => point(at, out)), point(1, 0), ...[...LOBES].reverse().map(([at, out]) => point(at, -out))];
  return {
    leaf,
    rib: { x1: foot.x, y1: foot.y, x2: point(0.86, 0).x, y2: point(0.86, 0).y },
    box: { x, y, w: width, h: size },
    up: up ? { x: x + size * 1.5, top: y + 0.3 * size, bottom: y + 0.8 * size, half: 0.3 * size } : null,
  };
}
