// Covers core_15.AC6. Every review log here is synthetic: made from a known forgetting curve, never a player's.
import { describe, expect, it } from 'vitest';
import recallJson from '../../../content/curriculum/recall.json';
import { emptyKnowledge, type Knowledge } from '../knowledge/knowledge.ts';
import type { RecallCard, RecallReview } from './cards.ts';
import { firstPairs, fitDue, fitInitialStability, fitRecall, recallAfter, searchStability, smoothAndFill } from './fit.ts';
import { DEFAULT_INITIAL_STABILITY, newSchedule, nextSchedule, type InitialStability, type Rating } from './fsrs.ts';
import { loadRecallConfig, reviewCard } from './recall.ts';

const config = loadRecallConfig(recallJson);
const day = (n: number, hour = 10) => new Date(Date.UTC(1998, 0, 1 + n, hour)).toISOString();
const LINKS = [{ from: 'E1', to: 'D1', weight: 0.5 }];

/** synthetic: the stabilities the logs are made from, each away from FSRS's default. */
const TRUE: InitialStability = [0.6, 2.0, 5.0, 15.0];
const DAYS: Record<Rating, number[]> = { 1: [1, 2, 3], 2: [1, 2, 3, 4], 3: [2, 4, 6, 8], 4: [7, 14, 21, 30] };

const card = (id: string, topic: string, reps: number): RecallCard =>
  ({ id, topic, ask: { kind: 'name', generator: 'majorScale' }, fsrs: { ...newSchedule(day(0)), reps, stability: 1, difficulty: 5, last: day(0) } });

/**
 * synthetic: `perDays` cards for each first rating and each gap, answered first on day `start` and again `days` later, the
 * share recalled the second time as the curve at `stabilities` gives it (rounded to whole cards).
 */
function syntheticLog(stabilities: InitialStability, perDays = 25, topic = 'D1', start = 0, prefix = 'c'): { cards: RecallCard[]; reviews: RecallReview[] } {
  const cards: RecallCard[] = [];
  const reviews: RecallReview[] = [];
  for (const rating of [1, 2, 3, 4] as const) {
    for (const days of DAYS[rating]) {
      const recalled = Math.round(perDays * recallAfter(days, stabilities[rating - 1]!));
      for (let i = 0; i < perDays; i++) {
        const id = `${prefix}${rating}-${days}-${i}`;
        cards.push(card(id, topic, 2));
        reviews.push({ card: id, at: day(start, 9), rating }, { card: id, at: day(start + days, 9), rating: i < recalled ? 3 : 1 });
      }
    }
  }
  return { cards, reviews };
}

const logOf = (parts: Pick<Knowledge, 'cards' | 'reviews'>, more: Partial<Knowledge> = {}): Knowledge => ({ ...emptyKnowledge(), ...parts, ...more });
const near = (got: readonly number[], want: readonly number[], share: number) =>
  got.forEach((g, i) => expect(Math.abs(g - want[i]!) / want[i]!, `stability ${i + 1}: ${g} for ${want[i]}`).toBeLessThan(share));

describe('core_15 slice 4: fitting the initial stabilities to the player\'s log', () => {
  it('core_15.AC6 the search and the fill give fsrs-rs\'s own test values', () => {
    const data = [[1, 0.86666667, 435], [2, 0.90721649, 97], [3, 0.73015873, 63], [4, 0.76315789, 38], [5, 0.67857143, 28]]
      .map(([days, recall, count]) => ({ days: days!, recall: recall!, count: count! }));
    expect(searchStability(data, 0.94302857, DEFAULT_INITIAL_STABILITY[0])).toBeCloseTo(0.7355089, 5);
    const one = new Map<Rating, number>([[1, 1], [2, 1], [3, 1], [4, 1]]);
    near(smoothAndFill(new Map<Rating, number>([[1, 0.4], [3, 2.3], [4, 10.9]]), one)!, [0.4, 1.1227008, 2.3, 10.9], 1e-6);
    near(smoothAndFill(new Map<Rating, number>([[2, 0.35]]), new Map<Rating, number>([[2, 1]]))!, [0.05738148, 0.35, 0.6242943, 2.2453482], 1e-6);
    expect(smoothAndFill(new Map(), new Map())).toBeNull();
  });

  it('core_15.AC6 a synthetic log made from known stabilities gives them back within 6 percent', () => {
    const log = logOf(syntheticLog(TRUE, 100));
    const fitted = fitRecall(log, LINKS, config).recallFit!;
    expect(fitted.pairs).toBe(15 * 100);
    expect(fitted.at).toBe(log.reviews!.at(-1)!.at);
    near(fitted.initialStability, TRUE, 0.06);
  });

  it('core_15.AC6 a log one review short of the content\'s threshold changes nothing; without a fit in the content nothing either', () => {
    const { cards, reviews } = syntheticLog(TRUE, 10);
    const short = logOf({ cards, reviews: reviews.slice(0, config.fit!.minReviews - 1) });
    expect(fitRecall(short, LINKS, config)).toBe(short);
    const enough = logOf({ cards, reviews: reviews.slice(0, config.fit!.minReviews) });
    expect(fitRecall(enough, LINKS, config).recallFit).toBeDefined();
    expect(fitRecall(enough, LINKS, loadRecallConfig({ ...recallJson, fit: undefined }))).toBe(enough);
  });

  it('core_15.AC6 an interval a credit may have stretched is left out: a kept record or a folded summary that credits the card', () => {
    const base = syntheticLog(TRUE);
    // synthetic: cards answered good and all forgotten 8 days later, which would pull the good stability down
    const misleading = syntheticLog([TRUE[0], TRUE[1], 0.3, TRUE[3]], 25, 'D1', 40, 'm');
    const keep = (r: RecallReview) => r.card.startsWith('m3-8');
    const both = { cards: [...base.cards, ...misleading.cards.filter((c) => c.id.startsWith('m3-8'))], reviews: [...base.reviews, ...misleading.reviews.filter(keep)] };
    const clean = fitRecall(logOf(base), LINKS, config).recallFit!;
    const mixed = fitRecall(logOf(both), LINKS, config).recallFit!;
    expect([mixed.pairs, mixed.initialStability[2] < clean.initialStability[2] * 0.8]).toEqual([clean.pairs + 25, true]);

    // the misleading answers still count in the log's average recall, the smoothing's prior, so the fit is near, not equal
    const leftOut = (more: Partial<Knowledge>) => {
      const fit = fitRecall(logOf(both, more), LINKS, config).recallFit!;
      expect(fit.pairs).toBe(clean.pairs);
      near(fit.initialStability, clean.initialStability, 0.03);
    };
    const scale = { at: day(44), topics: ['E1'], source: 'trainer' as const, ref: 'scale', items: 8, firstTry: 6 };
    leftOut({ evidence: [scale] });
    leftOut({ summaries: { E1: { trainer: { records: 3, items: 30, firstTry: 20, from: day(42), to: day(45), bestShare: 0.8 } } } });
    // a record that credits nothing (no first try, a topic with no link to the card's, or the card's own) leaves the interval in
    const none = [{ ...scale, firstTry: 0 }, { ...scale, topics: ['O1'] }, { ...scale, topics: ['D1'], ref: 'm3-8-0' }];
    expect(fitRecall(logOf(both, { evidence: none }), LINKS, config).recallFit!.pairs).toBe(clean.pairs + 25 - 24);
  });

  it('core_15.AC6 a card whose first answer the log no longer holds is left out, and so is a second answer on the same day', () => {
    const k = logOf({
      cards: [card('a', 'D1', 3), card('b', 'D1', 2), card('c', 'D1', 2)],
      reviews: [
        { card: 'a', at: day(3), rating: 3 }, { card: 'a', at: day(9), rating: 3 },
        { card: 'b', at: day(1, 8), rating: 3 }, { card: 'b', at: day(1, 20), rating: 1 },
        { card: 'c', at: day(1), rating: 4 }, { card: 'c', at: day(9), rating: 3 },
      ],
    });
    expect(firstPairs(k, () => false)).toEqual([{ rating: 4, days: 8, recalled: true }]);
    expect(fitInitialStability([], 0.9)).toBeNull();
  });

  it('core_15.AC6 the fit changes only a card\'s first review: no card moves, a reviewed card\'s next review is the same', () => {
    const log = logOf(syntheticLog(TRUE));
    const fitted = fitRecall(log, LINKS, config);
    expect(fitted.cards).toBe(log.cards);
    const initial = fitted.recallFit!.initialStability;

    const fresh: RecallCard = { id: 'new', topic: 'D1', ask: { kind: 'name', generator: 'majorScale' }, fsrs: newSchedule(day(0)) };
    const reviewed: RecallCard = { ...fresh, id: 'old', fsrs: nextSchedule(newSchedule(day(0)), 3, day(0), 0.9) };
    const answer = { at: day(5), firstTry: true, hint: false, latencyMs: 1000 };
    const withFit = { ...fitted, cards: [fresh, reviewed] };
    const without = { ...log, cards: [fresh, reviewed] };
    const firstFitted = reviewCard(withFit, 'new', answer, config).knowledge.cards!.find((c) => c.id === 'new')!.fsrs;
    const firstDefault = reviewCard(without, 'new', answer, config).knowledge.cards!.find((c) => c.id === 'new')!.fsrs;
    expect(firstFitted.stability).toBeCloseTo(initial[2], 6);
    expect(firstDefault.stability).toBeCloseTo(DEFAULT_INITIAL_STABILITY[2], 6);
    expect(Date.parse(firstFitted.due)).toBeGreaterThan(Date.parse(firstDefault.due));
    const next = (k: Knowledge) => reviewCard(k, 'old', answer, config).knowledge.cards!.find((c) => c.id === 'old')!.fsrs;
    expect(next(withFit)).toEqual(next(without));
  });
});

describe('when the fit runs (core_15, ft_1_46)', () => {
  const reviews = (n: number, from = 0): RecallReview[] => Array.from({ length: n }, (_, i) => ({ card: 'c', at: day(from + i), rating: 3 }));
  const min = config.fit!.minReviews;

  it('core_15.AC6 runs once the log holds the content\'s minimum, not before', () => {
    expect(fitDue(logOf({ reviews: reviews(min - 1) }), config)).toBe(false);
    expect(fitDue(logOf({ reviews: reviews(min) }), config)).toBe(true);
  });

  it('core_15.AC6 runs again only after each further 100 reviews since the last fit', () => {
    const fitted = (after: number) => logOf({ reviews: reviews(min + after) }, { recallFit: { initialStability: TRUE, pairs: 10, at: day(min - 1) } });
    expect(fitDue(fitted(99), config)).toBe(false);
    expect(fitDue(fitted(100), config)).toBe(true);
  });
});
