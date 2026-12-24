/**
 * The page of the student's band (ft_1_83, slice 2): the four jobs of a tune as four lines, the highest on top as on a score, each
 * with who does it at its left and its notes beside it. Pure, in layout cells of the main area.
 */
import type { Chart } from '../chart/schema.ts';
import { JOBS, type Job } from '../band/tune.ts';
import type { Rect } from './rect.ts';

const CARD = { x: 6, foot: 4 } as const;
const PAD = 8;
const GAP = 4;
/** The row of those who rest, under the lines. */
const REST = { h: 14, w: 84, gap: 4 } as const;
/** The button that says who does the job. */
const WHO = { w: 122, most: 26 } as const;
/** One round of a line: pressed, the musician plays in it or rests. */
const ROUND = { w: 18, gap: 2 } as const;
/** Room between a line's notes and its edge. */
const ROLL_PAD = 4;
/** Fewest keys a line shows, so a part of three notes does not leap over its whole height. */
const FEWEST_KEYS = 12;

export interface BandLine {
  readonly job: Job;
  readonly who: Rect;
  readonly roll: Rect;
  /** The rounds of the tune, from left to right, at the end of the line. */
  readonly rounds: readonly Rect[];
}

export interface BandPageLayout {
  readonly card: Rect;
  readonly lines: readonly BandLine[];
  /** The musicians without a job, side by side. */
  readonly resting: readonly Rect[];
}

/** `top` is the first free row under the door and the gear; `resting` how many musicians have no job, `rounds` how many rounds each line shows. */
export function bandPageLayout(area: { readonly width: number; readonly rows: number; readonly top: number }, resting: number, rounds = 0): BandPageLayout {
  const card = { x: CARD.x, y: area.top, w: area.width - 2 * CARD.x, h: area.rows - area.top - CARD.foot };
  const inner = { x: card.x + PAD, w: card.w - 2 * PAD }, foot = resting > 0 ? REST.h + GAP : 0;
  const step = (card.h - 2 * PAD - foot + GAP) / JOBS.length, h = Math.floor(step) - GAP;
  const cells = rounds > 0 ? rounds * (ROUND.w + ROUND.gap) + GAP - ROUND.gap : 0;
  const left = inner.x, roll = left + WHO.w + PAD, w = Math.min(REST.w, Math.floor((inner.w + REST.gap) / Math.max(1, resting)) - REST.gap);
  return {
    card,
    lines: JOBS.map((job, i) => {
      const y = Math.round(card.y + PAD + i * step), high = Math.min(WHO.most, h);
      return {
        job, who: { x: left, y: y + Math.floor((h - high) / 2), w: WHO.w, h: high }, roll: { x: roll, y, w: inner.x + inner.w - roll - cells, h },
        rounds: Array.from({ length: rounds }, (_, n) => ({ x: inner.x + inner.w - (rounds - n) * (ROUND.w + ROUND.gap) + ROUND.gap, y, w: ROUND.w, h })),
      };
    }),
    resting: Array.from({ length: resting }, (_, i) => ({ x: inner.x + i * (w + REST.gap), y: card.y + card.h - PAD - REST.h, w, h: REST.h })),
  };
}

/** The notes of a part as dashes on its line: along it by time, up and down by pitch, its own keys in the middle. */
export function rollDashes(chart: Chart, roll: Rect): Rect[] {
  const keys = chart.notes.map((n) => n.midi), least = Math.min(...keys), most = Math.max(...keys);
  const span = Math.max(FEWEST_KEYS, most - least + 1), low = (least + most + 1 - span) / 2, end = chart.bars.at(-1)!.endTick;
  const across = (roll.w - 2 * ROLL_PAD) / end, up = (roll.h - 2 * ROLL_PAD) / span, h = Math.min(3, up);
  return chart.notes.map((n) => ({
    x: roll.x + ROLL_PAD + n.tick * across, y: roll.y + roll.h - ROLL_PAD - (n.midi - low + 0.5) * up - h / 2,
    // a hair between two notes on one key
    w: Math.max(0.8, n.dur * across - 0.6), h,
  }));
}

/** Where on the lines the tick stands. */
export const rollX = (chart: Chart, tick: number, roll: Rect): number => roll.x + ROLL_PAD + (tick / chart.bars.at(-1)!.endTick) * (roll.w - 2 * ROLL_PAD);
