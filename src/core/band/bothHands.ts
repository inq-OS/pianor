/**
 * The tune and the chords played by one student (ft_1_83 rule 7, step 5): the parts were written for two players, so where a chord's
 * note is not under the tune sounding over it, the left hand leaves it out. The right hand has that key, or needs the room. Pure.
 */
import { meterAt, pulseTicks, type Chart, type ChartNote } from '../chart/index.ts';
import { sounding, untied } from './fit.ts';

/** The notes of `chart` one hand plays. */
export function handOf(chart: Chart, hand: 'RH' | 'LH'): ChartNote[] {
  const own = new Set(chart.tracks.filter((t) => t.hand === hand).map((t) => t.id));
  return chart.notes.filter((n) => own.has(n.track));
}

/**
 * `chart` with a left hand that stays under the right one and out of its way: no key the tune has, just let go or is about to strike.
 * A chord with no note left is played an octave lower, and so are its keys in the rest of the bar, so a figure stays one.
 */
export function handsApart(chart: Chart): Chart {
  const tune = sounding({ ...chart, notes: handOf(chart, 'RH') }), hand = new Set(handOf(chart, 'LH')), soon = pulseTicks(meterAt(chart.meterMap, 0)) / 2;
  const free = (n: ChartNote): boolean => !tune.some((over) => (over.from < n.tick + n.dur && over.to > n.tick && over.midi <= n.midi)
    || (over.midi === n.midi && over.to >= n.tick && over.from <= n.tick + soon));
  const stays = new Set([...hand].filter(free).map((n) => n.tick)), place = (n: ChartNote) => `${n.bar}:${n.midi}`;
  const low = new Set([...hand].filter((n) => !stays.has(n.tick)).map(place)), lone = (n: ChartNote) => ![...hand].some((o) => o !== n && o.tick === n.tick);
  const notes = chart.notes.flatMap((n): ChartNote[] => {
    if (!hand.has(n)) return [n];
    if (!stays.has(n.tick) || (low.has(place(n)) && lone(n))) return [{ ...n, midi: n.midi - 12, spelling: { ...n.spelling, octave: n.spelling.octave - 1 } }];
    return free(n) ? [n] : [];
  });
  return { ...chart, notes: untied(notes), range: rangeOf(notes) };
}

export function rangeOf(notes: readonly ChartNote[]): Chart['range'] {
  const midis = notes.map((n) => n.midi);
  return { low: Math.min(...midis), high: Math.max(...midis) };
}
