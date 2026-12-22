import { heardMs, nearerGapMs, tickToMs } from '../chart';
import type { Chart } from '../chart';
import { midiToSpelling } from '../chart/pitch';
import { PPQ } from '../chart/time';
import { DEFAULT_FOLLOW_RULES } from '../judge/timing';
import { median } from '../median';
import { payPoints } from './payRuler';
import { MIN_BEAT_TIMES, spreadOf } from '../trainer/evenness';
import { evennessFactor } from './trainerReward';

/**
 * What a play of written music pays the player (ft_0_10.AC9, d356): the difficulty of what was played, at the tempo the
 * student actually played it, times the pass's grade, times the steadiness of the beat. Not its notes: four bars of C in
 * quarters at an uneven beat pay about 1, two clean bars of eighth triplets in 3/4 at 90 bpm about 10. Pure.
 *
 * AX-3 provisional: `perPoint`, one XP per point of the pay ruler (`payRuler.ts`), with the evenness curve the scales use
 * (`evennessFactor`: full to a spread of 0.1, a quarter from 0.5). TODO(R2) in ft_0_10: tune after a playtest.
 */
export const PLAY_REWARD = { perPoint: 1 } as const;

/** A note played right: where it stands in the chart (ticks) and when its key went down (ms on the key clock). */
export interface PlayedOnset {
  tick: number;
  ms: number;
  /** The first note after the student came back from another page (`backFromAway`): the time before it was not playing. */
  resumed?: true;
}

/** What to add to an onset noted after a time away from the piece: the gap before it says nothing of the beat. */
export const backFromAway = { resumed: true } as const;

/** What a play measured: the difficulty points at the tempo played, the beat's spread (null when too few notes), the tempo's share of the written one. */
export interface PlayMeasure {
  points: number;
  spread: number | null;
  /** The tempo played over the written tempo, at most 1; 1 when too few notes said. */
  ratio: number;
  /** The gap rule's factor (`gapFactor`, ft_0_10.AC12): a bonus for a passage above the student's level; 1 when absent. */
  weight?: number;
}

/** One onset per moment of the chart (a chord's keys are one), the earliest press, in chart order. */
function moments(onsets: readonly PlayedOnset[]): PlayedOnset[] {
  const byTick = new Map<number, PlayedOnset>();
  for (const o of onsets) {
    const first = byTick.get(o.tick);
    // a chord finished after the time away starts again there
    if (first === undefined || o.resumed) byTick.set(o.tick, o);
    else if (o.ms < first.ms) byTick.set(o.tick, { ...first, ms: o.ms });
  }
  return [...byTick.values()].sort((a, b) => a.tick - b.tick);
}

/** A gap between two consecutive moments: the time it took, and its written time where the notes are heard (swung in a swing piece) and as written even. */
interface Gap {
  took: number;
  heard: number;
  even: number;
}

/** The gaps the student played, in chart order; the gap over a time away (`resumed`) is none. */
function gapsOf(chart: Chart, onsets: readonly PlayedOnset[]): Gap[] {
  const ms = moments(onsets);
  const gaps: Gap[] = [];
  for (let i = 1; i < ms.length; i++) {
    const [a, b] = [ms[i - 1]!, ms[i]!];
    const gap = {
      took: b.ms - a.ms,
      heard: heardMs(chart, b.tick) - heardMs(chart, a.tick),
      even: tickToMs(chart.tempoMap, b.tick, chart.ppq) - tickToMs(chart.tempoMap, a.tick, chart.ppq),
    };
    if (!b.resumed && gap.took > 0 && gap.heard > 0 && gap.even > 0) gaps.push(gap);
  }
  return gaps;
}

/**
 * How the student kept time: `pace`, the median over the gaps of written time over time taken, and `spread` (`spreadOf`) of the
 * time taken against the written time. A swing piece's eighths count at either place (core_09.AC80): the pace is read from the
 * reading, all swung or all even, that is the steadier one, then each gap from the place nearer to it at that pace.
 */
function timeKept(gaps: readonly Gap[]): { pace: number | null; spread: number | null } {
  if (gaps.length < MIN_BEAT_TIMES) return { pace: null, spread: null };
  const spreadBy = (written: (g: Gap) => number) => spreadOf(gaps.map((g) => g.took / written(g))) ?? 0;
  const paceBy = (written: (g: Gap) => number) => median(gaps.map((g) => written(g) / g.took)) ?? 1;
  const [heard, even] = [(g: Gap) => g.heard, (g: Gap) => g.even];
  const pace = paceBy(spreadBy(even) < spreadBy(heard) ? even : heard);
  const nearer = (g: Gap) => nearerGapMs(g.heard, g.even, g.took * pace);
  return { pace: paceBy(nearer), spread: spreadBy(nearer) };
}

/**
 * The tempo the student played over the written tempo; at most 1, since playing faster than written is not asked. Null with
 * too few moments.
 */
export function playedTempoRatio(chart: Chart, onsets: readonly PlayedOnset[]): number | null {
<<<<<<< HEAD
  const ratio = paceRatio(chart, onsets);
  return ratio === null ? null : Math.min(1, ratio);
}

/**
 * The pace of a pass with the following clock, as a percent of the written tempo (core_01.AC14): the pace its keys were played
 * at (a wait does not move a median), kept inside the clock's own band round the speed set, since the clock ran no further
 * off it. Null with too few moments to say.
 */
export function followedPercent(chart: Chart, onsets: readonly PlayedOnset[], setPercent: number, band = DEFAULT_FOLLOW_RULES.band): number | null {
  const ratio = paceRatio(chart, onsets);
  if (ratio === null) return null;
  return Math.round(Math.min(setPercent * (1 + band), Math.max(setPercent * (1 - band), ratio * 100)));
}

/** As `playedTempoRatio`, also above 1. */
function paceRatio(chart: Chart, onsets: readonly PlayedOnset[]): number | null {
  const ms = moments(onsets);
  const ratios: number[] = [];
  for (let i = 1; i < ms.length; i++) {
    const took = ms[i]!.ms - ms[i - 1]!.ms;
    // a swing piece's eighths count at either place (core_09.AC80)
    const even = tickToMs(chart.tempoMap, ms[i]!.tick, chart.ppq) - tickToMs(chart.tempoMap, ms[i - 1]!.tick, chart.ppq);
    const written = nearerGapMs(heardMs(chart, ms[i]!.tick) - heardMs(chart, ms[i - 1]!.tick), even, took);
    if (written > 0 && took > 0) ratios.push(written / took);
  }
  if (ratios.length < MIN_BEAT_TIMES) return null;
  return median(ratios);
=======
  const { pace } = timeKept(gapsOf(chart, onsets));
  return pace === null ? null : Math.min(1, pace);
>>>>>>> origin/main
}

/** The chart as if written at `ratio` of its tempo (every tempo of its map). */
function retimed(chart: Chart, ratio: number): Chart {
  return ratio === 1 ? chart : { ...chart, tempoMap: chart.tempoMap.map((t) => ({ ...t, bpm: t.bpm * ratio })) };
}

/** Measure a play: the difficulty points of the chart at the tempo played, the beat's spread, the tempo ratio. */
export function playMeasure(chart: Chart, onsets: readonly PlayedOnset[]): PlayMeasure {
  const ratio = playedTempoRatio(chart, onsets) ?? 1;
  const { spread } = timeKept(gapsOf(chart, onsets));
  return { points: payPoints(retimed(chart, ratio)), spread, ratio };
}

/** The XP a play earns before how new or due it is: its points by `perPoint`, by its grade (0 to 1) and by its steadiness; 0 or more. */
export function playXp(measure: PlayMeasure, grade: number): number {
  const share = Math.min(1, Math.max(0, grade));
  return PLAY_REWARD.perPoint * Math.max(0, measure.points) * share * evennessFactor(measure.spread) * Math.max(0, measure.weight ?? 1);
}

/**
 * A lesson's item, one of Kiur's questions or a test item, read and played (ft_0_10.AC10): its notes in order, when each
 * right key went down (ms on the key clock, one a note), and the wrong keys on the way.
 */
export interface PlayedLine {
  notes: readonly number[];
  ms: readonly number[];
  misses: number;
}

/**
 * The tempo a line with no rhythm of its own is read at: one note a beat at 60 bpm. AX-3 provisional (TODO(R2) in ft_0_10:
 * tune after a playtest).
 */
export const READING_BPM = 60;

/** A line of notes with no rhythm as a chart: a quarter a note at `READING_BPM`, in 4/4 and C major, on one treble staff. */
export function readingLine(notes: readonly number[]): Chart {
  const bar = 4 * PPQ;
  const bars = Math.max(1, Math.ceil(notes.length / 4));
  return {
    schemaVersion: 2, id: 'reading-line', contentVersion: 1, title: 'Reading line', level: 1, ppq: PPQ,
    tempoMap: [{ tick: 0, bpm: READING_BPM }],
    meterMap: [{ tick: 0, num: 4, den: 4 }],
    keyMap: [{ tick: 0, fifths: 0, mode: 'major' }],
    tracks: [{ id: 'play', role: 'play', hand: null, clef: 'treble' }],
    notes: notes.map((midi, i) => ({ tick: i * PPQ, dur: PPQ, midi, spelling: midiToSpelling(midi), track: 'play', voice: 1, bar: Math.floor(i / 4) })),
    rests: [],
    bars: Array.from({ length: bars }, (_, i) => ({ index: i, startTick: i * bar, endTick: (i + 1) * bar })),
    phrases: [{ name: 'line', startBar: 0, endBar: bars - 1 }],
    range: { low: Math.min(...notes), high: Math.max(...notes) },
  };
}

/**
 * What a line read and played pays before how new or due it is (ft_0_10.AC10, d356): its difficulty as a reading line at
 * the pace played (never above `READING_BPM`), by the steadiness of that pace, halved for each wrong key (as the ear
 * trainer, d356); never by its notes. 0 or more; nothing to read pays nothing.
 */
export function lineXp(line: PlayedLine): number {
  if (line.notes.length === 0) return 0;
  const onsets = line.notes.map((_, i) => ({ tick: i * PPQ, ms: line.ms[i] ?? 0 }));
  return playXp(playMeasure(readingLine(line.notes), onsets), 0.5 ** Math.max(0, line.misses));
}

/**
 * How a lesson, Kiur's questions or the test pays a line finished: its item key and the line in, the whole XP moved on out.
 * The game's pay prices it by how new or due the item is and records it (`ProfileService.linePay`); `flatPay` is new each time.
 */
export type LinePay = (key: string, line: PlayedLine) => number;
export const flatPay: LinePay = (_key, line) => lineXp(line);
