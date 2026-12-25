import { isPedal, pedalSpans } from '../chart/pedal.ts';
import type { Chart } from '../chart/schema.ts';
import type { BarLayout, BeamGlyph, HairpinGlyph, NoteGlyph, PedalGlyph, SlurGlyph, SystemLayout, WordGlyph } from './staffTypes.ts';
import { columnOfTick, LETTER } from './words.ts';

/** Staff spaces a line keeps under its bottom staff for the pedal's line, and how high the line's hooks stand. */
export const PEDAL_ROOM = 1.8;
export const PEDAL_HOOK = 0.8;
/** The word at the start of a pedal stretch, and the clear space from it to its line, in staff spaces. */
const PED = 'Ped.';
const BESIDE = 0.4;
/** The clear space under what stands under the staff, and how much wider than its word a stretch must be to carry it. */
const UNDER = 1.1;
const SHORTEST = 1.5;

/** Whether a chart's staff keeps a row for the pedal. */
export const hasPedal = (chart: Pick<Chart, 'directions'>): boolean => pedalSpans(chart).length > 0;

/** Where `tick` is on its line: the column of its note, but the bar's start for a note that fills the bar, which stands in the middle of it. */
function pedalX(chart: Chart, layout: Parameters<typeof columnOfTick>[1], tick: number): number {
  const { struck, x } = columnOfTick(chart, layout, tick)!, span = chart.bars.find((b) => tick < b.endTick)!;
  const centred = tick === span.startTick && struck.length > 0 && struck.every((n) => chart.notes[n.index]!.dur === span.endTick - span.startTick);
  return centred ? layout.bars.find((b) => b.index === span.index)!.x + 1.2 * layout.staffSpace : x;
}

/** The lowest y of what stands under the bottom staff `staff` of a line: its notes, names, marks, slurs, hairpins and words. */
export function lowestUnder(
  system: SystemLayout, ink: { notes: readonly NoteGlyph[]; beams: readonly BeamGlyph[]; slurs: readonly SlurGlyph[]; hairpins: readonly HairpinGlyph[]; words: readonly WordGlyph[]; staffSpace: number },
): number {
  const S = ink.staffSpace, staff = system.staves.length - 1, here = <T extends { system: number; staff: number }>(all: readonly T[]) => all.filter((x) => x.system === system.index && x.staff === staff);
  return Math.max(
    system.bottomLineY,
    ...here(ink.notes).flatMap((n) => [n.y + n.headRy, n.stem?.y1 ?? n.y, n.stem?.y2 ?? n.y, ...(n.label === '' ? [] : [n.labelY + (n.labelLines - 0.5) * S]), ...(n.dynamic ? [n.dynamic.y + 0.7 * S] : [])]),
    ...here(ink.beams).map((b) => b.y),
    ...here(ink.slurs).map((s) => (s.y1 + s.y2) / 4 + s.controlY / 2),
    ...here(ink.hairpins).map((p) => p.y + Math.max(p.open1, p.open2) / 2),
    ...here(ink.words).map((w) => w.y + 0.6 * S),
  );
}

/**
 * The pedal's line under the bottom staff (core_09.AC100), a part for each line of the page it crosses: "Ped." where it goes
 * down, or a hook where the word has no room, a hook up where it comes up, and a notch where it is changed (up and down at
 * once). Every part of one line of the page stands level, clear of `foot`, what stands lowest there.
 */
export function layoutPedals(
  chart: Chart, layout: { notes: readonly NoteGlyph[]; systems: readonly SystemLayout[]; bars: readonly BarLayout[]; staffSpace: number }, foot: (system: SystemLayout) => number,
): { lines: { pedals?: PedalGlyph[] }; words: WordGlyph[] } {
  const S = layout.staffSpace, spans = pedalSpans(chart), pedals: PedalGlyph[] = [], words: WordGlyph[] = [];
  spans.forEach(({ from, to }, i) => {
    for (const system of layout.systems) {
      const bars = layout.bars.filter((b) => b.system === system.index).map((b) => chart.bars[b.index]!);
      const start = bars[0]?.startTick, end = bars.at(-1)?.endTick;
      if (start === undefined || end === undefined || to <= start || from >= end) continue;
      const begins = from >= start, stops = to <= end;
      const x1 = begins ? pedalX(chart, layout, from) - 0.6 * S : pedalX(chart, layout, start) - S;
      const x2 = to < end ? pedalX(chart, layout, to) - 0.6 * S : system.right - 0.3 * S;
      const y = foot(system) + UNDER * S, width = PED.length * LETTER * S, changed = begins && spans[i - 1]?.to === from;
      const worded = begins && !changed && x2 - x1 > width + (BESIDE + SHORTEST) * S;
      if (worded) words.push({ index: chart.directions!.findIndex((d) => isPedal(d) && d.startTick === from), system: system.index, staff: system.staves.length - 1, text: PED, x: x1, y, width, strong: false });
      pedals.push({
        system: system.index, x1: worded ? x1 + width + BESIDE * S : x1, x2: Math.max(x2, x1 + S), y,
        start: !begins || worded ? 'none' : changed ? 'change' : 'hook',
        end: !stops ? 'none' : spans[i + 1]?.from === to && to < end ? 'change' : 'hook',
      });
    }
  });
  return { lines: pedals.length > 0 ? { pedals } : {}, words };
}
