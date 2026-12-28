import type { Chart, ChartNote } from './schema.ts';
import { noteLengthOf } from './time.ts';
import { tupletOf } from './tuplets.ts';

/**
 * Long appoggiaturas (core_09.AC97): a small note on the beat that takes its time from the note it leans on. The chart holds
 * both as they are played, so the cursor and the judge need no rule of their own; the staff writes the first small and the
 * second with the whole length of the two.
 */
export interface Leaning {
  /** The small notes, by chart index. */
  small: ReadonlySet<number>;
  /** The written length of each main note, by chart index: its own and its small note's. */
  written: ReadonlyMap<number, number>;
}

/** The long appoggiaturas a chart can be written with; a small note a quest left without its main note is an ordinary one. */
export function leaningOf(chart: Pick<Chart, 'notes' | 'tuplets'>): Leaning {
  const small = new Set<number>(), written = new Map<number, number>();
  chart.notes.forEach((n, i) => {
    if (!n.leaning) return;
    const mine = (o: ChartNote) => o.track === n.track && o.voice === n.voice;
    const alone = !chart.notes.some((o, k) => k !== i && mine(o) && o.tick === n.tick);
    const mains = chart.notes.flatMap((o, k) => (mine(o) && o.tick === n.tick + n.dur && o.bar === n.bar ? [k] : []));
    const main = mains[0] === undefined ? undefined : chart.notes[mains[0]]!;
    if (!alone || !main || main.leaning || n.tieNext || tupletOf(chart, n) || tupletOf(chart, main) || noteLengthOf(n.dur + main.dur) === undefined) return;
    small.add(i);
    for (const k of mains) written.set(k, n.dur + chart.notes[k]!.dur);
  });
  return { small, written };
}

/** The chart's own notes of `chart` as they are written: each small note taken out and its main note back at its place and length. */
export function foldLeaning(chart: Chart): { chart: Chart; leans: { track: string; voice: number; tick: number; note: ChartNote }[] } {
  const { small, written } = leaningOf(chart);
  if (small.size === 0) return { chart, leans: [] };
  const leans = [...small].map((i) => chart.notes[i]!).map((note) => ({ track: note.track, voice: note.voice, tick: note.tick, note }));
  const leanAt = (n: { track: string; voice: number }, tick: number) => leans.find((l) => l.track === n.track && l.voice === n.voice && l.tick + l.note.dur === tick);
  const back = <T extends { track: string; voice: number; tick: number }>(x: T): T => ({ ...x, tick: leanAt(x, x.tick)?.tick ?? x.tick });
  const notes = chart.notes.flatMap((n, i): ChartNote[] => {
    if (small.has(i)) return [];
    const whole = written.get(i);
    if (whole === undefined) return [n];
    const lean = leanAt(n, n.tick)!;
    const { dynamic, sudden } = lean.note;
    return [{ ...n, tick: lean.tick, dur: whole, ...(dynamic ? { dynamic } : {}), ...(sudden ? { sudden } : {}) }];
  });
  // the slur from a small note to its main note is part of the sign; one that goes on starts at the same place
  const slurs = (chart.slurs ?? []).filter((s) => leanAt(s, s.endTick)?.tick !== s.startTick).map((s) => ({ ...s, startTick: leanAt(s, s.startTick)?.tick ?? s.startTick, endTick: leanAt(s, s.endTick)?.tick ?? s.endTick }));
  return { chart: { ...chart, notes, slurs, ...(chart.ornaments ? { ornaments: chart.ornaments.map(back) } : {}), ...(chart.graces ? { graces: chart.graces.map(back) } : {}) }, leans };
}
