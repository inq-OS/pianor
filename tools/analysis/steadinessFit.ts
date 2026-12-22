/**
 * How steady the simulated learner's hands are, fitted to a player's own Pulse runs (ft_1_71 rule 11): how far a press strays
 * from its time on a thing known well, how often they still stop there to think, and how fast hands grow steady. Each run keeps
 * the largest deviation of each of its bars (ft_1_64 rule 13), which tells a shaky hand (every bar a little off) from a stop to
 * think (a few bars far off); how well each bar was practised by then is read from the practice log. The fit is made on a plain
 * reading of those bars, then set right by the game's own: runs played by the auto-player with the numbers found are read the
 * same way, and what that reading gets wrong is taken off. Pure and seeded. `AX-3 provisional:` `STEADY_RULES`, the priors.
 */
import { abilityGrade } from '../../src/core/autoplay/grades';
import { handsAt, LEARNER_THEORIES, numbersOf, steadyMemoryOf, type LearnerNumbers, type LearnerTheory } from '../../src/core/autoplay/learner';
import { playPiece } from '../../src/core/autoplay/run';
import { meterAt, pulseTicks, sliceChart, tickToMs, type Chart } from '../../src/core/chart';
import { unrollRepeats } from '../../src/core/chart/repeats';
import { buildSteps } from '../../src/core/judge/steps';
import { NO_PACE, pulsePlan, pulseRun, type PulseTest } from '../../src/core/learn/pulse';
import { dayNumberOf, type DayOfThing, type Things } from './learnerFit';

export interface SteadyFit {
  /** The most a press strays from its time on a thing known well, ms. */
  readonly spreadMs: number;
  /** The share of steps they stop to think before, on a thing known well. */
  readonly think: number;
  /** How fast hands grow steady beside being right. */
  readonly rate: number;
}

export const STEADY_RULES = {
  /** The newest runs read, over all pieces, and the fewest that say anything. */
  mostRuns: 300,
  leastRuns: 24,
  /** The newest share of the runs is foretold from those before it, in two halves. */
  foretold: 1 / 3,
  /** How often the fit is set right by runs of the auto-player, and how far it moves each time. */
  rounds: 5,
  step: 0.8,
} as const;

/** One bar of a Pulse run: how far its worst note was off, in how many gaps, and the practice it had had by then. */
interface SteadyBar {
  readonly offMs: number;
  /** Half of the step the deviation is rounded to. */
  readonly halfMs: number;
  readonly gaps: number;
  readonly day: number;
  readonly practice: readonly DayOfThing[];
}

/** A Pulse run of a player, with the bars as played and what each was practised by then. */
export interface SteadyRun {
  readonly chart: Chart;
  /** The bar of each step, and the gaps that end in each bar. */
  readonly barOfStep: readonly number[];
  readonly gaps: readonly number[];
  readonly beatMs: number;
  readonly bpm: number;
  readonly day: number;
  readonly practice: readonly (readonly DayOfThing[])[];
  /** Each bar's largest deviation, percent of a beat; 0 for a bar with nothing judged. */
  readonly off: readonly number[];
}

/** The player's Pulse runs, oldest first, with what `things` (`barsOf`) says was practised; those of a piece or a step that is no more are left out. */
export function steadyRuns(tests: Readonly<Record<string, readonly PulseTest[]>>, things: Things, chartOf: (piece: string) => Chart | null): SteadyRun[] {
  const practised = new Map<string, readonly DayOfThing[]>();
  const until = (key: string, day: number): readonly DayOfThing[] => {
    const known = practised.get(`${key} ${day}`) ?? (things.get(key) ?? []).filter((d) => d.day <= day);
    practised.set(`${key} ${day}`, known);
    return known;
  };
  return Object.entries(tests).flatMap(([piece, runs]) => {
    const whole = runs.length > 0 ? chartOf(piece) : null;
    if (!whole) return [];
    const plan = pulsePlan(whole);
    const sections = new Map(plan.map((step) => {
      const { chart, writtenBar } = unrollRepeats(sliceChart(whole, step.firstBar, step.lastBar)), steps = buildSteps(chart);
      const gaps = chart.bars.map((_, bar) => steps.filter((s, i) => i > 0 && s.bar === bar).length);
      return [`${step.kind} ${step.firstBar}`, { chart, barOfStep: steps.map((s) => s.bar), gaps, written: writtenBar.map((bar) => bar + step.firstBar) }] as const;
    }));
    return runs.flatMap((test): SteadyRun[] => {
      const section = sections.get(`${test.kind} ${test.firstBar}`);
      if (!section || test.bpm === NO_PACE || test.bars.length !== section.chart.bars.length) return [];
      const { chart, written } = section, day = dayNumberOf(test.day), beat = pulseTicks(meterAt(chart.meterMap, 0), chart.ppq);
      return [{
        chart, barOfStep: section.barOfStep, gaps: section.gaps, bpm: test.bpm, day, off: test.bars,
        beatMs: (tickToMs(chart.tempoMap, beat, chart.ppq) * chart.tempoMap[0]!.bpm) / test.bpm,
        practice: written.map((bar) => until(`${piece} ${bar}`, day)),
      }];
    });
  }).sort((a, b) => a.day - b.day).slice(-STEADY_RULES.mostRuns);
}

/** The share of first tries that go wrong in the bars played, kept within what a run in Pulse can be. */
export const wrongShare = (bars: readonly { notes: number; firstTry: number }[]): number => Math.min(0.3, Math.max(0.005, 1 - sum(bars.map((b) => b.firstTry)) / Math.max(1, sum(bars.map((b) => b.notes)))));

/** How steady the hands are at a bar on a day, by a theory; the same bar on the same day is worked out once for each rate. */
type Steady = (rate: number, practice: readonly DayOfThing[], day: number) => number;
function steadyBy(theory: LearnerTheory, numbers: LearnerNumbers): Steady {
  let last = { rate: NaN, known: new Map<readonly DayOfThing[], number>() };
  return (rate, practice, day) => {
    if (last.rate !== rate) last = { rate, known: new Map() };
    const known = last.known.get(practice);
    if (known !== undefined) return known;
    const memory = steadyMemoryOf(theory, numbers.memories.fingers, rate, () => 0);
    // of the day's own practice half had been done: the log does not say which
    for (const d of practice) for (let i = 0; i < (d.day === day ? d.practised / 2 : d.practised); i++) memory.practise('', d.day);
    const steady = memory.strength('', day);
    last.known.set(practice, steady);
    return steady;
  };
}

const sum = (values: readonly number[]) => values.reduce((a, b) => a + b, 0);
const share = (v: number) => Math.min(1, Math.max(0, v));

type Point = readonly [spread: number, think: number, rate: number];
const fitOf = ([spread, think, rate]: Point): SteadyFit => ({ spreadMs: Math.exp(spread), think: 1 / (1 + Math.exp(-think)), rate: Math.exp(rate) });
/** The file's own steadiness, where the search begins and what little play leaves it at. */
export function fileSteadiness(theory: LearnerTheory, numbers: LearnerNumbers): SteadyFit {
  const { spreadMsKnown, thinkShareKnown, steadyRate } = numbersOf(numbers, 'fingers', theory);
  return { spreadMs: spreadMsKnown.value, think: thinkShareKnown.value, rate: steadyRate.value };
}
const pointOf = ({ spreadMs, think, rate }: SteadyFit): Point => [Math.log(spreadMs), Math.log(think / (1 - think)), Math.log(rate)];
/** How far from the file each is still likely, and the least and most it can be. */
const LIKELY: Point = [0.7, 1.2, 0.8];
const LEAST: Point = [Math.log(5), -7, -3], MOST: Point = [Math.log(400), 0, 1.6];
/** A wait after a wrong key is anything up to this long (ms). */
const WRONG_WAIT_MS = 3000;

const withKnown = (theory: LearnerTheory, numbers: LearnerNumbers, { spreadMs, think }: SteadyFit) => {
  const file = numbersOf(numbers, 'fingers', theory);
  return { ...file, spreadMsKnown: { ...file.spreadMsKnown, value: spreadMs }, thinkShareKnown: { ...file.thinkShareKnown, value: think } };
};

/** How likely the runs' bars are, as a logarithm: each gap strays evenly within the scatter, or has a stop to think or a wrong key before it, and a bar shows its worst. */
function likelihood(theory: LearnerTheory, numbers: LearnerNumbers, fit: SteadyFit, bars: readonly SteadyBar[], wrong: number, steady = steadyBy(theory, numbers)): number {
  const known = withKnown(theory, numbers, fit);
  return sum(bars.map((bar) => {
    const { spreadMs, hesitateShare, hesitateMs: [least, most] } = handsAt(known, steady(fit.rate, bar.practice, bar.day));
    const within = (ms: number) => ((1 - wrong) * ((1 - hesitateShare) * share(ms / spreadMs) + hesitateShare * share((ms - least) / (most - least))) + wrong * share(ms / WRONG_WAIT_MS)) ** bar.gaps;
    return Math.log(Math.max(1e-9, within(bar.offMs + bar.halfMs) - within(Math.max(0, bar.offMs - bar.halfMs))));
  }));
}

const barsOfRuns = (runs: readonly SteadyRun[]): SteadyBar[] => runs.flatMap(({ off, gaps, beatMs, day, practice }) => off.flatMap((percent, bar) => (percent === 0 || gaps[bar] === 0 ? [] : [{ offMs: (percent / 100) * beatMs, halfMs: beatMs / 200, gaps: gaps[bar]!, day, practice: practice[bar]! }])));

/** The likeliest point by the plain reading, held near the file's where the runs say little. */
function readPlainly(theory: LearnerTheory, numbers: LearnerNumbers, runs: readonly SteadyRun[], wrong: number): Point {
  const file = pointOf(fileSteadiness(theory, numbers)), bars = barsOfRuns(runs), steady = steadyBy(theory, numbers);
  const costOf = (x: Point) => -likelihood(theory, numbers, fitOf(x), bars, wrong, steady) + sum(x.map((v, i) => ((v - file[i]!) / LIKELY[i]!) ** 2 / 2));
  let best = file, cost = costOf(best);
  for (let step = 1; step > 0.02;) {
    let moved = false;
    for (let i = 0; i < 3; i++) {
      for (const way of [1, -1]) {
        const tried = best.map((v, j) => (j === i ? v + way * step : v)) as unknown as Point, costs = costOf(tried);
        if (costs < cost - 1e-6) [best, cost, moved] = [tried, costs, true];
      }
    }
    if (!moved) step /= 2;
  }
  return best;
}

/** The same runs as the auto-player would have played them with hands like `fit`, read by the game's own Pulse. */
function playedAgain(theory: LearnerTheory, numbers: LearnerNumbers, fit: SteadyFit, runs: readonly SteadyRun[], wrong: number, seed: number): SteadyRun[] {
  const known = withKnown(theory, numbers, fit), steady = steadyBy(theory, numbers);
  return runs.map((run, i) => {
    const { chart, barOfStep, bpm, day } = run;
    const hands = run.practice.map((practice) => ({ ...abilityGrade(4), slipShare: 0, earlyReleaseShare: 0, comfortStepsPerSecond: 30, rightShare: 1 - wrong, ...handsAt(known, steady(fit.rate, practice, day)) }));
    const { events } = playPiece(chart, abilityGrade(4), { seed: seed * 7919 + i, mode: 'wait', tempoPercent: (100 * bpm) / chart.tempoMap[0]!.bpm, playerAt: (step) => hands[barOfStep[step]!] });
    const { notes } = pulseRun(chart, events, bpm);
    // rounded and capped as a run is kept (`withPulseTest`)
    return { ...run, off: run.off.map((_, bar) => Math.min(1000, Math.round(100 * Math.max(0, ...notes.flatMap((n) => (n.bar === bar && n.deviation !== null ? [Math.abs(n.deviation)] : [])))))) };
  });
}

const middle = (a: Point, b: Point) => a.map((v, i) => (v + b[i]!) / 2) as unknown as Point;
const again = (theory: LearnerTheory, numbers: LearnerNumbers, fit: SteadyFit, runs: readonly SteadyRun[], wrong: number, round: number) =>
  middle(...([1, 2].map((n) => readPlainly(theory, numbers, playedAgain(theory, numbers, fit, runs, wrong, 2 * round + n), wrong)) as [Point, Point]));

/** Fits one theory's steadiness to `runs`; `wrong` is the share of wrong first tries. */
export function fitSteadiness(theory: LearnerTheory, numbers: LearnerNumbers, runs: readonly SteadyRun[], wrong: number): SteadyFit {
  const seen = readPlainly(theory, numbers, runs, wrong);
  let at = seen;
  for (let round = 0; round < STEADY_RULES.rounds; round++) {
    const read = again(theory, numbers, fitOf(at), runs, wrong, round);
    at = at.map((v, i) => Math.min(MOST[i]!, Math.max(LEAST[i]!, v + STEADY_RULES.step * (seen[i]! - read[i]!)))) as unknown as Point;
  }
  return fitOf(at);
}

export interface SteadyResult {
  readonly fit: SteadyFit;
  readonly runs: number;
  /** In how many of the two halves of the newest runs a fit to the runs before them made the bars likelier than the file does. */
  readonly ahead: number;
}

/** Whether a fit takes the file's place: it foretold both halves of the newest runs better. */
export const steadyWorth = ({ ahead }: SteadyResult): boolean => ahead === 2;

/**
 * Each theory's steadiness fitted to all the runs, and whether a fit to the earlier ones foretells the newest better than the
 * file's numbers do, both by the same plain reading; null with too few runs. The all-or-none theory's hands grow steady as the
 * fading one's do, so the two share a fit.
 */
export function fitSteady(numbers: LearnerNumbers, runs: readonly SteadyRun[], wrong: number): Readonly<Record<LearnerTheory, SteadyResult>> | null {
  if (runs.length < STEADY_RULES.leastRuns) return null;
  const cut = Math.round(runs.length * (1 - STEADY_RULES.foretold)), half = Math.round((cut + runs.length) / 2);
  const earlier = runs.slice(0, cut), newest = [runs.slice(cut, half), runs.slice(half)];
  const fitted = (theory: LearnerTheory): SteadyResult => {
    const own = fitOf(readPlainly(theory, numbers, earlier, wrong)), file = fitOf(again(theory, numbers, fileSteadiness(theory, numbers), earlier, wrong, 0));
    const likely = (fit: SteadyFit, some: readonly SteadyRun[]) => likelihood(theory, numbers, fit, barsOfRuns(some), wrong);
    return { fit: fitSteadiness(theory, numbers, runs, wrong), runs: runs.length, ahead: newest.filter((some) => likely(own, some) > likely(file, some)).length };
  };
  const fading = fitted('fading');
  return { fading, 'two-store': fitted('two-store'), 'known-or-not': fading };
}

/** The learner's numbers with the steadiness of each theory whose fit is worth using. */
export function withSteadiness(numbers: LearnerNumbers, fits: ReturnType<typeof fitSteady>): LearnerNumbers {
  if (!fits || !LEARNER_THEORIES.some((t) => steadyWorth(fits[t]))) return numbers;
  const { fingers } = numbers.memories, { spreadMsKnown, thinkShareKnown, steadyRate } = numbers.numbers;
  const of = <T extends LearnerTheory>(t: T) => {
    if (!steadyWorth(fits[t])) return fingers[t];
    const { spreadMs, think, rate } = fits[t].fit, from = 'fitted' as const;
    return { ...fingers[t], spreadMsKnown: { ...spreadMsKnown, value: spreadMs, from }, thinkShareKnown: { ...thinkShareKnown, value: think, from }, steadyRate: { ...steadyRate, value: rate, from } };
  };
  return { ...numbers, memories: { ...numbers.memories, fingers: { fading: of('fading'), 'two-store': of('two-store'), 'known-or-not': of('known-or-not') } } };
}

/** What the fit says, in lines. */
export function steadyReport(fits: ReturnType<typeof fitSteady>): string[] {
  const name = 'How steady the hands are (Pulse runs)';
  if (!fits) return [`${name}: too little play yet (${STEADY_RULES.leastRuns} runs)`];
  return [
    `${name}: worth using under ${LEARNER_THEORIES.filter((t) => steadyWorth(fits[t])).length} of the ${LEARNER_THEORIES.length} theories of memory`,
    ...LEARNER_THEORIES.map((t) => {
      const { fit, runs, ahead } = fits[t];
      return `  ${t}: on what is known well a press strays up to ${Math.round(fit.spreadMs)} ms, stops to think before ${(100 * fit.think).toFixed(1)}% of the steps, hands grow steady at ${fit.rate.toFixed(2)}; ahead of the file in ${ahead} of 2 halves of the newest runs (${runs} runs)`;
    }),
  ];
}
