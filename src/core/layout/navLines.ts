/** The notes on a page of close lines, a form or a list (ft_1_90 rule 17): which line is chosen first, and where the small tags stand. Pure. */
import { spreadRow } from '../navigation/pianoNavigation';
import type { Rect } from './rect';

/** A thing of the page: `boxed` a form's button in its box, `bar` one of the toolbar's, over the page. */
export interface LineThing extends Rect {
  readonly boxed: boolean;
  readonly bar: boolean;
  /** Where its words end, when it is wider than they are (a line of a list). */
  readonly end?: number;
}

/** Where a small tag's middle stands; `tail`: off its thing, pointing at it. */
export interface LineTag {
  readonly x: number;
  readonly y: number;
  readonly tail: boolean;
}

export interface LinePlan {
  /** The lines chosen first, down the page: their things from left to right, by index, and their tag. */
  readonly lines: readonly { readonly things: readonly number[]; readonly rect: Rect; readonly tag: LineTag }[];
  /** Of the things on no such line, the small tag each has where a large one would cover its neighbours. */
  readonly tags: ReadonlyMap<number, LineTag>;
}

/** Lines nearer than this, in cells, leave a large tag no room between them: the rows of a form, the lines of a list. */
const CLOSE = 20, LISTED = 27;
/** A thing without a box as wide as this is a line of a list, on its own though another list stands beside it. */
const LIST_LINE = 100;
/** Things of a row further apart than this belong to two lines (the two pages of a book). */
const APART = 16;

const middle = (r: Rect): number => r.y + r.h / 2;

/** The rows of the page, down the page: things whose middles stand level, cut where they stand far apart. */
function rowsOf(things: readonly LineThing[]): number[][] {
  const rows: number[][] = [];
  const order = things.flatMap((t, i) => (t.bar ? [] : [i])).sort((a, b) => middle(things[a]!) - middle(things[b]!));
  const level: number[][] = [];
  for (const i of order) {
    const row = level[level.length - 1];
    if (row && middle(things[i]!) - middle(things[row[0]!]!) <= 2) row.push(i);
    else level.push([i]);
  }
  for (const all of level) {
    all.sort((a, b) => things[a]!.x - things[b]!.x);
    let row: number[] = [];
    for (const i of all) {
      const last = row[row.length - 1];
      const wide = (j: number) => !things[j]!.boxed && things[j]!.w > LIST_LINE;
      if (last !== undefined && (wide(i) || wide(last) || things[i]!.x - things[last]!.x - things[last]!.w > APART)) {
        rows.push(row);
        row = [];
      }
      row.push(i);
    }
    rows.push(row);
  }
  return rows;
}

const around = (rects: readonly Rect[]): Rect => {
  const x = Math.min(...rects.map((r) => r.x)), y = Math.min(...rects.map((r) => r.y));
  return { x, y, w: Math.max(...rects.map((r) => r.x + r.w)) - x, h: Math.max(...rects.map((r) => r.y + r.h)) - y };
};

/** A small tag on a line, right after what stands on it; inside its end where the page ends. */
const after = (r: Rect & { readonly end?: number }, tag: { readonly w: number }, width: number): LineTag => ({ x: Math.min((r.end ?? r.x + r.w) + 1 + tag.w / 2, width - 1 - tag.w / 2), y: middle(r), tail: false });

/**
 * A page with two or more close rows of boxes is a form: a row of several things is one line, chosen first. Elsewhere a line
 * of one thing with another close over or under it has a small tag after it, or `before` it where its name stands after it.
 * `tag` is the small tag's size, `width` the page's.
 */
export function planLines(things: readonly LineThing[], tag: { readonly w: number; readonly h: number }, width: number, before = false): LinePlan {
  const rows = rowsOf(things);
  const boxes = rows.filter((row) => row.filter((i) => things[i]!.boxed).length > 1).map((row) => middle(things[row[0]!]!));
  const form = boxes.some((y, i) => i > 0 && y - boxes[i - 1]! < CLOSE);
  const lines = !form ? [] : rows.filter((row) => row.length > 1).map((row) => {
    const rect = around(row.map((i) => things[i]!));
    return { things: row, rect, tag: after(rect, tag, width) };
  });
  const onLine = new Set(lines.flatMap((line) => line.things));
  const tags = new Map<number, LineTag>();
  const single = rows.flatMap((row) => (row.length === 1 && !onLine.has(row[0]!) ? row : []));
  const near = (a: Rect, b: Rect) => Math.abs(middle(a) - middle(b)) < LISTED && a.x < b.x + b.w && b.x < a.x + a.w;
  single.forEach((i) => {
    if (!form && !single.some((j) => j !== i && near(things[i]!, things[j]!))) return;
    // lines closer than a tag is high: their tags in two columns beside them, by turns
    const stack = single.filter((j) => things[j]!.x < things[i]!.x + things[i]!.w && things[i]!.x < things[j]!.x + things[j]!.w);
    const tight = stack.some((j, n) => n > 0 && middle(things[j]!) - middle(things[stack[n - 1]!]!) < tag.h - 1.5);
    const beside = after(tight ? around(stack.map((j) => things[j]!)) : things[i]!, tag, width);
    if (before && !tight) tags.set(i, { ...beside, x: Math.max(1 + tag.w / 2, things[i]!.x + 1 - tag.w / 2) });
    else tags.set(i, tight ? { ...beside, x: beside.x + (stack.indexOf(i) % 2) * tag.w, y: middle(things[i]!) } : beside);
  });
  for (const row of rows) {
    // a row of many small things (the letters of a register): their tags in a row over it
    const crowded = row.length > 4 && row.every((i, k) => k === 0 || things[i]!.x - things[row[k - 1]!]!.x < 2 * tag.w);
    if (!form && crowded) rowTags(row.map((i) => things[i]!), tag, width).forEach((at, k) => tags.set(row[k]!, at));
  }
  const bar = things.flatMap((t, i) => (t.bar ? [i] : [])).sort((a, b) => things[a]!.x - things[b]!.x);
  if (lines.length > 0 || tags.size > 0) rowTags(bar.map((i) => things[i]!), tag, width).forEach((at, k) => tags.set(bar[k]!, at));
  return { lines, tags };
}

/** The tags of one line's things (`row`, from left to right), in a row over it, or under it at the head of the page or with nothing of `others` close under it. */
export function rowTags(row: readonly Rect[], tag: { readonly w: number; readonly h: number }, width: number, others?: readonly Rect[]): LineTag[] {
  if (row.length === 0) return [];
  const { y, h } = around(row), over = y - 3 - tag.h / 2;
  const free = others !== undefined && !others.some((r) => r.y >= y + h - 2 && r.y < y + h + 3 + tag.h);
  const at = over - tag.h / 2 >= 0 && !free ? over : y + h + 3 + tag.h / 2;
  return spreadRow(row.map((r) => r.x + r.w / 2), tag.w + 1, tag.w / 2 + 1, width - tag.w / 2 - 1).map((x) => ({ x, y: at, tail: true }));
}
