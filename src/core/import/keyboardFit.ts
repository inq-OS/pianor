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
  /** The share of it left where the hand rests between the two, and where a new bar begins. */
  afterRest: 0.3, atBar: 0.7,
  /** A cut inside a tied note, which is one note: never. */
  tied: 10_000,
  /** Each beat a hand is moved, for each octave: the fewer notes away from their print, the better. */
  beat: 1,
  /** A note still outside the keys after its passage moved, which then moves alone. */
  alone: 40,
} as const;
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
    tick, end: Math.max(...notes.map((n) => n.tick + n.dur)), midis: notes.map((n) => n.midi),
    tiedTo: Math.max(-1, ...notes.filter((n) => n.tieNext).map((n) => n.tick + n.dur)),
  }))]));
}

/** The nearest two notes of two strikes: the interval a hand moves by. */
const apart = (a: Strike, b: Strike) => Math.min(...a.midis.flatMap((x) => b.midis.map((y) => Math.abs(x - y))));

/** The octaves each strike moves (by hand and tick), the cheapest way (`COST`) from the first strike of a hand to its last. */
function passages(chart: Chart): Map<string, number> {
  const moves = new Map<string, number>(), bars = new Set(chart.bars.map((b) => b.startTick));
  for (const [track, hand] of strikes(chart)) {
    const shifts = [...new Set([0, ...hand.flatMap((s) => s.midis.map(into))])];
    if (shifts.length === 1) continue;
    // the last tick a note tied on before each strike reaches: no cut up to there
    let reach = -1;
    const held = hand.map(({ tick, tiedTo }) => {
      const within = tick <= reach;
      reach = Math.max(reach, tiedTo);
      return within;
    });
    const cut = (i: number, octaves: number): number => {
      const from = hand[i - 1]!, to = hand[i]!;
      if (octaves === 0) return 0;
      if (held[i]) return COST.tied;
      const interval = apart(from, to), torn = COST.cut.find(([most]) => interval <= most)![1];
      return torn * (to.tick > from.end ? COST.afterRest : 1) * (bars.has(to.tick) ? COST.atBar : 1);
    };
    const stay = (i: number, shift: number): number => {
      const { tick, end, midis } = hand[i]!, until = hand[i + 1]?.tick ?? end;
      return Math.abs(shift) * COST.beat * ((until - tick) / chart.ppq) + COST.alone * midis.filter((m) => outside(m + shift * OCTAVE)).length;
    };
    let cost = shifts.map((shift) => stay(0, shift));
    const back: number[][] = [];
    for (let i = 1; i < hand.length; i++) {
      const best = shifts.map((shift) => shifts.map((was, j) => cost[j]! + cut(i, shift - was)).reduce((at, c, j, all) => (c < all[at]! ? j : at), 0));
      back.push(best);
      cost = shifts.map((shift, k) => cost[best[k]!]! + cut(i, shift - shifts[best[k]!]!) + stay(i, shift));
    }
    let k = cost.indexOf(Math.min(...cost));
    for (let i = hand.length - 1; i >= 0; i--) {
      if (shifts[k] !== 0) moves.set(`${track}|${hand[i]!.tick}`, shifts[k]!);
      k = back[i - 1]?.[k] ?? k;
    }
  }
  return moves;
}

/** How many printed steps of a hand are leaps in `fitted` (`BROKEN`), its top note followed. */
function brokenSteps(chart: Chart, fitted: Chart): number {
  const after = strikes(fitted);
  let broken = 0;
  for (const [track, hand] of strikes(chart)) hand.slice(1).forEach((to, i) => {
    const top = (s: Strike | undefined) => Math.max(...(s?.midis ?? []));
    const played = after.get(track)!, printed = Math.abs(top(to) - top(hand[i]));
    if (printed <= BROKEN.step && Math.abs(top(played[i + 1]) - top(played[i])) >= BROKEN.leap) broken++;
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
