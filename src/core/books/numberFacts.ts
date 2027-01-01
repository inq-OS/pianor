/**
 * What a number of an old teaching book holds that a lesson could teach (ft_1_59 rule 12): named facts, each with the share
 * of the number's played bars that show it, 0 to 1. Read from the notes, rests, repeats and finger numbers alone, which are
 * compared with the print; its curves, dots and loudness marks are not, so they make no fact. Finer than core_14's
 * `barFacts`, which says what a play is evidence of and takes some of these facts for it. Pure: no DOM, no engine.
 */
import { diatonicIndex, isCompound, isOctaveLine, meterAt, meterName, pitchClass, PPQ, staffPosition, asPrinted, clefsOf, pickupTicks, pulseTicks, fullBarTicks, tieLinks, tieChain, type Chart, type ChartNote, type Meter } from '../chart/index.ts';
import { keyAlters } from '../chart/key.ts';
import { lengthKind } from '../difficulty/index.ts';

export const NUMBER_FACTS = [
  // reading
  'notes', 'bothClefs', 'treble', 'bass', 'ledger', 'skips', 'doubleNotes', 'twoVoices', 'clefChange', 'octaveSign',
  // lengths and bars
  'eighths', 'sixteenths', 'thirtySeconds', 'rests', 'offBeatEntry', 'dotted', 'dottedHalf', 'doubleDotted', 'ties', 'twoOrThree', 'threeEight', 'cutTime', 'compound', 'pickup',
  'syncopation', 'triplets', 'otherTuplets', 'twoAgainstThree', 'oddMeter', 'meterChange',
  // signs and keys
  'accidentals', 'accidentalLasts', 'doubleSigns', 'chromatic', 'sharpKey', 'flatKey', 'manySigns', 'minorKey', 'naturalMinor', 'raisedSeventh', 'melodicMinor', 'keyChange',
  // figures
  'octaveScale', 'thirds', 'brokenThirds', 'thirdsRun', 'sixths', 'octaves', 'triads', 'inversions', 'dominantSeventh', 'brokenChords', 'alberti', 'waltz', 'rolled',
  // ornaments and the way through
  'graces', 'leaning', 'mordents', 'trills', 'alternating', 'turns', 'repeats', 'endings', 'daCapo',
  // the hands
  'fiveFingers', 'handMoves', 'crossing', 'scaleRun', 'longArpeggio', 'handsTogether', 'sameKey', 'jumps',
] as const;
export type NumberFact = (typeof NUMBER_FACTS)[number];

/** Keys one hand strikes together, lowest first. */
interface Strike {
  readonly tick: number;
  readonly bar: number;
  readonly notes: readonly ChartNote[];
}

/** So many notes in one direction make a run: a scale of an octave, a chord broken over an octave, half steps in a row. */
const RUN = { scale: 8, arpeggio: 4, chromatic: 5, crossing: 6, thirds: 3, sameKey: 3, alternating: 8 } as const;

const TRIADS = [[0, 4, 7], [0, 3, 7], [0, 3, 6], [0, 4, 8]] as const;

/** The root (pitch class) of the triad these keys make, or null. */
function triadRoot(midis: readonly number[]): number | null {
  const classes = [...new Set(midis.map(pitchClass))];
  if (classes.length !== 3) return null;
  return classes.find((root) => TRIADS.some((t) => t.every((i) => classes.includes((root + i) % 12)))) ?? null;
}

/** Whether these keys hold a dominant seventh: root, major third and minor seventh, and no key but its fifth beside. */
function isDominantSeventh(midis: readonly number[]): boolean {
  const classes = new Set(midis.map(pitchClass));
  return classes.size >= 3 && [...classes].some((root) => [4, 10].every((i) => classes.has((root + i) % 12)) && [...classes].every((c) => [0, 4, 7, 10].includes((c - root + 12) % 12)));
}

/** The longest stretches of `line` whose neighbours all satisfy `next`, as index pairs, both included. */
function runs(line: readonly Strike[], next: (a: Strike, b: Strike, before: Strike | null) => boolean): [number, number][] {
  const found: [number, number][] = [];
  let from = 0;
  for (let i = 1; i <= line.length; i++) {
    if (i < line.length && next(line[i - 1]!, line[i]!, i - 1 > from ? line[i - 2]! : null)) continue;
    if (i - 1 > from) found.push([from, i - 1]);
    from = i < line.length && i - 1 > from && next(line[i - 1]!, line[i]!, null) ? i - 1 : i;
  }
  return found;
}

const one = (s: Strike): ChartNote | null => (s.notes.length === 1 ? s.notes[0]! : null);
/** Letters from the first single note to the second; null at a chord. */
function letters(a: Strike, b: Strike): number | null {
  const x = one(a), y = one(b);
  return x && y ? diatonicIndex(y.spelling) - diatonicIndex(x.spelling) : null;
}
const sameWay = (step: number, before: number | null) => before === null || Math.sign(step) === Math.sign(before);

type Mark = (fact: NumberFact, bar: number) => void;
/** What every part of the reading asks of the number: its notes the student plays, and where a fact goes. */
interface Reading {
  readonly chart: Chart;
  readonly notes: readonly ChartNote[];
  /** The notes struck: not those a tie holds on. */
  readonly struck: readonly ChartNote[];
  /** The bars with notes. */
  readonly played: ReadonlySet<number>;
  readonly plays: (track: string) => boolean;
  readonly handOf: (track: string) => string;
  readonly mark: Mark;
  /** A fact of the whole number: a pick-up, a repeat. */
  readonly markAll: (fact: NumberFact) => void;
}

/** Each fact the number shows, with the share of its bars with notes that show it. */
export function numberFacts(chart: Chart): ReadonlyMap<NumberFact, number> {
  const bars = factBars(chart), played = bars.get('notes')?.size ?? 0;
  return new Map([...bars].map(([fact, on]) => [fact, on.size / Math.max(1, played)] as const));
}

/** Each fact with the bars with notes that show it, by bar index of the chart; a fact of the whole number stands on all of them. */
export function factBars(chart: Chart): ReadonlyMap<NumberFact, ReadonlySet<number>> {
  const play = new Map(chart.tracks.filter((t) => t.role === 'play').map((t) => [t.id, t]));
  const notes = chart.notes.filter((n) => play.has(n.track));
  const tiedOn = new Set([...tieLinks(chart, new Set(play.keys())).continuations].map((i) => chart.notes[i]!));
  const bars = new Map<NumberFact, Set<number>>(), whole = new Set<NumberFact>();
  const played = new Set(notes.map((n) => n.bar));
  const reading: Reading = {
    chart, notes, played, struck: notes.filter((n) => !tiedOn.has(n)), plays: (track) => play.has(track), handOf: (track) => play.get(track)!.hand ?? track,
    mark: (fact, bar) => bars.set(fact, (bars.get(fact) ?? new Set<number>()).add(bar)), markAll: (fact) => whole.add(fact),
  };
  staffFacts(reading);
  lengthFacts(reading);
  restFacts(reading);
  meterFacts(reading);
  twoAgainstThree(reading);
  keyFacts(reading);
  signFacts(reading);
  playingFacts(reading);
  return new Map(NUMBER_FACTS.flatMap((fact) => {
    const on = whole.has(fact) ? played : bars.get(fact);
    return on?.size ? [[fact, on] as const] : [];
  }));
}

/** The staves: clefs, ledger lines and what stands on a note's head. */
function staffFacts({ chart, plays, mark, markAll }: Reading): void {
  const clefOf = clefsOf(chart), clefs = new Map<number, Set<string>>();
  for (const n of asPrinted(chart).notes) {
    if (!plays(n.track)) continue;
    const clef = clefOf(n.track, n.tick), position = staffPosition(n.spelling, clef);
    mark('notes', n.bar);
    mark(clef, n.bar);
    clefs.set(n.bar, (clefs.get(n.bar) ?? new Set<string>()).add(clef));
    // middle C has its line from the first lesson on
    if (n.midi !== 60 && (position <= -2 || position >= 10)) mark('ledger', n.bar);
    if (Math.abs(n.spelling.alter) === 2) mark('doubleSigns', n.bar);
    if (n.leaning) mark('leaning', n.bar);
    if (n.rolled) mark('rolled', n.bar);
  }
  for (const [bar, both] of clefs) if (both.size > 1) mark('bothClefs', bar);
  if (chart.clefChanges?.some((c) => plays(c.track))) markAll('clefChange');
  if (chart.directions?.some(isOctaveLine)) markAll('octaveSign');
}

function lengthFacts({ chart, notes, plays, mark }: Reading): void {
  for (const n of notes) {
    if (n.tieNext) mark('ties', n.bar);
    const kind = lengthKind(n.dur);
    if (kind === 'plain' && n.dur === PPQ / 2) mark('eighths', n.bar);
    if (kind === 'plain' && n.dur === PPQ / 4) mark('sixteenths', n.bar);
    if (kind === 'plain' && n.dur < PPQ / 4) mark('thirtySeconds', n.bar);
    if (kind !== 'dotted') continue;
    // in 6/8 a dotted quarter is the plain beat (a dotted half in 6/4, a dotted eighth in 12/16), and in 3/8 the plain bar
    const bar = chart.bars[n.bar]!, meter = meterAt(chart.meterMap, n.tick), beat = isCompound(meter) && n.dur % pulseTicks(meter) === 0;
    if (beat || n.dur >= bar.endTick - bar.startTick) continue;
    mark(isDoubleDotted(n.dur) ? 'doubleDotted' : n.dur >= 3 * PPQ ? 'dottedHalf' : 'dotted', n.bar);
  }
  for (const t of chart.tuplets ?? []) {
    if (!plays(t.track)) continue;
    for (const n of notes) if (n.track === t.track && n.voice === t.voice && n.tick >= t.startTick && n.tick <= t.endTick) mark(t.actual === 3 ? 'triplets' : 'otherTuplets', n.bar);
  }
}

/** Rests inside a bar the hand plays in: a hand that waits a whole bar reads nothing new. */
function restFacts({ chart, notes, struck, plays, mark }: Reading): void {
  for (const r of chart.rests) {
    if (!plays(r.track) || !notes.some((n) => n.bar === r.bar && n.track === r.track && n.voice === r.voice)) continue;
    mark('rests', r.bar);
    // the whole hand rests on the beat and comes in after it: the rest itself is what is practised
    const onBeat = r.dur < PPQ && (r.tick - chart.bars[r.bar]!.startTick) % PPQ === 0;
    const own = (all: readonly ChartNote[]) => all.filter((n) => n.track === r.track);
    if (onBeat && own(struck).some((n) => n.tick === r.tick + r.dur) && !own(notes).some((n) => n.tick <= r.tick && n.tick + n.dur > r.tick)) mark('offBeatEntry', r.bar);
  }
}

function meterFact(meter: Meter): NumberFact | null {
  const name = meterName(meter);
  if (name === '4/4' || name === '1/4') return null; // a lone bar of one beat teaches no meter
  if (['3/4', '2/4', '2/8', '4/8'].includes(name)) return 'twoOrThree';
  if (name === '3/8') return 'threeEight';
  if (meter.den === 2) return 'cutTime'; // the half note is the beat
  return isCompound(meter) ? 'compound' : 'oddMeter';
}

function meterFacts({ chart, struck, played, plays, handOf, mark, markAll }: Reading): void {
  const pickup = pickupTicks(chart.bars, chart.meterMap);
  if (pickup > 0) markAll('pickup');
  if (chart.meterMap.length > 1) markAll('meterChange');
  for (const b of played) {
    const fact = meterFact(meterAt(chart.meterMap, chart.bars[b]!.startTick));
    if (fact) mark(fact, b);
  }
  // struck between the beats and held over the next one
  const links = tieLinks(chart, new Set(chart.tracks.map((t) => t.id).filter(plays))), at = new Map(chart.notes.map((n, i) => [n, i]));
  const sounds = (n: ChartNote) => (n.tieNext ? tieChain(links, at.get(n)!).reduce((sum, i) => sum + chart.notes[i]!.dur, n.dur) : n.dur);
  for (const n of struck) {
    if (meterAt(chart.meterMap, n.tick).den !== 4 || sounds(n) < PPQ) continue;
    const short = n.bar === 0 && pickup > 0 ? fullBarTicks(chart.meterMap) - pickup : 0;
    if ((n.tick - chart.bars[n.bar]!.startTick + short) % PPQ !== PPQ / 2) continue;
    if (!struck.some((o) => handOf(o.track) === handOf(n.track) && o.tick > n.tick && o.tick < n.tick + PPQ)) mark('syncopation', n.bar);
  }
}

/** A beat one hand divides in three and the other in two. */
function twoAgainstThree({ chart, struck, handOf, mark }: Reading): void {
  const beats = new Map<string, Map<string, Set<number>>>();
  for (const n of struck) {
    const into = n.tick - chart.bars[n.bar]!.startTick, beat = `${n.bar}|${Math.floor(into / PPQ)}`, hand = handOf(n.track);
    const hands = beats.get(beat) ?? new Map<string, Set<number>>();
    beats.set(beat, hands.set(hand, (hands.get(hand) ?? new Set<number>()).add(into % PPQ)));
  }
  for (const [beat, hands] of beats) {
    const places = [...hands.values()], half = PPQ / 2, third = PPQ / 3;
    if (places.some((p) => p.has(third) && p.has(2 * third) && !p.has(half)) && places.some((p) => p.has(half) && !p.has(third))) mark('twoAgainstThree', Number(beat.split('|')[0]));
  }
}

const keyAt = (chart: Chart, tick: number) => [...chart.keyMap].reverse().find((k) => k.tick <= tick)!;
/** How many half steps a note lies over the first note of the key at its place, 0 to 11. */
const degreeOf = (chart: Chart, n: ChartNote): number => (pitchClass(n.midi) - tonicAt(chart, n.tick) + 12) % 12;
function tonicAt(chart: Chart, tick: number): number {
  const { fifths, mode } = keyAt(chart, tick);
  return (((fifths * 7) % 12) + 12 + (mode === 'minor' ? 9 : 0)) % 12;
}

/** The bars where a hand plays the raised sixth and the raised seventh of a minor key one after the other: the melodic minor going up, not the harmonic. */
function melodicBars(chart: Chart, struck: readonly ChartNote[]): ReadonlySet<string> {
  const found = new Set<string>();
  for (const track of new Set(struck.map((n) => n.track))) {
    const line = struck.filter((n) => n.track === track && keyAt(chart, n.tick).mode === 'minor').sort((a, b) => a.tick - b.tick);
    for (const [i, n] of line.entries()) {
      const next = line[i + 1];
      if (!next || ![[9, 11], [11, 9]].some(([a, b]) => degreeOf(chart, n) === a && degreeOf(chart, next) === b)) continue;
      for (const bar of [n.bar, next.bar]) found.add(`${track}|${bar}`);
    }
  }
  return found;
}

function keyFacts({ chart, struck, mark, markAll }: Reading): void {
  if (chart.keyMap.length > 1) markAll('keyChange');
  // which minor scale it is, only its seventh note tells: raised, plain, or never played
  const inMinor = new Set(struck.filter((n) => keyAt(chart, n.tick).mode === 'minor').map((n) => degreeOf(chart, n)));
  const minorFact: NumberFact | null = inMinor.has(11) ? null : inMinor.has(10) ? 'naturalMinor' : 'minorKey';
  const melodic = melodicBars(chart, struck);
  for (const n of struck) {
    const { fifths, mode } = keyAt(chart, n.tick);
    if (fifths > 0) mark('sharpKey', n.bar);
    if (fifths < 0) mark('flatKey', n.bar);
    if (Math.abs(fifths) >= 4) mark('manySigns', n.bar);
    if (mode === 'minor' && minorFact) mark(minorFact, n.bar);
    if (n.spelling.alter === keyAlters(fifths)[n.spelling.step]) continue;
    mark('accidentals', n.bar);
    if (mode === 'minor' && degreeOf(chart, n) === 11) mark(melodic.has(`${n.track}|${n.bar}`) ? 'melodicMinor' : 'raisedSeventh', n.bar);
    if (struck.some((o) => o.bar === n.bar && o.track === n.track && o.tick < n.tick && o.midi === n.midi && o.spelling.step === n.spelling.step)) mark('accidentalLasts', n.bar);
  }
}

/** Ornaments and the signs for the way through. */
function signFacts({ chart, notes, plays, mark, markAll }: Reading): void {
  const barOf = (sign: { track: string; tick: number }) => notes.find((n) => n.track === sign.track && n.tick === sign.tick)!.bar;
  for (const g of chart.graces ?? []) if (plays(g.track)) mark('graces', barOf(g));
  for (const o of chart.ornaments ?? []) if (plays(o.track)) mark(o.kind === 'trill' ? 'trills' : o.kind === 'turn' ? 'turns' : 'mordents', barOf(o));
  if (chart.repeats?.length) markAll('repeats');
  if (chart.repeats?.some((r) => r.endings)) markAll('endings');
  if (chart.roadMap?.some((s) => s.sign.startsWith('D.C.'))) markAll('daCapo');
}

/** What each hand does, and the two together. */
function playingFacts({ chart, struck, played, handOf, mark, markAll }: Reading): void {
  const strikesBy = new Map<string, Strike[]>();
  for (const hand of new Set(struck.map((n) => handOf(n.track)))) {
    const own = struck.filter((n) => handOf(n.track) === hand);
    strikesBy.set(hand, strikesOf(own));
    for (const b of played) if (new Set(own.filter((n) => n.bar === b).map((n) => n.voice)).size > 1) mark('twoVoices', b);
  }
  let moves = 0;
  for (const [hand, strikes] of strikesBy) {
    moves += handMoves(strikes, FIVE_KEYS).length;
    for (const b of handMoves(strikes, REACH)) mark('handMoves', b);
    chordFacts(strikes, mark);
    lineFacts(strikes, hand === 'LH' ? -1 : 1, mark);
    scaleFacts(strikes, (tick) => (keyAt(chart, tick).mode === 'major' ? tonicAt(chart, tick) : null), mark);
    brokenFacts(strikes, mark);
    if (hand === 'LH') accompaniment(strikes, chart, mark);
  }
  if (struck.length > 0 && moves === 0 && !changesFingers(struck, handOf)) markAll('fiveFingers');
  const [first, second] = [...strikesBy.values()];
  if (!first || !second) return;
  // two hands that only double each other an octave apart move as one
  const line = (strikes: readonly Strike[]) => strikes.map((s) => `${s.tick}:${s.notes.map((n) => pitchClass(n.midi)).join('.')}`).join(' ');
  for (const b of played) {
    const [x, y] = [first, second].map((strikes) => strikes.filter((s) => s.bar === b)) as [Strike[], Strike[]];
    if (x.length > 1 && y.length > 1 && line(x) !== line(y)) mark('handsTogether', b);
  }
}

/** One hand's notes as strikes in time order, a key two voices share once. */
function strikesOf(own: readonly ChartNote[]): Strike[] {
  return [...new Set(own.map((n) => n.tick))].sort((a, b) => a - b).map((tick) => {
    const group = own.filter((n) => n.tick === tick);
    return { tick, bar: group[0]!.bar, notes: [...new Map(group.map((n) => [n.midi, n])).values()].sort((a, b) => a.midi - b.midi) };
  });
}

/** Whether a key is printed with one finger here and another there in the same hand: the hand does not lie still. */
function changesFingers(notes: readonly ChartNote[], handOf: (track: string) => string): boolean {
  const kept = new Map<string, number>();
  return notes.some((n) => {
    if (n.finger === undefined) return false;
    const key = `${handOf(n.track)}|${n.midi}`, had = kept.get(key);
    kept.set(key, n.finger);
    return had !== undefined && had !== n.finger;
  });
}

const isDoubleDotted = (dur: number): boolean => [4, 2, 1, 0.5, 0.25].some((q) => dur === q * PPQ * 1.75);

const size = ([a, b]: readonly [number, number]): number => b - a + 1;
const markRun = (strikes: readonly Strike[], mark: Mark, fact: NumberFact, [a, b]: readonly [number, number]): void => strikes.slice(a, b + 1).forEach((s) => mark(fact, s.bar));

/** The letters from thumb to little finger over five keys, and with a finger that reaches one key past them while the hand lies still. */
const FIVE_KEYS = 4, REACH = 5;

/** The bars where the hand moves to a new place, as its keys no longer fit in `reach` letters from the lowest to the highest. */
function handMoves(strikes: readonly Strike[], reach: number): number[] {
  const bars: number[] = [];
  let span: { low: number; high: number } | null = null;
  for (const s of strikes) {
    const steps = s.notes.map((n) => diatonicIndex(n.spelling)), low = Math.min(...steps), high = Math.max(...steps);
    const grown: { low: number; high: number } = span ? { low: Math.min(span.low, low), high: Math.max(span.high, high) } : { low, high };
    const moved: boolean = span !== null && grown.high - grown.low > reach;
    if (moved) bars.push(s.bar);
    span = moved ? { low, high } : grown;
  }
  return bars;
}

/** Keys struck together. */
function chordFacts(strikes: readonly Strike[], mark: Mark): void {
  for (const s of strikes) {
    if (s.notes.length < 2) continue;
    const midis = s.notes.map((n) => n.midi), wide = widthOf(s), root = triadRoot(midis);
    mark('doubleNotes', s.bar);
    if (s.notes.length === 2 && wide === 5) mark('sixths', s.bar);
    if (wide === 7) mark('octaves', s.bar);
    if (root !== null) mark(pitchClass(midis[0]!) === root ? 'triads' : 'inversions', s.bar);
    if (isDominantSeventh(midis)) mark('dominantSeventh', s.bar);
  }
  const third = (s: Strike) => s.notes.length === 2 && widthOf(s) === 2;
  for (const r of runs(strikes, (a, b) => third(a) && third(b) && a.notes[0]!.midi !== b.notes[0]!.midi)) {
    if (size(r) < RUN.thirds) continue;
    markRun(strikes, mark, 'thirds', r);
    markRun(strikes, mark, 'thirdsRun', r);
  }
}
/** Letters from the lowest key of a strike to the highest. */
const widthOf = (s: Strike): number => diatonicIndex(s.notes.at(-1)!.spelling) - diatonicIndex(s.notes[0]!.spelling);

/** Single notes one after the other: skips, one key again and again, two in turn, fingers that cross. `up` is the way from thumb to little finger: 1 in the right hand. */
function lineFacts(strikes: readonly Strike[], up: 1 | -1, mark: Mark): void {
  strikes.slice(1).forEach((s, i) => {
    const step = letters(strikes[i]!, s);
    if (step === null) return;
    if (Math.abs(step) >= 2) mark('skips', s.bar);
    if (Math.abs(step) >= 8) mark('jumps', s.bar);
    if (Math.abs(step) === 7) mark('octaves', s.bar);
    if (fingersCross(strikes[i]!, s, step * up)) mark('crossing', s.bar);
  });
  for (const r of runs(strikes, (a, b) => letters(a, b) === 0)) if (size(r) >= RUN.sameKey) markRun(strikes, mark, 'sameKey', r);
  // two neighbour keys in turn, a trill written out
  for (const r of runs(strikes, (a, b, c) => {
    const step = letters(a, b);
    return step !== null && Math.abs(step) === 1 && (c === null || letters(c, a) === -step);
  })) if (size(r) >= RUN.alternating) markRun(strikes, mark, 'alternating', r);
}

/** Printed fingers of which one is the thumb and that pass each other on a step or a third; `step` counts towards the little finger. */
function fingersCross(a: Strike, b: Strike, step: number): boolean {
  const x = one(a)?.finger, y = one(b)?.finger;
  if (!x || !y || x === y || step === 0 || Math.abs(step) > 2) return false;
  return Math.sign(step) !== Math.sign(y - x) && (x === 1 || y === 1);
}

/** Runs by step and by half step; `majorTonic` gives the key's first note at a tick, null in minor. */
function scaleFacts(strikes: readonly Strike[], majorTonic: (tick: number) => number | null, mark: Mark): void {
  for (const r of runs(strikes, (a, b, c) => {
    const step = letters(a, b);
    return step !== null && Math.abs(step) === 1 && sameWay(step, c && letters(c, a));
  })) {
    // more than five steps one way need the thumb to pass, whatever finger numbers are printed
    if (size(r) >= RUN.crossing) markRun(strikes, mark, 'crossing', r);
    if (size(r) < RUN.scale) continue;
    markRun(strikes, mark, 'scaleRun', r);
    const run = strikes.slice(r[0], r[1] + 1).map((s) => one(s)!), tonic = majorTonic(run[0]!.tick);
    const at = run.findIndex((n) => pitchClass(n.midi) === tonic), octave = at < 0 ? [] : run.slice(at, at + RUN.scale);
    if (octave.length === RUN.scale && octave.every((n) => [0, 2, 4, 5, 7, 9, 11].includes((pitchClass(n.midi) - tonic! + 12) % 12))) markRun(strikes, mark, 'octaveScale', r);
  }
  for (const r of runs(strikes, (a, b, c) => {
    const x = one(a), y = one(b);
    return x !== null && y !== null && Math.abs(y.midi - x.midi) === 1 && (c === null || Math.sign(y.midi - x.midi) === Math.sign(x.midi - one(c)!.midi));
  })) if (size(r) >= RUN.chromatic) markRun(strikes, mark, 'chromatic', r);
}

const isChord = (midis: readonly number[]): boolean => triadRoot(midis) !== null || isDominantSeventh(midis);

/** Single notes one after the other that make one chord: three and then a pause, or four; the Alberti figure is its own. */
function brokenFacts(strikes: readonly Strike[], mark: Mark): void {
  for (let i = 0; i + 2 < strikes.length; i++) {
    const [a, b, c] = strikes.slice(i, i + 3) as [Strike, Strike, Strike], next = strikes[i + 3];
    if (![a, b, c].every(one) || c.tick - a.tick > 2 * PPQ) continue;
    const midis = [a, b, c].map((s) => one(s)!.midi), pause = !next || next.tick - c.tick > c.tick - b.tick;
    const four = next && one(next) ? [...midis, one(next)!.midi] : null;
    if (isChord(midis) && (pause || (four !== null && isChord(four))) && ![0, 1, 2, 3].some((k) => isAlberti(strikes, i - k))) mark('brokenChords', a.bar);
    if (four && isDominantSeventh(four) && new Set(four.map(pitchClass)).size === 4) mark('dominantSeventh', a.bar);
    // a third or a sixth broken, then the same a step on
    const wide = letters(a, b), again = next ? letters(c, next) : null;
    if (wide !== null && wide === again && [2, 5].includes(Math.abs(wide)) && Math.abs(letters(a, c) ?? 0) === 1) mark('brokenThirds', a.bar);
  }
  for (const r of runs(strikes, (a, b, c) => {
    const step = letters(a, b);
    return step !== null && Math.abs(step) >= 2 && Math.abs(step) <= 4 && sameWay(step, c && letters(c, a));
  })) {
    const midis = strikes.slice(r[0], r[1] + 1).map((s) => one(s)!.midi);
    if (size(r) >= RUN.arpeggio && Math.abs(midis[0]! - midis.at(-1)!) > 12 && isChord(midis)) markRun(strikes, mark, 'longArpeggio', r);
  }
}

/** Low, high, middle, high from strike `i` on, one after the other in three beats at most. */
function isAlberti(strikes: readonly Strike[], i: number): boolean {
  const four = strikes.slice(Math.max(0, i), i + 4).map((s) => one(s)?.midi);
  if (i < 0 || four.length < 4 || four.includes(undefined) || strikes[i + 3]!.tick - strikes[i]!.tick > 3 * PPQ) return false;
  const [a, b, c, d] = four as [number, number, number, number];
  return b === d && a < c && c < b;
}

/** The left hand's patterns: low, high, middle, high (Alberti), and a bass note with a chord on each beat after it (waltz). */
function accompaniment(strikes: readonly Strike[], chart: Chart, mark: Mark): void {
  strikes.forEach((s, i) => {
    if (isAlberti(strikes, i)) mark('alberti', s.bar);
  });
  for (const bar of chart.bars) {
    const own = strikes.filter((s) => s.bar === bar.index);
    const [bass, ...chords] = own;
    if (bass && one(bass) && bass.tick === bar.startTick && chords.length >= 1 && chords.every((s) => s.notes.length > 1 && s.notes[0]!.midi > bass.notes[0]!.midi)) mark('waltz', bar.index);
  }
}
