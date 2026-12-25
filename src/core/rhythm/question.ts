/**
 * One rhythm the trainer asks, of a bar or more (ft_1_78 rules 1 and 2): one to tap, all its notes on one line, or to play with notes
 * in five neighbouring white keys. Pure.
 */
import { barIndexAtTick, beatQuarters, midiToSpelling, PPQ, ticksPerBar, type BarSpan, type Chart, type Meter } from '../chart';
import { itemOfThing, thingsByPlace } from '../concepts';
import { TRIPLET_EIGHTH } from '../templates';
import type { Random } from '../random';
import { isStruck, tapsIn, type RhythmBar } from './bars.ts';

/** Three eighths in the time of two. */
const TRIPLET = [3, 2] as const;

export const RHYTHM_STEPS = ['hear', 'read', 'play'] as const;
/** `hear`: the game plays the bar, then the student taps it; `read`: nothing is heard first; `play`: on the staff, with its notes. */
export type RhythmStep = (typeof RHYTHM_STEPS)[number];

/** The hand of a bar: shown, and in `play` the staff it is written on. */
export type BarHand = 'RH' | 'LH';

export interface RhythmQuestion {
  readonly step: RhythmStep;
  readonly bar: RhythmBar;
  /** With both hands, the one that has `bar`. */
  readonly hand: BarHand;
  readonly chart: Chart;
  /** Both hands at once (`hands.ts`): what each is asked, and `chart` then holds the two. */
  readonly hands?: Readonly<Record<BarHand, RhythmQuestion>>;
}

/** The key a tapped bar is written and heard on: the middle line of the treble staff, the one line drawn. */
export const TAP_MIDI = 71;
const WHITE = [0, 2, 4, 5, 7, 9, 11];
/** The lowest keys of the five-finger places a bar may be played in, by hand, the first the one everybody can read. */
const PLACES: Readonly<Record<BarHand, readonly number[]>> = { RH: [60, 67, 65, 72], LH: [48, 43, 53, 41] };

/** The five white keys from `low` up. */
export function placeFrom(low: number): number[] {
  const keys: number[] = [];
  for (let midi = low; keys.length < 5; midi++) if (WHITE.includes(midi % 12)) keys.push(midi);
  return keys;
}

/** The places of `hand` whose five notes the student reads already; the first place with none. */
export function placesFor(hand: BarHand, reads: (midi: number) => boolean): number[][] {
  const all = PLACES[hand].map(placeFrom), known = all.filter((keys) => keys.every(reads));
  return known.length > 0 ? known : [all[0]!];
}

/** `AX-3 provisional:` how often a tune goes on the way it went, and how often it stays on its note. */
const LINE = { on: 0.65, stay: 0.2 } as const;
/** A tune starts and ends on the first, third or fifth of its place. */
const RESTING = [0, 2, 4];
const LINE_TRIES = 40;

/** `count` places among five neighbouring notes, by steps and repeats alone, never three the same in a row, resting on its last. */
export function lineOf(count: number, random: Random): number[] {
  let line: number[] = [];
  for (let tries = 0; tries < LINE_TRIES; tries++) {
    line = [random.pick(RESTING)];
    let way = random.chance(0.5) ? 1 : -1;
    while (line.length < count) {
      const at = line.at(-1)!, stayed = line.length > 1 && line.at(-2) === at;
      if (!stayed && random.chance(LINE.stay)) {
        line.push(at);
        continue;
      }
      if (!random.chance(LINE.on)) way = -way;
      if (at + way < 0 || at + way > 4) way = -way;
      line.push(at + way);
    }
    if (RESTING.includes(line.at(-1)!) && (count < 3 || new Set(line).size > 2)) break;
  }
  return line;
}

/** `bpm` beats of the meter a minute as the chart counts them, in quarters: 60 dotted quarters of 6/8 are 90. */
const tempoOf = (meter: Meter, bpm: number): Chart['tempoMap'] => [{ tick: 0, bpm: bpm * beatQuarters(meter) }];
/** The tempo of a question in the beats of its meter, as it was asked. */
export const bpmOf = (chart: Chart): number => chart.tempoMap[0]!.bpm / beatQuarters(chart.meterMap[0]!);

/** The measures of `bar`: a pick-up first where it has one, and the last then as much shorter. */
function measuresOf({ lengths, meter, pickup = 0, changes = [] }: RhythmBar): BarSpan[] {
  const end = lengths.reduce((sum, l) => sum + l.ticks, 0), bars: BarSpan[] = [];
  for (let from = 0; from < end;) {
    const measure = ticksPerBar(changes.filter((change) => change.measure <= bars.length).at(-1)?.meter ?? meter);
    const to = Math.min(end, from + (from === 0 && pickup > 0 ? pickup : measure));
    bars.push({ index: bars.length, startTick: from, endTick: to });
    from = to;
  }
  return bars;
}

/** The bar, or bars, as a chart, the struck notes on `keys` in turn, at `bpm` beats of the meter a minute. */
export function barChart(bar: RhythmBar, hand: BarHand, bpm: number, keys: readonly number[]): Chart {
  const track = 'play', clef = hand === 'RH' ? 'treble' : 'bass';
  const notes: Chart['notes'] = [], rests: Chart['rests'] = [], tuplets: NonNullable<Chart['tuplets']> = [];
  const bars = measuresOf(bar);
  let tick = 0, struck = -1, group: { from: number; left: number } | null = null;
  bar.lengths.forEach((l, i) => {
    const index = barIndexAtTick(bars, tick);
    if (l.rest) rests.push({ tick, dur: l.ticks, track, voice: 1, bar: index });
    else {
      if (isStruck(bar.lengths, i)) struck += 1;
      const midi = keys[struck % keys.length]!;
      notes.push({ tick, dur: l.ticks, midi, spelling: midiToSpelling(midi), track, voice: 1, bar: index, ...(l.tie ? { tieNext: true } : {}) });
    }
    // as many notes as the tuplet has are one group
    const [actual, normal] = l.tuplet ?? (l.ticks === TRIPLET_EIGHTH ? TRIPLET : [0, 0]);
    if (actual === 0) group = null;
    else {
      group ??= { from: tick, left: actual };
      group.left -= 1;
      if (group.left === 0) {
        tuplets.push({ track, voice: 1, startTick: group.from, endTick: tick, actual, normal });
        group = null;
      }
    }
    tick += l.ticks;
  });
  const midis = notes.map((n) => n.midi);
  return {
    schemaVersion: 2, id: 'rhythm-trainer', contentVersion: 1, title: 'Rhythm', level: 1, ppq: PPQ,
    tempoMap: tempoOf(bar.meter, bpm), meterMap: [{ tick: 0, ...bar.meter }, ...(bar.changes ?? []).map(({ measure, meter }) => ({ tick: bars[measure]!.startTick, ...meter }))], keyMap: [{ tick: 0, fifths: 0, mode: 'major' }],
    tracks: [{ id: track, role: 'play', hand, clef }], notes, rests, ...(bar.feel === 'swing' ? { swing: true as const } : {}), ...(tuplets.length > 0 ? { tuplets } : {}),
    bars, phrases: [{ name: 'bar', startBar: 0, endBar: bars.length - 1 }],
    range: { low: Math.min(...midis), high: Math.max(...midis) },
  };
}

/** The question of `bar`: tapped on the one line, or played in `place`. */
export function askBar(step: RhythmStep, bar: RhythmBar, hand: BarHand, bpm: number, place: readonly number[], random: Random): RhythmQuestion {
  if (step !== 'play') return { step, bar, hand, chart: { ...barChart(bar, 'RH', bpm, [TAP_MIDI]), tracks: [{ id: 'play', role: 'play', hand, clef: 'treble' }] } };
  return { step, bar, hand, chart: barChart(bar, hand, bpm, lineOf(tapsIn(bar.lengths), random).map((at) => place[at]!)) };
}

/** The same question at another tempo. */
export const atTempo = (question: RhythmQuestion, bpm: number): RhythmQuestion => ({
  ...question, chart: { ...question.chart, tempoMap: tempoOf(question.bar.meter, bpm) },
  ...(question.hands ? { hands: { RH: atTempo(question.hands.RH, bpm), LH: atTempo(question.hands.LH, bpm) } } : {}),
});

/** One sound the bar asks, or one silence: from and to in ticks, the written notes it is (none for a rest), and its items in the practice record. */
export interface RhythmPlace {
  readonly from: number;
  readonly to: number;
  readonly notes: readonly number[];
  readonly items: readonly string[];
}

/** The sounds of the bar in order, a tie as one, and its rests. */
export function placesOf(chart: Chart): { sounds: RhythmPlace[]; rests: RhythmPlace[] } {
  const values = thingsByPlace(chart, 'values');
  const items = (things: readonly string[] | undefined) => (things ?? []).flatMap((thing) => itemOfThing(thing) ?? []);
  const sounds: { from: number; to: number; notes: number[]; items: string[] }[] = [];
  chart.notes.forEach((note, i) => {
    const own = items(values.notes.get(i));
    if (chart.notes[i - 1]?.tieNext) {
      const last = sounds.at(-1)!;
      last.to = note.tick + note.dur;
      last.notes.push(i);
      last.items = [...new Set([...last.items, ...own])];
    } else sounds.push({ from: note.tick, to: note.tick + note.dur, notes: [i], items: own });
  });
  return { sounds, rests: chart.rests.map((r, i) => ({ from: r.tick, to: r.tick + r.dur, notes: [], items: items(values.rests.get(i)) })) };
}
