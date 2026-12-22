/**
 * The simulated learner's numbers fitted to a player's own first answers (ft_1_71 rule 10): how much of a new thing comes
 * right, how fast practice makes it better, how long it lasts, how often a known thing slips. Each theory of memory is fitted by
 * its own code (`memoryOf`); numbers that little play cannot tell stay near the file's (a prior). What makes a fit worth using
 * is that it foretells the weeks it has not seen better than every rival that knows nothing of learning, and than the file's
 * own numbers. Pure. `AX-3 provisional:` the priors, `TOGETHER` and `FIT_RULES`.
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
  const lives = none().map((_, k) => Math.max(0.01, n.firstLifeDays.value * n.lifeGrowth.value ** (k - 1)));
  return days.map((d, i) => {
    const gap = i === 0 ? 0 : d.day - days[i - 1]!.day, most = Math.min(MOST, i);
    let shorter = 0;
    for (let k = 1; k <= most; k++) {
      const gone = 1 - Math.exp(-gap / lives[k]!), both = gone * (k === 1 ? gone : shorter);
      shorter = gone;
      const [fromClick, fromRenewed] = [clicked[k]! * gone, renewed[k]! * both];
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
    for (let k = 0; k <= most; k++) {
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

/** How the numbers are searched: each as an unbounded one, round the file's, with how far from it is still likely. */
const middleOf = ({ numbers: { startRight, slipShare } }: LearnerNumbers) => [logit(startRight.value), 0, 0, Math.log(slipShare.value), logit(0.25)];
const SPREAD = [0.7, 0.8, 1, 1.2, 1.2];
const fitOf = (x: readonly number[]): LearnerFit => ({ start: share(x[0]!), speed: Math.exp(x[1]!), keep: Math.exp(x[2]!), slip: Math.min(0.5, Math.exp(x[3]!)), known: clamp(share(x[4]!), 0.001, 0.999) });
const pointOf = (f: LearnerFit) => [logit(clamp(f.start, 0.001, 0.999)), Math.log(f.speed), Math.log(f.keep), Math.log(f.slip), logit(f.known)];
const NAMES: readonly (keyof LearnerFit)[] = ['start', 'speed', 'keep', 'slip', 'known'];

/** The file's own numbers as a fit. */
export const unfitted = (numbers: LearnerNumbers): LearnerFit => fitOf(middleOf(numbers));

interface Found {
  readonly fit: LearnerFit;
  readonly cost: number;
}

/** Fits one theory to the days before `until`: the likeliest numbers, held near the file's where play says little. The search begins at `from`; the numbers named in `held` stay as they are there. */
export function fitLearner(theory: LearnerTheory, numbers: LearnerNumbers, skill: SkillKind, things: Things, { until = Infinity, from = unfitted(numbers), held = [] }: { until?: number; from?: LearnerFit; held?: readonly (keyof LearnerFit)[] } = {}): Found {
  const seen = (d: DayOfThing) => d.day < until;
  const past = [...things.values()].map((days) => days.filter(seen)).filter((days) => days.length > 0);
  const middle = middleOf(numbers);
  const costOf = (x: readonly number[]) => {
    const fit = fitOf(x);
    const likely = sum(past.map((days) => {
      const { asNew, asKnown } = bothWays(days, chancesOf(theory, numbers.memories[skill], fit, days), fit, seen);
      const most = Math.max(asNew, asKnown);
      return most + Math.log(Math.exp(asNew - most) + Math.exp(asKnown - most));
    }));
    return -likely + sum(x.map((v, i) => ((v - middle[i]!) / SPREAD[i]!) ** 2 / 2));
  };
  // a compass search: a step either way on each number, halved when none helps
  let best = pointOf(from), cost = costOf(best);
  for (let step = 1; step > 0.06;) {
    let moved = false;
    for (let i = 0; i < best.length; i++) {
      if (held.includes(NAMES[i]!)) continue;
      for (const way of [1, -1]) {
        const tried = best.map((v, j) => (j === i ? v + way * step * SPREAD[i]! : v)), costs = costOf(tried);
        if (costs < cost - 1e-6) [best, cost, moved] = [tried, costs, true];
      }
    }
    if (!moved) step /= 2;
  }
  return { fit: fitOf(best), cost };
}

type Fits = Readonly<Record<LearnerTheory, LearnerFit>>;
const forEachTheory = <T>(of: (theory: LearnerTheory) => T): Record<LearnerTheory, T> => ({ fading: of('fading'), 'two-store': of('two-store'), 'known-or-not': of('known-or-not') });

/**
 * The three theories fitted as the file holds them. On what is read they share one start and one share of slips: those of the
 * theory that finds the play likeliest, the others fitted again with them. On bars the slips are the file's, and the start is
 * each theory's own: it is not written, as a trial sets how much of a piece is right at first sight.
 */
function fitTogether(numbers: LearnerNumbers, skill: SkillKind, things: Things, until: number, from: Fits): Fits {
  const slip = numbers.numbers.slipShare.value;
  const own = forEachTheory((t) => fitLearner(t, numbers, skill, things, { until, ...(skill === 'fingers' ? { from: { ...from[t], slip }, held: ['slip'] } : { from: from[t] }) }));
  if (skill === 'fingers') return forEachTheory((t) => own[t].fit);
  const likeliest = [...LEARNER_THEORIES].sort((a, b) => own[a].cost - own[b].cost)[0]!, shared = own[likeliest].fit;
  return forEachTheory((t) => (t === likeliest ? shared : fitLearner(t, numbers, skill, things, { until, from: { ...own[t].fit, start: shared.start, slip: shared.slip }, held: ['start', 'slip'] }).fit));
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

/** What foretells with no idea of learning: each thing's own share right in the week before (one answer at that week's share added), and the share of everything so far. */
function plainRivals(things: Things, until: number): ((item: string) => number)[] {
  const shareOf = (days: readonly DayOfThing[], added = 0, usual = 0) => (sum(days.map((d) => d.right)) + added * usual) / Math.max(1, sum(days.map((d) => d.of)) + added);
  const past = [...things.values()].flat().filter((d) => d.day < until), week = past.filter((d) => d.day >= until - 7);
  return [
    (item) => shareOf((things.get(item) ?? []).filter((d) => d.day < until && d.day >= until - 7), 1, shareOf(week)),
    () => shareOf(past),
  ];
}

/** What a fit is held against: each thing's share last week, the share of everything so far, the file's own numbers. */
export const RIVALS = ['last week', 'all so far', 'the file'] as const;

export interface Foretold {
  readonly answers: number;
  /** The mean squared miss of the fit, and of each rival (`RIVALS`); smaller is better. */
  readonly fit: number;
  readonly rivals: readonly number[];
  /** The weeks foretold, and those in which the fit missed by less than every rival. */
  readonly weeks: number;
  readonly ahead: number;
}

/** A fit is worth using when it was ahead of every rival in every week foretold, two at least. */
export const worthUsing = ({ weeks, ahead }: Foretold): boolean => weeks >= 2 && ahead === weeks;

export type TheoryFits = Readonly<Record<LearnerTheory, { fit: LearnerFit; foretold: Foretold }>>;

/** The theories whose fit is worth using. */
const worthOf = (fits: TheoryFits) => LEARNER_THEORIES.filter((t) => worthUsing(fits[t].foretold));

/**
 * The learner's numbers with the fits worth using in place of the guesses. The start and the slips are shared by the theories,
 * so what is read is taken only when all three are worth using: a file half fitted would hold a pair no week was foretold with.
 */
export function withFits(numbers: LearnerNumbers, skill: SkillKind, fits: TheoryFits | null): LearnerNumbers {
  if (!fits || worthOf(fits).length === 0 || (skill === 'facts' && worthOf(fits).length < LEARNER_THEORIES.length)) return numbers;
  const file = numbers.memories[skill], of = <T extends LearnerTheory>(t: T) => (worthUsing(fits[t].foretold) ? fittedMemory(file, fits[t].fit)[t] : file[t]);
  const memories = { ...numbers.memories, [skill]: { fading: of('fading'), 'two-store': of('two-store'), 'known-or-not': of('known-or-not') } };
  if (skill === 'fingers') return { ...numbers, memories };
  const { start, slip } = fits.fading.fit;
  return { ...numbers, memories, numbers: { ...numbers.numbers, startRight: { ...numbers.numbers.startRight, value: start, from: 'fitted' }, slipShare: { ...numbers.numbers.slipShare, value: slip, from: 'fitted' } } };
}

const share2 = (v: number) => `${Math.round(100 * v)}%`;

/** What the fit of one skill says, in lines. */
export function fitReport(name: string, fits: TheoryFits | null): string[] {
  if (!fits) return [`${name}: too little play yet (two weeks after the first ${FIT_RULES.leastSeen} first answers)`];
  return [
    `${name}: worth using under ${worthOf(fits).length} of the ${LEARNER_THEORIES.length} theories of memory`,
    ...LEARNER_THEORIES.map((t) => {
      const { fit, foretold } = fits[t];
      const rivals = RIVALS.map((rival, i) => `${rival} ${foretold.rivals[i]!.toFixed(3)}`).join(', ');
      return `  ${t}: a new thing right ${share2(fit.start)}, learns ${fit.speed.toFixed(1)} times and keeps ${fit.keep.toFixed(1)} times as the file says, slips ${share2(fit.slip)}, knew ${share2(fit.known)} before; ahead of every rival in ${foretold.ahead} of ${foretold.weeks} weeks (miss ${foretold.fit.toFixed(3)}; ${rivals}; ${foretold.answers} answers)`;
    }),
  ];
}

/** The first days of the weeks that can be foretold, oldest first: enough first answers before each and in it; fewer than two say nothing. */
function weeksOf(things: Things): number[] {
  const asked = [...things.values()].flat().filter((d) => d.of > 0);
  const end = asked.reduce((last, d) => Math.max(last, d.day), 0) + 1;
  const weeks = Array.from({ length: FIT_RULES.weeks }, (_, i) => end - 7 * (i + 1))
    .filter((until) => asked.filter((d) => d.day < until).length >= FIT_RULES.leastSeen && asked.filter((d) => d.day >= until && d.day < until + 7).length >= FIT_RULES.leastForetold);
  return weeks.length < 2 ? [] : weeks.reverse();
}

/**
 * The three theories fitted to the whole record, and how fits made the same way from the days before each of the last weeks
 * foretell it; null with too little play. How often a thing was practised in the week foretold is known to the fits and to the
 * file's numbers alike, its answers to none.
 */
export function fitTheories(numbers: LearnerNumbers, skill: SkillKind, things: Things): TheoryFits | null {
  const weeks = weeksOf(things);
  if (weeks.length === 0) return null;
  const file = unfitted(numbers);
  let fits: Fits = forEachTheory(() => file);
  const misses: Record<LearnerTheory, { own: number; rivals: number[] }[][]> = { fading: [], 'two-store': [], 'known-or-not': [] };
  for (const until of weeks) {
    // each week's search begins where the week before ended, never where a later one did
    fits = fitTogether(numbers, skill, things, until, fits);
    const plain = plainRivals(things, until);
    for (const theory of LEARNER_THEORIES) {
      misses[theory].push([...things].flatMap(([item, days]) => {
        const upTo = days.filter((d) => d.day < until + 7);
        const [own, unchanged] = [fits[theory], file].map((fit) => foretell(theory, numbers, skill, fit, upTo, until));
        return upTo.filter((d) => d.day >= until).flatMap((d, i) => (d.of === 0 ? [] : [{ own: (d.right / d.of - own![i]!) ** 2, rivals: [...plain.map((rival) => rival(item)), unchanged![i]!].map((chance) => (d.right / d.of - chance) ** 2) }]));
      }));
    }
  }
  fits = fitTogether(numbers, skill, things, Infinity, fits);
  const mean = (values: readonly number[]) => sum(values) / values.length;
  return forEachTheory((theory) => {
    const all = misses[theory].flat();
    const ahead = misses[theory].filter((week) => RIVALS.every((_, r) => mean(week.map((m) => m.own)) < mean(week.map((m) => m.rivals[r]!)))).length;
    return { fit: fits[theory], foretold: { answers: all.length, fit: mean(all.map((m) => m.own)), rivals: RIVALS.map((_, r) => mean(all.map((m) => m.rivals[r]!))), weeks: weeks.length, ahead } };
  });
}
