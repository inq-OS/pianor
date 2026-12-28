/**
 * What a number of an old teaching book holds that a lesson could teach (ft_1_59 rule 12): named facts, each with the share
 * of the number's played bars that show it, 0 to 1. Read from the notes, rests, repeats and finger numbers alone, which are
 * compared with the print; its curves, dots and loudness marks are not, so they make no fact. Finer than core_14's
 * `barFacts`, which says what a play is evidence of. Pure: no DOM, no engine.
 */
import { diatonicIndex, isCompound, meterAt, meterName, pitchClass, PPQ, staffPosition, asPrinted, clefsOf, pickupTicks, fullBarTicks, tieLinks, tieChain, type Chart, type ChartNote } from '../chart/index.ts';
import { keyAlters } from '../chart/key.ts';
import { lengthKind } from '../difficulty/index.ts';

export const NUMBER_FACTS = [
  // reading
  'notes', 'bothClefs', 'treble', 'bass', 'ledger', 'skips', 'doubleNotes', 'twoVoices', 'clefChange', 'octaveSign',
  // lengths and bars
  'eighths', 'sixteenths', 'thirtySeconds', 'rests', 'offBeatEntry', 'dotted', 'dottedHalf', 'doubleDotted', 'ties', 'twoOrThree', 'threeEight', 'cutTime', 'compound', 'pickup',
  'syncopation', 'triplets', 'otherTuplets', 'twoAgainstThree', 'oddMeter', 'meterChange',
  // signs and keys
  'accidentals', 'accidentalLasts', 'doubleSigns', 'chromatic', 'sharpKey', 'flatKey', 'manySigns', 'minorKey', 'naturalMinor', 'raisedSeventh', 'keyChange',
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
const RUN = { scale: 8, arpeggio: 4, chromatic: 5, crossing: 6, thirds: 3, alternating: 8 } as const;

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

/** Each fact the number shows, with the share of its bars with notes that show it. */
export function numberFacts(chart: Chart): ReadonlyMap<NumberFact, number> {
  const play = new Map(chart.tracks.filter((t) => t.role === 'play').map((t) => [t.id, t]));
  const notes = chart.notes.filter((n) => play.has(n.track));
  const bars = new Map<NumberFact, Set<number>>();
  const mark = (fact: NumberFact, bar: number) => bars.set(fact, (bars.get(fact) ?? new Set<number>()).add(bar));
  const whole = new Set<NumberFact>();
  const played = new Set(notes.map((n) => n.bar));
  const links = tieLinks(chart, new Set(play.keys()));
  const tiedOn = new Set([...links.continuations].map((i) => chart.notes[i]!));
  const struck = notes.filter((n) => !tiedOn.has(n));
  const at = new Map(chart.notes.map((n, i) => [n, i]));
  const sounds = (n: ChartNote) => (n.tieNext ? tieChain(links, at.get(n)!).reduce((sum, i) => sum + chart.notes[i]!.dur, n.dur) : n.dur);
  const handOf = (track: string) => play.get(track)!.hand ?? track;
  const keyAt = (tick: number) => [...chart.keyMap].reverse().find((k) => k.tick <= tick)!;

  // reading
  const clefOf = clefsOf(chart);
  for (const n of asPrinted(chart).notes) {
    if (!play.has(n.track)) continue;
    mark('notes', n.bar);
    const clef = clefOf(n.track, n.tick), position = staffPosition(n.spelling, clef);
    mark(clef, n.bar);
    // middle C has its line from the first lesson on
    if (n.midi !== 60 && (position <= -2 || position >= 10)) mark('ledger', n.bar);
    if (n.tieNext) mark('ties', n.bar);
    const kind = lengthKind(n.dur);
    // in 6/8 a dotted quarter is the plain beat, and in 3/8 the plain bar
    if (kind === 'dotted' && n.dur < chart.bars[n.bar]!.endTick - chart.bars[n.bar]!.startTick && !(isCompound(meterAt(chart.meterMap, n.tick)) && n.dur % (1.5 * PPQ) === 0)) mark(isDoubleDotted(n.dur) ? 'doubleDotted' : n.dur >= 3 * PPQ ? 'dottedHalf' : 'dotted', n.bar);
    if (kind === 'plain' && n.dur === PPQ / 2) mark('eighths', n.bar);
    if (kind === 'plain' && n.dur === PPQ / 4) mark('sixteenths', n.bar);
    if (kind === 'plain' && n.dur < PPQ / 4) mark('thirtySeconds', n.bar);
    if (Math.abs(n.spelling.alter) === 2) mark('doubleSigns', n.bar);
    if (n.leaning) mark('leaning', n.bar);
    if (n.rolled) mark('rolled', n.bar);
  }
  for (const b of played) if (bars.get('treble')?.has(b) && bars.get('bass')?.has(b)) mark('bothClefs', b);
  for (const c of chart.clefChanges ?? []) if (play.has(c.track)) whole.add('clefChange');
  for (const d of chart.directions ?? []) if (/^(8v|15m)/.test(d.kind)) whole.add('octaveSign');
  // a rest inside a bar the hand plays in: a hand that waits a whole bar reads nothing new
  for (const r of chart.rests) {
    if (!play.has(r.track) || !notes.some((n) => n.bar === r.bar && n.track === r.track && n.voice === r.voice)) continue;
    mark('rests', r.bar);
    // the rest takes the beat and the hand comes in after it: the rest itself is what is practised
    if (r.dur < PPQ && (r.tick - chart.bars[r.bar]!.startTick) % PPQ === 0 && struck.some((n) => n.track === r.track && n.tick === r.tick + r.dur) && !notes.some((n) => n.track === r.track && n.tick <= r.tick && n.tick + n.dur > r.tick)) mark('offBeatEntry', r.bar);
  }
  for (const t of chart.tuplets ?? []) if (play.has(t.track)) for (const n of notes) if (n.track === t.track && n.voice === t.voice && n.tick >= t.startTick && n.tick <= t.endTick) mark(t.actual === 3 ? 'triplets' : 'otherTuplets', n.bar);

  // the meter
  const pickup = pickupTicks(chart.bars, chart.meterMap);
  if (pickup > 0) whole.add('pickup');
  if (chart.meterMap.length > 1) whole.add('meterChange');
  for (const b of played) {
    const meter = meterAt(chart.meterMap, chart.bars[b]!.startTick), name = meterName(meter);
    if (name === '3/4' || name === '2/4') mark('twoOrThree', b);
    else if (name === '3/8') mark('threeEight', b);
    else if (name === '2/2') mark('cutTime', b);
    else if (isCompound(meter)) mark('compound', b);
    else if (name !== '4/4') mark('oddMeter', b);
    // struck between the beats and held over the next one
    const start = chart.bars[b]!.startTick, short = b === 0 && pickup > 0 ? fullBarTicks(chart.meterMap) - pickup : 0;
    if (!isCompound(meter) && meter.den === 4) {
      for (const n of struck) if (n.bar === b && (n.tick - start + short) % PPQ === PPQ / 2 && sounds(n) >= PPQ && !struck.some((o) => o !== n && handOf(o.track) === handOf(n.track) && o.tick > n.tick && o.tick < n.tick + PPQ)) mark('syncopation', b);
    }
    const beats = new Map<string, Set<number>>();
    for (const n of struck) if (n.bar === b) {
      const beat = Math.floor((n.tick - start) / PPQ), key = `${beat}|${handOf(n.track)}`;
      beats.set(key, (beats.get(key) ?? new Set<number>()).add((n.tick - start) % PPQ));
    }
    for (const [key, places] of beats) if (places.has(PPQ / 3) && places.has((2 * PPQ) / 3) && !places.has(PPQ / 2)) {
      const [beat, hand] = key.split('|');
      if ([...beats].some(([k, p]) => k.startsWith(`${beat}|`) && !k.endsWith(`|${hand}`) && p.has(PPQ / 2) && !p.has(PPQ / 3))) mark('twoAgainstThree', b);
    }
  }

  // signs and keys
  if (chart.keyMap.length > 1) whole.add('keyChange');
  const tonicOf = (tick: number) => ((keyAt(tick).fifths * 7) % 12 + 12 + (keyAt(tick).mode === 'minor' ? 9 : 0)) % 12;
  // which minor scale it is, only its seventh note tells: raised, plain, or never played
  const inMinor = struck.filter((n) => keyAt(n.tick).mode === 'minor').map((n) => (pitchClass(n.midi) - tonicOf(n.tick) + 12) % 12);
  const minorFact: NumberFact | null = inMinor.includes(11) ? null : inMinor.includes(10) ? 'naturalMinor' : 'minorKey';
  for (const n of struck) {
    const { fifths, mode } = keyAt(n.tick);
    if (fifths > 0) mark('sharpKey', n.bar);
    if (fifths < 0) mark('flatKey', n.bar);
    if (Math.abs(fifths) >= 4) mark('manySigns', n.bar);
    if (mode === 'minor' && minorFact) mark(minorFact, n.bar);
    if (n.spelling.alter === keyAlters(fifths)[n.spelling.step]) continue;
    mark('accidentals', n.bar);
    if (mode === 'minor' && pitchClass(n.midi) === (tonicOf(n.tick) + 11) % 12) mark('raisedSeventh', n.bar);
    if (struck.some((o) => o.bar === n.bar && o.track === n.track && o.tick < n.tick && o.midi === n.midi && o.spelling.step === n.spelling.step)) mark('accidentalLasts', n.bar);
  }

  // what each hand does
  const strikesBy = new Map<string, Strike[]>();
  for (const hand of new Set([...play.values()].map((t) => handOf(t.id)))) {
    const own = struck.filter((n) => handOf(n.track) === hand);
    const ticks = [...new Set(own.map((n) => n.tick))].sort((a, b) => a - b);
    strikesBy.set(hand, ticks.map((tick) => {
      const group = own.filter((n) => n.tick === tick);
      return { tick, bar: group[0]!.bar, notes: [...new Map(group.map((n) => [n.midi, n])).values()].sort((a, b) => a.midi - b.midi) };
    }));
    for (const b of played) if (new Set(own.filter((n) => n.bar === b).map((n) => n.voice)).size > 1) mark('twoVoices', b);
  }
  let positions = 0;
  for (const [hand, strikes] of strikesBy) {
    positions += handFacts(strikes, hand === 'LH' ? -1 : 1, (tick) => (keyAt(tick).mode === 'major' ? tonicOf(tick) : null), mark);
    if (hand === 'LH') accompaniment(strikes, chart, mark);
  }
  if (notes.length > 0 && positions === 0 && !changesFingers(struck, handOf)) whole.add('fiveFingers');

  const [first, second] = [...strikesBy.values()];
  if (first && second) {
    const by = (strikes: readonly Strike[], b: number) => strikes.filter((s) => s.bar === b);
    // two hands that only double each other an octave apart move as one
    const line = (strikes: readonly Strike[]) => strikes.map((s) => `${s.tick}:${s.notes.map((n) => pitchClass(n.midi)).join('.')}`).join(' ');
    for (const b of played) {
      const [x, y] = [by(first, b), by(second, b)];
      if (x.length > 1 && y.length > 1 && line(x) !== line(y)) mark('handsTogether', b);
    }
  }

  for (const g of chart.graces ?? []) if (play.has(g.track)) mark('graces', chart.notes.find((n) => n.track === g.track && n.tick === g.tick)!.bar);
  for (const o of chart.ornaments ?? []) if (play.has(o.track)) mark(o.kind === 'trill' ? 'trills' : o.kind === 'turn' ? 'turns' : 'mordents', chart.notes.find((n) => n.track === o.track && n.tick === o.tick)!.bar);
  if (chart.repeats?.length) whole.add('repeats');
  if (chart.repeats?.some((r) => r.endings)) whole.add('endings');
  if (chart.roadMap?.some((s) => s.sign.startsWith('D.C.'))) whole.add('daCapo');

  return new Map(NUMBER_FACTS.flatMap((fact) => {
    const share = whole.has(fact) ? 1 : (bars.get(fact)?.size ?? 0) / Math.max(1, played.size);
    return share > 0 ? [[fact, share] as const] : [];
  }));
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

/** One hand's figures, marked by bar; gives how often the hand leaves its five keys. `up` is the way its thumb-to-little-finger goes: 1 in the right hand; `majorTonic` the key's first note at a tick, null in minor. */
function handFacts(strikes: readonly Strike[], up: 1 | -1, majorTonic: (tick: number) => number | null, mark: (fact: NumberFact, bar: number) => void): number {
  const markRun = (fact: NumberFact, [a, b]: readonly [number, number]) => strikes.slice(a, b + 1).forEach((s) => mark(fact, s.bar));
  const size = ([a, b]: readonly [number, number]) => b - a + 1;
  let moves = 0, span: { low: number; high: number } | null = null;
  strikes.forEach((s, i) => {
    const steps = s.notes.map((n) => diatonicIndex(n.spelling)), low = Math.min(...steps), high = Math.max(...steps);
    const grown: { low: number; high: number } = span ? { low: Math.min(span.low, low), high: Math.max(span.high, high) } : { low, high };
    if (span && grown.high - grown.low > 4) {
      moves++;
      mark('handMoves', s.bar);
      span = { low, high };
    } else span = grown;
    const midis = s.notes.map((n) => n.midi);
    if (s.notes.length > 1) {
      mark('doubleNotes', s.bar);
      const wide = high - low;
      if (s.notes.length === 2 && wide === 5) mark('sixths', s.bar);
      if (wide === 7) mark('octaves', s.bar);
      const root = triadRoot(midis);
      if (root !== null) mark(pitchClass(midis[0]!) === root ? 'triads' : 'inversions', s.bar);
      if (isDominantSeventh(midis)) mark('dominantSeventh', s.bar);
    }
    const before = strikes[i - 1];
    if (!before) return;
    const step = letters(before, s);
    if (step === null) return;
    if (Math.abs(step) >= 2) mark('skips', s.bar);
    if (Math.abs(step) >= 8) mark('jumps', s.bar);
    if (Math.abs(step) === 7) mark('octaves', s.bar);
  });
  for (const r of runs(strikes, (a, b, c) => letters(a, b) === 0 && (c === null || letters(c, a) === 0))) if (size(r) >= 3) markRun('sameKey', r);
  for (const r of runs(strikes, (a, b) => [a, b].every((s) => s.notes.length === 2 && diatonicIndex(s.notes[1]!.spelling) - diatonicIndex(s.notes[0]!.spelling) === 2) && a.notes[0]!.midi !== b.notes[0]!.midi)) if (size(r) >= RUN.thirds) {
    markRun('thirds', r);
    markRun('thirdsRun', r);
  }
  const stepwise = runs(strikes, (a, b, c) => {
    const step = letters(a, b);
    return step !== null && Math.abs(step) === 1 && sameWay(step, c && letters(c, a));
  });
  for (const r of stepwise) {
    if (size(r) >= RUN.scale) {
      markRun('scaleRun', r);
      const run = strikes.slice(r[0], r[1] + 1).map((s) => one(s)!), tonic = majorTonic(run[0]!.tick);
      const at = run.findIndex((n) => pitchClass(n.midi) === tonic), octave = at < 0 ? [] : run.slice(at, at + RUN.scale);
      if (octave.length === RUN.scale && octave.every((n) => [0, 2, 4, 5, 7, 9, 11].includes((pitchClass(n.midi) - tonic! + 12) % 12))) markRun('octaveScale', r);
    }
    // more than five steps one way need the thumb to pass, whatever finger numbers are printed
    if (size(r) >= RUN.crossing) markRun('crossing', r);
  }
  // two neighbour keys in turn, a trill written out
  for (let i = 0, from = 0; i < strikes.length; i++) {
    const step = i + 1 < strikes.length ? letters(strikes[i]!, strikes[i + 1]!) : null, back = i > from ? letters(strikes[i - 1]!, strikes[i]!) : null;
    if (step !== null && Math.abs(step) === 1 && (back === null || step === -back)) continue;
    if (i - from + 1 >= RUN.alternating) markRun('alternating', [from, i]);
    from = i + 1;
  }
  // or printed fingers that pass each other on a step
  strikes.slice(1).forEach((s, i) => {
    const a = one(strikes[i]!), b = one(s), step = letters(strikes[i]!, s);
    if (!a?.finger || !b?.finger || step === null || Math.abs(step) > 2 || step === 0 || a.finger === b.finger) return;
    if (Math.sign(step) * up !== Math.sign(b.finger - a.finger) && (a.finger === 1 || b.finger === 1)) mark('crossing', s.bar);
  });
  for (const r of runs(strikes, (a, b, c) => {
    const x = one(a), y = one(b);
    return x !== null && y !== null && Math.abs(y.midi - x.midi) === 1 && (c === null || Math.sign(y.midi - x.midi) === Math.sign(x.midi - one(c)!.midi));
  })) if (size(r) >= RUN.chromatic) markRun('chromatic', r);
  // single notes one after the other that make one chord: three and then a pause, or four; the Alberti figure is its own
  for (let i = 0; i + 2 < strikes.length; i++) {
    const next = strikes[i + 3], three = strikes.slice(i, i + 3);
    if (three.some((s) => one(s) === null) || three[2]!.tick - three[0]!.tick > 2 * PPQ) continue;
    const midis = three.map((s) => one(s)!.midi), pause = !next || next.tick - three[2]!.tick > three[2]!.tick - three[1]!.tick;
    const four = !next || one(next) === null ? null : [...midis, one(next)!.midi];
    const chord = (m: readonly number[]) => triadRoot(m) !== null || isDominantSeventh(m);
    if (chord(midis) && (pause || (four !== null && chord(four))) && ![0, 1, 2, 3].some((k) => isAlberti(strikes, i - k))) mark('brokenChords', three[0]!.bar);
    if (four && isDominantSeventh(four) && new Set(four.map(pitchClass)).size === 4) mark('dominantSeventh', three[0]!.bar);
    // a third or a sixth broken, then the same a step on
    const [w, x] = [letters(three[0]!, three[1]!), next ? letters(three[2]!, next) : null];
    if (w !== null && w === x && [2, 5].includes(Math.abs(w)) && Math.abs(letters(three[0]!, three[2]!) ?? 0) === 1) mark('brokenThirds', three[0]!.bar);
  }
  for (const r of runs(strikes, (a, b, c) => {
    const step = letters(a, b);
    return step !== null && Math.abs(step) >= 2 && Math.abs(step) <= 4 && sameWay(step, c && letters(c, a));
  })) {
    const midis = strikes.slice(r[0], r[1] + 1).map((s) => one(s)!.midi);
    if (size(r) >= RUN.arpeggio && Math.abs(midis[0]! - midis.at(-1)!) > 12 && new Set(midis.map(pitchClass)).size <= 4 && (triadRoot(midis) !== null || isDominantSeventh(midis))) markRun('longArpeggio', r);
  }
  return moves;
}

/** Low, high, middle, high from strike `i` on, one after the other in three beats at most. */
function isAlberti(strikes: readonly Strike[], i: number): boolean {
  const four = strikes.slice(Math.max(0, i), i + 4).map((s) => one(s)?.midi);
  if (i < 0 || four.length < 4 || four.includes(undefined) || strikes[i + 3]!.tick - strikes[i]!.tick > 3 * PPQ) return false;
  const [a, b, c, d] = four as [number, number, number, number];
  return b === d && a < c && c < b;
}

/** The left hand's patterns: low, high, middle, high (Alberti), and a bass note with a chord on each beat after it (waltz). */
function accompaniment(strikes: readonly Strike[], chart: Chart, mark: (fact: NumberFact, bar: number) => void): void {
  strikes.forEach((s, i) => {
    if (isAlberti(strikes, i)) mark('alberti', s.bar);
  });
  for (const bar of chart.bars) {
    const own = strikes.filter((s) => s.bar === bar.index);
    const [bass, ...chords] = own;
    if (bass && one(bass) && bass.tick === bar.startTick && chords.length >= 1 && chords.every((s) => s.notes.length > 1 && s.notes[0]!.midi > bass.notes[0]!.midi)) mark('waltz', bar.index);
  }
}
