/**
 * What the changes of core_19 rule 3 share: the hand a change works on, its notes and melody line, and the chart written again
 * with some notes moved. Pure.
 */
import { chartWithoutSymbols, type Chart, type ChartNote } from '../chart';
import { keyAlters, keyAt } from '../chart/key.ts';
import { diatonicIndex, spellingToMidi, STEPS, type Spelling } from '../chart/pitch.ts';
import { melodyOf } from '../phrases/index.ts';
import type { AddedNote, Change, Hand, KnownPhrase, MovedNote, Refusal } from './contract.ts';
import { handOf, notesIn } from './gate.ts';

export interface Changed {
  readonly chart: Chart;
  readonly hand: Hand;
  readonly moved: readonly MovedNote[];
  readonly added?: readonly AddedNote[];
}

export const refuse = (reason: Refusal['reason'], detail: string): Refusal => ({ reason, detail });

/** The hand a change works on: the one asked, else the melody's, else, where the melody rests through the phrase, the hand that plays. */
export function handFor(change: Change, phrase: KnownPhrase): Hand {
  if ('hand' in change && change.hand) return change.hand;
  const chart = phrase.chart;
  const melody = chart.tracks.find((t) => t.id === melodyOf(chart));
  const hand = melody ? handOf(melody) : 'RH';
  const plays = (h: Hand) => notesIn(phrase).some((n) => tracksOf(chart, h).has(n.track));
  const other: Hand = hand === 'RH' ? 'LH' : 'RH';
  return !plays(hand) && plays(other) ? other : hand;
}

/** The ids of the play tracks of a hand. */
export function tracksOf(chart: Chart, hand: Hand): Set<string> {
  return new Set(chart.tracks.filter((t) => t.role === 'play' && handOf(t) === hand).map((t) => t.id));
}

export const shifted = (s: Spelling, octaves: number): Spelling => ({ ...s, octave: s.octave + octaves });

/** A whole hand moved by one rule: where each pitch goes, and whether the hand keeps its shape, and so its fingers. */
export interface WholeMove {
  readonly move: (at: { readonly tick: number; readonly spelling: Spelling }) => Spelling;
  readonly fingers: boolean;
}

/**
 * The chart with the listed notes moved to new spellings, everything else as it was: graces and ornament notes of a moved
 * note move with it where a whole hand moves (`whole`); a tie that crosses the phrase's edge on a moved note is cut, since
 * its two notes no longer match.
 */
export function rebuilt(from: Chart, to: ReadonlyMap<ChartNote, Spelling>, whole: WholeMove | null): { chart: Chart; moved: MovedNote[] } {
  // the chord symbols over the old notes do not fit a hand moved whole (core_09.AC104)
  const chart = whole ? chartWithoutSymbols(from) : from;
  const moved: MovedNote[] = [];
  const movedAt = new Set<string>();
  const notes = chart.notes.map((n) => {
    const spelling = to.get(n);
    if (!spelling) return n;
    const midi = spellingToMidi(spelling);
    moved.push({ track: n.track, tick: n.tick, from: n.midi, to: midi });
    movedAt.add(`${n.track}@${n.tick}`);
    const { finger, ...rest } = n;
    // a moved note keeps its finger only where the hand keeps its shape
    return { ...(whole?.fingers && finger !== undefined ? { ...rest, finger } : rest), spelling, midi };
  });
  // a tie joins two notes of one pitch: cut it where only one of the two moved
  const cut = notes.map((n, i) => {
    const before = chart.notes[i]!;
    if (!n.tieNext) return n;
    const j = chart.notes.findIndex((o) => o.track === before.track && o.voice === before.voice && o.midi === before.midi && o.tick === before.tick + before.dur);
    if (j < 0 || notes[j]!.midi === n.midi) return n;
    return { ...n, tieNext: undefined };
  });
  const carried = (tick: number, p: { spelling: Spelling }) => {
    const spelling = whole!.move({ tick, spelling: p.spelling });
    return { spelling, midi: spellingToMidi(spelling) };
  };
  const goes = (at: { track: string; tick: number }) => whole !== null && movedAt.has(`${at.track}@${at.tick}`);
  const graces = (chart.graces ?? []).map((g) => (goes(g) ? { ...g, pitch: carried(g.tick, g.pitch) } : g));
  const ornaments = (chart.ornaments ?? []).map((o) =>
    goes(o) ? { ...o, ...(o.upper ? { upper: carried(o.tick, o.upper) } : {}), ...(o.lower ? { lower: carried(o.tick, o.lower) } : {}) } : o,
  );
  const all = [...cut.map((n) => n.midi), ...graces.map((g) => g.pitch.midi)];
  const range = { low: Math.min(chart.range.low, ...all), high: Math.max(chart.range.high, ...all) };
  return {
    chart: { ...chart, notes: cut, range, ...(chart.graces ? { graces } : {}), ...(chart.ornaments ? { ornaments } : {}) },
    moved,
  };
}

/**
 * The melody line of a hand in the phrase: its first voice, the onsets where it plays one note, a note tied on from the
 * one before left out (it is not struck).
 */
export function lineOf(phrase: KnownPhrase, tracks: ReadonlySet<string>): { note: ChartNote; single: boolean }[] {
  const notes = notesIn(phrase).filter((n) => tracks.has(n.track) && n.voice === 1);
  const tiedOn = (n: ChartNote) => phrase.chart.notes.some((o) => o.tieNext && o.track === n.track && o.voice === n.voice && o.midi === n.midi && o.tick + o.dur === n.tick);
  const byTick = new Map<number, ChartNote[]>();
  for (const n of notes) if (!tiedOn(n)) byTick.set(n.tick, [...(byTick.get(n.tick) ?? []), n]);
  return [...byTick.keys()].sort((a, b) => a - b).map((t) => {
    const group = byTick.get(t)!;
    // a note is single when nothing else of the hand, in any voice, sounds at its start
    const sounding = phrase.chart.notes.filter((o) => tracks.has(o.track) && o.voice !== 1 && o.tick <= t && t < o.tick + o.dur);
    return { note: group.reduce((a, b) => (b.midi > a.midi ? b : a)), single: group.length === 1 && sounding.length === 0 };
  });
}

/** Whether a note is the key's own: its letter altered as the key signature alters it. */
export function inKey(chart: Chart, n: ChartNote): boolean {
  return keyAlters(keyAt(chart.keyMap, n.tick).fifths)[n.spelling.step] === n.spelling.alter;
}

/** The key's own note on a letter: `index` counts letters up from C0, altered as the signature `fifths` alters it. */
export function keyNote(fifths: number, index: number): Spelling {
  const step = STEPS[((index % 7) + 7) % 7]!;
  return { step, alter: keyAlters(fifths)[step], octave: Math.floor(index / 7) };
}

/** A pitch as many letters away, from one key into another (or the same), a sharp or flat of its own kept: G sharp in A minor is D sharp in E minor. */
export function lettersAway(s: Spelling, letters: number, from: number, to = from): Spelling {
  const moved = keyNote(to, diatonicIndex(s) + letters);
  return { ...moved, alter: moved.alter + s.alter - keyAlters(from)[s.step] };
}

/** Whether a bar is the piece's pick-up: a first bar shorter than the next, its notes before the first strong beat. */
export function isPickup(chart: Chart, bar: number): boolean {
  const length = (b: number) => chart.bars[b]!.endTick - chart.bars[b]!.startTick;
  return bar === 0 && chart.bars.length > 1 && length(0) < length(1);
}
