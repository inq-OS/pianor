// The fit of the simulated learner to a player's play (ft_1_71.AC10): numbers planted in a simulated learner's own log are found
// again, and foretell its next weeks. All play here is made up (`synthetic`).
import { describe, expect, it } from 'vitest';
import numbersJson from '../../content/dev/learners.json';
import { Learner, LEARNER_THEORIES, loadLearnerNumbers, type LearnerNumbers, type LearnerTheory, type SkillKind } from '../../src/core/autoplay/learner';
import { Random } from '../../src/core/random';
import { emptyRecord, keepAnswers } from '../../src/core/trainer/practiceRecord';
import { isPrivatePath, numbersFile } from './learnerFiles';
import { barsOf, chancesOf, factsOf, fitLearner, fittedMemory, fitReport, fitTheories, unfitted, withFits, worthUsing, type DayOfThing, type LearnerFit, type TheoryFits, type Things } from './learnerFit';

const numbers = loadLearnerNumbers(numbersJson);
const dayOf = (iso: string) => iso.slice(0, 10);
const at = (day: number) => new Date(Date.UTC(1999, 0, 1 + day, 10)).toISOString();

const planted = (fit: LearnerFit, skill: SkillKind = 'facts'): LearnerNumbers => ({ ...numbers, numbers: { ...numbers.numbers, slipShare: { ...numbers.numbers.slipShare, value: fit.slip } }, memories: { ...numbers.memories, [skill]: fittedMemory(numbers.memories[skill], fit) } });

/**
 * Sixty days with thirty things, some known from before, the others met one after another: what is asked and practised each day
 * and how much of it comes right, by a learner with these numbers or by `flat`, whose chance never moves.
 */
function play(theory: LearnerTheory, fit: LearnerFit, seed: number, { skill = 'facts', flat }: { skill?: SkillKind; flat?: number | undefined } = {}): Things {
  const THINGS = 30, DAYS = 60, random = new Random(`synthetic ${seed}`);
  const learner = new Learner(planted(fit, skill), { theory, seed, skill, traits: { startRight: fit.start, speed: 1 } });
  const things = new Map<string, DayOfThing[]>();
  for (let day = 0; day < DAYS; day++) {
    for (let thing = 0; thing < THINGS; thing++) {
      const met = Math.floor(((thing - THINGS * fit.known) * DAYS * 0.7) / THINGS);
      if (day < met || !random.chance(0.5)) continue;
      const item = `thing ${thing}`, chance = flat ?? (met < 0 ? 1 - fit.slip : learner.right(item, day)), practised = random.int(2, 8);
      // a bar is several notes, each right or not
      const of = skill === 'fingers' ? 4 : 1, right = Array.from({ length: of }, () => random.chance(chance)).filter(Boolean).length;
      things.set(item, [...(things.get(item) ?? []), { day, of, right, practised }]);
      for (let i = 0; i < practised; i++) learner.practise([item], day);
    }
  }
  return things;
}

const meanFit = (theory: LearnerTheory, truth: LearnerFit, skill: SkillKind = 'facts') => {
  const fits = [1, 2, 3, 4].map((seed) => fitLearner(theory, numbers, skill, play(theory, truth, seed, { skill })).fit);
  return (name: keyof LearnerFit) => fits.reduce((all, fit) => all + fit[name], 0) / fits.length;
};

describe('the learner fitted to play (ft_1_71.AC10)', () => {
  // planted far from the file's numbers (start 0.6, slips 0.015) and from what the fit begins with (a quarter known before)
  const QUICK: LearnerFit = { start: 0.3, speed: 2.5, keep: 1, slip: 0.02, known: 0.6 };
  const SLOW: LearnerFit = { start: 0.8, speed: 0.35, keep: 1, slip: 0.02, known: 0.1 };
  const SLIPS: LearnerFit = { start: 0.3, speed: 2.5, keep: 1, slip: 0.15, known: 0.2 };

  it.each(LEARNER_THEORIES)('ft_1_71.AC10 %s: finds planted numbers that lie far from the file\'s', (theory) => {
    const [quick, slow, slips] = [QUICK, SLOW, SLIPS].map((truth) => meanFit(theory, truth));
    // a start shows only in what is new: few things are for the learner who knew most
    expect(slips!('start')).toBeLessThan(0.45);
    expect(slow!('start')).toBeGreaterThan(0.7);
    // six in ten were known; untouched it would stay at a quarter
    expect(quick!('known')).toBeGreaterThan(0.35);
    expect(slips!('slip')).toBeGreaterThan(0.09);
    expect(quick!('slip')).toBeLessThan(0.05);
    expect(quick!('speed')).toBeGreaterThan(1.5 * slow!('speed'));
  });

  it.each(['fading', 'two-store'] as const)('ft_1_71.AC10 %s: finds a quick learner of bars from a slow one', (theory) => {
    const [quick, slow] = [QUICK, SLOW].map((truth) => meanFit(theory, truth, 'fingers'));
    expect(quick!('speed')).toBeGreaterThan(1.5 * slow!('speed'));
    expect(quick!('start')).toBeLessThan(0.45);
    expect(slow!('start')).toBeGreaterThan(0.7);
  });

  it.each(['facts', 'fingers'] as const)('ft_1_71.AC10 %s: a learner unlike the file takes its place', (skill) => {
    const fits = fitTheories(numbers, skill, play('fading', { ...QUICK, known: 0.2 }, 5, { skill }));
    expect(withFits(numbers, skill, fits)).not.toBe(numbers);
  });

  it.each([['who never learns', 0.7], ['who is as the file says', undefined]] as const)('ft_1_71.AC10 a learner %s leaves the file\'s numbers', (_, flat) => {
    expect(withFits(numbers, 'facts', fitTheories(numbers, 'facts', play('fading', unfitted(numbers), 1, { flat })))).toBe(numbers);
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

  it('ft_1_71.AC10 only fits ahead of every rival in every week take the place of the file\'s numbers', () => {
    const fits = (...ahead: [number, number, number]) => Object.fromEntries(LEARNER_THEORIES.map((t, i) => [t, { fit: QUICK, foretold: { answers: 90, fit: 0.1, rivals: [0.2, 0.2, 0.2], weeks: 3, ahead: ahead[i]! } }])) as unknown as TheoryFits;
    expect(worthUsing(fits(3, 2, 3).fading.foretold)).toBe(true);
    expect(worthUsing(fits(3, 2, 3)['two-store'].foretold)).toBe(false);
    // what is read shares its start and slips, so it is taken whole or not at all
    expect(withFits(numbers, 'facts', fits(3, 2, 3))).toBe(numbers);
    expect(withFits(numbers, 'facts', null)).toBe(numbers);
    const own = loadLearnerNumbers(JSON.parse(JSON.stringify(withFits(numbers, 'facts', fits(3, 3, 3)))));
    expect(own.numbers.startRight).toMatchObject({ value: 0.3, from: 'fitted' });
    expect(own.numbers.slipShare).toMatchObject({ value: 0.02, from: 'fitted' });
    expect(own.memories.facts.fading.gain).toMatchObject({ value: 2.5 * numbers.memories.facts.fading.gain.value, from: 'fitted' });
    expect(own.memories.fingers).toEqual(numbers.memories.fingers);
    const bars = withFits(numbers, 'fingers', fits(3, 2, 3));
    expect(bars.numbers).toEqual(numbers.numbers);
    expect(bars.memories.fingers.fading.gain.from).toBe('fitted');
    expect(bars.memories.fingers['two-store']).toEqual(numbers.memories.fingers['two-store']);
  });

  it('ft_1_71.AC10 the numbers foretold with are the numbers written: one start and one share of slips for what is read, the file\'s slips for bars', () => {
    const { fading, 'two-store': two, 'known-or-not': one } = fitTheories(numbers, 'facts', play('two-store', SLIPS, 2))!;
    for (const other of [two, one]) {
      expect(other.fit.start).toBeCloseTo(fading.fit.start, 9);
      expect(other.fit.slip).toBeCloseTo(fading.fit.slip, 9);
    }
    const bars = fitTheories(numbers, 'fingers', play('two-store', SLIPS, 2, { skill: 'fingers' }))!;
    for (const theory of LEARNER_THEORIES) expect(bars[theory].fit.slip).toBeCloseTo(numbers.numbers.slipShare.value, 9);
  });

  it('ft_1_71.AC10 what is made from a player\'s data goes under private/ only, and --numbers needs a file', () => {
    for (const path of ['private/learners.json', './private/a/b.json', '/repo/private/x.json']) expect(isPrivatePath(path, '/repo'), path).toBe(true);
    for (const path of ['learners.json', 'private', 'private/', 'private/../content/x.json', 'myprivate/x.json', '../private/x.json', '/private/x.json']) expect(isPrivatePath(path, '/repo'), path).toBe(false);
    expect(numbersFile(['--days', '9'])).toBe('content/dev/learners.json');
    expect(() => numbersFile(['--numbers'])).toThrow(/takes a file/);
    expect(() => numbersFile(['--numbers', '--days'])).toThrow(/takes a file/);
    expect(() => numbersFile(['--numbers', 'private/not-there.json'])).toThrow(/takes a file/);
  });

  it('ft_1_71.AC10 a practice record is read by thing and day, with the first answers and all the practice', () => {
    const answers = [{ item: 'note:60', firstTry: false }, { item: 'note:60', firstTry: true }, { item: 'note:62', firstTry: true }];
    const things = factsOf(keepAnswers(keepAnswers(emptyRecord(), answers, at(0), dayOf), answers.slice(1), at(3), dayOf));
    const days = things.get('note:60')!;
    expect(days.map(({ right, practised }) => [right, practised])).toEqual([[0, 2], [1, 1]]);
    expect(days[1]!.day - days[0]!.day).toBe(3);
  });

  it('ft_1_71.AC10 a bar\'s first play of a day is read with its notes, its later plays as practice', () => {
    const bar = (day: number, firstTry: number) => ({ at: at(day), pieceId: 'synthetic', bar: 2, notes: 4, firstTry, timing: null, mode: 'wait' as const, tempoPercent: 100, section: null, misses: [] });
    const [days] = [...barsOf({ log: { bars: [bar(0, 1), bar(0, 3), bar(2, 4)] }, dayOf }).values()];
    expect(days!.map(({ of, right, practised }) => [of, right, practised])).toEqual([[4, 1, 2], [4, 4, 1]]);
    expect(days![1]!.day - days![0]!.day).toBe(2);
  });
});
