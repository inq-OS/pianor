import { describe, expect, it } from 'vitest';
import noteValues from '../../../content/concepts/note-values.json';
import stepsAndLeaps from '../../../content/concepts/steps-and-leaps.json';
import type { Chart } from '../chart';
import type { Pair } from '../phrases/index.ts';
import { parseRecipe, WARM_UP_ARGS } from '../variation/index.ts';
import { EXCHANGE_RULES } from './answer';
import {
  askedLevel, CONCEPT_RULES, conceptFormOn, conceptPrize, conceptQuestions, conceptRung, conceptSchema, madeLevelsOf, madeRequests, parseConcept,
  type ConceptDef,
} from './concept';
import type { MadeQuestion, MadeRequest, MadeSource } from '../templates/index.ts';

const rules = { ...EXCHANGE_RULES };
const concept: ConceptDef = { schemaVersion: 1, id: 'steps-and-leaps', ladder: 'intervals', change: { kind: 'widen', arg: 3 }, carrier: 'puuvaim', madeQuestions: 2, aheadQuestions: 1 };
const askable = ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => ({ id, piece: `p-${id}` }));
const fakePair = (id: string) => ({ id }) as unknown as Pair;
const fakeChart = {} as Chart;

/** A source that records what it was asked and makes `count` pairs, the ones in `unheld` not held to their level. */
function source(unheld: readonly number[] = []): { made: MadeSource; asked: MadeRequest[] } {
  const asked: MadeRequest[] = [];
  const made: MadeSource = (request) => {
    asked.push(request);
    return Array.from({ length: request.count }, (_, i): MadeQuestion => ({
      id: `made-${request.level}-${i}`, pair: fakePair(`m${request.level}${i}`), chart: fakeChart, level: request.level, held: !unheld.includes(request.level),
    }));
  };
  return { made, asked };
}

const ask = (level: number, made: MadeSource, top = 15) => conceptQuestions({ concept, level, top, askable, rules, seed: 's', made })!;
const madeLevels = (q: ReturnType<typeof ask>) => q.flatMap((x) => (x.kind === 'made' ? [x.made.level] : []));

describe('the concept character (ft_1_52)', () => {
  it('ft_1_52 rule 9 a concept file is checked: the engine\'s change kinds only, a schema version', () => {
    expect(parseConcept({ ...concept })).toEqual(concept);
    expect(() => parseConcept({ ...concept, change: { kind: 'slip', arg: 1 } })).toThrow();
    expect(() => parseConcept({ ...concept, change: { kind: 'widen', arg: 9 } })).toThrow();
    expect(() => parseConcept({ ...concept, schemaVersion: 2 })).toThrow();
  });

  it('ft_1_52 rule 9 a concept file takes exactly the arguments the engine takes for each kind that makes a phrase to play', () => {
    const inConcept = (change: unknown) => conceptSchema.safeParse({ ...concept, change }).success;
    const inEngine = (change: unknown) => parseRecipe({ schemaVersion: 1, piece: 'p', bars: { from: 0, to: 1 }, change, seed: 's' }).ok;
    for (const kind of Object.keys(WARM_UP_ARGS)) {
      const taken = Array.from({ length: 21 }, (_, i) => i - 10).filter((arg) => inConcept({ kind, arg }));
      expect(taken, kind).toEqual(Array.from({ length: 21 }, (_, i) => i - 10).filter((arg) => inEngine({ kind, arg })));
      expect(WARM_UP_ARGS[kind as keyof typeof WARM_UP_ARGS].every((arg) => taken.includes(arg)), kind).toBe(true);
      expect(inConcept({ kind, arg: taken[0], hand: 'LH' }), kind).toBe(inEngine({ kind, arg: taken[0], hand: 'LH' }));
    }
  });

  it('ft_1_52.AC1 asks at the student\'s level on the ladder, the first level at nothing reached, the top at most', () => {
    expect([askedLevel(0, 15), askedLevel(4, 15), askedLevel(4.7, 15), askedLevel(20, 15), askedLevel(Number.NaN, 15)]).toEqual([1, 4, 4, 15, 1]);
    const before = source();
    ask(4, before.made);
    const after = source();
    ask(5, after.made);
    expect(before.asked.map((r) => [r.ladder, r.level, r.count])).toEqual([['intervals', 4, 1], ['intervals', 5, 1]]);
    expect(after.asked.map((r) => r.level)).toEqual([5, 6]);
    // the student's levels on the other ladders go with every request
    const company = source();
    conceptQuestions({ concept, level: 4, top: 15, askable, rules, seed: 's', made: company.made, levels: { reading: 3 } });
    expect(company.asked.every((r) => r.levels?.['reading'] === 3)).toBe(true);
  });

  it('ft_1_52.AC2 gives madeQuestions turns to made pairs, the next level\'s last, never the first turn; the rest are the book\'s', () => {
    const q = ask(4, source().made);
    expect(q).toHaveLength(5);
    expect(madeLevels(q)).toEqual([4, 5]);
    expect(q[0]!.kind).toBe('book');
    const book = q.flatMap((x) => (x.kind === 'book' ? [x.id] : []));
    expect(book.every((id) => askable.some((a) => a.id === id))).toBe(true);
    // the same seed gives the same exchange
    expect(ask(4, source().made)).toEqual(q);
  });

  it('ft_1_52.AC9 the pairs with mistakes are asked first and no made pair takes their turn while there are others', () => {
    const week = ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => ({ id, piece: 'week' }));
    for (const seed of ['1', '2', '3', '4', '5', '6']) {
      const from = { concept, level: 4, top: 15, askable: week, weekPiece: 'week', rules, seed, made: source().made };
      const q = conceptQuestions({ ...from, mistakes: new Map([['c', 1], ['e', 4], ['f', 2]]) })!;
      expect(q.slice(0, 3).map((x) => (x.kind === 'book' ? x.id : 'made'))).toEqual(['e', 'f', 'c']);
      expect(madeLevels(q)).toEqual([4, 5]);
      // with every pair a sore one the made pairs still have their two turns, never the first
      const all = conceptQuestions({ ...from, mistakes: new Map(week.map((p) => [p.id, 1])) })!;
      expect(madeLevels(all)).toEqual([4, 5]);
      expect(all[0]!.kind).toBe('book');
    }
  });

  it('ft_1_52.AC2 at the ladder\'s top both made pairs are at the top', () => {
    const { made, asked } = source();
    expect(madeLevels(ask(15, made))).toEqual([15, 15]);
    expect(asked).toEqual([expect.objectContaining({ level: 15, count: 2 })]);
  });

  it('ft_1_52.AC2 a made pair not held to its level leaves its turn to the book', () => {
    const q = ask(4, source([5]).made);
    expect(madeLevels(q)).toEqual([4]);
    expect(q.filter((x) => x.kind === 'book')).toHaveLength(4);
    const none = ask(4, source([4, 5]).made);
    expect(none.every((x) => x.kind === 'book')).toBe(true);
  });

  it('ft_1_52 rule 2 waits as a stage 1 visitor does while the book cannot carry an exchange', () => {
    expect(conceptQuestions({ concept, level: 4, top: 15, askable: askable.slice(0, 2), rules, seed: 's', made: source().made })).toBeNull();
  });

  it('ft_1_52.AC2 one made question below the top is the next level\'s, and nothing is asked at the level', () => {
    const { made, asked } = source();
    expect(madeLevels(conceptQuestions({ concept: { ...concept, madeQuestions: 1 }, level: 4, top: 15, askable, rules, seed: 's', made })!)).toEqual([5]);
    expect(asked.map((r) => r.level)).toEqual([5]);
  });

  it('ft_1_52.AC2 a concept that asks ahead has all its made questions at the next level, at the top the top\'s, and leaves the first turn to the book', () => {
    const ahead = { ...concept, aheadQuestions: 2 };
    const levelsAt = (level: number, fail: number[] = []) => madeLevels(conceptQuestions({ concept: ahead, level, top: 15, askable, rules, seed: 's', made: source(fail).made })!);
    expect([0, 1, 4, 14, 15].map((level) => levelsAt(level))).toEqual([[2, 2], [2, 2], [5, 5], [15, 15], [15, 15]]);
    expect(conceptQuestions({ concept: ahead, level: 4, top: 15, askable, rules, seed: 's', made: source().made })![0]!.kind).toBe('book');
    // the next level's not held to it: the book's pairs, never more made ones than asked for
    expect(levelsAt(4, [5])).toEqual([]);
    expect(madeRequests({ concept: { ...ahead, madeQuestions: 1 }, level: 4, top: 15, rules, seed: 's' }).map((r) => [r.level, r.count])).toEqual([[5, 1]]);
  });

  it('ft_1_52.AC2 steps and leaps asks ahead, note values asks one of its two at the student\'s level', () => {
    expect([stepsAndLeaps, noteValues].map((data) => madeRequests({ concept: parseConcept(data), level: 4, top: 15, rules, seed: 's' }).map((r) => [r.level, r.count]))).toEqual([[[5, 2]], [[4, 1], [5, 1]]]);
  });

  it('core_22.AC24 each made question is kept with the ladder and level it was made at, the book\'s pairs with none', () => {
    expect([...madeLevelsOf(concept, ask(4, source().made)).values()]).toEqual([{ ladder: 'intervals', level: 4 }, { ladder: 'intervals', level: 5 }]);
    expect([...madeLevelsOf(concept, ask(15, source().made)).values()].map((m) => m.level)).toEqual([15, 15]);
    const q = ask(4, source().made);
    expect([...madeLevelsOf(concept, q).keys()]).toEqual(q.flatMap((x) => (x.kind === 'made' ? [x.made.id] : [])));
    expect(madeLevelsOf(concept, ask(4, source([4, 5]).made)).size).toBe(0);
  });

  it('ft_1_52 rule 2 with no made questions the exchange is the stage 1 one', () => {
    const q = conceptQuestions({ concept: { ...concept, madeQuestions: 0 }, level: 4, top: 15, askable, rules, seed: 's', made: source().made })!;
    expect(q.every((x) => x.kind === 'book')).toBe(true);
  });

  it('ft_1_52.AC4 a won exchange gives the rung of its level, glowing when no token was lost', () => {
    expect([1, 3, 4, 6, 7, 13, 15, 20].map((l) => conceptRung(l, 5))).toEqual([1, 1, 2, 2, 3, 5, 5, 5]);
    const turn = (token: 'student' | 'visitor') => ({ pair: 'a', wrong: 0, firstTry: 4, notes: 4, token, cracked: false });
    expect(conceptPrize({ outcome: 'won', turns: [turn('student'), turn('student'), turn('student')] }, 7, 5)).toEqual({ rung: 3, glow: true });
    expect(conceptPrize({ outcome: 'won', turns: [turn('student'), turn('visitor'), turn('student'), turn('student')] }, 7, 5)).toEqual({ rung: 3, glow: false });
    expect(conceptPrize({ outcome: 'lost', turns: [] }, 7, 5)).toBeNull();
    expect(conceptPrize({ outcome: 'won', turns: [] }, 7, 5)).toEqual({ rung: 3, glow: false });
    expect(conceptPrize({ outcome: 'won', turns: [] }, 7, 0)).toBeNull();
  });

  it('ft_1_52 rule 2 the requests are known before the exchange opens: exactly what it then asks its source for', () => {
    for (const level of [0, 4, 15]) {
      const { made, asked } = source();
      const input = { concept, level, top: 15, rules, seed: 's', levels: { values: 3 } };
      conceptQuestions({ ...input, askable, made });
      expect(madeRequests(input)).toEqual(asked);
      expect(asked.length).toBeGreaterThan(0);
    }
    // a character with a voice asks every made pair in it (ft_1_70 rule 2), and the record keeps which it was
    const voice = { id: 'oak-spirit', share: 0.75 };
    expect(madeRequests({ concept, level: 4, top: 15, rules, seed: 's', voice }).map((r) => r.voice)).toEqual([voice, voice]);
    const [voiced] = source().made({ ladder: 'intervals', level: 4, count: 1, seed: 's' });
    expect([...madeLevelsOf(concept, [{ kind: 'made', made: { ...voiced!, voice } }]).values()]).toEqual([{ ladder: 'intervals', level: 4, voice: 'oak-spirit', voiceShare: 0.75 }]);
    expect(madeRequests({ concept: { ...concept, madeQuestions: 0 }, level: 4, top: 15, rules, seed: 's' })).toEqual([]);
  });

  it('ft_1_52.AC6 the concept form is on from its build; the teacher\'s word for the player wins', () => {
    expect(conceptFormOn(undefined)).toBe(true);
    expect(conceptFormOn(false)).toBe(false);
    expect(conceptFormOn(true, false)).toBe(true);
    expect(conceptFormOn(undefined, false)).toBe(false);
    // the default is the System config's value, read at each call
    CONCEPT_RULES.on = 0;
    try {
      expect([conceptFormOn(undefined), conceptFormOn(true)]).toEqual([false, true]);
    } finally {
      CONCEPT_RULES.on = 1;
    }
  });
});
