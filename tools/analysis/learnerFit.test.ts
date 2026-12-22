// The fit of the simulated learner to a player's play (ft_1_71.AC10): numbers planted in a simulated learner's own log are found
// again, and foretell its next weeks. All play here is made up (`synthetic`).
import { describe, expect, it } from 'vitest';
import numbersJson from '../../content/dev/learners.json';
import { Learner, LEARNER_THEORIES, loadLearnerNumbers, type LearnerNumbers, type LearnerTheory } from '../../src/core/autoplay/learner';
import { Random } from '../../src/core/random';
import { emptyRecord, keepAnswers } from '../../src/core/trainer/practiceRecord';
import { barsOf, bestTheory, chancesOf, factsOf, fittedMemory, fitReport, fitTheories, fitTheory, withFits, worthUsing, type DayOfThing, type LearnerFit, type TheoryFits, type Things } from './learnerFit';

const numbers = loadLearnerNumbers(numbersJson);
const dayOf = (iso: string) => iso.slice(0, 10);
const at = (day: number) => new Date(Date.UTC(1999, 0, 1 + day, 10)).toISOString();

const planted = (fit: LearnerFit): LearnerNumbers => ({ ...numbers, numbers: { ...numbers.numbers, slipShare: { ...numbers.numbers.slipShare, value: fit.slip } }, memories: { ...numbers.memories, facts: fittedMemory(numbers.memories.facts, fit) } });

/** Sixty days of a learner with these numbers: thirty things, some known from before, the others met one after another. */
function play(theory: LearnerTheory, fit: LearnerFit, seed: number): Things {
  const THINGS = 30, DAYS = 60, random = new Random(`synthetic ${seed}`);
  const learner = new Learner(planted(fit), { theory, seed, traits: { startRight: fit.start, speed: 1 } });
  let record = emptyRecord();
  for (let day = 0; day < DAYS; day++) {
    for (let thing = 0; thing < THINGS; thing++) {
      const met = Math.floor(((thing - THINGS * fit.known) * DAYS * 0.7) / THINGS);
      if (day < met || !random.chance(0.5)) continue;
      const item = `note:${40 + thing}`, right = met < 0 ? 1 - fit.slip : learner.right(item, day);
      const answers = Array.from({ length: random.int(2, 8) }, () => ({ item, firstTry: random.chance(right) }));
      record = keepAnswers(record, answers, at(day), dayOf);
      for (const { item: practised } of answers) learner.practise([practised], day);
    }
  }
  return factsOf(record);
}

describe('the learner fitted to play (ft_1_71.AC10)', () => {
  const QUICK: LearnerFit = { start: 0.45, speed: 2, keep: 1, slip: 0.04, known: 0.2 };
  const SLOW: LearnerFit = { start: 0.7, speed: 0.4, keep: 1, slip: 0.04, known: 0.2 };

  it.each(LEARNER_THEORIES)('ft_1_71.AC10 %s: finds the planted numbers, tells a quick learner from a slow one, and foretells the next weeks', (theory) => {
    const quick = fitTheory(theory, numbers, 'facts', play(theory, QUICK, 3))!, slow = fitTheory(theory, numbers, 'facts', play(theory, SLOW, 3))!;
    for (const [{ fit, foretold }, truth] of [[quick, QUICK], [slow, SLOW]] as const) {
      expect(Math.abs(fit.start - truth.start)).toBeLessThan(0.15);
      expect(fit.slip).toBeLessThan(0.1);
      expect(Math.abs(fit.known - truth.known)).toBeLessThan(0.15);
      expect(foretold.fit).toBeLessThan(foretold.lastWeek);
    }
    expect(quick.fit.speed).toBeGreaterThan(1.5 * slow.fit.speed);
  });

  it('ft_1_71.AC10 the all-or-none theory\'s chance is what its learners do on average', () => {
    const fit: LearnerFit = { start: 0.5, speed: 2, keep: 0.5, slip: 0.02, known: 0.2 };
    const days: DayOfThing[] = [0, 1, 2, 5, 6, 20, 21, 40].map((day) => ({ day, of: 0, right: 0, practised: 5 }));
    const own = chancesOf('known-or-not', numbers.memories.facts, fit, days);
    const crowd = Array.from({ length: 4000 }, (_, seed) => {
      const learner = new Learner(planted(fit), { theory: 'known-or-not', seed, traits: { startRight: fit.start, speed: 1 } });
      return days.map(({ day, practised }) => {
        const right = learner.right('x', day);
        for (let i = 0; i < practised; i++) learner.practise(['x'], day);
        return right;
      });
    });
    own.forEach((chance, i) => expect(Math.abs(chance - crowd.reduce((all, c) => all + c[i]!, 0) / crowd.length)).toBeLessThan(0.04));
  });

  it('ft_1_71.AC10 says nothing from little play', () => {
    const things = new Map([...play('fading', QUICK, 1)].map(([item, days]) => [item, days.filter((d) => d.day < days[0]!.day + 3)]));
    expect(fitTheories(numbers, 'facts', new Map([...things].slice(0, 5)))).toBeNull();
    expect(fitTheories(numbers, 'facts', new Map())).toBeNull();
    expect(fitReport('x', null)[0]).toMatch(/too little play/);
  });

  it('ft_1_71.AC10 only a fit ahead in every week foretold takes the place of the file\'s numbers', () => {
    const fits = (ahead: number): TheoryFits => Object.fromEntries(LEARNER_THEORIES.map((t, i) => [t, { fit: QUICK, foretold: { answers: 90, fit: 0.1 - 0.01 * i, lastWeek: 0.2, weeks: 3, ahead } }])) as unknown as TheoryFits;
    expect(worthUsing(fits(3).fading.foretold)).toBe(true);
    expect(bestTheory(fits(3))).toBe('known-or-not');
    expect(bestTheory(fits(2))).toBeNull();
    expect(withFits(numbers, { facts: fits(2), fingers: null })).toEqual(numbers);
    const own = loadLearnerNumbers(JSON.parse(JSON.stringify(withFits(numbers, { facts: fits(3), fingers: null }))));
    expect(own.numbers.startRight).toMatchObject({ value: 0.45, from: 'fitted' });
    expect(own.memories.facts.fading.gain).toMatchObject({ value: 2 * numbers.memories.facts.fading.gain.value, from: 'fitted' });
    expect(own.memories.fingers).toEqual(numbers.memories.fingers);
  });

  it('ft_1_71.AC10 a bar\'s first play of a day is read with its notes, its later plays as practice', () => {
    const bar = (day: number, firstTry: number) => ({ at: at(day), pieceId: 'synthetic', bar: 2, notes: 4, firstTry, timing: null, mode: 'wait' as const, tempoPercent: 100, section: null, misses: [] });
    const [days] = [...barsOf({ log: { bars: [bar(0, 1), bar(0, 3), bar(2, 4)] }, dayOf }).values()];
    expect(days!.map(({ of, right, practised }) => [of, right, practised])).toEqual([[4, 1, 2], [4, 4, 1]]);
    expect(days![1]!.day - days![0]!.day).toBe(2);
  });
});
