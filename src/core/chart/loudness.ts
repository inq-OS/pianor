import type { Sudden } from './dynamics.ts';
import { isHairpin } from './directions.ts';
import type { Chart, ChartNote } from './schema.ts';
import { PPQ } from './time.ts';

/**
 * How loud computer playback plays what the piece writes (core_09.AC86), read at call time so the System config page can tune
 * it: MIDI velocity added to the velocity of playback, which stands for *mf* and for a piece that writes nothing.
 * `AX-3 provisional:` all of them. `step`: how far a hairpin goes when no mark says where it ends; `sudden`: how much louder a
 * *sf* or *sfz* is than the music round it.
 */
export const LOUDNESS = { pp: -40, p: -26, mp: -12, mf: 0, f: 16, ff: 30, step: 14, sudden: 30 };

/** A mark this soon after a hairpin's end is where the hairpin goes. */
const REACH = 4 * PPQ;

const last = <T>(list: readonly T[], test: (item: T) => boolean): T | undefined => [...list].reverse().find(test);

/** The velocity each note of a track gets on top of playback's own, by the marks of `track` (`p`, a hairpin, *sfz*). */
function loudnessOf(chart: Chart, track: string): (note: Pick<ChartNote, 'tick' | 'sudden'>) => number {
  const marks: { tick: number; level: number }[] = [];
  for (const n of chart.notes) {
    if (n.track !== track) continue;
    if (n.dynamic) marks.push({ tick: n.tick, level: LOUDNESS[n.dynamic] });
    // fp: its note is loud, and what follows soft
    else if (n.sudden === 'fp') marks.push({ tick: n.tick, level: LOUDNESS.p });
  }
  marks.sort((a, b) => a.tick - b.tick);
  const pins = (chart.directions ?? []).filter((d) => d.track === track && isHairpin(d.kind)).sort((a, b) => a.startTick - b.startTick);
  // the level each hairpin starts from and ends at, in order, as one may start where another ends
  const ramps: { from: number; to: number; low: number; high: number }[] = [];
  const steady = (tick: number): number => {
    const mark = last(marks, (m) => m.tick <= tick);
    const ramp = last(ramps, (r) => r.to <= tick);
    return ramp && ramp.to > (mark?.tick ?? -1) ? ramp.high : mark?.level ?? 0;
  };
  for (const pin of pins) {
    const low = steady(pin.startTick), up = pin.kind === 'crescendo' ? 1 : -1;
    const goal = marks.find((m) => m.tick >= pin.endTick && m.tick <= pin.endTick + REACH);
    const high = goal && (goal.level - low) * up > 0 ? goal.level : Math.max(LOUDNESS.pp, Math.min(LOUDNESS.ff, low + up * LOUDNESS.step));
    ramps.push({ from: pin.startTick, to: pin.endTick, low, high });
  }
  return ({ tick, sudden }) => {
    if (sudden === 'fp') return LOUDNESS.f;
    const ramp = last(ramps, (r) => r.from <= tick && tick < r.to);
    const level = ramp ? ramp.low + ((ramp.high - ramp.low) * (tick - ramp.from)) / (ramp.to - ramp.from) : steady(tick);
    return Math.round(level) + (sudden ? LOUDNESS.sudden : 0);
  };
}

/**
 * The velocity each note gets on top of playback's own. On a piano score the marks stand between the hands and hold for both,
 * so a track that writes none of its own follows the first track that does.
 */
export function writtenLoudness(chart: Chart): (note: ChartNote) => number {
  const writes = new Set([...chart.notes.filter((n) => n.dynamic ?? n.sudden).map((n) => n.track), ...(chart.directions ?? []).filter((d) => isHairpin(d.kind)).map((d) => d.track)]);
  const first = chart.tracks.find((t) => writes.has(t.id))?.id;
  if (first === undefined) return () => 0;
  const by = new Map(chart.tracks.map((t) => [t.id, loudnessOf(chart, writes.has(t.id) ? t.id : first)]));
  // an sf, sfz or fp is written on one key of its chord and struck with every one
  const chord = (n: ChartNote): string => `${n.track} ${String(n.voice)} ${n.tick}`;
  const stress = new Map(chart.notes.flatMap((n): [string, Sudden][] => (n.sudden ? [[chord(n), n.sudden]] : [])));
  return (note) => {
    const sudden = stress.get(chord(note));
    // a hand that follows the other takes its level, not a stress written on one of its notes
    return by.get(note.track)?.({ tick: note.tick, ...(sudden ? { sudden } : {}) }) ?? 0;
  };
}
