/**
 * `dotted` (core_19 rule 3): two equal notes of the melody made a dotted one and a short one. A rhythm is a figure of the tune,
 * so every bar of the phrase with the same rhythm changes the same way, the rhythm most of its bars share; a hand that strikes both notes together with the
 * melody goes with it. Pure.
 */
import type { Chart, ChartNote } from '../chart';
import { hasNoPairs, meterAt, NOTE_TICKS } from '../chart/time.ts';
import { phrasesOf } from '../phrases/index.ts';
import { Random } from '../random.ts';
import type { Change, KnownPhrase, MovedNote, Refusal } from './contract.ts';
import { notesIn } from './gate.ts';
import { handFor, isPickup, refuse, tracksOf, type Changed } from './parts.ts';
import { barFigure, topLine } from './tune.ts';

/** The notes `dotted` pairs: halves, quarters or eighths, by the part of a whole note each is. */
export const DOTTED_ARGS: readonly number[] = [2, 4, 8];

/** Two equal notes one after the other, each a chord or one note, of one voice. */
interface EqualPair {
  readonly first: readonly ChartNote[];
  readonly second: readonly ChartNote[];
}

export function dotted(change: Extract<Change, { kind: 'dotted' }>, phrase: KnownPhrase, seed: string): Changed | Refusal {
  if (!DOTTED_ARGS.includes(change.arg)) return refuse('bad-argument', `dotted takes halves, quarters or eighths (2, 4 or 8), not ${String(change.arg)}`);
  const { chart, bars } = phrase;
  const hand = handFor(change, phrase);
  const tracks = tracksOf(chart, hand);
  const tune = notesIn(phrase).find((n) => tracks.has(n.track))?.track;
  if (tune === undefined) return refuse('no-hand', `no ${hand} notes in bars ${bars.from + 1} to ${bars.to + 1}`);
  const unit = NOTE_TICKS.whole / change.arg;
  // the bars by their rhythm, and in each the places where two equal notes stand that end no phrase
  const byRhythm = new Map<string, number[]>();
  for (let b = bars.from; b <= bars.to; b++) {
    const rhythm = rhythmOf(chart, tune, b);
    if (rhythm !== '' && !isPickup(chart, b)) byRhythm.set(rhythm, [...(byRhythm.get(rhythm) ?? []), b]);
  }
  const lasts = lastOnsets(phrase, tune);
  const places = [...byRhythm.values()].flatMap((alike) => {
    const span = chart.bars[alike[0]!]!;
    const offsets = Array.from({ length: Math.floor((span.endTick - span.startTick) / (2 * unit)) }, (_, i) => i * 2 * unit);
    return offsets.flatMap((offset) => {
      const pairs = alike.map((b) => (lasts.has(chart.bars[b]!.startTick + offset + unit) ? null : pairAt(phrase, tune, b, offset, unit)));
      if (!pairs.every((p) => p !== null)) return [];
      const place = { bars: alike.length, pairs: pairs.flat() };
      return spoils(phrase, tune, alike, place.pairs) ? [] : [place];
    });
  });
  if (places.length === 0) return refuse('nothing-to-change', `no two equal notes of the ${hand} melody on a strong beat that can be dotted in every bar of their rhythm`);
  // the rhythm most of the bars share, so the dotted figure runs through the phrase and is no lone surprise
  const most = Math.max(...places.map((p) => p.bars));
  const place = new Random(`variation#dotted#${seed}`).pick(places.filter((p) => p.bars === most));
  return { hand, ...retimed(chart, place.pairs, unit) };
}

/** The bars a dotted figure needs in a phrase of more bars than that: once is a slip, twice a rhythm (board dotted-1). */
const DOTTED_BARS = 2;
/** The notes on one key in a row that make a run, where a dot sounds as a stutter (board dotted-1). */
const SAME_KEY_RUN = 3;

/**
 * What the first boards found weak, so no place for a dot: a figure dotted in one bar alone; half or more of the melody's pairs
 * inside a run on one key; a short note clipped by a rest; a bar whose figure another bar or hand plays too and would keep
 * even, or an accompaniment dotted in some of its bars of one rhythm only.
 */
function spoils(phrase: KnownPhrase, tune: string, alike: readonly number[], pairs: readonly EqualPair[]): boolean {
  const { chart, bars } = phrase;
  if (alike.length < Math.min(DOTTED_BARS, bars.to - bars.from)) return true;
  const line = topLine(notesIn(phrase).filter((n) => n.track === tune && n.voice === 1));
  const own = pairs.filter((p) => p.first[0]!.track === tune);
  const inRun = (p: EqualPair) => {
    const i = line.findIndex((n) => n.tick === p.first[0]!.tick);
    const same = (j: number) => line[j]?.midi === line[i]!.midi;
    let from = i;
    while (same(from - 1)) from--;
    let to = i;
    while (same(to + 1)) to++;
    return same(i + 1) && to - from + 1 >= SAME_KEY_RUN;
  };
  if (own.filter(inRun).length * 2 >= own.length) return true;
  if (own.some((p) => chart.rests.some((r) => r.track === tune && r.voice === 1 && r.tick === p.second[0]!.tick + p.second[0]!.dur))) return true;
  const changed = new Set(pairs.map((p) => `${p.first[0]!.track}@${p.first[0]!.bar}`));
  const figures = new Set(alike.map((b) => barFigure(chart, tune, chart.bars[b]!)));
  const even = (track: string, b: number) => {
    const figure = barFigure(chart, track, chart.bars[b]!);
    if (figure !== null && figures.has(figure)) return true;
    const rhythm = rhythmOf(chart, track, b);
    return track !== tune && [...changed].some((at) => at.startsWith(`${track}@`) && rhythmOf(chart, track, Number(at.slice(track.length + 1))) === rhythm);
  };
  const inPhrase = Array.from({ length: bars.to - bars.from + 1 }, (_, i) => bars.from + i);
  return chart.tracks.some((t) => t.role === 'play' && inPhrase.some((b) => !changed.has(`${t.id}@${b}`) && even(t.id, b)));
}

/** Where the last note of each phrase starts, the known phrase's own among them: a cadence keeps its length. */
function lastOnsets(phrase: KnownPhrase, track: string): Set<number> {
  const { chart, bars } = phrase;
  const ends = [bars.to, ...phrasesOf(chart, chart.id).map((p) => p.bars.to)];
  const tune = chart.notes.filter((n) => n.track === track && n.voice === 1);
  return new Set(ends.map((end) => Math.max(-1, ...tune.filter((n) => n.bar <= end).map((n) => n.tick))));
}

/** The rhythm of a bar in a track's first voice: where each onset stands and how long it is. */
function rhythmOf(chart: Chart, track: string, bar: number): string {
  const start = chart.bars[bar]!.startTick;
  const onsets = new Set(chart.notes.filter((n) => n.track === track && n.voice === 1 && n.bar === bar).map((n) => `${n.tick - start}/${n.dur}`));
  return [...onsets].join(' ');
}

/**
 * The equal pairs that start at `offset` in the bar: the melody's, and that of every other voice that strikes the same two
 * notes; null where the melody has none there, a tie, a sign or a tuplet stands on it, the beat is a compound one, or another
 * voice strikes in the time the second note gives up, so the hands would come apart.
 */
function pairAt(phrase: KnownPhrase, tune: string, bar: number, offset: number, unit: number): EqualPair[] | null {
  const { chart } = phrase;
  const start = chart.bars[bar]!.startTick + offset;
  if (hasNoPairs(meterAt(chart.meterMap, start))) return null;
  const voices = new Map<string, ChartNote[]>();
  for (const n of chart.notes) if (n.bar === bar) voices.set(`${n.track}#${n.voice}`, [...(voices.get(`${n.track}#${n.voice}`) ?? []), n]);
  const pairs: EqualPair[] = [];
  for (const [voice, notes] of voices) {
    const first = notes.filter((n) => n.tick === start);
    const second = notes.filter((n) => n.tick === start + unit);
    const equal = first.length > 0 && second.length > 0 && [...first, ...second].every((n) => n.dur === unit && !n.tieNext && !isTiedOn(chart, n) && !hasSign(chart, n));
    if (equal) pairs.push({ first, second });
    else if (voice === `${tune}#1` || notes.some((n) => n.tick >= start + unit && n.tick < start + unit * 1.5)) return null;
  }
  return pairs.length > 0 ? pairs : null;
}

const isTiedOn = (chart: Chart, n: ChartNote) => chart.notes.some((o) => o.tieNext && o.track === n.track && o.voice === n.voice && o.midi === n.midi && o.tick + o.dur === n.tick);

function hasSign(chart: Chart, n: ChartNote): boolean {
  const here = (s: { track: string; tick: number }) => s.track === n.track && s.tick === n.tick;
  return (chart.graces ?? []).some(here) || (chart.ornaments ?? []).some(here) || (chart.tuplets ?? []).some((t) => t.track === n.track && t.startTick <= n.tick && n.tick <= t.endTick);
}

/** The chart with each pair's first note half as long again and its second starting that much later; slurs keep their notes. */
function retimed(chart: Chart, pairs: readonly EqualPair[], unit: number): { chart: Chart; moved: MovedNote[] } {
  const longer = new Set(pairs.flatMap((p) => p.first));
  const later = new Set(pairs.flatMap((p) => p.second));
  const moved: MovedNote[] = [...later].map((n) => ({ track: n.track, tick: n.tick, from: n.midi, to: n.midi, toTick: n.tick + unit / 2 }));
  const notes = chart.notes.map((n) => (longer.has(n) ? { ...n, dur: unit * 1.5 } : later.has(n) ? { ...n, tick: n.tick + unit / 2, dur: unit / 2 } : n)).sort((a, b) => a.tick - b.tick);
  const shifted = new Set([...later].map((n) => `${n.track}#${n.voice}@${n.tick}`));
  const slurs = chart.slurs?.map((s) => {
    const at = (tick: number) => (shifted.has(`${s.track}#${s.voice}@${tick}`) ? tick + unit / 2 : tick);
    return { ...s, startTick: at(s.startTick), endTick: at(s.endTick) };
  });
  return { chart: { ...chart, notes, ...(slurs ? { slurs } : {}) }, moved };
}
