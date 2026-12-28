/**
 * A printed number fitted to the keys every supported keyboard has (ft_1_59 rule 2), where it enters the game: the
 * corpus keeps the print's true heights (core_08 rule 19), the game plays only the 61 keys. Pure.
 */
import { PIECE_HIGH, PIECE_LOW, spellingToMidi, type Spelling } from '../chart/pitch.ts';
import type { Chart } from '../chart/schema.ts';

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
  /** The leap a cut makes, too far for the time there is (`LEAP`). */
  leap: 12,
  /** A cut inside a tied note, which is one note: never. */
  tied: 10_000,
  /** Each time a hand strikes where the two then meet on a key or cross, and do not in print. */
  meet: 8,
  /** Each beat a hand is moved, for each octave: the fewer notes away from their print, the better. */
  beat: 1,
  /** A note still outside the keys after its passage moved, which then moves alone. */
  alone: 40,
} as const;
/** A note a phrase can end on: this many beats at least, and this many times as long as the one after it. */
const LONG = { beats: 1, times: 2 } as const;
/** Notes that make a chord. */
const CHORD = 3;
/** A leap too far: within `beats`, this many half steps, or this many more than print. */
const LEAP = { beats: 0.25, most: 16, wider: 8 } as const;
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
 */
export function fitToKeyboard(chart: Chart): KeyboardFit {
  const none = { chart, octaves: 0, folded: 0, broken: 0 };
  const pitches = [...chart.notes.map((n) => n.midi), ...(chart.graces ?? []).map((g) => g.pitch.midi), ...(chart.ornaments ?? []).flatMap((o) => [o.upper?.midi, o.lower?.midi].filter((m): m is number => m !== undefined))];
  if (!pitches.some(outside)) return none;
  const low = Math.min(...pitches);
  const high = Math.max(...pitches);
  // the fewest whole octaves that bring every pitch onto the keys, if any do (a span of 61 keys fits only from a C)
  const octaves = low < PIECE_LOW ? into(low) : into(high);
  if (!outside(low + octaves * OCTAVE) && !outside(high + octaves * OCTAVE)) return { ...none, chart: moved(chart, () => octaves, () => octaves), octaves };
  let folded = 0;
  const by = passages(chart);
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
  const fitted = moved(chart, (n) => fold(n.midi, by.get(handOf(n)) ?? 0), (m, place) => fold(m, mains.get(place) ?? 0));
  return { chart: fitted, octaves: 0, folded, broken: brokenSteps(chart, fitted) };
}

/** What a hand plays at one tick. */
interface Strike {
  readonly tick: number;
  readonly end: number;
  readonly midis: readonly number[];
  /** When each of them ends. */
  readonly ends: readonly number[];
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
  return new Map([...hands].map(([track, at]) => [track, [...at].sort(([a], [b]) => a - b).map(([tick, notes]) => ({
    tick, end: Math.max(...notes.map((n) => n.tick + n.dur)), midis: notes.map((n) => n.midi), ends: notes.map((n) => n.tick + n.dur),
    tiedTo: Math.max(-1, ...notes.filter((n) => n.tieNext).map((n) => n.tick + n.dur)),
  }))]));
}

/** The nearest two notes of two strikes, `by` half steps nearer or farther: the interval a hand moves by. */
const apart = (a: Strike, b: Strike, by = 0) => Math.min(...a.midis.flatMap((x) => b.midis.map((y) => Math.abs(y + by - x))));

/** Whether no line of a hand runs from one strike to the next: a rest between, a long note to end on (`LONG`), or two chords, which are no line. */
function breathes(from: Strike, to: Strike, ppq: number): boolean {
  const held = to.tick - from.tick;
  return to.tick > from.end || Math.min(from.midis.length, to.midis.length) >= CHORD || (held >= LONG.beats * ppq && held >= LONG.times * (to.end - to.tick));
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
      const leaps = !rests && to.tick - from.tick <= LEAP.beats * ppq && made > interval && (made >= LEAP.most || made >= interval + LEAP.wider);
      return torn * (breathes(from, to, ppq) ? COST.afterRest : 1) * (bars.has(to.tick) ? COST.atBar : 1) + (leaps ? COST.leap : 0);
    },
    stay(i, shift) {
      const { tick, end, midis } = hand[i]!, until = hand[i + 1]?.tick ?? end;
      return Math.abs(shift) * COST.beat * ((until - tick) / ppq) + COST.alone * midis.filter((m) => outside(m + shift * OCTAVE)).length;
    },
  };
}

/** The keys a hand's strikes up to the `i`th still hold at `tick`. */
function sounding(hand: readonly Strike[], i: number, tick: number): number[] {
  return hand.slice(Math.max(0, i - HELD_BACK), i + 1).flatMap((s) => s.midis.filter((_, n) => s.ends[n]! > tick));
}
/** How many strikes back a key can still be held: a long note under a run. */
const HELD_BACK = 32;

/** Whether two hands' notes meet on a key or cross once moved, `a` and `b` octaves, where the print keeps them apart. */
const meets = (one: readonly number[], other: readonly number[], a: number, b: number): boolean =>
  one.some((x) => other.some((y) => x !== y && Math.sign(x - y) !== Math.sign(x + a * OCTAVE - (y + b * OCTAVE))));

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
    const at = [...last], keys = hands.map(({ hand }, h) => (at[h]! < 0 ? [] : sounding(hand, at[h]!, tick)));
    const struckHands = hands.flatMap((_, h) => (struck[h] ? [h] : []));
    const pairs = struckHands.flatMap((h) => hands.flatMap((_, o) => (o !== h && !(struck[o] && o < h) && keys[o]!.length > 0 ? [[h, o] as const] : [])));
    return {
      at, struck, struckHands,
      stay: places.map((p) => struckHands.reduce((sum, h) => sum + hands[h]!.stay(at[h]!, p[h]!), 0) + COST.meet * pairs.filter(([h, o]) => meets(keys[h]!, keys[o]!, p[h]!, p[o]!)).length),
    };
  });
  if (steps.length === 0) return moves;
  let cost = steps[0]!.stay;
  const back: number[][] = [];
  for (const { at, struck, struckHands, stay } of steps.slice(1)) {
    const next = places.map((to) => {
      let best = 0, least = Infinity;
      places.forEach((from, j) => {
        // a hand that does not strike stays where it is
        if (from.some((was, h) => !struck[h] && was !== to[h])) return;
        const c = cost[j]! + struckHands.reduce((sum, h) => sum + hands[h]!.cut(at[h]!, from[h]!, to[h]!), 0);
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

/** How many printed steps of a hand are leaps in `fitted` (`BROKEN`), its top note followed; none where no line runs between the two (`breathes`). */
function brokenSteps(chart: Chart, fitted: Chart): number {
  const after = strikes(fitted);
  let broken = 0;
  for (const [track, hand] of strikes(chart)) hand.slice(1).forEach((to, i) => {
    const top = (s: Strike | undefined) => Math.max(...(s?.midis ?? []));
    const played = after.get(track)!, printed = Math.abs(top(to) - top(hand[i]));
    if (!breathes(hand[i]!, to, chart.ppq) && printed <= BROKEN.step && Math.abs(top(played[i + 1]) - top(played[i])) >= BROKEN.leap) broken++;
  });
  return broken;
}

const handOf = (n: { track: string; tick: number }) => `${n.track}|${n.tick}`;
const placeOf = (x: { track: string; voice: number; tick: number }) => `${x.track}|${x.voice}|${x.tick}`;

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
  return {
    ...chart,
    notes,
    ...(chart.graces ? { graces: chart.graces.map((g) => ({ ...g, pitch: shift(g.pitch, near(g.pitch.midi, placeOf(g))) })) } : {}),
    ...(chart.ornaments ? { ornaments: chart.ornaments.map((o) => ({ ...o, ...(o.upper ? { upper: shift(o.upper, near(o.upper.midi, placeOf(o))) } : {}), ...(o.lower ? { lower: shift(o.lower, near(o.lower.midi, placeOf(o))) } : {}) })) } : {}),
    range: midis.length > 0 ? { low: Math.min(...midis), high: Math.max(...midis) } : chart.range,
  };
}
