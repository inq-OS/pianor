/**
 * A printed number fitted to the keys every supported keyboard has (ft_1_59 rule 2), where it enters the game: the
 * corpus keeps the print's true heights (core_08 rule 19), the game plays only the 61 keys. Pure.
 */
import { PIECE_HIGH, PIECE_LOW, spellingToMidi, type Spelling } from '../chart/pitch.ts';
import type { Chart } from '../chart/schema.ts';
import { printedNumbers } from '../chart/shortBars.ts';

export interface KeyboardFit {
  chart: Chart;
  /** Octaves the whole number moved (up is positive); 0 when it fitted or had to be folded. */
  octaves: number;
  /** Notes, graces and ornament notes moved by octaves into the keys when no whole octave fits the number (a note folded onto a key its chord already holds is dropped, and counted). */
  folded: number;
  /** Places in a hand where a printed step or repeated note became a leap (`BROKEN`): a passage no better cut was found for. */
  broken: number;
}

const OCTAVE = 12;

/**
 * What moving part of a hand costs, in one unit: a printed step torn into a leap is the worst, a few more notes moved the
 * least, so a passage moves whole from one good cut to the next. AX-3 provisional: the weights.
 */
const COST = {
  /** A cut between two notes this far apart in print (half steps, at most), by the size of the interval torn. */
  cut: [[2, 16], [4, 10], [7, 6], [Infinity, 3]] as const,
  /** The share of it left where no line runs from one to the other (`breathes`), and where a new bar begins. */
  afterRest: 0.3, atBar: 0.7,
  /** A cut in the middle of a run (`inRun`), on top of the step it tears. */
  run: 8,
  /** The leap a cut makes, too far for the time there is (`LEAP`). */
  leap: 12,
  /** A cut while the hand still holds an older note: its bass would no longer lie under its chords. */
  under: 8,
  /** A cut inside a tied note, which is one note: never. */
  tied: 10_000,
  /** Each time a hand strikes where the two then meet on a key or cross, and do not in print. */
  meet: 8,
  /** Each time a hand strikes a key the other has only just let go (`JUST`), and does not in print. */
  touch: 8,
  /** A grace beside its main note in print that is off the keys where the note stays, so it moves alone, away from it. */
  grace: 16,
  /** Each beat a hand is moved, for each octave: the fewer notes away from their print, the better. */
  beat: 1,
  /** A note still outside the keys after its passage moved, which then moves alone. */
  alone: 40,
} as const;
/** A note a phrase can end on: this many beats at least, and this many times as long as the one after it. */
const LONG = { beats: 1, times: 2 } as const;
/** Notes that make a chord. */
const CHORD = 3;
/** A leap too far, where print has a smaller one: within `beats`, `most` half steps, or `wider` more than print; within `slowBeats`, `slowMost`. */
const LEAP = { beats: 0.25, most: 16, wider: 8, slowBeats: 1, slowMost: 20 } as const;
/** A key let go at most this many beats ago is still under the other hand's finger. */
const JUST = 0.25;
/** The strikes on each side of a cut whose printed fingers led over it. */
const FINGERS_LEAD = 3;
/** A printed step of at most `step` half steps, a repeated note too, that became `leap` or more. */
const BROKEN = { step: 2, leap: 10 } as const;

const outside = (midi: number) => midi < PIECE_LOW || midi > PIECE_HIGH;
/** The fewest octaves that bring `midi` onto the keys. */
const into = (midi: number) => (midi < PIECE_LOW ? Math.ceil((PIECE_LOW - midi) / OCTAVE) : midi > PIECE_HIGH ? -Math.ceil((midi - PIECE_HIGH) / OCTAVE) : 0);

/**
 * The number as the game plays it on the 61 keys. A number that fits is returned as it is. One that fits once moved
 * moves whole by the fewest octaves, so every interval stays. One that no whole octave fits keeps its height, and in each hand
 * the passages with a note outside the keys move by octaves, cut where it hurts least: at a rest, a bar line or a printed leap,
 * never inside a run if there is another way (`passages`). `AX-3 provisional:` whole octaves first, then passages.
 * `named` are the moves of a number whose cuts a reviewer placed (`namedMoves`): they take the place of both.
 */
export function fitToKeyboard(chart: Chart, named?: ReadonlyMap<string, number>): KeyboardFit {
  const none = { chart, octaves: 0, folded: 0, broken: 0 };
  const pitches = [...chart.notes.map((n) => n.midi), ...(chart.graces ?? []).map((g) => g.pitch.midi), ...(chart.ornaments ?? []).flatMap((o) => [o.upper?.midi, o.lower?.midi].filter((m): m is number => m !== undefined))];
  if (!pitches.some(outside)) return none;
  const low = Math.min(...pitches);
  const high = Math.max(...pitches);
  // the fewest whole octaves that bring every pitch onto the keys, if any do (a span of 61 keys fits only from a C)
  const octaves = low < PIECE_LOW ? into(low) : into(high);
  if (!named && !outside(low + octaves * OCTAVE) && !outside(high + octaves * OCTAVE)) return { ...none, chart: moved(chart, () => octaves, () => octaves), octaves };
  let folded = 0;
  const by = named ?? passages(chart);
  // a grace or an ornament's note moves with its main note, so it stays above or below it, and alone only if still outside
  const mains = new Map<string, number>();
  const fold = (midi: number, passage: number): number => {
    const octave = passage + into(midi + passage * OCTAVE);
    if (octave !== 0) folded++;
    return octave;
  };
  for (const n of chart.notes) {
    const passage = by.get(handOf(n)) ?? 0;
    if (!mains.has(placeOf(n))) mains.set(placeOf(n), passage + into(n.midi + passage * OCTAVE));
  }
  const fitted = withPlayableOrnaments(moved(chart, (n) => fold(n.midi, by.get(handOf(n)) ?? 0), (m, place) => fold(m, mains.get(place) ?? 0)));
  return { chart: refingered(chart, fitted), octaves: 0, folded, broken: brokenSteps(chart, fitted) };
}

/** What `namedMoves` read: the octaves each strike moves (by hand and tick), or why the text cannot be followed. */
export type NamedMoves = { ok: true; moves: Map<string, number> } | { ok: false; reason: string };
const MOVE = /^(RH|LH) (-?[12]) (\d+)(?:\+(\d+(?:\.\d+)?))?-(\d+)(?:\+(\d+(?:\.\d+)?))?$/;

/**
 * The moves a number's meta names, where no weighing finds the cut a reader would make (ft_1_59 rule 2): `RH -1 13-16, LH -1 15-15`
 * is the right hand an octave down from printed bar 13 to the end of 16, and the left in bar 15. A place inside a bar is so many
 * quarters after its start: `0-8+1.5` goes up to, and not including, what is struck there. Refused when a passage holds no note,
 * lies over another of its hand, a tied note would be torn, or a note, grace or ornament stays outside the keys: then the text and the notes do not belong together.
 */
export function namedMoves(chart: Chart, text: string): NamedMoves {
  const moves = new Map<string, number>(), numbers = printedNumbers(chart);
  for (const part of text.split(',').map((p) => p.trim())) {
    const [, hand, octaves, first, after, last, before] = MOVE.exec(part) ?? [];
    const track = chart.tracks.find((t) => t.role === 'play' && t.hand === hand), from = chart.bars[numbers.indexOf(Number(first))], to = chart.bars[numbers.lastIndexOf(Number(last))];
    if (!track || !from || !to) return { ok: false, reason: `"${part}" is not a hand, its octaves and bars of the number, as in "RH -1 13-16"` };
    const start = from.startTick + Number(after ?? 0) * chart.ppq;
    const end = before === undefined ? to.endTick : chart.bars[numbers.indexOf(Number(last))]!.startTick + Number(before) * chart.ppq;
    const struck = new Set(chart.notes.filter((n) => n.track === track.id && n.tick >= start && n.tick < end).map(handOf));
    if (struck.size === 0) return { ok: false, reason: `"${part}" holds no note` };
    for (const strike of struck) {
      if (moves.has(strike)) return { ok: false, reason: `"${part}" lies over another passage of its hand` };
      moves.set(strike, Number(octaves));
    }
  }
  const by = (n: { track: string; tick: number }) => moves.get(handOf(n)) ?? 0;
  const barOf = (tick: number) => numbers[chart.bars.filter((b) => b.startTick <= tick).length - 1];
  const torn = chart.notes.find((n) => n.tieNext && by(n) !== by({ track: n.track, tick: n.tick + n.dur }));
  if (torn) return { ok: false, reason: `a tied note of printed bar ${barOf(torn.tick)} is torn` };
  const places = [...chart.notes, ...(chart.graces ?? []).map((g) => ({ ...g, midi: g.pitch.midi })), ...(chart.ornaments ?? []).flatMap((o) => [o.upper, o.lower].flatMap((p) => (p ? [{ ...o, midi: p.midi }] : [])))];
  const left = places.find((n) => outside(n.midi + by(n) * OCTAVE));
  return left ? { ok: false, reason: `a note of printed bar ${barOf(left.tick)} is still outside the keys` } : { ok: true, moves };
}

/** What a hand plays at one tick. */
interface Strike {
  readonly tick: number;
  readonly end: number;
  readonly midis: readonly number[];
  /** When each of them ends. */
  readonly ends: readonly number[];
  /** The graces that lead into one of its notes by steps (`beside`). */
  readonly graces: readonly number[];
  /** Where the last note tied on from here goes on; before `tick` with none. */
  readonly tiedTo: number;
}

/** Each hand's strikes in time. */
function strikes(chart: Chart): Map<string, Strike[]> {
  const hands = new Map<string, Map<number, Chart['notes'][number][]>>();
  for (const n of chart.notes) {
    const hand = hands.get(n.track) ?? new Map<number, Chart['notes'][number][]>();
    hand.set(n.tick, [...(hand.get(n.tick) ?? []), n]);
    hands.set(n.track, hand);
  }
  const graces = new Map<string, number[]>();
  for (const g of chart.graces ?? []) graces.set(handOf(g), [...(graces.get(handOf(g)) ?? []), g.pitch.midi]);
  return new Map([...hands].map(([track, at]) => [track, [...at].sort(([a], [b]) => a - b).map(([tick, notes]) => ({
    tick, end: Math.max(...notes.map((n) => n.tick + n.dur)), midis: notes.map((n) => n.midi), ends: notes.map((n) => n.tick + n.dur),
    graces: beside(graces.get(`${track}|${tick}`) ?? [], notes.map((n) => n.midi)),
    tiedTo: Math.max(-1, ...notes.filter((n) => n.tieNext).map((n) => n.tick + n.dur)),
  }))]));
}

/** The last of a strike's graces (in playing order) that go by steps, each to the next and the last to one of its notes. */
function beside(graces: readonly number[], midis: readonly number[]): number[] {
  const line: number[] = [];
  let next = midis;
  for (const g of [...graces].reverse()) {
    if (!next.some((m) => Math.abs(m - g) <= BROKEN.step)) break;
    line.unshift(g);
    next = [g];
  }
  return line;
}

/** The nearest two notes of two strikes, `by` half steps nearer or farther: the interval a hand moves by. */
const apart = (a: Strike, b: Strike, by = 0) => Math.min(...a.midis.flatMap((x) => b.midis.map((y) => Math.abs(y + by - x))));

/** Whether no line of a hand runs from one strike to the next: a rest between, a long note to end on (`LONG`), or two chords, which are no line. */
function breathes(from: Strike, to: Strike, ppq: number): boolean {
  const held = to.tick - from.tick;
  return to.tick > from.end || Math.min(from.midis.length, to.midis.length) >= CHORD || (held >= LONG.beats * ppq && held >= LONG.times * (to.end - to.tick));
}

/** Whether the step to the `i`th strike lies inside a run: single notes going one way by step, on both sides of it. */
function inRun(hand: readonly Strike[], i: number, ppq: number): boolean {
  const line = hand.slice(Math.max(0, i - 2), i + 2);
  if (line.length < 4 || line.some((s) => s.midis.length > 1)) return false;
  const steps = line.slice(1).map((s, k) => ({ by: s.midis[0]! - line[k]!.midis[0]!, beats: (s.tick - line[k]!.tick) / ppq }));
  return steps.every(({ by, beats }) => by !== 0 && Math.abs(by) <= BROKEN.step && beats <= LEAP.beats && Math.sign(by) === Math.sign(steps[0]!.by));
}

/** One hand's part of the way: what each of its strikes costs in each place. */
interface HandCosts {
  readonly track: string;
  readonly hand: readonly Strike[];
  cut(i: number, was: number, shift: number): number;
  stay(i: number, shift: number): number;
}

function handCosts(track: string, hand: readonly Strike[], bars: ReadonlySet<number>, ppq: number): HandCosts {
  // the last tick a note tied on before each strike reaches: no cut up to there
  let reach = -1;
  const held = hand.map(({ tick, tiedTo }) => {
    const within = tick <= reach;
    reach = Math.max(reach, tiedTo);
    return within;
  });
  return {
    track, hand,
    cut(i, was, shift) {
      if (was === shift || i === 0) return 0;
      if (held[i]) return COST.tied;
      const from = hand[i - 1]!, to = hand[i]!, rests = to.tick > from.end;
      const interval = apart(from, to), made = apart(from, to, (shift - was) * OCTAVE), torn = COST.cut.find(([most]) => interval <= most)![1];
      const within = to.tick - from.tick, under = hand.slice(Math.max(0, i - HELD_BACK), i).some((s) => s.end > to.tick);
      const leaps = !rests && made > interval && ((within <= LEAP.beats * ppq && (made >= LEAP.most || made >= interval + LEAP.wider)) || (within <= LEAP.slowBeats * ppq && made >= LEAP.slowMost));
      return torn * (breathes(from, to, ppq) ? COST.afterRest : 1) * (bars.has(to.tick) ? COST.atBar : 1) + (leaps ? COST.leap : 0) + (under ? COST.under : 0) + (inRun(hand, i, ppq) ? COST.run : 0);
    },
    stay(i, shift) {
      const { tick, end, midis, graces } = hand[i]!, off = (m: number) => outside(m + shift * OCTAVE), until = hand[i + 1]?.tick ?? end;
      return Math.abs(shift) * COST.beat * ((until - tick) / ppq) + COST.alone * midis.filter(off).length + (midis.some(off) ? 0 : COST.grace * graces.filter(off).length);
    },
  };
}

/** The keys a hand's strikes up to the `i`th still hold at `tick`, and those it let go since `from`. */
function sounding(hand: readonly Strike[], i: number, tick: number, from: number): { held: number[]; left: number[] } {
  const back = hand.slice(Math.max(0, i - HELD_BACK), i + 1);
  return { held: back.flatMap((s) => s.midis.filter((_, n) => s.ends[n]! > tick)), left: back.flatMap((s) => s.midis.filter((_, n) => s.ends[n]! <= tick && s.ends[n]! >= from)) };
}
/** How many strikes back a key can still be held: a long note under a run. */
const HELD_BACK = 32;

/** Whether two hands' notes meet on a key or cross once moved, `a` and `b` octaves, where the print keeps them apart. */
const meets = (one: readonly number[], other: readonly number[], a: number, b: number): boolean =>
  one.some((x) => other.some((y) => x !== y && Math.sign(x - y) !== Math.sign(x + a * OCTAVE - (y + b * OCTAVE))));

/** Whether a hand strikes a key the other has just let go, once moved, and not in print. A full chord may: it takes up the run before it. */
const touches = (struck: readonly number[], left: readonly number[], a: number, b: number): boolean =>
  a !== b && struck.length < CHORD && struck.some((x) => left.some((y) => x !== y && x + a * OCTAVE === y + b * OCTAVE));

/**
 * The octaves each strike moves (by hand and tick), the cheapest way (`COST`) from the first strike to the last. The hands go
 * together, as a passage moved in one can run into the other, which then moves with it.
 */
function passages(chart: Chart): Map<string, number> {
  const moves = new Map<string, number>(), bars = new Set(chart.bars.map((b) => b.startTick));
  const hands = [...strikes(chart)].map(([track, hand]) => handCosts(track, hand, bars, chart.ppq));
  const shifts = [...new Set([0, ...hands.flatMap(({ hand }) => hand.flatMap((s) => s.midis.map(into)))])];
  // every place the hands can be in together
  const places = hands.reduce<number[][]>((all) => all.flatMap((p) => shifts.map((s) => [...p, s])), [[]]);
  const ticks = [...new Set(hands.flatMap(({ hand }) => hand.map((s) => s.tick)))].sort((a, b) => a - b);
  // the strike each hand is at, by tick, and which hands strike then
  const last = hands.map(() => -1);
  const steps = ticks.map((tick) => {
    const struck = hands.map(({ hand }, h) => {
      const strikes = hand[last[h]! + 1]?.tick === tick;
      if (strikes) last[h]!++;
      return strikes;
    });
    const at = [...last], keys = hands.map(({ hand }, h) => (at[h]! < 0 ? { held: [], left: [] } : sounding(hand, at[h]!, tick, tick - JUST * chart.ppq)));
    const struckHands = hands.flatMap((_, h) => (struck[h] ? [h] : []));
    const pairs = struckHands.flatMap((h) => hands.flatMap((_, o) => (o !== h && !(struck[o] && o < h) && keys[o]!.held.length > 0 ? [[h, o] as const] : [])));
    const near = struckHands.flatMap((h) => hands.flatMap((_, o) => (o !== h && keys[o]!.left.length > 0 ? [[h, o] as const] : [])));
    return {
      at, struck, struckHands,
      stay: places.map((p) => struckHands.reduce((sum, h) => sum + hands[h]!.stay(at[h]!, p[h]!), 0)
        + COST.meet * pairs.filter(([h, o]) => meets(keys[h]!.held, keys[o]!.held, p[h]!, p[o]!)).length),
      // a hand let its keys go where it was before this tick
      touch: (from: readonly number[], to: readonly number[]) => (near.length === 0 ? 0 : COST.touch * near.filter(([h, o]) => touches(hands[h]!.hand[at[h]!]!.midis, keys[o]!.left, to[h]!, from[o]!)).length),
    };
  });
  if (steps.length === 0) return moves;
  let cost = steps[0]!.stay;
  const back: number[][] = [];
  for (const { at, struck, struckHands, stay, touch } of steps.slice(1)) {
    const next = places.map((to) => {
      let best = 0, least = Infinity;
      places.forEach((from, j) => {
        // a hand that does not strike stays where it is
        if (from.some((was, h) => !struck[h] && was !== to[h])) return;
        const c = cost[j]! + struckHands.reduce((sum, h) => sum + hands[h]!.cut(at[h]!, from[h]!, to[h]!), 0) + touch(from, to);
        if (c < least) [best, least] = [j, c];
      });
      return { best, least };
    });
    back.push(next.map((n) => n.best));
    cost = next.map((n, k) => n.least + stay[k]!);
  }
  let k = cost.indexOf(Math.min(...cost));
  for (let i = steps.length - 1; i >= 0; i--) {
    for (const h of steps[i]!.struckHands) if (places[k]![h] !== 0) moves.set(`${hands[h]!.track}|${ticks[i]!}`, places[k]![h]!);
    k = back[i - 1]?.[k] ?? k;
  }
  return moves;
}

/** The chart without the printed fingers that led over a cut, up to a rest or a line's end on each side: they fit the print's keys, not these. */
function refingered(chart: Chart, fitted: Chart): Chart {
  const drop = new Set<string>(), after = strikes(fitted);
  for (const [track, hand] of strikes(chart)) {
    const by = hand.map((s, i) => Math.max(...after.get(track)![i]!.midis) - Math.max(...s.midis));
    const runs = (i: number) => i > 0 && i < hand.length && !breathes(hand[i - 1]!, hand[i]!, chart.ppq);
    for (let i = 1; i < hand.length; i++) {
      if (by[i] === by[i - 1] || !runs(i)) continue;
      for (let k = i, n = 0; n < FINGERS_LEAD && (n === 0 || runs(k)); k++, n++) drop.add(`${track}|${hand[k]!.tick}`);
      for (let k = i - 1, n = 0; n < FINGERS_LEAD && (n === 0 || runs(k + 1)); k--, n++) drop.add(`${track}|${hand[k]!.tick}`);
    }
  }
  const notes = fitted.notes.map((n) => {
    if (n.finger === undefined || !drop.has(handOf(n))) return n;
    const bare = { ...n };
    delete bare.finger;
    return bare;
  });
  return { ...fitted, notes };
}

/** How many printed steps of a hand are leaps in `fitted` (`BROKEN`), its top note followed; none where the hand rests between the two. A grace torn from its main note counts too. */
function brokenSteps(chart: Chart, fitted: Chart): number {
  const after = strikes(fitted);
  let broken = 0;
  for (const [track, hand] of strikes(chart)) hand.slice(1).forEach((to, i) => {
    const top = (s: Strike | undefined) => Math.max(...(s?.midis ?? []));
    const played = after.get(track)!, printed = Math.abs(top(to) - top(hand[i]));
    if (to.tick <= hand[i]!.end && printed <= BROKEN.step && Math.abs(top(played[i + 1]) - top(played[i])) >= BROKEN.leap) broken++;
  });
  // `Strike.graces` lists a grace only while it is beside its note, so one missing after the move was torn off
  for (const [track, hand] of strikes(chart)) hand.forEach((s, i) => { broken += Math.max(0, s.graces.length - after.get(track)![i]!.graces.length); });
  return broken;
}

const handOf = (n: { track: string; tick: number }) => `${n.track}|${n.tick}`;
const placeOf = (x: { track: string; voice: number; tick: number }) => `${x.track}|${x.voice}|${x.tick}`;

/** Without the ornaments whose neighbour note moved to the other side of its main note: beside it there is no key left. */
function withPlayableOrnaments(chart: Chart): Chart {
  if (!chart.ornaments) return chart;
  const mains = new Map(chart.notes.map((n) => [placeOf(n), n.midi]));
  const ornaments = chart.ornaments.filter((o) => {
    const main = mains.get(placeOf(o));
    return main === undefined || ((o.upper?.midi ?? Infinity) > main && (o.lower?.midi ?? -Infinity) < main);
  });
  return { ...chart, ornaments };
}

/** The chart with every note moved by `note` octaves and every grace and ornament note by `near(midi, its main note's place)`, its range following the notes. */
function moved(chart: Chart, note: (n: Chart['notes'][number]) => number, near: (midi: number, place: string) => number): Chart {
  const shift = <P extends { midi: number; spelling: Spelling }>(p: P, octaves: number): P => {
    if (octaves === 0) return p;
    const spelling = { ...p.spelling, octave: p.spelling.octave + octaves };
    return { ...p, spelling, midi: spellingToMidi(spelling) };
  };
  // folding can lay two notes sounding together in one hand on one key: it is pressed once, so the moved one goes
  const shifted = chart.notes.map((n) => shift(n, note(n)));
  const keyOf = (n: Chart['notes'][number]) => `${placeOf(n)}|${n.midi}`;
  const sounding = new Set(shifted.filter((n, i) => n === chart.notes[i]).map(keyOf));
  const notes = shifted.filter((n, i) => {
    if (n === chart.notes[i]) return true;
    if (sounding.has(keyOf(n))) return false;
    sounding.add(keyOf(n));
    return true;
  });
  const midis = notes.map((n) => n.midi);
  // so can a grace an octave from its main note or from the next grace: it leads nowhere then and goes too
  const graces = chart.graces?.map((g) => ({ ...g, pitch: shift(g.pitch, near(g.pitch.midi, placeOf(g))) })).reduceRight<NonNullable<Chart['graces']>>((kept, g) => {
    const next = kept.find((o) => placeOf(o) === placeOf(g))?.pitch.midi ?? notes.find((n) => placeOf(n) === placeOf(g))?.midi;
    return next === g.pitch.midi ? kept : [g, ...kept];
  }, []);
  return {
    ...chart,
    notes,
    ...(graces ? { graces } : {}),
    ...(chart.ornaments ? { ornaments: chart.ornaments.map((o) => ({ ...o, ...(o.upper ? { upper: shift(o.upper, near(o.upper.midi, placeOf(o))) } : {}), ...(o.lower ? { lower: shift(o.lower, near(o.lower.midi, placeOf(o))) } : {}) })) } : {}),
    range: midis.length > 0 ? { low: Math.min(...midis), high: Math.max(...midis) } : chart.range,
  };
}
