import type { TempoRewards } from '../autotrain/prizes';
import type { Medal } from '../learn/progress';
import { PRIZE } from './learnPrizes';

/**
 * Where the Tempo layer's prizes stand on the staff's sheet (ft_1_35 rule 13): the same narrow column at the top right as
 * Notes' and Pulse's prizes (`PRIZE.room`); in its top cell the piece's metronome mark (♩ = N), as a score writes it: a
 * quarter note, an equals sign and the number in the staff's pixel digits; under it one small tick per written bar, four to a
 * row (eight for a long piece), each filled up to the share of the target it holds. Pure: the view only draws it. Sizes in
 * staff spaces. `AX-3 provisional:` the sizes; TODO(painter, R2) in ft_1_35: plain shapes until painted.
 */
export const TEMPO_PRIZE = {
  /** A digit's height, the note head's radii and its stem, the equals sign's width and the gap between the mark's parts. */
  digit: 1.2,
  headRx: 0.5,
  headRy: 0.38,
  stem: 2.2,
  equalsW: 0.6,
  partGap: 0.25,
  /** The room the mark's box leaves round it. */
  pad: 0.3,
  /** Ticks to a row, and for a piece of more than `longFrom` bars. */
  perRow: 4,
  perRowLong: 8,
  longFrom: 25,
  /** A tick's size and the gaps between ticks, in a row of four and of eight. */
  tick: { w: 0.7, h: 1.6, gap: 0.45 },
  tickLong: { w: 0.4, h: 1.2, gap: 0.17 },
  rowGap: 0.5,
} as const;

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The metronome mark in the column: its note (head centre, stem from the head's right up to `stemTop`), its equals sign, its number. */
export interface TempoMarkGlyph {
  bpm: number;
  /** Its medal once won; `won` with none: a target below bronze, the mark in plain ink. */
  medal: Medal | null;
  won: boolean;
  /** The final pass is for it (a soft box behind it). */
  lit: boolean;
  note: { x: number; y: number; rx: number; ry: number; stemTop: number };
  /** The sign's left edge, its middle height and width. */
  equals: { x: number; y: number; w: number };
  /** The number's left edge, middle height and digit height. */
  digits: { x: number; y: number; height: number };
  box: Box;
}

/** A written bar's tick: the share of the target it holds (it is filled that far up), in the medal of that share. */
export interface TempoTickGlyph {
  bar: number;
  share: number;
  medal: Medal | null;
  lit: boolean;
  /** The tick's centre and size. */
  x: number;
  y: number;
  w: number;
  h: number;
  box: Box;
}

export interface TempoPrizeColumn {
  mark: TempoMarkGlyph;
  ticks: TempoTickGlyph[];
}

/** What the run on the staff is for: the mark (the final pass), the written bars of a pass, fix or walk. */
export interface TempoFocus {
  mark: boolean;
  bars: readonly number[];
}

/** The column whose right edge is at `right` (layout pixels), from the top of the sheet (y 0) down, for a staff of `staffSpace`. */
export function tempoPrizeColumn(staffSpace: number, right: number, rewards: TempoRewards, focus: TempoFocus): TempoPrizeColumn {
  const S = staffSpace;
  const P = TEMPO_PRIZE;
  const cx = right - (PRIZE.room * S) / 2;
  // the mark on one line, made smaller only when a long number would leave the room
  const figures = String(rewards.mark.bpm).length;
  const widthAt = (k: number) => 2 * P.headRx + 2 * P.partGap + P.equalsW + ((figures * 4 - 1) * P.digit * k) / 5;
  const k = Math.min(1, (PRIZE.room - 2 * P.pad - 2 * P.headRx - 2 * P.partGap - P.equalsW) / (widthAt(1) - 2 * P.headRx - 2 * P.partGap - P.equalsW));
  const width = widthAt(k) * S;
  const height = P.digit * k * S;
  const top = PRIZE.top * S;
  const headY = top + P.stem * S;
  const foot = headY + P.headRy * S;
  const left = cx - width / 2;
  const noteX = left + P.headRx * S;
  const equalsX = left + (2 * P.headRx + P.partGap) * S;
  const digitsX = equalsX + (P.equalsW + P.partGap) * S;
  const middle = foot - height / 2;
  const mark: TempoMarkGlyph = {
    bpm: rewards.mark.bpm, medal: rewards.mark.medal, won: rewards.mark.won, lit: focus.mark,
    note: { x: noteX, y: headY, rx: P.headRx * S, ry: P.headRy * S, stemTop: top },
    equals: { x: equalsX, y: middle, w: P.equalsW * S },
    digits: { x: digitsX, y: middle, height },
    box: { x: left - P.pad * S, y: top - P.pad * S, w: width + 2 * P.pad * S, h: foot - top + 2 * P.pad * S },
  };
  // the ticks, a row at a time, each row centred in the column
  const long = rewards.bars.length >= P.longFrom;
  const perRow = long ? P.perRowLong : P.perRow;
  const t = long ? P.tickLong : P.tick;
  const rowTop = foot + (P.pad + PRIZE.gap) * S;
  const ticks = rewards.bars.map((b, bar): TempoTickGlyph => {
    const row = Math.floor(bar / perRow);
    const inRow = Math.min(perRow, rewards.bars.length - row * perRow);
    const rowW = (inRow * t.w + (inRow - 1) * t.gap) * S;
    const x = cx - rowW / 2 + ((bar % perRow) * (t.w + t.gap) + t.w / 2) * S;
    const y = rowTop + (row * (t.h + P.rowGap) + t.h / 2) * S;
    const w = t.w * S, h = t.h * S;
    const edge = Math.min(0.15, t.gap / 2) * S;
    return { bar, share: b.share, medal: b.medal, lit: focus.bars.includes(bar), x, y, w, h, box: { x: x - w / 2 - edge, y: y - h / 2 - edge, w: w + 2 * edge, h: h + 2 * edge } };
  });
  return { mark, ticks };
}
