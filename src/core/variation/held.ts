/**
 * `held` (core_19 rule 3): a left hand under a tune the right hand plays alone, one note held a bar, as the generator's
 * `held-home` and `home-fifth` textures hold it under a made pair (core_21 rule 28), on the same numbers. Pure.
 */
import type { Chart, ChartNote, ChartTrack } from '../chart';
import { keyAt, tonicStep } from '../chart/key.ts';
import { diatonicIndex, pitchClass, spellingToMidi, STEPS, type Spelling } from '../chart/pitch.ts';
import { noteLengthOf } from '../chart/time.ts';
import { GRIND_SHARE, HELD_TOP } from '../templates/index.ts';
import type { AddedNote, Change, KnownPhrase, Refusal } from './contract.ts';
import { notesIn } from './gate.ts';
import { keyNote, refuse, tracksOf, type Changed } from './parts.ts';

export function held(change: Extract<Change, { kind: 'held' }>, phrase: KnownPhrase): Changed | Refusal {
  if (change.arg !== 1 && change.arg !== 5) return refuse('bad-argument', `held takes 1 (the home note) or 5 (home and the fifth), not ${String(change.arg)}`);
  const { chart, bars } = phrase;
  const right = tracksOf(chart, 'RH');
  const left = tracksOf(chart, 'LH');
  const notes = notesIn(phrase);
  if (!notes.some((n) => right.has(n.track))) return refuse('no-hand', `no RH notes in bars ${bars.from + 1} to ${bars.to + 1}`);
  if (notes.some((n) => left.has(n.track))) return refuse('nothing-to-change', 'the left hand plays already');
  const fifths = keyAt(chart.keyMap, chart.bars[bars.from]!.startTick);
  if (notes.some((n) => keyAt(chart.keyMap, n.tick).fifths !== fifths.fifths)) return refuse('nothing-to-change', 'the phrase changes its key');
  const letter = STEPS.indexOf(tonicStep(fifths.fifths, fifths.mode));
  // the highest home note a held left hand takes, and the fifth nearest it: above while the hand still reaches it there
  const home = letter + 7 * Math.floor((HELD_TOP - letter) / 7);
  const fifth = home + 4 <= HELD_TOP ? home + 4 : home - 3;
  const tune = notes.filter((n) => right.has(n.track));
  const under: { bar: number; index: number }[] = [];
  for (let b = bars.from; b <= bars.to; b++) {
    const inBar = tune.filter((n) => n.bar === b);
    // a pick-up, or a bar the tune rests through, is left to the tune alone
    if (inBar.length === 0 || isPickup(chart, b)) continue;
    // it opens at home where the tune does, whatever the rest of the first bar leans on
    const opens = under.length === 0 && [1, 3, 5].includes(degreeOf(inBar[0]!, home));
    const index = change.arg === 1 || b === bars.to || opens ? home : heldIndex(inBar, home, fifth);
    const spelling = keyNote(fifths.fifths, index);
    if (grinds(chart, b, inBar, spelling, home)) return refuse('nothing-to-change', `bar ${b + 1}: the tune grinds against ${index === home ? 'the home note' : 'the fifth'}`);
    if (Math.min(...inBar.map((n) => n.midi)) <= spellingToMidi(spelling)) return refuse('nothing-to-change', `bar ${b + 1}: the hands would cross`);
    under.push({ bar: b, index });
  }
  const last = tune.filter((n) => n.bar === bars.to).at(-1);
  if (!last || ![1, 3, 5].includes(degreeOf(last, home))) return refuse('nothing-to-change', 'the phrase does not end on the home chord');
  if (change.arg === 5 && under.every((u) => u.index === home)) return refuse('nothing-to-change', 'no bar of the tune asks the fifth');
  const lengths = under.map((u) => chart.bars[u.bar]!.endTick - chart.bars[u.bar]!.startTick);
  if (lengths.some((ticks) => noteLengthOf(ticks) === undefined)) return refuse('nothing-to-change', 'no one note fills the bar');
  return { hand: 'RH', moved: [], ...withLeftHand(chart, under.map((u) => ({ bar: u.bar, spelling: keyNote(fifths.fifths, u.index) }))) };
}

const isPickup = (chart: Chart, bar: number) => {
  const length = (b: number) => chart.bars[b]!.endTick - chart.bars[b]!.startTick;
  return bar === 0 && chart.bars.length > 1 && length(0) < length(1);
};

/** The degree of a note in the key, 1 the home note. */
const degreeOf = (n: ChartNote, home: number) => ((((diatonicIndex(n.spelling) - home) % 7) + 7) % 7) + 1;

/**
 * What the bar's tune leans on, by length: its second, fourth and seventh notes ask the fifth, its home note, third and sixth
 * the home note, and the fifth itself asks neither; a fourth beside a sixth is the chord on the fourth, which the home note
 * holds up (board held-1: a bar of the fourth and second held on the home note).
 */
function heldIndex(notes: readonly ChartNote[], home: number, fifth: number): number {
  const long = (degrees: readonly number[]) => notes.filter((n) => degrees.includes(degreeOf(n, home))).reduce((sum, n) => sum + n.dur, 0);
  const onFourth = long([6]) > 0;
  return long(onFourth ? [2, 7] : [2, 4, 7]) > long(onFourth ? [1, 3, 4, 6] : [1, 3]) ? fifth : home;
}

/**
 * Whether the bar rubs against the held note, in any octave: a long note a half or whole step from it (core_21's
 * `GRIND_SHARE`), the fourth over the fifth apart, whose seventh it is; or a first note a half step from it (board held-1).
 */
function grinds(chart: Chart, bar: number, notes: readonly ChartNote[], under: Spelling, home: number): boolean {
  const span = chart.bars[bar]!.endTick - chart.bars[bar]!.startTick;
  const onFifth = (((diatonicIndex(under) - home) % 7) + 7) % 7 === 4;
  return notes.some((n) => {
    const away = pitchClass(n.midi - spellingToMidi(under));
    if (n.tick === chart.bars[bar]!.startTick && [1, 11].includes(away)) return true;
    return n.dur >= span * GRIND_SHARE && [1, 2, 10, 11].includes(away) && !(onFifth && degreeOf(n, home) === 4);
  });
}

/** The chart with the held notes in its left hand's track, a new one on the bass staff where it has none, in place of the rests there. */
function withLeftHand(chart: Chart, under: readonly { bar: number; spelling: Spelling }[]): { chart: Chart; added: AddedNote[] } {
  const own = chart.tracks.find((t) => t.role === 'play' && t.hand === 'LH');
  const track: ChartTrack = own ?? { id: chart.tracks.some((t) => t.id === 'lh') ? 'lh-held' : 'lh', role: 'play', hand: 'LH', clef: 'bass' };
  const held = under.map(({ bar, spelling }): ChartNote => {
    const span = chart.bars[bar]!;
    return { tick: span.startTick, dur: span.endTick - span.startTick, midi: spellingToMidi(spelling), spelling, track: track.id, voice: 1, bar };
  });
  const holds = new Set(held.map((n) => n.bar));
  const rests = chart.rests.filter((r) => r.track !== track.id || !holds.has(r.bar));
  // a track of its own rests wherever it does not hold
  if (!own) for (const b of chart.bars) if (!holds.has(b.index)) rests.push({ tick: b.startTick, dur: b.endTick - b.startTick, track: track.id, voice: 1, bar: b.index });
  const midis = held.map((n) => n.midi);
  return {
    chart: {
      ...chart,
      tracks: own ? chart.tracks : [...chart.tracks, track],
      notes: [...chart.notes, ...held].sort((a, b) => a.tick - b.tick),
      rests,
      range: { low: Math.min(chart.range.low, ...midis), high: Math.max(chart.range.high, ...midis) },
    },
    added: held.map((n) => ({ track: n.track, tick: n.tick, midi: n.midi })),
  };
}
