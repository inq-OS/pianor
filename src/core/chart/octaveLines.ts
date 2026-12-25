import type { Direction } from './directions.ts';
import type { Chart } from './schema.ts';

/**
 * Octave lines (core_09.AC103): from `startTick` to `endTick` the notes of a track are printed one or two octaves lower
 * (8va, 15ma) or higher (8vb, 15mb) than they sound, so a passage far from its staff is read without many ledger lines. The chart
 * keeps what sounds, which is what the judge awaits; only what is read from the staff goes through `asPrinted`.
 */
export const OCTAVE_LINES = ['8va', '8vb', '15ma', '15mb'] as const;
export type OctaveLine = (typeof OCTAVE_LINES)[number];
export type OctaveDirection = Direction & { kind: OctaveLine };

export const isOctaveLine = (d: Pick<Direction, 'kind'>): d is OctaveDirection => (OCTAVE_LINES as readonly string[]).includes(d.kind);

/** How many octaves the notes under each line sound over their printed place. */
export const OCTAVES_UP: Readonly<Record<OctaveLine, number>> = { '8va': 1, '8vb': -1, '15ma': 2, '15mb': -2 };

const NONE = () => 0;

/** The octaves the notes of a track sound over their printed place at a tick. */
export function octavesUpAt({ directions }: Pick<Chart, 'directions'>): (track: string, tick: number) => number {
  const lines = (directions ?? []).filter(isOctaveLine);
  if (lines.length === 0) return NONE;
  return (track, tick) => {
    const line = lines.find((d) => d.track === track && tick >= d.startTick && tick < d.endTick);
    return line ? OCTAVES_UP[line.kind] : 0;
  };
}

/** The chart with every note, grace note and ornament's neighbour spelled where it is printed; the same chart where it has no octave line. Its `midi` still says what sounds, and the lines are gone, so a second reading moves nothing twice. */
export function asPrinted(chart: Chart): Chart {
  const up = octavesUpAt(chart);
  if (up === NONE) return chart;
  const lower = <T extends { spelling: Chart['notes'][number]['spelling'] }>(x: T, by: number): T => (by === 0 ? x : { ...x, spelling: { ...x.spelling, octave: x.spelling.octave - by } });
  const { directions, ...rest } = chart, others = directions!.filter((d) => !isOctaveLine(d));
  return {
    ...rest,
    ...(others.length > 0 ? { directions: others } : {}),
    notes: chart.notes.map((n) => lower(n, up(n.track, n.tick))),
    ...(chart.graces ? { graces: chart.graces.map((g) => ({ ...g, pitch: lower(g.pitch, up(g.track, g.tick)) })) } : {}),
  };
}

/** `8va(` and `8va)` as ABC opens and closes a line: `!8va(!c'd'e'!8va)!`, the notes written as they sound. */
export function abcOctaveLine(name: string): { kind: OctaveLine; opens: boolean } | undefined {
  const kind = OCTAVE_LINES.find((k) => name === `${k}(` || name === `${k})`);
  return kind && { kind, opens: name.endsWith('(') };
}
