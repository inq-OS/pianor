/**
 * A slip in time (core_19 rule 7): every key right, one note of the melody heard with another length. It is told from the page
 * alone, so what makes it fair is its size: far past what an unsteady hand or a late sound could do. Pure.
 */
import type { Chart, ChartNote } from '../chart';
import { hasNoPairs, meterAt, NOTE_TICKS, pulseTicks, tickToMs } from '../chart/time.ts';
import type { KnownPhrase } from './contract.ts';
import { lineOf, tracksOf } from './parts.ts';

/** `held`: a note stands too long and the beat stops; `traded`: a long and a short note change places; `dotted`: an even pair heard dotted, or the other way round. */
export type TimeSlipBy = 'held' | 'traded' | 'dotted';

/** AX-3 provisional: the least a held note stands too long, in milliseconds and against its own length, and the longest it then sounds: a note only doubled passes for a generous long one. */
const HELD_MS = 800;
const HELD_SHARE = 1.5;
const HELD_MOST_MS = 6000;
/** AX-3 provisional: the least a note comes early or late in the other two, in ticks and in milliseconds. */
const MOVED_TICKS = NOTE_TICKS.eighth;
const MOVED_MS = { traded: 500, dotted: 250 } as const;
/** AX-3 provisional: the shortest note of the bar, in milliseconds: a run faster than that is heard, but not played back in rhythm. */
const SHORTEST_MS = 200;
/** One note at least twice as long as the other, or their change of places is a matter of taste. */
const UNEVEN = 2;
/** Notes a bar needs, so its own notes tell how it was played: two gaps to hold against each other. */
const LEAST_NOTES = 3;

/** One slip in time: two notes of the tune that follow each other in a bar, and how long each sounds instead. */
export interface TimeSlip {
  readonly note: ChartNote;
  readonly next: ChartNote;
  readonly durs: readonly [number, number];
  /** Ticks by which all that follows comes late: the beat stands still so long. */
  readonly late: number;
}

/** Every slip of the kind `by` that the line of `hand` alone is open to in `phrase`, in the order of the tune. */
export function timeSlips(phrase: KnownPhrase, by: TimeSlipBy, hand: 'RH' | 'LH'): TimeSlip[] {
  const { chart } = phrase, tracks = tracksOf(chart, hand);
  // swung eighths are not heard as written already
  if (chart.swing) return [];
  const line = lineOf(phrase, tracks);
  const its = chart.notes.filter((n) => tracks.has(n.track));
  const signed = [...(chart.graces ?? []), ...(chart.ornaments ?? [])].filter((s) => tracks.has(s.track));
  // the longest the tune waits for its next key anywhere in the phrase
  const longest = Math.max(0, ...line.map(({ note }, i) => Math.max(note.dur, (line[i + 1]?.note.tick ?? 0) - note.tick)));
  return line.flatMap(({ note, single }, i) => {
    const after = line[i + 1];
    if (!after?.single || !single || after.note.bar !== note.bar || line.filter((l) => l.note.bar === note.bar).length < LEAST_NOTES) return [];
    const next = after.note, bar = chart.bars[note.bar]!, end = next.tick + next.dur;
    const plain = note.tick + note.dur === next.tick && end <= bar.endTick && !note.tieNext && !next.tieNext
      && its.every((n) => n === note || n === next || n.tick >= end || n.tick + n.dur <= note.tick)
      && !signed.some((s) => s.tick >= bar.startTick && s.tick < bar.endTick)
      && !its.some((n) => n.bar === note.bar && n.articulations?.includes('fermata'))
      && !(chart.tuplets ?? []).some((t) => tracks.has(t.track) && t.startTick < bar.endTick && t.endTick >= bar.startTick)
      && !chart.tempoMap.some((t) => t.tick > bar.startTick && t.tick < bar.endTick);
    if (!plain || its.some((n) => n.bar === note.bar && msOf(chart, n.tick, n.dur) < SHORTEST_MS)) return [];
    // a bar printed twice in a row leaves only counting to tell which was wrong; and on the first note there is no beat yet to be uneven against
    if (by !== 'held' && twin(phrase, its, note.bar)) return [];
    if (by === 'dotted' && i === 0) return [];
    const change = by === 'held' ? held(chart, note, next, longest) : { durs: by === 'traded' ? traded(note, next) : dotted(chart, note, next), late: 0 };
    if (!change.durs) return [];
    const moved = Math.abs(change.durs[0] - note.dur);
    if (by !== 'held' && (moved < MOVED_TICKS || msOf(chart, note.tick, moved) < MOVED_MS[by])) return [];
    return [{ note, next, durs: change.durs, late: change.late }];
  });
}

/** The whole beats a note stands too long: half as much again as its own length at least, and a beat more than the tune waits anywhere else, so its stop is the only one. */
function held(chart: Chart, note: ChartNote, next: ChartNote, longest: number): { durs: readonly [number, number] | null; late: number } {
  const pulse = pulseTicks(meterAt(chart.meterMap, note.tick));
  let late = pulse;
  while (late < HELD_SHARE * note.dur || note.dur + late < longest + pulse || msOf(chart, note.tick, late) < HELD_MS) late += pulse;
  return { durs: msOf(chart, note.tick, note.dur + late) <= HELD_MOST_MS ? [note.dur + late, next.dur] : null, late };
}

const traded = (note: ChartNote, next: ChartNote): readonly [number, number] | null =>
  Math.max(note.dur, next.dur) >= UNEVEN * Math.min(note.dur, next.dur) ? [next.dur, note.dur] : null;

/** An even pair on a strong place of the bar as three and one, three and one as an even pair; none in a beat of three. */
function dotted(chart: Chart, note: ChartNote, next: ChartNote): readonly [number, number] | null {
  if (hasNoPairs(meterAt(chart.meterMap, note.tick))) return null;
  const sum = note.dur + next.dur, quarter = sum / 4;
  if (note.dur === 3 * next.dur) return [2 * quarter, 2 * quarter];
  return note.dur === next.dur && (note.tick - chart.bars[note.bar]!.startTick) % sum === 0 ? [3 * quarter, quarter] : null;
}

/** Whether the bar before or after in the phrase has the same keys at the same places. */
function twin({ chart, bars }: KnownPhrase, its: readonly ChartNote[], bar: number): boolean {
  const figure = (b: number) => its.filter((n) => n.bar === b).map((n) => `${n.tick - chart.bars[b]!.startTick}/${n.dur}/${n.midi}`).join(' ');
  return [bar - 1, bar + 1].some((b) => b >= bars.from && b <= bars.to && figure(b) === figure(bar));
}

const msOf = (chart: Chart, from: number, ticks: number): number => tickToMs(chart.tempoMap, from + ticks, chart.ppq) - tickToMs(chart.tempoMap, from, chart.ppq);

/** `chart` as it is heard with the slip; its notes stay in their places in the list, so each still lights its own. */
export function timeSlipped(chart: Chart, { note, next, durs, late }: TimeSlip): Chart {
  const from = next.tick, shift = note.tick + durs[0] - next.tick - late;
  const on = (tick: number) => (tick >= from ? tick + late : tick);
  const later = <T extends { tick: number }>(list: readonly T[]) => list.map((s) => ({ ...s, tick: on(s.tick) }));
  const isNote = (n: ChartNote, o: ChartNote) => n.track === o.track && n.tick === o.tick && n.midi === o.midi;
  const moves = (track: string, tick: number) => track === next.track && tick === next.tick;
  const at = (track: string, tick: number) => on(tick) + (moves(track, tick) ? shift : 0);
  return {
    ...chart,
    notes: chart.notes.map((n) => (isNote(n, note) ? { ...n, dur: durs[0] } : { ...n, tick: at(n.track, n.tick), ...(isNote(n, next) ? { dur: durs[1] } : {}) })),
    rests: later(chart.rests), tempoMap: later(chart.tempoMap), meterMap: later(chart.meterMap), keyMap: later(chart.keyMap),
    bars: chart.bars.map((b) => ({ ...b, startTick: on(b.startTick), endTick: on(b.endTick) })),
    ...(chart.slurs ? { slurs: chart.slurs.map((s) => ({ ...s, startTick: at(s.track, s.startTick), endTick: at(s.track, s.endTick) })) } : {}),
    ...(chart.graces ? { graces: later(chart.graces) } : {}), ...(chart.ornaments ? { ornaments: later(chart.ornaments) } : {}),
    ...(chart.tuplets ? { tuplets: chart.tuplets.map((t) => ({ ...t, startTick: on(t.startTick), endTick: on(t.endTick) })) } : {}),
    ...(chart.clefChanges ? { clefChanges: later(chart.clefChanges) } : {}),
    ...(chart.directions ? { directions: chart.directions.map((d) => ({ ...d, startTick: on(d.startTick), endTick: on(d.endTick) })) } : {}),
  };
}
