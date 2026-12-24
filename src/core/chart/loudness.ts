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

/**
 * The level at each tick of one track. Its own marks count, and until its first one any track's; its own hairpins count, and
 * until that first mark any track's, up to where an own one starts.
 */
function levelOf(chart: Chart, track: string): (tick: number) => number {
  const all = [
    ...(chart.dynamicsBefore ?? []).map((m) => ({ tick: -1, track: m.track, level: DYNAMIC_LOUDNESS[m.dynamic] })),
    ...chart.notes.flatMap((n) => { const mark = markLeft(n); return mark ? [{ tick: n.tick, track: n.track, level: DYNAMIC_LOUDNESS[mark] }] : []; }),
  ].sort((a, b) => a.tick - b.tick);
  const own = Math.min(...all.filter((m) => m.track === track).map((m) => m.tick));
  const marks = all.filter((m) => m.track === track || m.tick < own);
  const pins = (chart.directions ?? []).filter((d) => isHairpin(d.kind)).sort((a, b) => a.startTick - b.startTick);
  const ownPins = pins.filter((p) => p.track === track);
  const followed = pins.filter((p) => p.track !== track && p.startTick < own && !ownPins.some((o) => o.startTick <= p.startTick && p.startTick < o.endTick));
  // the level each hairpin starts from and goes to, in order, as one may start where another ends; `until`: where it stops being followed, at `left`
  const ramps: { from: number; to: number; until: number; low: number; high: number; left: number }[] = [];
  const steady = (tick: number): number => {
    const mark = last(marks, (m) => m.tick <= tick), ramp = last(ramps, (r) => r.until <= tick);
    return ramp && ramp.until > (mark?.tick ?? -1) ? ramp.left : mark?.level ?? 1;
  };
  for (const pin of [...ownPins, ...followed].sort((a, b) => a.startTick - b.startTick)) {
    const low = steady(pin.startTick), up = pin.kind === 'crescendo' ? 1 : -1;
    const reached = (m: { tick: number }) => m.tick > pin.startTick && m.tick <= pin.endTick + REACH;
    // the other hand's hairpin goes to that hand's mark, though this hand has left it by then
    const goal = (pin.track === track ? undefined : all.find((m) => m.track === pin.track && reached(m))) ?? marks.find(reached);
    const high = goal && (goal.level - low) * up > 0 ? goal.level : Math.max(DYNAMIC_LOUDNESS.pp, Math.min(DYNAMIC_LOUDNESS.ff, low + up * LOUDNESS_RULES.step));
    const to = Math.min(pin.endTick, goal?.tick ?? Infinity);
    const next = pin.track === track ? undefined : ownPins.find((o) => o.startTick > pin.startTick);
    const until = Math.min(to, own > pin.startTick ? own : Infinity, next?.startTick ?? Infinity);
    ramps.push({ from: pin.startTick, to, until, low, high, left: low + ((high - low) * (until - pin.startTick)) / (to - pin.startTick) });
  }
  return (tick) => {
    const ramp = last(ramps, (r) => r.from <= tick && tick < r.until);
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
