/**
 * What stands under a rhythm of the trainer, a bar or more (ft_1_78 rules 6 and 7), in the staff layout's own pixels: the numbers of the
 * beats, and the lanes, the game's and the student's, each with an empty box where a sound should be and a filled one where a key
 * was down. A lane is the bar's time drawn to scale under the notes, so a box starts under its note. Pure: views only draw it.
 */
import { isCompound, pulseTicks, ticksPerBar, type Chart, type Meter } from '../chart';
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

/** The staff a rhythm stands on, with the chart that times its bars. */
export interface RhythmStaff {
  readonly layout: StaffLayout;
  readonly chart: Chart;
}

/** Where `tick` stands: as the notes do, on past the rhythm's end too. A bar line belongs to the bar after it, or as the `end` of a sound to the one before. */
export function rhythmX({ layout, chart }: RhythmStaff, tick: number, end = false): number {
  const size = ticksPerBar(chart.meterMap[0]!), at = tick / size;
  const index = Math.min(layout.bars.length - 1, Math.max(0, end ? Math.ceil(at) - 1 : Math.floor(at)));
  const inner = barInner(layout.bars[index]!, layout.staffSpace);
  return inner.left + (at - index) * inner.width;
}

/** A rhythm's last tick. */
const endOf = (chart: Chart): number => chart.bars.at(-1)!.endTick;

/** The empty boxes of the sounds asked. */
export const askedBoxes = (staff: RhythmStaff, asked: readonly { from: number; to: number }[]): LaneBox[] => asked.map(({ from, to }) => {
  const x = rhythmX(staff, from);
  return { x, w: rhythmX(staff, to, true) - x - GAP * staff.layout.staffSpace };
});

/** The boxes of what was played, up to `now` for a key still down; none past the rhythm's end. */
export function pressBoxes(staff: RhythmStaff, presses: readonly RhythmPress[], now: number): LanePress[] {
  const S = staff.layout.staffSpace, end = rhythmX(staff, endOf(staff.chart));
  return presses.map(({ from, to, mark }) => {
    const x = rhythmX(staff, from), until = Math.min(end, rhythmX(staff, to ?? Math.max(from, now), true));
    return { x, w: Math.max(LEAST * S, until - x), mark, arrow: mark === 'early' ? -1 : mark === 'late' ? 1 : 0 };
  });
}

/** What a key let go too soon left of its sound, from where it came up to the end of the box; null for a sound that was not. */
export function lackOf(box: LaneBox, press: LanePress): LaneBox | null {
  const from = press.x + press.w, w = box.x + box.w - from;
  return press.mark === 'short' && w > 0 ? { x: from, w } : null;
}

/** The marks of the beats on a lane, each bar's end among them. */
export function beatMarks(staff: RhythmStaff): number[] {
  const { bars, meterMap } = staff.chart, pulse = pulseTicks(meterMap[0]!);
  return bars.flatMap(({ startTick, endTick }) => [
    ...Array.from({ length: (endTick - startTick) / pulse }, (_, beat) => rhythmX(staff, startTick + beat * pulse)), rhythmX(staff, endTick, true),
  ]);
}

/** What the numbers count: the meter's beats, but in 6/8 its eighths, `1 2 3 4 5 6`, as a beginner says them. */
const counted = (meter: Meter): number => (isCompound(meter) ? pulseTicks(meter) / 3 : pulseTicks(meter));

/** The number said at the meter's beat `beat` of a bar, from 0: 1 and 4 in 6/8. */
export const beatNumber = (meter: Meter, beat: number): number => (beat * pulseTicks(meter)) / counted(meter) + 1;

/** The count to say aloud under the notes: each bar's numbers, and between them only where a note or a rest starts. */
export function countSigns(staff: RhythmStaff): CountSign[] {
  const { chart } = staff, meter = chart.meterMap[0]!, size = ticksPerBar(meter), unit = counted(meter);
  const ticks = new Set(Array.from({ length: endOf(chart) / unit }, (_, i) => i * unit));
  chart.notes.forEach((n, i) => { if (!chart.notes[i - 1]?.tieNext) ticks.add(n.tick); });
  for (const r of chart.rests) ticks.add(r.tick);
  return [...ticks].sort((a, b) => a - b).map((tick) => {
    const text = tick % unit === 0 ? String((tick % size) / unit + 1) : tick % unit === unit / 2 ? '+' : '·';
    return { x: rhythmX(staff, tick), text };
  });
}
