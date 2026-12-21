/**
 * How a phrase keeps a motif (core_21 rule 29): the numbers the outside review compared between the books' phrases and the
 * made pairs at the same demand, read on one hand's bars as `barShapes` names them. Pure: a chart in, counts out.
 */
import type { Chart } from '../chart/schema.ts';
import { barShapes } from './shape.ts';

/** One phrase's motif counts, on the bars of one hand that play. */
export interface MotifCounts {
  readonly bars: number;
  /** Notes struck (rests and tied-on notes not counted). */
  readonly notes: number;
  /** Neighbouring bars, and those with the same rhythm (the same cell). */
  readonly neighbours: number;
  readonly sameRhythm: number;
  /** Bars after the first with a figure, and those whose figure an earlier bar played (moved or not). */
  readonly shaped: number;
  readonly repeatedShape: number;
  /** Neighbouring bars that sound the same: the same cell and the same notes. */
  readonly playedTwice: number;
  /** Leaps of a fourth or wider (three letters or more) with a note after them, and those followed by a step or a third back. */
  readonly leaps: number;
  readonly leapsBack: number;
  /** Where the highest note first sounds, 0 the first note and 1 the last. */
  readonly peakAt: number;
}

/** The motif counts of a chart's hand (`RH` by default; the first hand that plays where it has none). */
export function motifOf(chart: Chart, hand = 'RH'): MotifCounts {
  const all = barShapes(chart);
  const mine = all.some((s) => s.hand === hand) ? all.filter((s) => s.hand === hand) : all.filter((s) => s.hand === all[0]?.hand);
  const play = new Set(chart.tracks.filter((t) => t.role === 'play' && (t.hand ?? t.id) === (mine[0]?.hand ?? hand)).map((t) => t.id));
  const notes = chart.notes.filter((n) => play.has(n.track) && n.voice === 1 && !isTiedOn(chart, n)).sort((a, b) => a.tick - b.tick || b.midi - a.midi);
  const melody = notes.filter((n, i) => i === 0 || n.tick !== notes[i - 1]!.tick);
  const pitchesOf = (bar: number) => melody.filter((n) => n.bar === bar - 1).map((n) => n.midi).join(',');
  let sameRhythm = 0;
  let playedTwice = 0;
  let shaped = 0;
  let repeatedShape = 0;
  const seen = new Set<string>();
  mine.forEach((s, i) => {
    const before = mine[i - 1];
    if (before && before.bar === s.bar - 1 && before.cell === s.cell) {
      sameRhythm++;
      if (pitchesOf(s.bar) === pitchesOf(before.bar)) playedTwice++;
    }
    if (i > 0 && s.figure) {
      shaped++;
      if (seen.has(s.figure)) repeatedShape++;
    }
    if (s.figure) seen.add(s.figure);
  });
  let leaps = 0;
  let leapsBack = 0;
  const letters = melody.map((n) => n.spelling.octave * 7 + 'CDEFGAB'.indexOf(n.spelling.step));
  for (let i = 1; i + 1 < letters.length; i++) {
    const move = letters[i]! - letters[i - 1]!;
    if (Math.abs(move) < 3) continue;
    leaps++;
    const next = letters[i + 1]! - letters[i]!;
    if (Math.sign(next) === -Math.sign(move) && Math.abs(next) <= 2) leapsBack++;
  }
  const top = Math.max(...melody.map((n) => n.midi));
  const peak = melody.findIndex((n) => n.midi === top);
  return {
    bars: mine.length,
    notes: melody.length,
    neighbours: mine.filter((s, i) => i > 0 && mine[i - 1]!.bar === s.bar - 1).length,
    sameRhythm,
    shaped,
    repeatedShape,
    playedTwice,
    leaps,
    leapsBack,
    peakAt: melody.length > 1 ? peak / (melody.length - 1) : 0,
  };
}

const isTiedOn = (chart: Chart, n: Chart['notes'][number]) => chart.notes.some((m) => m.tieNext === true && m.track === n.track && m.voice === n.voice && m.midi === n.midi && m.tick + m.dur === n.tick);

/** A set of phrases' motif numbers, each a share of its own count over all of them (the review's table): notes a bar, then shares. */
export interface MotifSummary {
  readonly phrases: number;
  readonly notesPerBar: number;
  readonly sameRhythm: number;
  readonly repeatedShape: number;
  readonly playedTwice: number;
  readonly leapsBack: number;
  readonly peakAt: number;
}

export function motifSummary(counts: readonly MotifCounts[]): MotifSummary {
  const sum = (f: (c: MotifCounts) => number) => counts.reduce((total, c) => total + f(c), 0);
  const share = (part: number, whole: number) => (whole > 0 ? Math.round((100 * part) / whole) / 100 : 0);
  return {
    phrases: counts.length,
    notesPerBar: share(sum((c) => c.notes), sum((c) => c.bars)),
    sameRhythm: share(sum((c) => c.sameRhythm), sum((c) => c.neighbours)),
    repeatedShape: share(sum((c) => c.repeatedShape), sum((c) => c.shaped)),
    playedTwice: share(sum((c) => c.playedTwice), sum((c) => c.neighbours)),
    leapsBack: share(sum((c) => c.leapsBack), sum((c) => c.leaps)),
    peakAt: counts.length > 0 ? share(sum((c) => c.peakAt), counts.length) : 0,
  };
}
