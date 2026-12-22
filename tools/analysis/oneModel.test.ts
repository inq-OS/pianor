import { describe, expect, it } from 'vitest';
import { Random } from '../../src/core/random';
import { spearman } from './fitting';
import { farthest, fitPlaces, hiddenSources, HIDDEN_MIN, placesReport, type Rating } from './oneModel';

const PIECES = 200;
/** Each source's planted offset, step and noise (in spreads), and the share of the pieces it rates. */
const PLANTED: Record<string, { at: number; per: number; noise: number; share: number }> = {
  strict: { at: 6, per: 2, noise: 0.2, share: 0.7 },
  mild: { at: 3, per: 1, noise: 0.35, share: 0.7 },
  rare: { at: 40, per: 10, noise: 0.25, share: 0.3 },
  score: { at: 3, per: 0.5, noise: 0.7, share: 1 },
};

function synthetic(seed: string): { truth: number[]; ratings: Rating[] } {
  const random = new Random(seed);
  const gauss = () => Math.sqrt(-2 * Math.log(1 - random.next())) * Math.cos(2 * Math.PI * random.next());
  const truth = Array.from({ length: PIECES }, gauss);
  const ratings = truth.flatMap((place, i) =>
    Object.entries(PLANTED).flatMap(([source, s]) => (random.next() < s.share ? [{ thing: `p${i}`, source, value: s.at + s.per * (place + s.noise * gauss()) }] : [])),
  );
  return { truth, ratings };
}

describe('one place from every source (core_08 rule 25, synthetic sources)', () => {
  it('core_08.AC37 finds each source’s offset, step and noise again', () => {
    const { sources } = fitPlaces(synthetic('a').ratings);
    for (const [name, planted] of Object.entries(PLANTED)) {
      const found = sources.get(name)!;
      expect(Math.abs(found.at - planted.at) / planted.per).toBeLessThan(0.25);
      expect(Math.abs(found.per / planted.per - 1)).toBeLessThan(0.2);
      expect(Math.abs(found.noise - planted.noise)).toBeLessThan(0.12);
    }
  });

  it('core_08.AC37 places the pieces better than any one source, and its error holds the truth', () => {
    for (const seed of ['a', 'b', 'c']) {
      const { truth, ratings } = synthetic(seed);
      const { things } = fitPlaces(ratings);
      for (const source of Object.keys(PLANTED)) {
        const own = ratings.filter((r) => r.source === source);
        const of = own.map((r) => truth[Number(r.thing.slice(1))]!);
        expect(spearman(of, own.map((r) => things.get(r.thing)!.place))).toBeGreaterThan(spearman(of, own.map((r) => r.value)));
      }
      const middle = truth.reduce((s, t) => s + t, 0) / PIECES;
      const spread = Math.sqrt(truth.reduce((s, t) => s + (t - middle) ** 2, 0) / PIECES);
      const held = [...things].filter(([thing, t]) => Math.abs((truth[Number(thing.slice(1))]! - middle) / spread - t.place) < 2 * t.error).length;
      expect(held / things.size).toBeGreaterThan(0.88);
    }
  });

  it('core_08.AC37 a hidden source is ordered better by the others joined than by the score alone, and one that shares too few pieces is not asked', () => {
    const { ratings } = synthetic('a');
    const few = [...Array(HIDDEN_MIN - 1).keys()].map((i): Rating => ({ thing: `p${i}`, source: 'few', value: i }));
    const all = [...ratings, ...few];
    const hidden = hiddenSources(all, 'score');
    expect(hidden.map((h) => h.source)).toEqual(['mild', 'rare', 'strict']);
    for (const h of hidden) {
      expect(h.joined).toBeGreaterThan(h.alone + 0.03);
      // truly hidden: turned upside down, its order is told exactly as badly as it was told well
      const turned = all.map((r) => (r.source === h.source ? { ...r, value: -r.value } : r));
      expect(hiddenSources(turned, 'score').find((t) => t.source === h.source)!.joined).toBeCloseTo(1 - h.joined, 6);
    }
  });

  it('core_08.AC37 a piece the score reads far too hard is named first, and a set with one grader prints nothing', () => {
    const { ratings } = synthetic('b');
    const boards = new Map<string, number>();
    for (const r of ratings) if (r.source !== 'score') boards.set(r.thing, (boards.get(r.thing) ?? 0) + 1);
    const wrong = [...boards].find(([, n]) => n === 3)![0];
    const spoiled = ratings.map((r) => (r.thing === wrong && r.source === 'score' ? { ...r, value: r.value + 3 } : r));
    expect(farthest(spoiled, 'score')[0]).toMatchObject({ thing: wrong });
    expect(farthest(spoiled, 'score')[0]!.by).toBeGreaterThan(0);
    expect(placesReport(ratings.filter((r) => r.source === 'strict' || r.source === 'score'), 'score')).toEqual([]);
  });

  it('core_08.AC37 a rating known to be unsure moves its thing less', () => {
    const base = synthetic('c').ratings.filter((r) => r.thing !== 'p0');
    const placeWith = (error: number) => fitPlaces([...base, { thing: 'p0', source: 'strict', value: 12, error }]).things.get('p0')!;
    expect(placeWith(4).place).toBeLessThan(placeWith(0).place / 2);
    expect(placeWith(4).error).toBeGreaterThan(placeWith(0).error);
  });
});
