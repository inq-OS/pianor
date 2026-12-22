// How sure a measure of real play is, and what the report says of it (core_24.AC2, AC3).
import { describe, expect, it } from 'vitest';
import { emptyProfile } from '../../src/core/progression/profile';
import { Random } from '../../src/core/random';
import { splitProfile } from '../../src/core/save/documents';
import { measure, measureNumber, playReport, realPlayOf, type Answer, type GuessedNumber, type RealPlay } from './realPlay';

const number: GuessedNumber = {
  id: 'planted', doc: 'core_24', by: 'share', unit: '%', least: 20, today: () => 'GUESS 3', measures: 'answers right',
  meant: () => [0.6, 0.8], under: 'lower GUESS', over: 'raise GUESS', read: () => new Map(),
};
const gauss = (r: Random) => Math.sqrt(-2 * Math.log(1 - r.next())) * Math.cos(2 * Math.PI * r.next());

describe('how sure a measure is (core_24.AC2)', () => {
  // days differ among themselves, as people's do: their spread is far more than chance gives the same answers
  const cases = [
    { by: 'share' as const, days: 6, a: 10 }, { by: 'share' as const, days: 20, a: 10 },
    { by: 'middle' as const, days: 6, a: 5 }, { by: 'middle' as const, days: 20, a: 5 },
  ];
  it.each(cases)('core_24.AC2 the truth lies inside the interval at least nine times in ten: $by over $days days', ({ by, days, a }) => {
    let held = 0;
    for (let seed = 0; seed < 200; seed++) {
      const random = new Random(`${by} ${days} ${seed}`);
      const answers = Array.from({ length: days }, (_, day) => {
        const today = 0.7 + 0.1 * Math.max(-2, Math.min(2, gauss(random)));
        return Array.from({ length: a }, (): Answer => ({ on: `${day}`, value: by === 'share' ? (random.chance(today) ? 1 : 0) : today + 0.05 * gauss(random) }));
      }).flat();
      const { between } = measure({ ...number, by }, '', answers);
      if (between![0] <= 0.7 && 0.7 <= between![1]) held++;
    }
    expect(held).toBeGreaterThanOrEqual(180);
  });

  const rare = [5, 8, 14, 20].flatMap((days) => [{ days, one: 7, bad: 0.5 }, { days, one: 10, bad: 0.3 }]);
  it.each(rare)('core_24.AC2 the truth lies inside the interval at least nine times in ten when a bad day is rare: $days days, one in $one $bad right', ({ days, one, bad }) => {
    const truth = 1 - (1 - bad) / one;
    let held = 0, wrong = 0;
    for (let seed = 0; seed < 200; seed++) {
      const random = new Random(`rare ${days} ${one} ${seed}`);
      const answers = Array.from({ length: days }, (_, day) => {
        const today = random.chance(1 / one) ? bad : 1;
        return Array.from({ length: 40 }, (): Answer => ({ on: `${day}`, value: random.chance(today) ? 1 : 0 }));
      }).flat();
      const { between, verdict } = measure({ ...number, meant: () => [0.8, 0.95] }, '', answers);
      if (between![0] <= truth && truth <= between![1]) held++;
      if (verdict === 'under' || verdict === 'over') wrong++;
    }
    expect(held).toBeGreaterThanOrEqual(180);
    expect(wrong).toBeLessThanOrEqual(10);
  });

  it('core_24.AC2 a hundred answers of one day say no more than that day: too few days say nothing', () => {
    const answers = (days: number) => Array.from({ length: 100 }, (_, i): Answer => ({ on: `${i % days}`, value: 0 }));
    expect(measure(number, '', answers(4))).toMatchObject({ verdict: 'few', value: null, answers: 100, groups: 4 });
    expect(measure(number, '', answers(5)).verdict).toBe('under');
    expect(measure(number, '', answers(100).slice(0, 19)).verdict).toBe('few');
  });

  it('core_24.AC2 two players\' first days are two days, not one', () => {
    const read = () => new Map([['', ['a', 'b', 'c', 'd', 'e', 'f'].flatMap((on) => Array.from({ length: 10 }, (): Answer => ({ on, value: 1 })))]]);
    expect(measureNumber({ ...number, read }, [{} as RealPlay, {} as RealPlay])).toMatchObject([{ groups: 12, answers: 120, verdict: 'over' }]);
  });
});

describe('the report (core_24.AC3)', () => {
  it('core_24.AC3 says what to change first, with today\'s value and the side it is off, and how much play is still missing last', () => {
    const measured = (value: number, count = 60) => measure(number, '', Array.from({ length: count }, (_, i): Answer => ({ on: `${i % 10}`, value })));
    const lines = playReport([{ number: { ...number, id: 'thin' }, measured: [measured(1, 12)] }, { number, measured: [measured(0)] }]);
    expect(lines[0]).toMatch(/change/);
    expect(lines[1]).toBe('  planted: answers right: 0 (0 to 20%), meant 60 to 80%; 60 answers in 10 groups. Today GUESS 3. UNDER: lower GUESS');
    expect(lines.find((l) => l.startsWith('  thin'))).toBe('  thin: 12 of 20 answers, 10 of 5 groups (days, pieces or sessions)');
  });

  it('core_24.AC3 refuses a file that is no backup, or one from before the documents', () => {
    expect(() => realPlayOf({ format: 'other' }, (iso) => iso)).toThrow(/not a player export/);
    expect(() => realPlayOf({ format: 'pianor-profile', exportVersion: 1, profile: {} }, (iso) => iso)).toThrow(/export the player again/);
  });

  it('core_24.AC3 says how many entries of a backup the game cannot read, instead of counting less play in silence', () => {
    const { core } = splitProfile({ ...emptyProfile('p1', 'synthetic', '1999-01-01T10:00:00.000Z') });
    const text = { format: 'pianor-profile', exportVersion: 2, exportedAt: '1999-03-01T10:00:00.000Z', documents: { profile: { schemaVersion: 2, ...core, exchanges: [{ at: 'broken' }] } } };
    expect(realPlayOf(text, (iso) => iso).dropped).toEqual(['profile: 1']);
  });
});
