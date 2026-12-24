/**
 * Where the names of a song's chords stand over the staff (ft_1_81 rule 19): each over the beat it begins on, in the row the
 * layout keeps for them (`StaffLayoutOptions.chordRoom`), as in a song book. A chord that goes on is not named again before
 * the next line, which always begins with the chord it is in. Pure.
 */
import { barIndexAtTick } from '../chart/time.ts';
import type { Chart } from '../chart/schema.ts';
import { tickX } from './beatLane.ts';
import type { StaffLayout } from './staffTypes.ts';

/** A chord and the tick of the drawn chart it begins on. */
export interface NamedChord {
  readonly tick: number;
  readonly name: string;
}

export interface PlacedChord extends NamedChord {
  readonly system: number;
  /** Left edge and middle of the name, in the layout's pixels. */
  readonly x: number;
  readonly y: number;
  /** How wide it may be, up to the next name or the line's end. */
  readonly room: number;
}

/** Half a note head, so a name begins where the head under it does, in staff spaces. */
const HEAD = 0.65;
/** Between two names, in staff spaces. */
const APART = 0.5;

/** The names over `chart` laid out as `layout`; `chords` in order, each sounding until the next. None where no row was kept. */
export function placeChords(layout: StaffLayout, chart: Chart, chords: readonly NamedChord[]): PlacedChord[] {
  const S = layout.staffSpace;
  const end = chart.bars.at(-1)!.endTick;
  return layout.systems.flatMap((line) => {
    const { chordLineY: y } = line;
    if (y === undefined) return [];
    const from = chart.bars[line.firstBar]!.startTick;
    const to = chart.bars[line.firstBar + line.barCount - 1]!.endTick;
    const begun = chords.filter((c, i) => c.tick < to && (chords[i + 1]?.tick ?? end) > from).map((c) => ({ ...c, tick: Math.max(from, c.tick) }));
    const named = begun.filter((c, i) => c.name !== begun[i - 1]?.name).map(({ tick, name }) => {
      const bar = layout.bars[barIndexAtTick(chart.bars, tick)]!;
      return { tick, name, system: line.index, x: tickX(layout, chart, bar, tick) - HEAD * S, y };
    });
    return named.map((c, i) => ({ ...c, room: (named[i + 1]?.x ?? line.right + APART * S) - c.x - APART * S }));
  });
}
