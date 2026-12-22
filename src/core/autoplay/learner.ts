/**
 * A simulated learner (ft_1_71): a student who gets better with practice, forgets with days away and never stops slipping.
 * Three rival theories of memory play the same student, so a result can be read only where all three agree (rule 2); none of
 * them is the game's own recall formula (FSRS), which would approve of everything built on it (rule 3). Every number comes
 * from one file (`content/dev/learners.json`) that says where each is from, so numbers fitted to real play replace the
 * guesses with no change here (rule 4). Pure and seeded; time is days, with fractions inside a day.
 */
import { z } from 'zod';
import { mulberry32 } from '../random';
import { abilityGrade, type AbilityGrade } from './grades';

export const LEARNER_THEORIES = ['fading', 'two-store', 'known-or-not'] as const;
export type LearnerTheory = (typeof LEARNER_THEORIES)[number];

/** What is learned: things read (a note, a length, an interval) or bars got into the fingers; they grow and fade apart. */
export type SkillKind = 'facts' | 'fingers';

const number = (min: number, max: number) => z.strictObject({ value: z.number().min(min).max(max), from: z.enum(['invented', 'published', 'fitted']), about: z.string().min(1) });
const share = number(0, 1);
const days = number(0.01, 10_000);

/** What a theory fitted to a player may hold of its own, as each explains the same play in its own way (`numbersOf`); without them those of `numbers` hold. */
const own = { startRight: share.optional(), slipShare: share.optional(), steadyRate: number(0, 5).optional(), spreadMsKnown: number(0, 1000).optional(), thinkShareKnown: share.optional() };
const memoriesSchema = z.strictObject({
  fading: z.strictObject({ ...own, gain: number(0, 5), decay: number(0, 3) }),
  'two-store': z.strictObject({ ...own, fastGain: share, slowGain: share, fastHalfLifeDays: days, slowHalfLifeDays: days, crowding: share }),
  'known-or-not': z.strictObject({ ...own, learnChance: share, firstLifeDays: days, lifeGrowth: number(1, 10) }),
});

export const learnerNumbersSchema = z.strictObject({
  schemaVersion: z.literal(1),
  note: z.string(),
  numbers: z.strictObject({
    slipShare: share, startRight: share, startSpread: share, speedSpread: number(0, 2), steadyRate: number(0, 5),
    spreadMsNew: number(0, 1000), spreadMsKnown: number(0, 1000), thinkShareNew: share, thinkShareKnown: share, comfortNew: number(0.1, 30), comfortKnown: number(0.1, 30),
  }),
  memories: z.strictObject({ facts: memoriesSchema, fingers: memoriesSchema }),
});

export type LearnerNumbers = z.infer<typeof learnerNumbersSchema>;

/** The numbers of `content/dev/learners.json`, checked. */
export const loadLearnerNumbers = (json: unknown): LearnerNumbers => learnerNumbersSchema.parse(json);

/** The numbers a learner of a theory goes by in a skill: the file's, with the theory's own in their place. */
export function numbersOf(n: LearnerNumbers, skill: SkillKind, theory: LearnerTheory): LearnerNumbers['numbers'] {
  const { numbers } = n, { startRight = numbers.startRight, slipShare = numbers.slipShare, steadyRate = numbers.steadyRate, spreadMsKnown = numbers.spreadMsKnown, thinkShareKnown = numbers.thinkShareKnown } = n.memories[skill][theory];
  return { ...numbers, startRight, slipShare, steadyRate, spreadMsKnown, thinkShareKnown };
}

/** How the hands play a thing as steady as `steady` (0 just met, 1 known well): the scatter, the share of steps they stop to think before, and for how long. */
export function handsAt(numbers: Pick<LearnerNumbers['numbers'], 'spreadMsNew' | 'spreadMsKnown' | 'thinkShareNew' | 'thinkShareKnown'>, steady: number): Pick<AbilityGrade, 'spreadMs' | 'hesitateShare'> & { hesitateMs: [number, number] } {
  const between = (fresh: number, known: number) => fresh + (known - fresh) * steady;
  return {
    spreadMs: between(numbers.spreadMsNew.value, numbers.spreadMsKnown.value),
    hesitateShare: between(numbers.thinkShareNew.value, numbers.thinkShareKnown.value),
    hesitateMs: [Math.round(between(1200, 200)), Math.round(between(3000, 500))],
  };
}

/** The memory steadiness grows by: always bit by bit, so an all-or-none learner's hands do not turn steady in one go. */
export const steadyMemoryOf = (theory: LearnerTheory, n: LearnerNumbers['memories'][SkillKind], speed: number, random: () => number): Memory => memoryOf(theory === 'known-or-not' ? 'fading' : theory, n, speed, random);

/** The numbers with some set otherwise (`spreadMsKnown=30`), to see whether an answer hangs on an invented one; a start or slips set so hold for every theory, its own from a fit too. */
export function withLearnerNumbers(numbers: LearnerNumbers, changes: readonly string[]): LearnerNumbers {
  const known = new Map(Object.entries(numbers.numbers));
  const changed = changes.map((change) => {
    const [name = '', value = ''] = change.split('=');
    const before = known.get(name);
    if (!before || value.trim() === '' || !Number.isFinite(Number(value))) throw new Error(`set one of ${[...known.keys()].join(', ')} to a number, such as spreadMsKnown=30, not ${change}`);
    return [name, { ...before, value: Number(value), from: 'invented' }] as const;
  });
  const set = new Set(changed.map(([name]) => name));
  const without = (skill: SkillKind) => Object.fromEntries(Object.entries(numbers.memories[skill]).map(([theory, memory]) => [theory, Object.fromEntries(Object.entries(memory).filter(([name]) => !set.has(name)))]));
  return loadLearnerNumbers({ ...numbers, numbers: { ...numbers.numbers, ...Object.fromEntries(changed) }, memories: { facts: without('facts'), fingers: without('fingers') } });
}

/** How well each thing is remembered: 0 as when first met, 1 as good as it gets. */
export interface Memory {
  strength(item: string, day: number): number;
  practise(item: string, day: number): void;
}

type Numbers<T extends LearnerTheory> = LearnerNumbers['memories']['facts'][T];

/** Every practice leaves a trace that fades with its age; the traces add up. A day's practice is kept as one entry. */
function fadingMemory({ gain, decay }: Numbers<'fading'>, speed: number): Memory {
  const traces = new Map<string, { day: number; times: number }[]>();
  return {
    strength: (item, day) => 1 - Math.exp(-gain.value * speed * (traces.get(item) ?? []).reduce((sum, t) => sum + t.times * (1 + Math.max(0, day - t.day)) ** -decay.value, 0)),
    practise: (item, day) => {
      const all = traces.get(item) ?? [];
      const last = all.at(-1);
      if (last && Math.floor(last.day) === Math.floor(day)) Object.assign(last, { day: (last.day * last.times + day) / (last.times + 1), times: last.times + 1 });
      else all.push({ day, times: 1 });
      traces.set(item, all);
    },
  };
}

/** A quick store that empties in days and a slow one that keeps; the slow one fills best while the quick one is empty. */
function twoStoreMemory(n: Numbers<'two-store'>, speed: number): Memory {
  const stores = new Map<string, { fast: number; slow: number; day: number }>();
  const at = (item: string, day: number) => {
    const s = stores.get(item) ?? { fast: 0, slow: 0, day };
    const passed = Math.max(0, day - s.day);
    return { fast: s.fast * 0.5 ** (passed / n.fastHalfLifeDays.value), slow: s.slow * 0.5 ** (passed / n.slowHalfLifeDays.value), day };
  };
  const step = (gain: number) => Math.min(1, gain * speed);
  return {
    strength: (item, day) => {
      const s = at(item, day);
      return 1 - (1 - s.fast) * (1 - s.slow);
    },
    practise: (item, day) => {
      const s = at(item, day);
      stores.set(item, { day, fast: s.fast + (1 - s.fast) * step(n.fastGain.value), slow: s.slow + (1 - s.slow) * step(n.slowGain.value) * (1 - n.crowding.value * s.fast) });
    },
  };
}

/** A thing is known or it is not: practice may make it click, and it drops out after a life that grows with the days practised. */
function knownOrNotMemory(n: Numbers<'known-or-not'>, speed: number, random: () => number): Memory {
  const things = new Map<string, { until: number | null; days: number; lastDay: number }>();
  return {
    strength: (item, day) => {
      const until = things.get(item)?.until ?? null;
      return until !== null && day < until ? 1 : 0;
    },
    practise: (item, day) => {
      const s = things.get(item) ?? { until: null, days: 0, lastDay: -1 };
      const still = s.until !== null && day < s.until;
      if (!still && random() >= Math.min(1, n.learnChance.value * speed)) {
        things.set(item, { ...s, until: null });
        return;
      }
      const newDay = Math.floor(day) !== s.lastDay;
      const daysKnown = s.days + (newDay ? 1 : 0);
      // a new life on each new day it is practised, and when it clicks again after it dropped out, on the same day too
      const life = still && !newDay ? 0 : -Math.log(1 - random()) * n.firstLifeDays.value * n.lifeGrowth.value ** (daysKnown - 1);
      things.set(item, { until: Math.max(still ? s.until! : day, day + life), days: daysKnown, lastDay: Math.floor(day) });
    },
  };
}

/** The memory of one theory; the fitting tool (`tools/analysis/learnerFit.ts`) reads real play through the same ones. */
export function memoryOf(theory: LearnerTheory, n: LearnerNumbers['memories']['facts'], speed: number, random: () => number): Memory {
  if (theory === 'fading') return fadingMemory(n.fading, speed);
  if (theory === 'two-store') return twoStoreMemory(n['two-store'], speed);
  return knownOrNotMemory(n['known-or-not'], speed, random);
}

/** One learner of a crowd: how much of a new thing they get right and how fast they learn (1 the usual). */
export interface LearnerTraits {
  readonly startRight: number;
  readonly speed: number;
}

/** The learner number `seed` of the crowd the numbers describe: the same seed is the same learner under every theory that has no numbers of its own. */
export function drawTraits({ numbers }: Pick<LearnerNumbers, 'numbers'>, seed: number): LearnerTraits {
  const random = mulberry32(seed);
  const normal = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
  const top = 1 - numbers.slipShare.value;
  return {
    startRight: Math.min(top, Math.max(0, numbers.startRight.value + normal() * numbers.startSpread.value)),
    speed: Math.exp(normal() * numbers.speedSpread.value),
  };
}

export interface LearnerOptions {
  readonly theory: LearnerTheory;
  readonly seed: number;
  readonly skill?: SkillKind;
  /** The learner's traits (default: drawn by the seed). */
  readonly traits?: LearnerTraits;
  /** How much less often a new thing comes right than the learner's usual new thing (0 the same): the hard bars of a piece. */
  readonly harder?: (item: string) => number;
}

/** A thing counts as known when it comes right at the first try at least this often (the game's own bar for a new item, d360). */
export const KNOWN_SHARE = 0.9;

export class Learner {
  readonly traits: LearnerTraits;
  /** The share of first presses that go wrong however well a thing is known. */
  readonly slips: number;
  private readonly numbers: LearnerNumbers['numbers'];
  private readonly correct: Memory;
  private readonly steady: Memory;
  private readonly random: () => number;
  private readonly harder: (item: string) => number;

  constructor(private readonly n: LearnerNumbers, { theory, seed, skill = 'facts', traits, harder }: LearnerOptions) {
    this.harder = harder ?? (() => 0);
    this.numbers = numbersOf(n, skill, theory);
    this.slips = this.numbers.slipShare.value;
    this.traits = traits ?? drawTraits({ numbers: this.numbers }, seed);
    this.random = mulberry32(seed * 7919 + 13);
    this.correct = memoryOf(theory, n.memories[skill], this.traits.speed, this.random);
    this.steady = steadyMemoryOf(theory, n.memories[skill], this.traits.speed * this.numbers.steadyRate.value, this.random);
  }

  /** The chance that `item` comes right at the first try on `day`; slips stay however well it is known. */
  right(item: string, day: number): number {
    const top = 1 - this.slips;
    const start = Math.min(top, Math.max(0, this.traits.startRight - this.harder(item)));
    return start + (top - start) * this.correct.strength(item, day);
  }

  /** Whether `item` is known (`KNOWN_SHARE`); for one with slips of their own the line lies as near their best, or who slips often would never know a thing. */
  knows(item: string, day: number): boolean {
    return this.right(item, day) >= KNOWN_SHARE * ((1 - this.slips) / (1 - this.n.numbers.slipShare.value));
  }

  /** How steady and quick `item` is, 0 as when just met to 1. */
  steadiness(item: string, day: number): number {
    return this.steady.strength(item, day);
  }

  /**
   * How the learner plays a step that asks `items` (all at once: the weakest decides), as the auto-player's grade: right as
   * often as `right` says, scattered and stopping to think as its steadiness says.
   */
  player(items: readonly string[], day: number): AbilityGrade {
    const steady = Math.min(1, ...items.map((item) => this.steadiness(item, day)));
    return {
      ...abilityGrade(4), slipShare: 0, earlyReleaseShare: 0,
      rightShare: Math.min(1 - this.slips, ...items.map((item) => this.right(item, day))),
      ...handsAt(this.numbers, steady),
    };
  }

  practise(items: Iterable<string>, day: number): void {
    for (const item of new Set(items)) {
      this.correct.practise(item, day);
      this.steady.practise(item, day);
    }
  }
}
