// The fit of the simulated learner to a player's play (ft_1_71.AC10): numbers planted in a simulated learner's own log are found
// again, and foretell its next weeks. All play here is made up (`synthetic`).
import { describe, expect, it } from 'vitest';
import numbersJson from '../../content/dev/learners.json';
import { playsOn } from '../../src/core/autoplay/habits';
import { Learner, LEARNER_THEORIES, loadLearnerNumbers, type LearnerNumbers, type LearnerTheory, type SkillKind } from '../../src/core/autoplay/learner';
import { EMPTY_PRACTICE_LOG } from '../../src/core/progression/practiceLog';
import { appendBarPlays } from '../../src/core/progression/recordBars';
import { Random } from '../../src/core/random';
import { emptyRecord, keepAnswers } from '../../src/core/trainer/practiceRecord';
import { isPrivatePath, numbersFile } from './learnerFiles';
import { barsOf, chancesOf, factsOf, fitLearner, fittedMemory, fitReport, fitTheories, habitsOf, unfitted, withFits, type DayOfThing, type LearnerFit, type TheoryFits, type Things } from './learnerFit';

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
  const fits = [1, 2, 3, 4].map((seed) => fitLearner(theory, numbers, skill, play(theory, truth, seed, { skill })));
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
    // one who slips often is not taken for a slow learner
    const slips = meanFit(theory, SLIPS, 'fingers');
    expect(slips('slip')).toBeGreaterThan(0.1);
    expect(slips('speed')).toBeGreaterThan(1.5 * slow!('speed'));
  });

  it.each(['facts', 'fingers'] as const)('ft_1_71.AC10 %s: a learner unlike the file takes its place', (skill) => {
    const fits = fitTheories(numbers, skill, play('fading', { ...QUICK, known: 0.2 }, 5, { skill }));
    expect(withFits(numbers, skill, fits)).not.toBe(numbers);
  });

  it('ft_1_71.AC10 a learner who never learns, or who is as the file says, leaves the file\'s numbers', () => {
    const things = [play('fading', unfitted(numbers), 2, { flat: 0.7 }), play('fading', unfitted(numbers), 2)];
    for (const all of things) expect(withFits(numbers, 'facts', fitTheories(numbers, 'facts', all))).toBe(numbers);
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

  it('ft_1_71.AC10 only a fit ahead of every rival in every week takes the place of the file\'s numbers, with its own start and slips', () => {
    const fits = (...ahead: [number, number, number]) => Object.fromEntries(LEARNER_THEORIES.map((t, i) => [t, { fit: QUICK, foretold: { answers: 90, fit: 0.1, rivals: [0.2, 0.2, 0.2], weeks: 3, ahead: ahead[i]! } }])) as unknown as TheoryFits;
    expect(withFits(numbers, 'facts', fits(2, 2, 0))).toBe(numbers);
    expect(withFits(numbers, 'facts', null)).toBe(numbers);
    const own = loadLearnerNumbers(JSON.parse(JSON.stringify(withFits(withFits(numbers, 'facts', fits(3, 2, 3)), 'fingers', fits(2, 3, 2)))));
    expect(own.numbers).toEqual(numbers.numbers);
    expect(own.memories.facts.fading).toMatchObject({ gain: { value: 2.5 * numbers.memories.facts.fading.gain.value, from: 'fitted' }, startRight: { value: 0.3, from: 'fitted' }, slipShare: { value: 0.02, from: 'fitted' } });
    expect(own.memories.facts['two-store']).toEqual(numbers.memories.facts['two-store']);
    expect(own.memories.fingers.fading).toEqual(numbers.memories.fingers.fading);
    // how much of a piece is right at first sight is set by the trial, so the start of bars is not written
    expect(own.memories.fingers['two-store'].slipShare?.value).toBe(0.02);
    expect(own.memories.fingers['two-store'].startRight).toBeUndefined();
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

  it('ft_1_71.AC12 the share of days played and the music of a day come back from the bars of one who skips days', () => {
    const bars = Array.from({ length: 90 }, (_, day) => day).filter((day) => playsOn({ playShare: 0.4 }, 2, day)).flatMap((day) =>
      Array.from({ length: 60 + 10 * (day % 3) }, (_, i) => ({ at: at(day), pieceId: 'p', bar: i % 8, notes: 5, firstTry: 5, timing: null, mode: 'wait' as const, tempoPercent: 100, section: null, misses: [] })));
    const habits = habitsOf({ log: { bars }, dayOf })!;
    expect(Math.abs(habits.playShare - 0.4)).toBeLessThan(0.1);
    expect(Math.abs(habits.stepsADay - 350)).toBeLessThanOrEqual(50);
    // every day through three pieces, far past the bars the save keeps of each: no day is lost with them
    const long = Array.from({ length: 60 }, (_, day) => Array.from({ length: 50 }, (_, i) => ({ ...bars[0]!, at: at(day), pieceId: `piece ${Math.floor(day / 20)}`, bar: i % 8 }))).flat();
    const kept = appendBarPlays(EMPTY_PRACTICE_LOG, long, dayOf);
    expect(kept.bars.length).toBeLessThan(long.length);
    expect(habitsOf({ log: kept, dayOf })).toEqual({ playShare: 1, stepsADay: 250 });
    // two months on one long piece, and a bar of another on the first day: the oldest days have lost even their first plays
    const one = appendBarPlays(EMPTY_PRACTICE_LOG, [long[0]!, ...long.map((bar, i) => ({ ...bar, pieceId: 'one', bar: i % 25, at: new Date(Date.parse(bar.at) + 1000 * (i % 50)).toISOString() }))], dayOf);
    expect(habitsOf({ log: one, dayOf })).toMatchObject({ playShare: 1 });
    // a week of play says nothing of habits
    expect(habitsOf({ log: { bars: bars.filter((bar) => bar.at < at(7)) }, dayOf })).toBeNull();
    expect(habitsOf({ log: { bars: [] }, dayOf })).toBeNull();
  });
});
