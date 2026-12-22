/**
 * The simulated learner's numbers fitted to a player's own first answers (ft_1_71): how much of a new thing comes right, how
 * fast practice makes it better, how long it lasts, how often a known thing slips. Each theory of memory is fitted on its own,
 * by its own code (`memoryOf`); the numbers it cannot tell from little play stay near the file's (a prior). What makes a fit
 * worth using is that it foretells the next week's first answers, which it has not seen, better than last week's shares do.
 * Pure. `AX-3 provisional:` the priors, `TOGETHER` and `FIT_RULES`.
 */
import { LEARNER_THEORIES, memoryOf, type LearnerNumbers, type LearnerTheory, type SkillKind } from '../../src/core/autoplay/learner';
import type { PracticeRecord } from '../../src/core/trainer/noteBook';
import { coldBarsOf } from '../../src/core/progression/coldBars';
import type { RealPlay } from './realPlay';

/** One day of a thing: its first answer (or a bar's first play, its notes together), and how often it was practised that day. */
export interface DayOfThing {
  readonly day: number;
  readonly of: number;
  readonly right: number;
  readonly practised: number;
}

/** Each thing's days, oldest first. */
export type Things = ReadonlyMap<string, readonly DayOfThing[]>;

export interface LearnerFit {
  /** The share of a thing just met that comes right. */
  readonly start: number;
  /** How fast practice makes it better, in times of the file's gains. */
  readonly speed: number;
  /** How long it lasts, in times of the file's. */
  readonly keep: number;
  /** The share of first tries that go wrong however well a thing is known. */
  readonly slip: number;
  /** The share of things the player knew before the record begins. */
  readonly known: number;
}

export const FIT_RULES = {
  /** Weeks at the end of the record that are foretold, each from the days before it. */
  weeks: 3,
  /** First answers a fit needs before the week it foretells, and those of that week. */
  leastSeen: 100,
  leastForetold: 20,
} as const;

/** How far the notes of one bar go right or wrong together: a bar of eight notes says less than eight answers. */
const TOGETHER = 0.4;
/** Practice of a thing beyond this many times a day is read as this many. */
const MOST_A_DAY = 60;

const dayNumberOf = (day: string) => Date.parse(`${day}T00:00:00Z`) / 86_400_000;
const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));
const sum = (values: readonly number[]) => values.reduce((a, b) => a + b, 0);

/** What is read (`facts`): the practice record's items by day. */
export function factsOf(record: PracticeRecord): Things {
  return new Map(Object.entries(record.items).map(([item, { days, cold }]) => [item, Object.entries(days).sort(([a], [b]) => a.localeCompare(b)).flatMap(([day, [asked]]) => {
    const first = cold?.[day];
    // a day from before first answers were kept is practice only
    return [{ day: dayNumberOf(day), of: first ? 1 : 0, right: first?.[0] ?? 0, practised: Math.min(asked, MOST_A_DAY) }];
  })]));
}

/** What the fingers learn (`fingers`): each bar of each piece by day. */
export function barsOf({ log, dayOf }: Pick<RealPlay, 'log' | 'dayOf'>): Things {
  const pieces = new Set([...log.bars, ...(log.coldBars ?? [])].map((b) => b.pieceId));
  const things = new Map<string, DayOfThing[]>();
  for (const piece of pieces) {
    for (const cold of coldBarsOf(log, piece, dayOf)) {
      const key = `${piece} ${cold.bar}`;
      things.set(key, [...(things.get(key) ?? []), { day: dayNumberOf(dayOf(cold.at)), of: cold.notes, right: cold.firstTry, practised: Math.min(cold.plays ?? 1, MOST_A_DAY) }]);
    }
  }
  return things;
}

/** The file's numbers of one theory and skill with a fit's speed and lasting put into them. */
export function fittedMemory(n: LearnerNumbers['memories'][SkillKind], { speed, keep }: Pick<LearnerFit, 'speed' | 'keep'>): LearnerNumbers['memories'][SkillKind] {
  const times = <T extends { value: number }>(number: T, factor: number, low: number, high: number) => ({ ...number, value: clamp(number.value * factor, low, high), from: 'fitted' as const });
  const two = n['two-store'], one = n['known-or-not'];
  return {
    fading: { gain: times(n.fading.gain, speed, 0, 5), decay: times(n.fading.decay, 1 / keep, 0, 3) },
    'two-store': { ...two, fastGain: times(two.fastGain, speed, 0, 1), slowGain: times(two.slowGain, speed, 0, 1), fastHalfLifeDays: times(two.fastHalfLifeDays, keep, 0.01, 10_000), slowHalfLifeDays: times(two.slowHalfLifeDays, keep, 0.01, 10_000) },
    'known-or-not': { ...one, learnChance: times(one.learnChance, speed, 0, 1), firstLifeDays: times(one.firstLifeDays, keep, 0.01, 10_000) },
  };
}

/**
 * The chance that a thing is known, day by day, by the all-or-none theory: `memoryOf` plays it with dice, so its chance is
 * worked out here over all it could have done. By days known: `clicked` holds the chance of a thing that clicked when last
 * practised, `renewed` of one that was known already and keeps the longer of its two lives, `lost` of one not known.
 */
function knownChances(n: LearnerNumbers['memories'][SkillKind]['known-or-not'], days: readonly DayOfThing[], rightWhen: { known: number; unknown: number }, seen: (day: DayOfThing) => boolean): number[] {
  const MOST = 30;
  const none = () => new Array<number>(MOST + 1).fill(0);
  let clicked = none(), renewed = none(), lost = none();
  lost[0] = 1;
  let before: number | null = null;
  return days.map((d) => {
    const gap = before === null ? 0 : d.day - before;
    before = d.day;
    const gone = (k: number) => 1 - Math.exp(-gap / Math.max(0.01, n.firstLifeDays.value * n.lifeGrowth.value ** (k - 1)));
    for (let k = 1; k <= MOST; k++) {
      const [fromClick, fromRenewed] = [clicked[k]! * gone(k), renewed[k]! * gone(k) * gone(Math.max(1, k - 1))];
      clicked[k]! -= fromClick;
      renewed[k]! -= fromRenewed;
      lost[k]! += fromClick + fromRenewed;
    }
    const chance = sum(clicked) + sum(renewed);
    if (d.of === 1 && seen(d)) {
      // one answer tells whether the thing was known; a bar's notes are known or not each on its own, so they tell less
      const [ifKnown, ifNot] = d.right === 1 ? [rightWhen.known, rightWhen.unknown] : [1 - rightWhen.known, 1 - rightWhen.unknown];
      const all = chance * ifKnown + (1 - chance) * ifNot;
      const told = (parts: readonly number[], likely: number) => parts.map((p) => (p * likely) / all);
      if (all > 0) [clicked, renewed, lost] = [told(clicked, ifKnown), told(renewed, ifKnown), told(lost, ifNot)];
    }
    const clicks = 1 - (1 - Math.min(1, n.learnChance.value)) ** d.practised;
    const [nextClicked, nextRenewed] = [none(), none()];
    for (let k = 0; k <= MOST; k++) {
      nextRenewed[Math.min(MOST, k + 1)]! += clicked[k]! + renewed[k]!;
      nextClicked[Math.min(MOST, k + 1)]! += lost[k]! * clicks;
    }
    [clicked, renewed, lost] = [nextClicked, nextRenewed, lost.map((p) => p * (1 - clicks))];
    return chance;
  });
}

/** The chance of right at each first answer of a thing that was new when the record began. */
export function chancesOf(theory: LearnerTheory, numbers: LearnerNumbers['memories'][SkillKind], fit: LearnerFit, days: readonly DayOfThing[], seen: (day: DayOfThing) => boolean = () => true): number[] {
  const n = fittedMemory(numbers, fit), top = 1 - fit.slip, start = Math.min(top, fit.start);
  if (theory === 'known-or-not') return knownChances(n[theory], days, { known: top, unknown: start }, seen).map((known) => start + (top - start) * known);
  const memory = memoryOf(theory, n, 1, () => 0);
  return days.map(({ day, practised }) => {
    const chance = start + (top - start) * memory.strength('', day);
    for (let i = 0; i < practised; i++) memory.practise('', day);
    return chance;
  });
}

const logLikely = (chance: number, { of, right }: DayOfThing) => {
  const p = clamp(chance, 0.001, 0.999);
  return of === 0 ? 0 : (right * Math.log(p) + (of - right) * Math.log(1 - p)) / (1 + (of - 1) * TOGETHER);
};

/** How likely a thing's days make it new or known from before, as logarithms. */
function bothWays(days: readonly DayOfThing[], chances: readonly number[], fit: LearnerFit, seen: (day: DayOfThing) => boolean) {
  const over = (chance: (i: number) => number) => sum(days.map((d, i) => (seen(d) ? logLikely(chance(i), d) : 0)));
  return { asNew: Math.log(1 - fit.known) + over((i) => chances[i]!), asKnown: Math.log(fit.known) + over(() => 1 - fit.slip) };
}

const logit = (p: number) => Math.log(p / (1 - p));
const share = (x: number) => 1 / (1 + Math.exp(-x));

/** Fits one theory to the days before `until`: the likeliest numbers, held near the file's where play says little. */
export function fitLearner(theory: LearnerTheory, numbers: LearnerNumbers, skill: SkillKind, things: Things, until = Infinity): LearnerFit {
  const seen = (d: DayOfThing) => d.day < until;
  const past = [...things.values()].map((days) => days.filter(seen)).filter((days) => days.length > 0);
  const { startRight, slipShare } = numbers.numbers;
  const middle = [logit(startRight.value), 0, 0, Math.log(slipShare.value), logit(0.25)];
  const spread = [0.7, 0.8, 1, 0.7, 1.2];
  const fitAt = (x: readonly number[]): LearnerFit => ({ start: share(x[0]!), speed: Math.exp(x[1]!), keep: Math.exp(x[2]!), slip: Math.min(0.5, Math.exp(x[3]!)), known: clamp(share(x[4]!), 0.001, 0.999) });
  const cost = (x: readonly number[]) => {
    const fit = fitAt(x);
    const likely = sum(past.map((days) => {
      const { asNew, asKnown } = bothWays(days, chancesOf(theory, numbers.memories[skill], fit, days), fit, seen);
      const most = Math.max(asNew, asKnown);
      return most + Math.log(Math.exp(asNew - most) + Math.exp(asKnown - most));
    }));
    return -likely + sum(x.map((v, i) => ((v - middle[i]!) / spread[i]!) ** 2 / 2));
  };
  // a compass search: a step either way on each number, halved when none helps
  let best = middle, least = cost(best);
  for (let step = 1; step > 0.04;) {
    let moved = false;
    for (let i = 0; i < best.length; i++) {
      for (const way of [1, -1]) {
        const tried = best.map((v, j) => (j === i ? v + way * step * spread[i]! : v)), costs = cost(tried);
        if (costs < least - 1e-6) [best, least, moved] = [tried, costs, true];
      }
    }
    if (!moved) step /= 2;
  }
  return fitAt(best);
}

/** The chance of right at each day of a thing from `until` on, from what was seen before it and the practice since. */
function foretell(theory: LearnerTheory, numbers: LearnerNumbers, skill: SkillKind, fit: LearnerFit, days: readonly DayOfThing[], until: number): number[] {
  const seen = (d: DayOfThing) => d.day < until;
  const chances = chancesOf(theory, numbers.memories[skill], fit, days, seen);
  const { asNew, asKnown } = bothWays(days, chances, fit, seen);
  // a thing met only now was not known from before by anything the record says: the share of such things stands
  const known = 1 / (1 + Math.exp(asNew - asKnown));
  return days.flatMap((d, i) => (seen(d) ? [] : [known * (1 - fit.slip) + (1 - known) * chances[i]!]));
}

/** What a player who only repeated last week would do: each thing's own share right that week, one answer at the week's share added. */
function lastWeeks(things: Things, until: number): (item: string) => number {
  const week = (days: readonly DayOfThing[]) => days.filter((d) => d.day < until && d.day >= until - 7);
  const all = [...things.values()].flatMap(week), usual = all.length === 0 ? 0.5 : sum(all.map((d) => d.right)) / Math.max(1, sum(all.map((d) => d.of)));
  return (item) => {
    const own = week(things.get(item) ?? []);
    return (sum(own.map((d) => d.right)) + usual) / (sum(own.map((d) => d.of)) + 1);
  };
}

export interface Foretold {
  readonly answers: number;
  /** The mean squared miss of the fit, and of last week's shares; smaller is better. */
  readonly fit: number;
  readonly lastWeek: number;
  /** The weeks foretold, and those in which the fit missed by less. */
  readonly weeks: number;
  readonly ahead: number;
}

/** A fit is worth using when it was ahead in every week foretold, two at least: by luck alone that is one time in four or eight. */
export const worthUsing = ({ weeks, ahead }: Foretold): boolean => weeks >= 2 && ahead === weeks;

export type TheoryFits = Readonly<Record<LearnerTheory, { fit: LearnerFit; foretold: Foretold }>>;

/** The theory that foretold best among those worth using; null when none was. */
export function bestTheory(fits: TheoryFits): LearnerTheory | null {
  const worth = LEARNER_THEORIES.filter((t) => worthUsing(fits[t].foretold)).sort((a, b) => fits[a].foretold.fit - fits[b].foretold.fit);
  return worth[0] ?? null;
}

/**
 * The learner's numbers with a player's own in place of the guesses, for the skills whose fit is worth using. The three
 * theories share one start and one share of slips: those of the theory that foretold best, on what is read before what the
 * fingers do.
 */
export function withFits(numbers: LearnerNumbers, fits: Readonly<Partial<Record<SkillKind, TheoryFits | null>>>): LearnerNumbers {
  let out = numbers;
  for (const skill of ['fingers', 'facts'] as const) {
    const found = fits[skill], best = found ? bestTheory(found) : null;
    if (!found || !best) continue;
    const own = Object.fromEntries(LEARNER_THEORIES.map((t) => [t, worthUsing(found[t].foretold) ? fittedMemory(numbers.memories[skill], found[t].fit)[t] : numbers.memories[skill][t]])) as typeof numbers.memories.facts;
    const { start, slip } = found[best].fit;
    out = {
      ...out, memories: { ...out.memories, [skill]: own },
      numbers: { ...out.numbers, startRight: { ...out.numbers.startRight, value: start, from: 'fitted' }, slipShare: { ...out.numbers.slipShare, value: slip, from: 'fitted' } },
    };
  }
  return out;
}

const share2 = (v: number) => `${Math.round(100 * v)}%`;

/** What the fit of one skill says, in lines. */
export function fitReport(name: string, fits: TheoryFits | null): string[] {
  if (!fits) return [`${name}: too little play yet (two weeks after the first ${FIT_RULES.leastSeen} first answers)`];
  const best = bestTheory(fits);
  return [
    `${name}: ${best ? "the fit foretells better than last week's shares do" : "no fit foretells better than last week's shares do in every week: the file's numbers stay"}`,
    ...LEARNER_THEORIES.map((t) => {
      const { fit, foretold } = fits[t];
      return `  ${t}: a new thing right ${share2(fit.start)}, learns ${fit.speed.toFixed(1)} times and keeps ${fit.keep.toFixed(1)} times as the file says, slips ${share2(fit.slip)}, knew ${share2(fit.known)} before; ahead of last week's shares in ${foretold.ahead} of ${foretold.weeks} weeks (miss ${foretold.fit.toFixed(3)} against ${foretold.lastWeek.toFixed(3)}, ${foretold.answers} answers)`;
    }),
  ];
}

/** The first days of the weeks that can be foretold: enough first answers before each and in it; fewer than two say nothing. */
function weeksOf(things: Things): number[] {
  const asked = [...things.values()].flat().filter((d) => d.of > 0);
  const end = asked.reduce((last, d) => Math.max(last, d.day), 0) + 1;
  const weeks = Array.from({ length: FIT_RULES.weeks }, (_, i) => end - 7 * (i + 1))
    .filter((until) => asked.filter((d) => d.day < until).length >= FIT_RULES.leastSeen && asked.filter((d) => d.day >= until && d.day < until + 7).length >= FIT_RULES.leastForetold);
  return weeks.length < 2 ? [] : weeks;
}

/** One theory's fit over the whole record, and how it foretells the last weeks from the days before them; null with too little play. */
export function fitTheory(theory: LearnerTheory, numbers: LearnerNumbers, skill: SkillKind, things: Things): { fit: LearnerFit; foretold: Foretold } | null {
  const byWeek = weeksOf(things).map((until) => {
    const fit = fitLearner(theory, numbers, skill, things, until), before = lastWeeks(things, until);
    return [...things].flatMap(([item, days]) => {
      const upTo = days.filter((d) => d.day < until + 7), chances = foretell(theory, numbers, skill, fit, upTo, until);
      return upTo.filter((d) => d.day >= until).flatMap((d, i) => (d.of === 0 ? [] : [{ own: (d.right / d.of - chances[i]!) ** 2, last: (d.right / d.of - before(item)) ** 2 }]));
    });
  });
  if (byWeek.length === 0) return null;
  const all = byWeek.flat(), miss = (misses: typeof all, which: 'own' | 'last') => sum(misses.map((m) => m[which])) / misses.length;
  return {
    fit: fitLearner(theory, numbers, skill, things),
    foretold: { answers: all.length, fit: miss(all, 'own'), lastWeek: miss(all, 'last'), weeks: byWeek.length, ahead: byWeek.filter((week) => miss(week, 'own') < miss(week, 'last')).length },
  };
}

export function fitTheories(numbers: LearnerNumbers, skill: SkillKind, things: Things): TheoryFits | null {
  const [fading, twoStore, known] = LEARNER_THEORIES.map((theory) => fitTheory(theory, numbers, skill, things));
  return fading && twoStore && known ? { fading, 'two-store': twoStore, 'known-or-not': known } : null;
}
