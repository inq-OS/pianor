import type { Clef } from './pitch.ts';
import type { Chart, ChartTrack } from './schema.ts';

/**
 * Clef changes inside a staff (core_09.AC90): from `tick` on the track's notes are written in `clef`, until its next change;
 * before the first one they are in the track's own clef. What sounds and what the judge awaits stay the same.
 */
export type ClefChange = NonNullable<Chart['clefChanges']>[number];

type Clefs = Pick<Chart, 'tracks' | 'clefChanges'>;

/** The clef each track is written in at a tick. */
export function clefsOf({ tracks, clefChanges }: Clefs): (track: string, tick: number) => Clef {
  const own = new Map<string, Clef>(tracks.map((t) => [t.id, t.clef]));
  const changes = new Map<string, ClefChange[]>();
  for (const c of clefChanges ?? []) changes.set(c.track, [...(changes.get(c.track) ?? []), c]);
  return (track, tick) => {
    let clef = own.get(track) ?? 'treble';
    for (const c of changes.get(track) ?? []) if (c.tick <= tick) clef = c.clef;
    return clef;
  };
}

/** Every track's clef over the stretch `from` to `to` (ticks), moved by `shift`: the one in force at its start, and its changes inside. */
export function clefsIn(chart: Clefs, from: number, to: number, shift: number): ClefChange[] {
  const at = clefsOf(chart);
  return [
    ...chart.tracks.map((t) => ({ track: t.id, tick: from + shift, clef: at(t.id, from) })),
    ...(chart.clefChanges ?? []).filter((c) => c.tick > from && c.tick < to).map((c) => ({ ...c, tick: c.tick + shift })),
  ];
}

/**
 * `tracks` written in these clefs: what stands at tick 0 is the track's own clef, a change to the clef already in force is
 * left out, and of two at one tick the later in the list holds.
 */
export function withClefs(tracks: readonly ChartTrack[], changes: readonly ClefChange[]): Pick<Chart, 'tracks' | 'clefChanges'> {
  const kept: ClefChange[] = [];
  const written = tracks.map((track) => {
    const byTick = new Map(changes.filter((c) => c.track === track.id).map((c) => [c.tick, c]));
    let now = byTick.get(0)?.clef ?? track.clef;
    const first = now;
    for (const change of [...byTick.values()].sort((a, b) => a.tick - b.tick)) {
      if (change.clef !== now) kept.push(change);
      now = change.clef;
    }
    return { ...track, clef: first };
  });
  // absent when there are none, as the chart format says
  return { tracks: written, ...(kept.length > 0 ? { clefChanges: kept.sort((a, b) => a.tick - b.tick) } : {}) };
}
