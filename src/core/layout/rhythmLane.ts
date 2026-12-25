/**
 * What stands under a bar of the rhythm trainer (ft_1_78 rules 6 and 7), in the staff layout's own pixels: the numbers of the
 * beats, and the lanes, the game's and the student's, each with an empty box where a sound should be and a filled one where a key
 * was down. A lane is the bar's time drawn to scale under the notes, so a box starts under its note. Pure: views only draw it.
 */
import { barIndexAtTick, isCompound, pickupTicks, PPQ, pulseTicks, ticksPerBar, type Chart } from '../chart';
import type { RhythmMark, RhythmPress, RhythmQuestion } from '../rhythm';
import { barInner, type StaffLayout, type StaffLayoutOptions } from './staff';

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
  /** The beat's number, `+` for its half, `·` for any finer place a note starts at, and in a compound meter for each eighth after the beat. */
  readonly text: string;
}

/** How a bar's staff is laid out: all its measures on one system, since the lanes run on under it; a tapped one on one line. */
export const rhythmStaff = ({ chart, step }: Pick<RhythmQuestion, 'chart' | 'step'>): Partial<StaffLayoutOptions> => ({ barsPerLine: chart.bars.length, ...(chart.swing ? { swingRoom: true } : {}), ...(step === 'play' ? { fullNotesAtStart: true } : { oneLine: true }) });

/** A box ends this much of a staff space before the next begins, so two sounds in a row are two boxes. */
const GAP = 0.25;
/** A press as short as a touch still shows (staff spaces). */
const LEAST = 0.3;

/** Where `tick` of the bar stands: as the notes do, on past its end too. On a bar line it is the start of the next measure, or with `ends` the end of the one before. */
export function rhythmX(layout: StaffLayout, chart: Chart, tick: number, ends = false): number {
  const { bars } = chart, at = barIndexAtTick(bars, ends ? tick - 1 : tick);
  const index = at >= 0 ? at : tick < bars[0]!.startTick ? 0 : bars.length - 1, { startTick, endTick } = bars[index]!;
  const inner = barInner(layout.bars[index]!, layout.staffSpace);
  return inner.left + ((tick - startTick) / (endTick - startTick)) * inner.width;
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
    // a press on time but a hair before the bar line starts with its note, not at the other side of the line's gap
    const next = mark === 'early' ? undefined : chart.bars.find((b) => b.startTick > from && b.startTick - from < PPQ / 4);
    const x = rhythmX(layout, chart, next?.startTick ?? from), until = Math.min(end, rhythmX(layout, chart, to ?? Math.max(from, now), true));
    return { x, w: Math.max(LEAST * S, until - x), mark, arrow: mark === 'early' ? -1 : mark === 'late' ? 1 : 0 };
  });
}

/** What a key let go too soon left of its sound, from where it came up to the end of the box; null for a sound that was not. */
export function lackOf(box: LaneBox, press: LanePress): LaneBox | null {
  const from = press.x + press.w, w = box.x + box.w - from;
  return press.mark === 'short' && w > 0 ? { x: from, w } : null;
}

/** The beats of a rhythm's chart, the pulses its click counts, each with its number in its measure: a pick-up has the last ones. */
function beatsOf(chart: Chart): { tick: number; number: number }[] {
  const meter = chart.meterMap[0]!, pulse = pulseTicks(meter), pickup = pickupTicks(chart.bars, chart.meterMap);
  return chart.bars.flatMap(({ index, startTick, endTick }) => {
    const lead = index === 0 && pickup > 0 ? ticksPerBar(meter) - pickup : 0, beats = [];
    for (let at = Math.ceil(lead / pulse); at * pulse < lead + endTick - startTick; at++) beats.push({ tick: startTick + at * pulse - lead, number: at + 1 });
    return beats;
  });
}

/** The marks of the beats on a lane, each measure's end among them. */
export const beatMarks = (layout: StaffLayout, chart: Chart): number[] => {
  const beats = beatsOf(chart);
  return chart.bars.flatMap(({ startTick, endTick }) => [...beats.filter(({ tick }) => tick >= startTick && tick < endTick).map(({ tick }) => rhythmX(layout, chart, tick)), rhythmX(layout, chart, endTick, true)]);
};

/** The count to say aloud under the notes: every beat's number, from 1 in each measure, and between them only where a note or a rest starts; in a compound meter the two eighths after each beat too. */
export function countSigns(layout: StaffLayout, chart: Chart): CountSign[] {
  const meter = chart.meterMap[0]!, pulse = pulseTicks(meter), compound = isCompound(meter), beats = beatsOf(chart), end = chart.bars.at(-1)!.endTick;
  const numbers = new Map(beats.map(({ tick, number }) => [tick, String(number)]));
  const ticks = new Set(numbers.keys());
  // a note tied on is no new one; with both hands each has its own line of notes
  for (const { id } of chart.tracks) chart.notes.filter((n) => n.track === id).forEach((n, i, own) => { if (!own[i - 1]?.tieNext) ticks.add(n.tick); });
  for (const r of chart.rests) ticks.add(r.tick);
  if (compound) for (let tick = beats[0]!.tick % (pulse / 3); tick < end; tick += pulse / 3) ticks.add(tick);
  const halves = new Set(compound ? [] : beats.flatMap(({ tick }) => [tick - pulse / 2, tick + pulse / 2]));
  return [...ticks].sort((a, b) => a - b).map((tick) => ({ x: rhythmX(layout, chart, tick), text: numbers.get(tick) ?? (halves.has(tick) ? '+' : '·') }));
}
