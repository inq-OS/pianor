import { describe, expect, it } from 'vitest';
import numbersJson from '../../../content/dev/learners.json';
import { drawTraits, KNOWN_SHARE, Learner, LEARNER_THEORIES, loadLearnerNumbers, withLearnerNumbers, type LearnerTheory, type SkillKind } from './learner';

const numbers = loadLearnerNumbers(numbersJson);
const usual = { startRight: 0.7, speed: 1 };
const top = 1 - numbers.numbers.slipShare.value;

/** Practice: so many times on each of these days, within one sitting. */
type Plan = readonly (readonly [day: number, times: number])[];
/** The share right on `at` after a plan, over many learners of the usual traits (an all-or-none learner is a coin alone). */
function rightAfter(theory: LearnerTheory, skill: SkillKind, plan: Plan, at: number, learners = 300): number {
  let sum = 0;
  for (let seed = 1; seed <= learners; seed++) {
    const learner = new Learner(numbers, { theory, seed, skill, traits: usual });
    for (const [day, times] of plan) for (let i = 0; i < times; i++) learner.practise(['bar:1'], day + i * 0.0002);
    sum += learner.right('bar:1', at);
  }
  return sum / learners;
}
const fiveDays: Plan = [0, 1, 2, 3, 4].map((day) => [day, 30]);

describe.each(LEARNER_THEORIES)('a simulated learner, memory %s (ft_1_71)', (theory) => {
  const learner = (seed = 1) => new Learner(numbers, { theory, seed, traits: usual });

  it('ft_1_71.AC1 gets better with practice, never past its slips, and forgets with days away', () => {
    const [none, some, much] = [0, 10, 60].map((n) => rightAfter(theory, 'facts', [[0, n]], 0.02)) as [number, number, number];
    expect(none).toBeCloseTo(usual.startRight, 6);
    expect(some).toBeGreaterThan(none);
    expect(much).toBeGreaterThan(some);
    expect(much).toBeLessThanOrEqual(top);
    expect(rightAfter(theory, 'facts', [[0, 60]], 60)).toBeLessThan(much);
  });

  it('ft_1_71.AC1 practice of one thing teaches that thing alone', () => {
    const one = learner();
    for (let i = 0; i < 200; i++) one.practise(['note:60', 'note:60'], i * 0.001);
    expect(one.knows('note:60', 0.2)).toBe(true);
    expect(one.right('note:62', 0.2)).toBe(usual.startRight);
    expect(one.steadiness('note:62', 0.2)).toBe(0);
  });

  it('ft_1_71.AC1 the same seed is the same learner, practice for practice', () => {
    const [a, b] = [learner(5), learner(5)];
    for (let i = 0; i < 40; i++) for (const l of [a, b]) l.practise(['note:60'], i / 3);
    expect([20, 40, 90].map((day) => a.right('note:60', day))).toEqual([20, 40, 90].map((day) => b.right('note:60', day)));
  });

  it('ft_1_71.AC1 plays a new thing scattered and thinking, and a known one steadier; the weakest thing asked decides', () => {
    const one = learner();
    const fresh = one.player(['note:60'], 0);
    expect([fresh.rightShare, fresh.spreadMs, fresh.hesitateShare]).toEqual([usual.startRight, numbers.numbers.spreadMsNew.value, numbers.numbers.thinkShareNew.value]);
    for (let i = 0; i < 300; i++) one.practise(['note:60'], i * 0.0005);
    const known = one.player(['note:60'], 0.2);
    expect(known.rightShare).toBeGreaterThan(KNOWN_SHARE);
    expect(known.spreadMs).toBeLessThan(fresh.spreadMs);
    expect(known.hesitateShare).toBeLessThan(fresh.hesitateShare);
    expect(one.player(['note:60', 'note:62'], 0.2).rightShare).toBe(usual.startRight);
    expect(one.player([], 0).rightShare).toBeCloseTo(top, 6);
  });

  // published findings the numbers must keep reproducing, whoever tunes them (ft_1_71 rule 5)
  it('ft_1_71.AC2 beginners on a short tune: from 70 in 100 right to 72 to 81 after five minutes', () => {
    const afterFive = rightAfter(theory, 'fingers', [[0, 20]], 0.01);
    expect(afterFive).toBeGreaterThan(0.72);
    expect(afterFive).toBeLessThan(0.81);
  });

  it('ft_1_71.AC2 the same beginners stray 212 ms at first, about 123 after five minutes and 105 after ten', () => {
    const strayed = (times: number, learners = 100) => {
      let sum = 0;
      for (let seed = 1; seed <= learners; seed++) {
        const learner = new Learner(numbers, { theory, seed, skill: 'fingers', traits: usual });
        for (let i = 0; i < times; i++) learner.practise(['bar:1'], i * 0.0002);
        sum += learner.player(['bar:1'], 0.01).spreadMs;
      }
      return sum / learners;
    };
    expect(Math.abs(strayed(0) - 212)).toBeLessThan(15);
    expect(Math.abs(strayed(20) - 123)).toBeLessThan(15);
    expect(Math.abs(strayed(40) - 105)).toBeLessThan(20);
  });

  it('ft_1_71.AC2 after a week\'s practice most of the gain is there two weeks later, less at eight weeks, half of it gone between two and fourteen months', () => {
    const gain = rightAfter(theory, 'fingers', fiveDays, 4.02) - usual.startRight;
    const kept = (days: number) => (rightAfter(theory, 'fingers', fiveDays, 4 + days) - usual.startRight) / gain;
    expect(kept(14)).toBeGreaterThan(0.75);
    expect(kept(56)).toBeLessThan(kept(14));
    expect(kept(60)).toBeGreaterThan(0.5);
    expect(kept(425)).toBeLessThan(0.5);
  });

  it('ft_1_71.AC2 the same practice spread over five days is kept at least as well as in one', () => {
    expect(rightAfter(theory, 'fingers', fiveDays, 32)).toBeGreaterThan(rightAfter(theory, 'fingers', [[4, 150]], 32) - 0.01);
  });
});

describe('the crowd and its numbers (ft_1_71)', () => {
  it('ft_1_71.AC1 learners differ in where they start and how fast they learn, the same for every theory', () => {
    const crowd = Array.from({ length: 400 }, (_, i) => drawTraits(numbers, i + 1));
    const starts = crowd.map((t) => t.startRight), speeds = crowd.map((t) => t.speed).sort((a, b) => a - b);
    expect(Math.min(...starts)).toBeGreaterThan(0.3);
    expect(Math.max(...starts)).toBeLessThanOrEqual(top);
    expect(speeds[200]).toBeGreaterThan(0.85);
    expect(speeds[200]).toBeLessThan(1.15);
    expect(speeds[360]! / speeds[40]!).toBeGreaterThan(2);
    expect(drawTraits(numbers, 3)).toEqual(new Learner(numbers, { theory: 'fading', seed: 3 }).traits);
  });

  it('ft_1_71.AC1 a thing that dropped out and clicks again on the same day is known again', () => {
    // it always clicks at once and drops out within minutes
    const quick = structuredClone(numbers);
    quick.memories.facts['known-or-not'] = { ...quick.memories.facts['known-or-not'], learnChance: { value: 1, from: 'fitted', about: 't' }, firstLifeDays: { value: 0.01, from: 'fitted', about: 't' } };
    let again = 0;
    for (let seed = 1; seed <= 50; seed++) {
      const learner = new Learner(quick, { theory: 'known-or-not', seed, traits: usual });
      for (const at of [0.1, 0.5]) learner.practise(['note:60'], at);
      if (learner.knows('note:60', 0.5001)) again++;
    }
    expect(again).toBeGreaterThan(45);
  });

  it('ft_1_71.AC3 a fitted number replaces a guess with no change of code', () => {
    const fitted = structuredClone(numbersJson) as { numbers: { startRight: { value: number; from: string } } };
    Object.assign(fitted.numbers.startRight, { value: 0.8, from: 'fitted' });
    const crowd = Array.from({ length: 200 }, (_, i) => drawTraits(loadLearnerNumbers(fitted), i + 1).startRight);
    expect(crowd.reduce((a, b) => a + b, 0) / 200).toBeCloseTo(0.8, 1);
  });

  it('ft_1_71.AC3 one who slips often still knows what they practised, and a number set by hand holds over a theory\'s own', () => {
    const own = structuredClone(numbers), about = { from: 'fitted', about: 'synthetic' };
    for (const theory of LEARNER_THEORIES) Object.assign(own.memories.facts[theory], { startRight: { value: 0.3, ...about }, slipShare: { value: 0.15, ...about } });
    const loaded = loadLearnerNumbers(own);
    for (const theory of LEARNER_THEORIES) {
      const learner = new Learner(loaded, { theory, seed: 5 });
      expect(learner.knows('x', 0)).toBe(false);
      for (let i = 0; i < 300; i++) learner.practise(['x'], 0);
      expect(learner.knows('x', 0), theory).toBe(true);
      const set = new Learner(withLearnerNumbers(loaded, ['slipShare=0.05']), { theory, seed: 5 });
      expect(set.slips).toBe(0.05);
      expect(set.traits).toEqual(new Learner(withLearnerNumbers(loaded, ['slipShare=0.05']), { theory: 'fading', seed: 5 }).traits);
    }
    expect(withLearnerNumbers(loaded, ['slipShare=0.05']).memories.facts.fading.startRight?.value).toBe(0.3);
    expect(withLearnerNumbers(loaded, ['startRight=0.5']).memories.facts.fading.startRight).toBeUndefined();
  });

  it('ft_1_71.AC3 a theory with its own start and slips goes by them, on that skill alone', () => {
    const own = structuredClone(numbers);
    Object.assign(own.memories.facts.fading, { startRight: { value: 0.3, from: 'fitted', about: 'synthetic' }, slipShare: { value: 0.2, from: 'fitted', about: 'synthetic' } });
    const loaded = loadLearnerNumbers(own), learner = (theory: LearnerTheory, skill: SkillKind) => new Learner(loaded, { theory, skill, seed: 5 });
    const fitted = learner('fading', 'facts'), plain = new Learner(numbers, { theory: 'fading', seed: 5 });
    expect(fitted.right('x', 0)).toBeCloseTo(plain.right('x', 0) - (numbers.numbers.startRight.value - 0.3), 9);
    for (let i = 0; i < 200; i++) fitted.practise(['x'], 0);
    expect(fitted.right('x', 0)).toBeCloseTo(0.8, 3);
    expect(fitted.player(['x'], 0).rightShare).toBeCloseTo(0.8, 3);
    for (const other of [learner('fading', 'fingers'), learner('two-store', 'facts')]) expect([other.slips, other.traits]).toEqual([plain.slips, plain.traits]);
  });

  it('ft_1_71.AC3 a number that does not say where it is from, or is no share, is refused', () => {
    const broken = structuredClone(numbersJson) as { numbers: { slipShare: { value: number; from: string } } };
    broken.numbers.slipShare.from = 'somewhere';
    expect(() => loadLearnerNumbers(broken)).toThrow();
    broken.numbers.slipShare = { value: 1.5, from: 'invented' };
    expect(() => loadLearnerNumbers(broken)).toThrow();
  });
});
