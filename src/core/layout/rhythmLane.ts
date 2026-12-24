/**
 * What stands under a bar of the rhythm trainer (ft_1_78 rules 6 and 7), in the staff layout's own pixels: the numbers of the
 * beats, and the lanes, the game's and the student's, each with an empty box where a sound should be and a filled one where a key
 * was down. A lane is the bar's time drawn to scale under the notes, so a box starts under its note. Pure: views only draw it.
 */
import { PPQ, type Chart } from '../chart';
import type { RhythmMark, RhythmPress } from '../rhythm';
import { barInner, type StaffLayout } from './staff';

export interface LaneBox {
  readonly x: number;
  readonly w: number;
}

/** A press: its box, how it was, and the arrow at its start that tells early (back) from late (on). */
export interface LanePress extends LaneBox {
  readonly mark: RhythmMark;
  readonly arrow: -1 | 0 | 1;
}

export interface CountSign {
  readonly x: number;
  /** The beat's number, `+` for its half, `·` for any finer place a note starts at. */
  readonly text: string;
}

/** A box ends this much of a staff space before the next begins, so two sounds in a row are two boxes. */
const GAP = 0.25;
/** A press as short as a touch still shows (staff spaces). */
const LEAST = 0.3;

/** The ticks of one measure of a rhythm's chart: they are all as long as the first. */
const measureOf = (chart: Chart): number => chart.bars[0]!.endTick;

/** Where `tick` of the bar stands: as the notes do, on past its end too. On a bar line it is the start of the next measure, or with `ends` the end of the one before. */
export function rhythmX(layout: StaffLayout, chart: Chart, tick: number, ends = false): number {
  const measure = measureOf(chart), at = ends ? Math.ceil(tick / measure) - 1 : Math.floor(tick / measure);
  const index = Math.max(0, Math.min(chart.bars.length - 1, at)), inner = barInner(layout.bars[index]!, layout.staffSpace);
  return inner.left + (tick / measure - index) * inner.width;
}

/** The empty boxes of the sounds asked. */
export const askedBoxes = (layout: StaffLayout, chart: Chart, asked: readonly { from: number; to: number }[]): LaneBox[] => asked.map(({ from, to }) => {
  const x = rhythmX(layout, chart, from);
  return { x, w: rhythmX(layout, chart, to, true) - x - GAP * layout.staffSpace };
});

/** The boxes of what was played, up to `now` for a key still down; none past the bar's end. */
export function pressBoxes(layout: StaffLayout, chart: Chart, presses: readonly RhythmPress[], now: number): LanePress[] {
  const S = layout.staffSpace, end = rhythmX(layout, chart, chart.bars.at(-1)!.endTick);
  return presses.map(({ from, to, mark }) => {
    const x = rhythmX(layout, chart, from), until = Math.min(end, rhythmX(layout, chart, to ?? Math.max(from, now), true));
    return { x, w: Math.max(LEAST * S, until - x), mark, arrow: mark === 'early' ? -1 : mark === 'late' ? 1 : 0 };
  });
}

/** What a key let go too soon left of its sound, from where it came up to the end of the box; null for a sound that was not. */
export function lackOf(box: LaneBox, press: LanePress): LaneBox | null {
  const from = press.x + press.w, w = box.x + box.w - from;
  return press.mark === 'short' && w > 0 ? { x: from, w } : null;
}

/** Every beat of a rhythm's chart, in ticks. */
const beatsOf = (chart: Chart): number[] => Array.from({ length: chart.bars.at(-1)!.endTick / PPQ }, (_, beat) => beat * PPQ);

/** The marks of the beats on a lane, and of the bar's end. */
export const beatMarks = (layout: StaffLayout, chart: Chart): number[] => [...beatsOf(chart), chart.bars.at(-1)!.endTick].map((tick) => rhythmX(layout, chart, tick));

/** The count to say aloud under the notes: every beat's number, from 1 in each measure, and between them only where a note or a rest starts. */
export function countSigns(layout: StaffLayout, chart: Chart): CountSign[] {
  const ticks = new Set(beatsOf(chart)), measure = measureOf(chart);
  chart.notes.forEach((n, i) => { if (!chart.notes[i - 1]?.tieNext) ticks.add(n.tick); });
  for (const r of chart.rests) ticks.add(r.tick);
  return [...ticks].sort((a, b) => a - b).map((tick) => {
    const text = tick % PPQ === 0 ? String((tick % measure) / PPQ + 1) : tick % PPQ === PPQ / 2 ? '+' : '·';
    return { x: rhythmX(layout, chart, tick), text };
  });
}
