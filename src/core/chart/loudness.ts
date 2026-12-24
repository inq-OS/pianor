import { isHairpin } from './directions.ts';
import { DYNAMIC_LOUDNESS, type Sudden } from './dynamics.ts';
import type { Chart, ChartNote } from './schema.ts';
import { PPQ } from './time.ts';

/**
 * How loud computer playback plays hairpins and sudden accents (core_09.AC87), as shares of its velocity like
 * `DYNAMIC_LOUDNESS`; read at call time so the System config page can tune it. `AX-3 provisional:` both. `step`: how far a
 * hairpin goes when no mark says where it ends; `sudden`: how much louder an *sf* or *sfz* is than the music round it.
 */
export const LOUDNESS_RULES = { step: 0.2, sudden: 0.4 };

/** A mark this soon after a hairpin's end is where the hairpin goes. */
const REACH = 4 * PPQ;

const last = <T>(list: readonly T[], test: (item: T) => boolean): T | undefined => [...list].reverse().find(test);

/** What the marks leave in force after a note: its dynamic, or *p* after an *fp*. */
export const markLeft = (n: Pick<ChartNote, 'dynamic' | 'sudden'>): ChartNote['dynamic'] => n.dynamic ?? (n.sudden === 'fp' ? 'p' : undefined);

/** The level at each tick of one track, by its own marks and hairpins and, before its first one, by any track's. */
function levelOf(chart: Chart, track: string): (tick: number) => number {
  const marks = [
    ...(chart.dynamicsBefore ?? []).map((m) => ({ tick: -1, track: m.track, level: DYNAMIC_LOUDNESS[m.dynamic] })),
    ...chart.notes.flatMap((n) => { const mark = markLeft(n); return mark ? [{ tick: n.tick, track: n.track, level: DYNAMIC_LOUDNESS[mark] }] : []; }),
  ].sort((a, b) => a.tick - b.tick);
  const pins = (chart.directions ?? []).filter((d) => isHairpin(d.kind)).sort((a, b) => a.startTick - b.startTick);
  const own = Math.min(...marks.filter((m) => m.track === track).map((m) => m.tick), ...pins.filter((p) => p.track === track).map((p) => p.startTick));
  const heardMarks = marks.filter((m) => m.track === track || m.tick < own);
  // the level each hairpin starts from and ends at, in order, as one may start where another ends
  const ramps: { from: number; to: number; low: number; high: number }[] = [];
  const steady = (tick: number): number => {
    const mark = last(heardMarks, (m) => m.tick <= tick), ramp = last(ramps, (r) => r.to <= tick);
    return ramp && ramp.to > (mark?.tick ?? -1) ? ramp.high : mark?.level ?? 1;
  };
  for (const pin of pins.filter((p) => p.track === track || p.startTick < own)) {
    const low = steady(pin.startTick), up = pin.kind === 'crescendo' ? 1 : -1;
    const near = (m: { tick: number }) => m.tick >= pin.endTick && m.tick <= pin.endTick + REACH;
    const goal = marks.find((m) => m.track === pin.track && near(m)) ?? heardMarks.find(near);
    const high = goal && (goal.level - low) * up > 0 ? goal.level : Math.max(DYNAMIC_LOUDNESS.pp, Math.min(DYNAMIC_LOUDNESS.ff, low + up * LOUDNESS_RULES.step));
    ramps.push({ from: pin.startTick, to: pin.endTick, low, high });
  }
  return (tick) => {
    const ramp = last(ramps, (r) => r.from <= tick && tick < r.to);
    return ramp ? ramp.low + ((ramp.high - ramp.low) * (tick - ramp.from)) / (ramp.to - ramp.from) : steady(tick);
  };
}

/**
 * How loud each note sounds as a share of playback's velocity: a dynamic mark holds to the next one, a hairpin goes there step
 * by step, and an *sf*, *sfz* or *fp* strikes its own chord hard. A hand follows the other hand's marks until its own first one.
 */
export function writtenLoudness(chart: Chart): (note: ChartNote) => number {
  const levels = new Map(chart.tracks.map((t) => [t.id, levelOf(chart, t.id)]));
  // a sudden accent is written on one key of its chord and struck with every one
  const chord = (n: ChartNote): string => `${n.track} ${String(n.voice)} ${n.tick}`;
  const stress = new Map(chart.notes.flatMap((n): [string, Sudden][] => (n.sudden ? [[chord(n), n.sudden]] : [])));
  return (note) => {
    const sudden = stress.get(chord(note));
    if (sudden === 'fp') return DYNAMIC_LOUDNESS.f;
    return (levels.get(note.track)?.(note.tick) ?? 1) + (sudden ? LOUDNESS_RULES.sudden : 0);
  };
}
