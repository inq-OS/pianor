/**
 * Finding rules (core_22, program-difficulty sections 4.1 and 4.6): what a passage holds of each ladder, named by the keys
 * `thingsOf` gives a level's rule, and from that its demand: for each ladder the highest level whose new thing the passage
 * holds. A thing no level holds is reported, never guessed. Pure: a chart in, words and numbers out.
 */
import { clefsOf } from '../chart/clefs.ts';
import { asPrinted } from '../chart/octaveLines.ts';
import { diatonicIndex, noteName } from '../chart/pitch.ts';
import type { Chart, ChartNote } from '../chart/schema.ts';
import { tieLinks } from '../chart/ties.ts';
import { barIndexAtTick, fullBarTicks, noteLengthOf, pulseTicks, ticksPerBar, type MeterChange } from '../chart/time.ts';
import { handsThings } from './hands.ts';
import { levelsByThing, MAX_INTERVAL_STEPS, type Ladder } from './ladder.ts';

/** One thing found in a passage and the first bar (0-based, as written) that holds it. */
export interface Found {
  readonly thing: string;
  readonly bar: number;
}

/** What a passage needs of each ladder given. */
export interface DemandReport {
  /** Per ladder id: the highest level whose new thing the passage holds; 0 when it holds nothing of that ladder. */
  readonly demand: Readonly<Record<string, number>>;
  /** Per ladder id: the thing and the first bar that set its level (none at 0). */
  readonly why: Readonly<Record<string, { level: number; thing: string; bar: number } | undefined>>;
  /** Things found that no level of their ladder holds, each once, at the first bar that holds it. */
  readonly beyond: readonly { ladder: string; thing: string; bar: number }[];
}

/** The passage's demand on every ladder given. */
export function demandOf(chart: Chart, ladders: readonly Ladder[]): DemandReport {
  const demand: Record<string, number> = {};
  const why: Record<string, { level: number; thing: string; bar: number } | undefined> = {};
  const beyond: { ladder: string; thing: string; bar: number }[] = [];
  // the ladders of one kind are its branches (rule 19): each counts only its own things, and a thing is beyond them when none holds it
  const things = new Map<Ladder['kind'], { found: Found[]; held: Set<string>; first: string }>();
  for (const ladder of ladders) {
    const levelOf = levelsByThing(ladder);
    let kind = things.get(ladder.kind);
    if (!kind) things.set(ladder.kind, (kind = { found: findThings(chart, ladder.kind), held: new Set(), first: ladder.id }));
    let top: { level: number; thing: string; bar: number } | undefined;
    for (const found of kind.found) {
      const level = levelOf.get(found.thing);
      if (level === undefined) continue;
      kind.held.add(found.thing);
      if (!top || level > top.level) top = { level, ...found };
    }
    demand[ladder.id] = top?.level ?? 0;
    why[ladder.id] = top;
  }
  for (const { found, held, first } of things.values()) for (const f of found) if (!held.has(f.thing)) beyond.push({ ladder: first, ...f });
  return { demand, why, beyond };
}

/** Everything of one kind of ladder a passage holds, each thing once at the first bar that holds it, in the order met. */
export function findThings(chart: Chart, kind: Ladder['kind']): Found[] {
  const first = new Map<string, number>();
  const add = (thing: string, bar: number) => {
    const known = first.get(thing);
    if (known === undefined || bar < known) first.set(thing, bar);
  };
  const play = new Map(chart.tracks.filter((t) => t.role === 'play').map((t) => [t.id, t]));
  const notes = chart.notes.filter((n) => play.has(n.track)), printed = asPrinted(chart);
  switch (kind) {
    case 'reading':
      findReading(printed, play, add);
      break;
    case 'values':
      findValues(chart, notes, play, add);
      break;
    case 'intervals':
      findIntervals(printed, play, add);
      break;
    case 'hands':
      for (const f of handsThings(chart)) add(f.thing, f.bar);
      break;
    case 'ear':
      // hearing is asked by the ear trainer; written music holds nothing of it
      break;
  }
  return [...first].map(([thing, bar]) => ({ thing, bar })).sort((a, b) => a.bar - b.bar);
}

type Tracks = ReadonlyMap<string, Chart['tracks'][number]>;
/** Where a finder met a thing: the note (index into `chart.notes`) or the rest (index into `chart.rests`) that holds it. */
type At = { note: number } | { rest: number } | null;
type Add = (thing: string, bar: number, at: At) => void;

/**
 * The note values and the steps of a passage by the note or rest that holds each (the finders of `findThings`, kept per
 * place): a note's length, its tie, syncopation or triplet; a rest's length; the step that lands on a note; the hands
 * ladder's things at the notes that hold them (rule 18). What a played piece's answers on those ladders are keyed by
 * (core_22 rule 14). Reading and ear give nothing here.
 */
export function thingsByPlace(chart: Chart, kind: 'values' | 'intervals' | 'hands'): { notes: Map<number, string[]>; rests: Map<number, string[]> } {
  const notes = new Map<number, string[]>();
  const rests = new Map<number, string[]>();
  const add: Add = (thing, _bar, at) => {
    if (at === null) return;
    const [map, index] = 'note' in at ? [notes, at.note] : [rests, at.rest];
    const list = map.get(index) ?? [];
    if (!list.includes(thing)) list.push(thing);
    map.set(index, list);
  };
  const play = new Map(chart.tracks.filter((t) => t.role === 'play').map((t) => [t.id, t]));
  const played = chart.notes.filter((n) => play.has(n.track));
  if (kind === 'values') findValues(chart, played, play, add);
  else if (kind === 'intervals') findIntervals(asPrinted(chart), play, add);
  else for (const f of handsThings(chart)) add(f.thing, f.bar, { note: f.note });
  return { notes, rests };
}

/** Each note as written on its staff ("treble C4"), under an octave line where it is printed (core_09.AC103), grace notes too; "both staves" once notes stand on a treble and a bass staff. */
function findReading(chart: Chart, play: Tracks, add: Add): void {
  const clefOf = clefsOf(chart), clefsAt = new Map<string, number>();
  for (const n of chart.notes) {
    if (!play.has(n.track)) continue;
    const clef = clefOf(n.track, n.tick);
    add(`${clef} ${noteName(n.spelling)}`, n.bar, null);
    if (!clefsAt.has(clef)) clefsAt.set(clef, n.bar);
  }
  for (const g of chart.graces ?? []) {
    const track = play.get(g.track);
    if (track) add(`${clefOf(g.track, g.tick)} ${noteName(g.pitch.spelling)}`, barIndexAtTick(chart.bars, g.tick), null);
  }
  if (clefsAt.has('treble') && clefsAt.has('bass')) add('both staves', Math.max(clefsAt.get('treble')!, clefsAt.get('bass')!), null);
}

/**
 * Each written length of a note ("note quarter") and of a rest ("rest half"); a rest of a whole full-length bar is "rest
 * whole" in any meter (a short bar's rest, in a pick-up or a short last bar, is named by its length). A note or rest inside a tuplet is "triplet" (three in the time of two) or "tuplet 5:4", never an odd length. A tie
 * is "tie"; a note that starts off the pulse and sounds past the next pulse is "syncopation". A length with no name is
 * reported as its ticks.
 */
function findValues(chart: Chart, notes: readonly ChartNote[], play: Tracks, add: Add): void {
  const tuplets = (chart.tuplets ?? []).filter((t) => play.has(t.track));
  const inTuplet = (track: string, voice: number, tick: number) => tuplets.find((t) => t.track === track && t.voice === voice && tick >= t.startTick && tick <= t.endTick);
  const tupletName = (t: { actual: number; normal: number }) => (t.actual === 3 && t.normal === 2 ? 'triplet' : `tuplet ${t.actual}:${t.normal}`);
  const lengthName = (ticks: number) => noteLengthOf(ticks) ?? `of ${ticks} ticks`;
  const meterAt = (tick: number): MeterChange => [...chart.meterMap].reverse().find((m) => m.tick <= tick) ?? chart.meterMap[0]!;
  const full = fullBarTicks(chart.meterMap);
  // Where a note sits against the pulse: counted from its bar's start, or back from the end of a pick-up bar.
  const intoPulse = (bar: number, tick: number, pulse: number) => {
    const span = chart.bars[bar]!;
    const from = bar === 0 && span.endTick - span.startTick < full ? span.endTick - full : span.startTick;
    return (tick - from) % pulse;
  };
  const continued = new Set([...tieLinks(chart, new Set(play.keys())).continuations].map((i) => chart.notes[i]!));
  const indexOf = new Map(chart.notes.map((n, i) => [n, i]));

  for (const n of notes) {
    const at = { note: indexOf.get(n)! };
    const tuplet = inTuplet(n.track, n.voice, n.tick);
    if (tuplet) add(tupletName(tuplet), n.bar, at);
    else add(`note ${lengthName(n.dur)}`, n.bar, at);
    if (n.tieNext) add('tie', n.bar, at);
    if (tuplet || continued.has(n)) continue;
    const pulse = pulseTicks(meterAt(n.tick));
    const into = intoPulse(n.bar, n.tick, pulse);
    if (into !== 0 && n.dur + soundsOn(chart, n) > pulse - into) add('syncopation', n.bar, at);
  }
  chart.rests.forEach((r, index) => {
    if (!play.has(r.track)) return;
    const at = { rest: index };
    const span = chart.bars[r.bar]!;
    const tuplet = inTuplet(r.track, r.voice, r.tick);
    if (tuplet) add(tupletName(tuplet), r.bar, at);
    else if (r.tick === span.startTick && r.dur === span.endTick - span.startTick && r.dur === ticksPerBar(meterAt(r.tick))) add('rest whole', r.bar, at);
    else add(`rest ${lengthName(r.dur)}`, r.bar, at);
  });
}

/** The ticks a note goes on sounding through the notes tied on from it. */
export function soundsOn(chart: Chart, note: ChartNote): number {
  let extra = 0;
  let at = note;
  while (at.tieNext) {
    const next = chart.notes.find((n) => n.track === at.track && n.voice === at.voice && n.midi === at.midi && n.tick === at.tick + at.dur);
    if (!next) break;
    extra += next.dur;
    at = next;
  }
  return extra;
}

/**
 * The melodic step from one note to the next in each hand, as the distance on the staff, where the notes are printed ("interval 0" the same note again,
 * "interval 1" a step, "interval 2" a third), in the bar it lands in. A chord is no step, and the line after it starts
 * afresh, as core_08 counts leaps; a tied-on note is no new note. A step wider than two octaves is "interval wider".
 */
function findIntervals(chart: Chart, play: Tracks, add: Add): void {
  const continued = new Set([...tieLinks(chart, new Set(play.keys())).continuations].map((i) => chart.notes[i]!));
  const indexOf = new Map(chart.notes.map((n, i) => [n, i]));
  const byHand = new Map<string, Map<number, ChartNote[]>>();
  for (const n of chart.notes) {
    if (!play.has(n.track) || continued.has(n)) continue;
    const hand = play.get(n.track)!.hand ?? n.track;
    const groups = byHand.get(hand) ?? new Map<number, ChartNote[]>();
    groups.set(n.tick, [...(groups.get(n.tick) ?? []), n]);
    byHand.set(hand, groups);
  }
  for (const groups of byHand.values()) {
    let last: number | null = null;
    for (const tick of [...groups.keys()].sort((a, b) => a - b)) {
      const group = groups.get(tick)!;
      if (group.length > 1) {
        last = null;
        continue;
      }
      const here = diatonicIndex(group[0]!.spelling);
      if (last !== null) {
        const steps = Math.abs(here - last);
        add(steps > MAX_INTERVAL_STEPS ? 'interval wider' : `interval ${steps}`, group[0]!.bar, { note: indexOf.get(group[0]!)! });
      }
      last = here;
    }
  }
}
