import type { PulseFocus, PulseRewards } from '../learn/pulse';
import type { ChunkNote, Medal } from '../learn/progress';
import { PRIZE } from './learnPrizes';

/**
 * Where Pulse's prizes stand on the staff's sheet (ft_1_64 rule 9): the same narrow column at the top right as Notes' prizes
 * (`PRIZE.room`), the piece's own time signature at its top; under it the quarter rests of the chunk the run is for, in a row
 * as a bar of rests; under them one rest per chunk (a whole rest for four bars, a dotted half for three, a half for two, a
 * quarter for one), two to a row. Pure: the view only draws it. Sizes in staff spaces. `AX-3 provisional:` the sizes.
 */
export const PULSE_PRIZE = {
  /** A time signature digit's height, and the gap between its two numbers. */
  digit: 1.5,
  digitGap: 0.3,
  /** A quarter rest's box (the staff's own: 1 by 3) and the gap between two in the row. */
  restW: 1,
  restH: 3,
  restGap: 0.2,
  /** A chunk's rest cell: two to a row. */
  cellW: 2.3,
  cellH: 1.7,
} as const;

export interface PulsePrizeGlyph {
  /** The time signature; a bar's quarter rest; a chunk's rest of its length. */
  kind: 'signature' | 'barRest' | ChunkNote;
  role: 'piece' | 'bar' | 'chunk';
  /** The bar in its chunk, the chunk, or 0. */
  index: number;
  medal: Medal | null;
  lit: boolean;
  /** The glyph's centre. */
  x: number;
  y: number;
  box: { x: number; y: number; w: number; h: number };
  /** The time signature's numbers. */
  num?: number;
  den?: number;
}

/** The column whose right edge is at `right` (layout pixels), from the top of the sheet (y 0) down, for a staff of `staffSpace`. */
export function pulsePrizeColumn(staffSpace: number, right: number, rewards: PulseRewards, focus: PulseFocus): PulsePrizeGlyph[] {
  if (rewards.chunks.length === 0) return [];
  const S = staffSpace;
  const P = PULSE_PRIZE;
  const cx = right - (PRIZE.room * S) / 2;
  const glyphs: PulsePrizeGlyph[] = [];
  // the time signature, its two numbers stacked as the staff writes them
  const sigH = (2 * P.digit + P.digitGap) * S;
  const top = PRIZE.top * S;
  const sigW = Math.max(String(rewards.signature.num).length, String(rewards.signature.den).length) * 0.8 * P.digit * S;
  glyphs.push({
    kind: 'signature', role: 'piece', index: 0, medal: rewards.signature.medal, lit: focus.signature, x: cx, y: top + sigH / 2,
    box: { x: cx - sigW / 2 - 0.6 * S, y: top - 0.4 * S, w: sigW + 1.2 * S, h: sigH + 0.8 * S }, num: rewards.signature.num, den: rewards.signature.den,
  });
  let y = top + sigH + PRIZE.gap * S;
  // the quarter rests of the chunk the run is for, in a row
  const size = rewards.chunks[0]!.units;
  const chunk = rewards.chunks[focus.chunk] ?? rewards.chunks[0]!;
  const rowW = (chunk.units * P.restW + (chunk.units - 1) * P.restGap) * S;
  for (let i = 0; i < chunk.units; i++) {
    const x = cx - rowW / 2 + (i * (P.restW + P.restGap) + P.restW / 2) * S;
    const cy = y + (P.restH / 2) * S;
    glyphs.push({
      kind: 'barRest', role: 'bar', index: i, medal: rewards.units[focus.chunk * size + i] ?? null, lit: focus.units.includes(i), x, y: cy,
      box: { x: x - (P.restW / 2 + 0.1) * S, y: y - 0.2 * S, w: (P.restW + 0.2) * S, h: (P.restH + 0.4) * S },
    });
  }
  y += (P.restH + PRIZE.gap) * S;
  // one rest per chunk, two to a row
  rewards.chunks.forEach((c, i) => {
    const x = cx + (i % 2 === 0 ? -0.5 : 0.5) * P.cellW * S;
    const cy = y + (Math.floor(i / 2) + 0.5) * P.cellH * S;
    glyphs.push({
      kind: c.rest, role: 'chunk', index: i, medal: c.medal, lit: focus.chunks.includes(i), x, y: cy,
      box: { x: x - (P.cellW / 2 - 0.1) * S, y: cy - (P.cellH / 2 - 0.1) * S, w: (P.cellW - 0.2) * S, h: (P.cellH - 0.2) * S },
    });
  });
  return glyphs;
}
