/**
 * One place on one scale for each thing several sources rate (core_08 rule 25). A thing is a piece or a bar; a source is an
 * exam board, a book, our own score or the plays of students. Each source is taken as a straight line over the true place
 * with a noise of its own, so a strict board and a mild one, or a grade and a chance of a wrong key, need no table between
 * them: the pieces they share say how they map, and a noisy source counts less. A source left out for a thing costs nothing,
 * so plays join as one more source the day there are any. Fitted by expectation and maximisation. Pure.
 */
import { pairwiseAccuracy, type BenchItem } from './bench';

export interface Rating {
  /** What is rated. */
  thing: string;
  source: string;
  value: number;
  /** How far the value itself may be off, on the source's own scale, where that is known (few plays of a bar). */
  error?: number;
}

export interface Source {
  ratings: number;
  /** Its value at the middle place, and what one spread of the places adds to it. */
  at: number;
  per: number;
  /** How far it strays from the place, in spreads of the places; the known error of a rating not counted. */
  noise: number;
}

export interface Places {
  /** Each thing's place (middle 0, spread 1, above it harder) and how far that may be off. */
  things: Map<string, { place: number; error: number; sources: number }>;
  sources: Map<string, Source>;
}

const STEPS = 80;
/** AX-3 provisional: a source with few ratings is expected to stray by this share of its own spread, with the say of three ratings. */
const EXPECTED_NOISE = { share: 0.4, ratings: 3 } as const;

/** Beside an exact source the others start as if they said little: started sure of itself, a score that hardly agrees with few plays could talk them down to nothing. */
const STARTS_UNSURE = 100;

/**
 * The places. `exact` names a source that strays only by the error of its ratings: with fewer than three sources nothing
 * else tells whose fault a difference is, and the plays are what the others are held against.
 */
export function fitPlaces(ratings: readonly Rating[], options: { exact?: string } = {}): Places {
  const things = [...new Set(ratings.map((r) => r.thing))];
  const names = [...new Set(ratings.map((r) => r.source))];
  const thingAt = new Map(things.map((t, i) => [t, i]));
  // an exact source's step is never under its own spread (its errors taken out), or a source that hardly agrees with few plays would take their place
  const sources = names.map((name) => {
    const own = ratings.filter((r) => r.source === name).map((r) => ({ thing: thingAt.get(r.thing)!, value: r.value, known: (r.error ?? 0) ** 2 }));
    const at = own.reduce((s, r) => s + r.value, 0) / own.length;
    const known = own.reduce((s, r) => s + r.known, 0) / own.length;
    const spread = Math.max(1e-6, own.reduce((s, r) => s + (r.value - at) ** 2, 0) / own.length - known);
    return { name, own, at, per: Math.sqrt(spread), noise: name === options.exact ? 0 : (options.exact === undefined ? EXPECTED_NOISE.share ** 2 : STARTS_UNSURE) * spread, expected: EXPECTED_NOISE.share ** 2 * spread, least: 1e-4 * spread, leastPer: name === options.exact ? Math.sqrt(spread) : 0 };
  });
  const place = new Array<number>(things.length).fill(0);
  const unsure = new Array<number>(things.length).fill(1);
  for (let step = 0; step < STEPS; step++) {
    const weight = new Array<number>(things.length).fill(1);
    const sum = new Array<number>(things.length).fill(0);
    for (const s of sources) {
      for (const r of s.own) {
        const trust = 1 / Math.max(s.least, s.noise + r.known);
        weight[r.thing]! += s.per * s.per * trust;
        sum[r.thing]! += s.per * trust * (r.value - s.at);
      }
    }
    for (let i = 0; i < things.length; i++) {
      place[i] = sum[i]! / weight[i]!;
      unsure[i] = 1 / weight[i]!;
    }
    // the scale of the places is free: held at middle 0, spread 1
    const middle = place.reduce((s, p) => s + p, 0) / things.length;
    const size = Math.sqrt(place.reduce((s, p, i) => s + (p - middle) ** 2 + unsure[i]!, 0) / things.length);
    for (let i = 0; i < things.length; i++) {
      place[i] = (place[i]! - middle) / size;
      unsure[i]! /= size * size;
    }
    for (const s of sources) {
      let n = 0, x = 0, xx = 0, y = 0, xy = 0;
      for (const r of s.own) {
        const trust = 1 / Math.max(s.least, s.noise + r.known);
        n += trust;
        x += trust * place[r.thing]!;
        xx += trust * (place[r.thing]! ** 2 + unsure[r.thing]!);
        y += trust * r.value;
        xy += trust * r.value * place[r.thing]!;
      }
      const bend = n * xx - x * x;
      if (bend > 0) s.per = Math.max(s.leastPer, (n * xy - x * y) / bend);
      s.at = (y - s.per * x) / n;
      if (s.name === options.exact) continue;
      const stray = s.own.reduce((sum, r) => sum + (r.value - s.at - s.per * place[r.thing]!) ** 2 + s.per ** 2 * unsure[r.thing]! - r.known, 0);
      s.noise = Math.max(s.least, (Math.max(0, stray) + EXPECTED_NOISE.ratings * s.expected) / (s.own.length + EXPECTED_NOISE.ratings));
    }
  }
  const rated = new Array<number>(things.length).fill(0);
  for (const s of sources) for (const r of s.own) rated[r.thing]!++;
  return {
    things: new Map(things.map((t, i) => [t, { place: place[i]!, error: Math.sqrt(unsure[i]!), sources: rated[i]! }])),
    sources: new Map(sources.map((s) => [s.name, { ratings: s.own.length, at: s.at, per: s.per, noise: s.per > 0 ? Math.sqrt(s.noise) / s.per : Infinity }])),
  };
}

export interface HiddenSource {
  source: string;
  things: number;
  pairs: number;
  /** How often two things stand in the hidden source's order by `alone`, and by the places fitted without it. */
  alone: number;
  joined: number;
}

/** AX-3 provisional: ratings a source needs on things another source rates too, before its order is asked of the others. */
export const HIDDEN_MIN = 30;

/** Each source hidden in turn and its order asked of the others joined, beside `alone`, one source by itself: whether joining pays. */
export function hiddenSources(ratings: readonly Rating[], alone: string): HiddenSource[] {
  const score = new Map(ratings.filter((r) => r.source === alone).map((r) => [r.thing, r.value]));
  return [...new Set(ratings.map((r) => r.source))].filter((s) => s !== alone).sort().flatMap((source) => {
    const rest = ratings.filter((r) => r.source !== source);
    const joinable = new Set(rest.filter((r) => r.source !== alone).map((r) => r.thing));
    const asked = ratings.filter((r) => r.source === source && joinable.has(r.thing) && score.has(r.thing));
    if (asked.length < HIDDEN_MIN) return [];
    const { things } = fitPlaces(rest);
    const labels = asked.map((r) => r.value);
    const joined = pairwiseAccuracy(labels, asked.map((r) => things.get(r.thing)!.place));
    return [{ source, things: asked.length, pairs: joined.pairs, joined: joined.accuracy, alone: pairwiseAccuracy(labels, asked.map((r) => score.get(r.thing)!)).accuracy }];
  });
}

/** The things whose `source` rating stands farthest from where the others put them, in errors of that distance. */
export function farthest(ratings: readonly Rating[], source: string, most = 10): { thing: string; by: number; errors: number }[] {
  const all = fitPlaces(ratings);
  const others = fitPlaces(ratings.filter((r) => r.source !== source));
  const own = all.sources.get(source);
  if (!own || !(own.per > 0)) return [];
  const pairs = ratings.flatMap((r) => {
    const there = others.things.get(r.thing);
    return r.source === source && there && there.sources >= 2 ? [{ thing: r.thing, value: (r.value - own.at) / own.per, there }] : [];
  });
  if (pairs.length === 0) return [];
  return pairs
    .map(({ thing, value, there }) => ({ thing, by: value - there.place, errors: (value - there.place) / Math.hypot(own.noise, there.error) }))
    .sort((a, b) => Math.abs(b.errors) - Math.abs(a.errors))
    .slice(0, most);
}

export const OUR_SCORE = 'our score';
/** AX-3 provisional: added before the logarithm, so the easiest pieces are not pulled far apart. */
const SCORE_FROM = 5;

/** The ratings of a labelled set: every grader's grade, and once per piece our score, as a logarithm since a grade is a step that grows with the score. */
export function gradeRatings(items: readonly BenchItem[]): Rating[] {
  const scores = new Map(items.flatMap((i) => (i.piece ? [[i.piece, i.measures['score']!] as const] : [])));
  return [
    ...items.flatMap((i): Rating[] => (i.piece ? [{ thing: i.piece, source: i.book, value: i.label }] : [])),
    ...[...scores].map(([thing, score]): Rating => ({ thing, source: OUR_SCORE, value: Math.log(score + SCORE_FROM) })),
  ];
}

export function placesReport(ratings: readonly Rating[], alone: string): string[] {
  const { sources } = fitPlaces(ratings);
  const hidden = hiddenSources(ratings, alone);
  if (hidden.length === 0) return [];
  const pairs = hidden.reduce((n, h) => n + h.pairs, 0);
  const pooled = (of: 'alone' | 'joined') => (hidden.reduce((s, h) => s + h[of] * h.pairs, 0) / pairs).toFixed(3);
  return [
    'One place for each piece from every source together (how far a source strays from it, 1 is the spread of the pieces):',
    ...[...sources].sort((a, b) => a[1].noise - b[1].noise).map(([name, s]) => `  ${name}: ${s.noise.toFixed(2)}; ${s.ratings} pieces`),
    `Each source hidden and its order of two pieces asked of the others joined, and of ${alone}:`,
    ...hidden.map((h) => `  ${h.source}: joined ${h.joined.toFixed(3)}, ${alone} ${h.alone.toFixed(3)}; ${h.things} pieces`),
    `  every source: joined ${pooled('joined')}, ${alone} ${pooled('alone')}`,
    `Farthest from where the others put them (${alone}, in errors):`,
    ...farthest(ratings, alone).map((f) => `  ${f.thing}: ${f.by > 0 ? 'too hard' : 'too easy'} by ${Math.abs(f.errors).toFixed(1)}`),
  ];
}
