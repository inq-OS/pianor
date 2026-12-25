/**
 * Spaced recall (core_15, d327): the rating derived from what was played (rule 3), a review that reschedules its card, keeps
 * it in the log (rule 7) and writes one `recall` evidence record for the ladder (core_14), and the daily queue (rule 5). The
 * numbers are content (`content/curriculum/recall.json`). A review changes only the knowledge document's cards, log and
 * evidence: nothing earned is lowered (AC5). Time is the caller's (ISO strings). Pure: no DOM, no engine.
 */
import { z } from 'zod';
import { median } from '../median';
import { addEvidence, KNOWLEDGE_CAP, type Credit, type Knowledge, type KnowledgeCap, type Raise } from '../knowledge/knowledge';
import type { Evidence } from '../knowledge/evidence';
import type { CardKind, RecallCard, RecallReview } from './cards';
import { nextSchedule, type Rating } from './fsrs';

export const recallConfigSchema = z.object({
  schemaVersion: z.literal(1),
  note: z.string().optional(),
  /** The most due cards asked in one day. */
  dailyCards: z.int().min(1).max(50),
  /** The recall FSRS aims at, 0.9 for 90 percent. */
  retention: z.number().min(0.7).max(0.99),
  /** A lesson's cards are first due this many days after its medal. */
  firstReviewDays: z.int().min(0).max(30),
  /** Right the first time: hard when slower than `hardAbove` times the kind's median, easy when faster than `easyBelow` times it. */
  rating: z.object({ hardAbove: z.number().gt(1), easyBelow: z.number().gt(0).lt(1) }).strict(),
  /**
   * Credit down the encompassing links (rule 4, `credit.ts`): the weight of a record on a card's own topic, and the power of
   * the share of a card's interval gone that scales a credit (1: credit at half the interval is half). Optional, so a file
   * from before it still loads; without it no credit flows.
   */
  credit: z.object({ sameTopic: z.number().min(0).max(1), earlyPower: z.number().positive().max(10) }).strict().optional(),
  /**
   * Fitting the initial stabilities to the player's own log (slice 4, `fit.ts`) once it holds `minReviews` reviews. Optional,
   * so a file from before it still loads; without it FSRS's defaults stay.
   */
  fit: z.object({ minReviews: z.int().min(1) }).strict().optional(),
}).strict();

/**
 * The numbers of the content file that a grown-up may set on the System config page (ft_1_63); a test keeps the two equal.
 * The game reads these.
 */
export const RECALL_RULES = { dailyCards: 6, retention: 0.9, firstReviewDays: 1 };

export type RecallConfig = z.infer<typeof recallConfigSchema>;

export function loadRecallConfig(json: unknown): RecallConfig {
  return recallConfigSchema.parse(json);
}

/** The content's numbers with those of the System config page in their place, read each time they are asked for. */
export function tunedRecall(config: RecallConfig, rules: Readonly<typeof RECALL_RULES> = RECALL_RULES): RecallConfig {
  return {
    ...config,
    get dailyCards() { return rules.dailyCards; },
    get retention() { return rules.retention; },
    get firstReviewDays() { return rules.firstReviewDays; },
  };
}

/** `AX-3 provisional:` the reviews the log keeps, the oldest dropped first; each one's evidence stays counted in the summaries. */
export const REVIEW_LOG_CAP = 2000;

/** One answer to a card, as the screen that asked it measured it: never a rating the student gives. */
export interface RecallAnswer {
  readonly at: string;
  /** Right on the first press, and whether a hint (a lit key, the answer shown) was given before it. */
  readonly firstTry: boolean;
  readonly hint: boolean;
  /** From the card shown to the answer. */
  readonly latencyMs: number;
}

/**
 * The rating of an answer (rule 3, core_15.AC2): a wrong first try is again; right after a hint or slower than `hardAbove`
 * times the median is hard; right in under `easyBelow` times it is easy; else good. No median yet: right is good.
 */
export function rateAnswer(answer: Pick<RecallAnswer, 'firstTry' | 'hint' | 'latencyMs'>, kindMedianMs: number | null, rules: RecallConfig['rating']): Rating {
  if (!answer.firstTry) return 1;
  if (answer.hint) return 2;
  if (kindMedianMs === null) return 3;
  if (answer.latencyMs > rules.hardAbove * kindMedianMs) return 2;
  if (answer.latencyMs < rules.easyBelow * kindMedianMs) return 4;
  return 3;
}

const cardsOf = (k: Knowledge): readonly RecallCard[] => k.cards ?? [];

/** The player's median answer time on cards of a kind: of the right answers (rated hard or better) in the log; null before any. */
export function kindMedian(knowledge: Knowledge, kind: CardKind): number | null {
  const kinds = new Map(cardsOf(knowledge).map((c) => [c.id, c.ask.kind]));
  const times = (knowledge.reviews ?? []).filter((r) => r.rating >= 2 && r.latencyMs !== undefined && kinds.get(r.card) === kind).map((r) => r.latencyMs!);
  return median(times);
}

/** Cards added to the ones held; a card already held (by id) keeps its schedule. The same document when nothing is new. */
export function addCards(knowledge: Knowledge, cards: readonly RecallCard[]): Knowledge {
  const held = new Set(cardsOf(knowledge).map((c) => c.id));
  const fresh: RecallCard[] = [];
  for (const c of cards) {
    if (held.has(c.id)) continue;
    held.add(c.id);
    fresh.push(c);
  }
  return fresh.length === 0 ? knowledge : { ...knowledge, cards: [...cardsOf(knowledge), ...fresh] };
}

/**
 * How a review is kept: the log's cap, the evidence's cap, `raise` (core_14's ladder and axes, run before records fold) and
 * `credit` (the cards its topic encompasses pushed back, rule 4).
 */
export interface ReviewOptions {
  readonly reviewCap?: number;
  readonly evidenceCap?: KnowledgeCap;
  readonly raise?: Raise;
  readonly credit?: Credit;
}

/**
 * A card answered: rated from the answer against the player's median for its kind, rescheduled by FSRS, kept in the log (at
 * most `reviewCap` reviews) and written as one `recall` evidence record of the card's topic (one item; a first try only when
 * right at once without a hint) through `addEvidence` with `raise`, so a rung the review reaches is kept before any record
 * folds, and with `credit`, so the other cards it encompasses are pushed back. A card's first review takes the player's fitted
 * initial stabilities when the document holds them (`recallFit`, slice 4). Throws, naming the card, when it is not held.
 */
export function reviewCard(knowledge: Knowledge, cardId: string, answer: RecallAnswer, config: RecallConfig, options: ReviewOptions = {}): { knowledge: Knowledge; rating: Rating } {
  const { reviewCap = REVIEW_LOG_CAP, evidenceCap = KNOWLEDGE_CAP, raise, credit } = options;
  const card = cardsOf(knowledge).find((c) => c.id === cardId);
  if (!card) throw new Error(`recall: no card ${cardId}`);
  const rating = rateAnswer(answer, kindMedian(knowledge, card.ask.kind), config.rating);
  const fsrs = nextSchedule(card.fsrs, rating, answer.at, config.retention, knowledge.recallFit?.initialStability);
  const review: RecallReview = { card: card.id, at: answer.at, rating, latencyMs: Math.round(answer.latencyMs) };
  const evidence: Evidence = {
    at: answer.at, topics: [card.topic], source: 'recall', ref: card.id, items: 1,
    firstTry: answer.firstTry && !answer.hint ? 1 : 0, latencyMs: Math.round(answer.latencyMs),
  };
  const reviews = [...(knowledge.reviews ?? []), review];
  const reviewed: Knowledge = {
    ...knowledge,
    cards: cardsOf(knowledge).map((c) => (c.id === card.id ? { ...c, fsrs } : c)),
    reviews: reviews.slice(Math.max(0, reviews.length - reviewCap)),
  };
  return { knowledge: addEvidence(reviewed, [evidence], evidenceCap, raise, credit), rating };
}

/**
 * The topics the player holds a card of, and those with a card due on or before today's day, the daily limit aside (a
 * review node on the road is done once every topic it reviews holds a card and none is due, ft_1_45 rule 4).
 */
export function cardTopics(knowledge: Knowledge, now: string, dayOf: (iso: string) => string): { held: ReadonlySet<string>; due: ReadonlySet<string> } {
  const today = dayOf(now);
  const cards = cardsOf(knowledge);
  return { held: new Set(cards.map((c) => c.topic)), due: new Set(cards.filter((c) => dayOf(c.fsrs.due) <= today).map((c) => c.topic)) };
}

/**
 * Today's cards (rule 5, core_15.AC4): those due on or before today's day (`dayOf` gives the player's day of a time), most
 * overdue first (ties by id), never one topic twice in a row while another topic is due, at most `dailyCards` less the cards
 * answered today. A card not asked stays due; what is left over is never shown as a debt.
 */
export function dailyQueue(knowledge: Knowledge, now: string, config: RecallConfig, dayOf: (iso: string) => string): RecallCard[] {
  const today = dayOf(now);
  const answered = (knowledge.reviews ?? []).filter((r) => dayOf(r.at) === today).length;
  const room = Math.max(0, config.dailyCards - answered);
  const due = cardsOf(knowledge)
    .filter((c) => dayOf(c.fsrs.due) <= today)
    .sort((a, b) => Date.parse(a.fsrs.due) - Date.parse(b.fsrs.due) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const queue: RecallCard[] = [];
  while (queue.length < room && due.length > 0) {
    const last = queue.at(-1)?.topic;
    const index = Math.max(0, due.findIndex((c) => c.topic !== last));
    queue.push(due.splice(index, 1)[0]!);
  }
  return queue;
}
