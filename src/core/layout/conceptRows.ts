/**
 * Where the concept ladders' rows stand on the player's card (d361, core_22 rule 19): the reading branches, which carry a
 * mark and are short, three to a line after one symbol they share; the other ladders two to a line, each with its own symbol.
 * Read left to right, line by line, in the order given. Pure.
 */
export interface ConceptCell {
  readonly line: number;
  /** From the rows' left edge, and the room the row has (its number stands at the right end). */
  readonly x: number;
  readonly w: number;
  /** Whether the row draws its ladder's symbol: a branch only at the start of the block. */
  readonly symbol: boolean;
}

export interface ConceptRowsLayout {
  readonly cells: readonly ConceptCell[];
  readonly lines: number;
}

const BRANCHES_A_LINE = 3;
const LADDERS_A_LINE = 2;

/** `width` is the card's inner width, `symbolRoom` the widest symbol with its gap, `gap` the room between two rows of a line. */
export function conceptRowsLayout(rows: readonly { readonly mark?: string }[], width: number, symbolRoom: number, gap: number): ConceptRowsLayout {
  const cells: ConceptCell[] = [];
  let line = -1;
  let column = 0;
  let before: boolean | null = null;
  for (const row of rows) {
    const branch = row.mark !== undefined;
    const starts = branch !== before;
    column = starts || column + 1 === (branch ? BRANCHES_A_LINE : LADDERS_A_LINE) ? 0 : column + 1;
    if (column === 0) line += 1;
    const left = branch ? symbolRoom : 0;
    const columns = branch ? BRANCHES_A_LINE : LADDERS_A_LINE;
    const w = Math.floor((width - left - gap * (columns - 1)) / columns);
    // the block's first branch keeps the shared symbol in the room to its left
    cells.push(branch && starts ? { line, x: 0, w: w + left, symbol: true } : { line, x: left + column * (w + gap), w, symbol: !branch });
    before = branch;
  }
  return { cells, lines: line + 1 };
}
