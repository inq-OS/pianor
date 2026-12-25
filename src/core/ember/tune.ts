/**
 * Makes the tune of "Pass the ember" and "A tune in two halves" (ft_1_87 rule 1): eight bars in one of the plainest forms of
 * a folk tune. How it begins comes back, a close that asks is answered by one that comes home, and the bars between go
 * somewhere else. The form says which bars are the same; the notes are searched for as those of the round are (ft_1_86), but
 * freely, for nobody sings against them. A pitch is a white key, counted in steps from middle C. Pure.
 */
import { phraseWorth, type Phrase, type RoundTune, type TuneRequest } from '../boatround/index.ts';
import type { Random } from '../random.ts';

type Rhythm = readonly number[];
type Chords = readonly [number, number];

/** The lengths of a bar's notes in eighths: a bar that goes on, and one that comes to rest, worth playing over and over. */
const GOING: readonly Rhythm[] = [[2, 2, 2, 2], [4, 2, 2], [2, 2, 4], [2, 1, 1, 2, 2], [2, 2, 1, 1, 2], [1, 1, 2, 2, 2], [1, 1, 1, 1, 2, 2], [2, 1, 1, 4]];
const RESTING: readonly Rhythm[] = [[2, 2, 4], [2, 1, 1, 4], [1, 1, 2, 4]];

/** What a bar does in the form: which of the tune's few rhythms it has, the chords it can stand on, one a half bar, by degrees from home, and the degrees it may end on. */
interface Part { readonly rhythm: 'first' | 'other' | 'rest'; readonly chords: readonly Chords[]; readonly ends?: readonly number[] }
const BEGINS: Part = { rhythm: 'first', chords: [[0, 0], [0, 4], [0, 3], [0, 5]] };
/** A stop on the way. */
const STOPS: Part = { rhythm: 'rest', chords: [[3, 0], [4, 0], [5, 3], [0, 3], [4, 4]], ends: [2, 3, 4, 5, 1] };
const ASKS: Part = { rhythm: 'rest', chords: [[1, 4], [0, 4], [3, 4], [4, 4]], ends: [1, 4] };
const WAITS: Part = { rhythm: 'rest', chords: [[4, 0], [3, 0]], ends: [2, 4] };
const HOME: Part = { rhythm: 'rest', chords: [[4, 0], [0, 0], [3, 0], [1, 0]], ends: [0] };
const LEADS: Part = { rhythm: 'other', chords: [[3, 0], [5, 3], [0, 3], [1, 0], [5, 1]] };
/** Said once more a step lower, it stands on the next chord. */
const AWAY: Part = { rhythm: 'other', chords: [[1, 1], [5, 5], [4, 4]] };

/** A bar of the tune: which of its pieces it is, moved by so many steps. */
interface Slot { readonly piece: string; readonly by: number }
interface Form { readonly pieces: Readonly<Record<string, Part>>; readonly bars: readonly Slot[] }
const form = (pieces: Form['pieces'], bars: string): Form => ({ pieces, bars: bars.split(' ').map((bar) => ({ piece: bar[0]!, by: Number(bar.slice(1)) })) });

/** `AX-3 provisional:` the forms: the same said three times with other ends, and something else between; and a question of four bars, its beginning moved up a step or not, with its answer. */
const FORMS: readonly Form[] = [
  form({ a: BEGINS, b: ASKS, c: WAITS, d: AWAY, h: HOME }, 'a b a c d d-1 a h'),
  form({ a: BEGINS, b: STOPS, c: LEADS, d: ASKS, e: LEADS, h: HOME }, 'a b c d a b e h'),
  form({ a: BEGINS, b: STOPS, d: ASKS, e: LEADS, h: HOME }, 'a b a1 d a b e h'),
];

/** `AX-3 provisional:` what counts for the whole, set by blind boards of reviewer agents (ft_1_87, "How good the tunes are"). */
const RULES = {
  wideJoin: -3, leadingLost: -3, sameJoin: -0.3, join: 0.2, stepHome: 2.5, leapHome: -2.5, leapInEnd: -1.5, sameInEnd: -2, onChord: 1, offChord: -1,
  late: 2.5, topAgain: -0.8, span: 1.5, hovers: -2.5, outside: -20, end: -6, home: -20, one: -20,
} as const;
/** `AX-3 provisional:` the search: tunes begun, changes to each, and how willingly a worse one is kept at first and at last. */
const SEARCH = { starts: 6, changes: 5000, heat: 2.4, cold: 0.03, step: 50 } as const;
const FIFTH = 4, OCTAVE = 7, LAST = 7;

const degree = (step: number) => ((step % 7) + 7) % 7;
const spanOf = (steps: readonly number[]) => Math.max(...steps) - Math.min(...steps);

interface Piece { readonly steps: readonly number[]; readonly lengths: Rhythm; readonly chords: Chords }
type Pieces = Readonly<Record<string, Piece>>;

/** The last bar comes home by step, with no leap on the way, and does not stay on one key. */
function endWorth(last: readonly number[]): number {
  const strides = last.slice(1).map((step, i) => Math.abs(step - last[i]!));
  return (strides.at(-1) === 1 ? RULES.stepHome : RULES.leapHome) + (strides.slice(0, -1).some((by) => by >= 3) ? RULES.leapInEnd : 0) + (strides.includes(0) ? RULES.sameInEnd : 0) + (spanOf(last) === 0 ? RULES.one : 0);
}

/** `AX-3 provisional:` at most so many of the notes begin in the first halves of the bars, or of two who share the tune at half bars one has too little to play (ft_1_88). */
const FIRST_HALVES = 0.64;

/** `AX-3 provisional:` where bars are shared note by note, so many of those between the first and the last have quick notes. */
const QUICK_BARS = 4;

/** The three rhythms of a tune, few enough to be heard again: all the ways that share its notes well enough; for `shared` bars those with quick notes in most of them. */
function rhythmsFor({ pieces, bars }: Form, eighths: boolean, shared: boolean): Record<Part['rhythm'], Rhythm>[] {
  const read = (all: readonly Rhythm[]) => all.filter((r) => eighths || !r.includes(1)), going = read(GOING);
  const early = (rhythm: Rhythm) => { let at = 0; return rhythm.filter((length) => (at += length) - length < 4).length; };
  const ways = going.flatMap((first) => going.filter((r) => r !== first).flatMap((other) => read(RESTING).filter((r) => ![first, other].some((o) => String(o) === String(r))).map((rest) => ({ first, other, rest }))));
  return ways.filter((way) => {
    const all = bars.map(({ piece }) => way[pieces[piece]!.rhythm]), count = (of: (r: Rhythm) => number) => all.reduce((sum, r) => sum + of(r), 0);
    if (shared && all.slice(1, LAST).filter((r) => r.includes(1)).length < QUICK_BARS) return false;
    return count(early) <= FIRST_HALVES * count((r) => r.length);
  });
}

/** What the bars are worth together, beyond each phrase by itself. */
function wholeWorth(bars: readonly (readonly number[])[], { low, high }: TuneRequest): number {
  let score = endWorth(bars[LAST]!);
  for (const i of [2, 4, 6]) {
    const join = Math.abs(bars[i]![0]! - bars[i - 1]!.at(-1)!);
    score += join > FIFTH ? RULES.wideJoin : join === 0 ? RULES.sameJoin : RULES.join;
    // a stop on B is heard to go on to C, or to step back
    if (degree(bars[i - 1]!.at(-1)!) === 6 && join > 1) score += RULES.leadingLost;
  }
  score += [0, 2, 4].includes(degree(bars[0]![0]!)) ? RULES.onChord : RULES.offChord;
  const all = bars.flat(), tops = bars.map((b) => Math.max(...b)), top = Math.max(...tops), where = tops.lastIndexOf(top);
  // one high point, in the second half and before the end
  score += (where >= 4 && where < LAST ? RULES.late : 0) + RULES.topAgain * (tops.filter((t) => t === top).length - 1);
  if (Math.min(...all) < low || top > high) score += RULES.outside;
  if (spanOf(bars.slice(0, 4).flat()) < FIFTH) score += RULES.hovers;
  return score + (spanOf(all) >= Math.min(OCTAVE, high - low) ? RULES.span : 0);
}

/** The two bars of each phrase, and the chords they stand on. */
function phrasesOf({ bars }: Form, pieces: Pieces): (Phrase & { readonly ground: readonly number[] })[] {
  return [0, 2, 4, 6].map((i) => {
    const two = bars.slice(i, i + 2).map(({ piece, by }) => ({ by, ...pieces[piece]! }));
    return { steps: two.flatMap(({ steps, by }) => steps.map((s) => s + by)), lengths: two.flatMap(({ lengths }) => lengths), ground: two.flatMap(({ chords, by }) => chords.map((c) => c + by)) };
  });
}

function worthOf({ pieces: parts, bars }: Form, pieces: Pieces, ask: TuneRequest): number {
  let score = wholeWorth(bars.map(({ piece, by }) => pieces[piece]!.steps.map((s) => s + by)), ask);
  for (const { ground, ...phrase } of phrasesOf({ pieces: parts, bars }, pieces)) score += phraseWorth(phrase, ground);
  for (const [name, { ends }] of Object.entries(parts)) {
    if (ends && !ends.includes(degree(pieces[name]!.steps.at(-1)!))) score += parts[name] === HOME ? RULES.home : RULES.end;
  }
  return score;
}

/** Makes a tune by weighing every rule at once over the whole (simulated annealing); it stops every few changes, so a screen can make one between its frames. `shared`: for bars shared note by note (rule 12). */
export function* emberTuneInSteps(ask: TuneRequest, random: Random, shared = false): Generator<undefined, RoundTune> {
  const inside = (step: number) => Math.min(ask.high, Math.max(ask.low, step));
  const form = random.pick(FORMS), names = Object.keys(form.pieces), ways = rhythmsFor(form, ask.eighths, shared);
  let best: RoundTune | null = null;
  for (let start = 0; start < SEARCH.starts; start++) {
    const rhythms = random.pick(ways);
    let now: Pieces = Object.fromEntries(Object.entries(form.pieces).map(([name, { rhythm, chords }]) =>
      [name, { lengths: rhythms[rhythm], chords: random.pick(chords), steps: rhythms[rhythm].map(() => random.int(ask.low, ask.high)) }]));
    let score = worthOf(form, now, ask);
    for (let k = 0; k < SEARCH.changes; k++) {
      if (k % SEARCH.step === 0) yield;
      const name = random.pick(names), piece = now[name]!, steps = [...piece.steps], kind = random.int(0, 99);
      const chords = kind < 8 ? random.pick(form.pieces[name]!.chords) : piece.chords;
      for (let n = kind < 8 ? 0 : kind < 40 ? 2 : 1; n > 0; n--) {
        const i = random.int(0, steps.length - 1);
        steps[i] = random.chance(0.5) ? inside(steps[i]! + (random.chance(0.5) ? 1 : -1)) : random.int(ask.low, ask.high);
      }
      const other: Pieces = { ...now, [name]: { ...piece, steps, chords } }, then = worthOf(form, other, ask);
      const heat = SEARCH.heat * (1 - k / SEARCH.changes) ** 2 + SEARCH.cold;
      if (then < score && !random.chance(Math.exp((then - score) / heat))) continue;
      now = other;
      score = then;
    }
    if (!best || score > best.score) best = { phrases: phrasesOf(form, now).map(({ steps, lengths }) => ({ steps, lengths })), score };
  }
  return best!;
}
