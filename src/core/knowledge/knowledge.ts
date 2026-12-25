/**
 * The knowledge document's value (core_14 rule 6, d325): per player, the evidence (capped, its oldest records folded into a
 * summary per topic and source), the lesson medals (ft_1_39 slice 2), and, as optional fields (d069.3), each topic's reached
 * rung of the mastery ladder and each skill axis's best value (slice 3), and each test's best first-try share (slice 4), all
 * raised and never lowered. The ladder and the axes are read by `ladder.ts` and `skills.ts`. The recall cards and their
 * review log (core_15 rule 7) are optional fields too, absent until a lesson's medal makes the first cards. Saved as the `knowledge` document (`src/core/save/documents.ts`).
 * Pure: no DOM, no engine.
 */
import { z } from 'zod';
import type { Medal } from '../learn/progress';
import { recallCardSchema, recallReviewSchema, type RecallCard, type RecallReview } from '../recall/cards';
import { recallFitSchema, type RecallFit } from '../recall/fit';
import { practiceRecordSchema, type PracticeRecord } from '../trainer/noteBook';
import { EVIDENCE_SOURCES, evidenceSchema, marksPieceRetained, topicIdSchema, type Evidence, type EvidenceSource } from './evidence';
import type { TopicId } from './topics';

/** Records of one topic and source, summed: what folding keeps of them. */
export interface TopicSummary {
  readonly records: number;
  readonly items: number;
  readonly firstTry: number;
  /** The first and last record's time. */
  readonly from: string;
  readonly to: string;
  /** The best first-try share of one record (a test passed, a clean round). */
  readonly bestShare: number;
  /** The teacher's best mark, when any record had one. */
  readonly bestMark?: 1 | 2 | 3 | 4;
}

export type SourceTotals = Partial<Record<EvidenceSource, TopicSummary>>;

/** The mastery ladder's rungs, lowest first (core_14 rule 3, contract `Mastery`). */
export const MASTERY = ['new', 'seen', 'practised', 'proficient', 'mastered'] as const;
export type Mastery = (typeof MASTERY)[number];
/** A rung a topic has reached; `new` is never kept. */
export type ReachedRung = Exclude<Mastery, 'new'>;

export interface Knowledge {
  /** The kept records, oldest first. */
  readonly evidence: readonly Evidence[];
  /** The records folded away, by topic and source. */
  readonly summaries: Readonly<Record<TopicId, SourceTotals>>;
  /** Each lesson's best medal, by lesson id. */
  readonly medals: Readonly<Record<string, Medal>>;
  /** The recall cards (core_15), in the order they were made; absent before the first. */
  readonly cards?: readonly RecallCard[];
  /** The review log (core_15 rule 7), oldest first, capped (`REVIEW_LOG_CAP`); absent before the first review. */
  readonly reviews?: readonly RecallReview[];
  /** The player's initial stabilities fitted from the review log (core_15 slice 4); absent until the log holds enough reviews. */
  readonly recallFit?: RecallFit;
  /** What the student was asked per item and day (notes first, from the trainer and played pieces) and the drill's cards (ft_1_51); absent before the first. */
  readonly record?: PracticeRecord;
  /** Each topic's highest rung reached, by topic; never lowered (core_14.AC4). Absent in a document from before the ladder. */
  readonly ladder?: Readonly<Record<TopicId, ReachedRung>>;
  /** Each skill axis's best value 0..100, by axis id; never lowered (core_14.AC5). Absent before the axes. */
  readonly skillBest?: Readonly<Record<string, number>>;
  /**
   * Each test's best first-try share 0..1 of a test answered whole, by test spec id (core_16 slice 3, `assessment.ts`); never
   * lowered, and never folded, so a test passed stays passed. Absent before the first test.
   */
  readonly tests?: Readonly<Record<string, number>>;
}

/** `AX-3 provisional:` the records kept for one topic from one source, and in all; older ones are folded into the summaries. */
export const KNOWLEDGE_CAP = { perTopic: 100, total: 2000 } as const;
export type KnowledgeCap = { readonly perTopic: number; readonly total: number };

const mark = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]);
const summarySchema = z.object({
  records: z.int().min(1),
  items: z.int().min(0),
  firstTry: z.int().min(0),
  from: z.string().datetime(),
  to: z.string().datetime(),
  bestShare: z.number().min(0).max(1),
  bestMark: mark.exactOptional(),
}).strict();

export const knowledgeSchema = z.object({
  evidence: z.array(evidenceSchema),
  summaries: z.record(topicIdSchema, z.partialRecord(z.enum(EVIDENCE_SOURCES), summarySchema)),
  medals: z.record(z.string().min(1), z.enum(['gold', 'silver', 'bronze'])),
  cards: z.array(recallCardSchema).exactOptional(),
  reviews: z.array(recallReviewSchema).exactOptional(),
  recallFit: recallFitSchema.exactOptional(),
  record: practiceRecordSchema.exactOptional(),
  ladder: z.record(topicIdSchema, z.enum(['seen', 'practised', 'proficient', 'mastered'])).exactOptional(),
  skillBest: z.record(z.string().min(1), z.number().min(0).max(100)).exactOptional(),
  tests: z.record(z.string().min(1), z.number().min(0).max(1)).exactOptional(),
}).strict();

export const emptyKnowledge = (): Knowledge => ({ evidence: [], summaries: {}, medals: {} });

const shareOf = (e: Evidence) => (e.items === 0 ? 0 : e.firstTry / e.items);

/** A summary with one more record in it. */
function withRecord(summary: TopicSummary | undefined, e: Evidence): TopicSummary {
  const best = Math.max(summary?.bestMark ?? 0, e.teacherMark ?? 0);
  return {
    records: (summary?.records ?? 0) + 1,
    items: (summary?.items ?? 0) + e.items,
    firstTry: (summary?.firstTry ?? 0) + e.firstTry,
    from: summary && summary.from < e.at ? summary.from : e.at,
    to: summary && summary.to > e.at ? summary.to : e.at,
    bestShare: Math.max(summary?.bestShare ?? 0, shareOf(e)),
    ...(best > 0 ? { bestMark: best as 1 | 2 | 3 | 4 } : {}),
  };
}

/** Two summaries of one topic and source as one. */
function joined(a: TopicSummary, b: TopicSummary): TopicSummary {
  const best = Math.max(a.bestMark ?? 0, b.bestMark ?? 0);
  return {
    records: a.records + b.records,
    items: a.items + b.items,
    firstTry: a.firstTry + b.firstTry,
    from: a.from < b.from ? a.from : b.from,
    to: a.to > b.to ? a.to : b.to,
    bestShare: Math.max(a.bestShare, b.bestShare),
    ...(best > 0 ? { bestMark: best as 1 | 2 | 3 | 4 } : {}),
  };
}

/** Raises what is kept from the evidence (the ladder, the skill axes' best values); `raiseKnowledge` in `progress.ts`. */
export type Raise = (knowledge: Knowledge) => Knowledge;
const asIs: Raise = (knowledge) => knowledge;

/**
 * Credits the recall cards the new records exercise (core_15 rule 4, `recallCredit` in `src/core/recall/credit.ts`): it
 * changes only the cards' schedules, pushed back and never forward.
 */
export type Credit = (knowledge: Knowledge, records: readonly Evidence[]) => Knowledge;
const noCredit: Credit = (knowledge) => knowledge;

/**
 * Adds finished records and keeps the document under `cap` (core_14.AC6): `credit` pushes back the recall cards the records
 * exercise, in the same write (core_15.AC3); `raise` sees every record first, so a rung reached is kept before a record is
 * folded; then, walking from the oldest, a record is folded into the summaries of each of its topics while the total is over
 * the cap or one of its topics has more than the cap of records from its source. Folding keeps every topic's totals
 * (`topicTotals`), and a trainer's many rounds never fold a topic's recall reviews away. A piece's retained record is never
 * folded and does not count against the cap (at most one kept a piece), so the piece stays retained.
 */
export function addEvidence(knowledge: Knowledge, records: readonly Evidence[], cap: KnowledgeCap = KNOWLEDGE_CAP, raise: Raise = asIs, credit: Credit = noCredit): Knowledge {
  const raised = raise(credit({ ...knowledge, evidence: [...knowledge.evidence, ...records] }, records));
  const all = raised.evidence;
  const key = (t: TopicId, e: Evidence) => `${t} ${e.source}`;
  const perTopic = new Map<string, number>();
  const foldable = all.filter((e) => !marksPieceRetained(e));
  for (const e of foldable) for (const t of e.topics) perTopic.set(key(t, e), (perTopic.get(key(t, e)) ?? 0) + 1);
  let total = foldable.length;
  const summaries: Record<TopicId, SourceTotals> = { ...raised.summaries };
  const kept: Evidence[] = [];
  for (const e of all) {
    if (marksPieceRetained(e)) {
      kept.push(e);
      continue;
    }
    const fold = total > cap.total || e.topics.some((t) => (perTopic.get(key(t, e)) ?? 0) > cap.perTopic);
    if (!fold) {
      kept.push(e);
      continue;
    }
    total -= 1;
    for (const t of e.topics) {
      perTopic.set(key(t, e), perTopic.get(key(t, e))! - 1);
      const bySource = { ...summaries[t] };
      bySource[e.source] = withRecord(bySource[e.source], e);
      summaries[t] = bySource;
    }
  }
  return { ...raised, evidence: kept, summaries };
}

/** A topic's totals by source: its summaries and its kept records together. What the ladder and the axes read. */
export function topicTotals(knowledge: Knowledge, topic: TopicId): SourceTotals {
  return totalsByTopic(knowledge).get(topic) ?? {};
}

/** Every topic's totals by source, in one walk over the kept records: the topics with a summary or a record. */
export function totalsByTopic(knowledge: Knowledge): Map<TopicId, SourceTotals> {
  const all = new Map<TopicId, SourceTotals>(Object.entries(knowledge.summaries).map(([t, s]) => [t, { ...s }]));
  for (const e of knowledge.evidence) {
    const one = withRecord(undefined, e);
    for (const topic of new Set(e.topics)) {
      const totals = all.get(topic) ?? {};
      const before = totals[e.source];
      totals[e.source] = before ? joined(before, one) : one;
      all.set(topic, totals);
    }
  }
  return all;
}

/** How far back the newest answers are read: records are taken newest first until both are reached. */
export interface RecentWindow {
  readonly items: number;
  readonly records: number;
}

/**
 * Every topic's newest answers of `sources`, summed by `groupOf` (each source apart, or some together): what a student knows
 * now is told by them, while the totals of a whole life keep the first clumsy tries for good (core_14 rule 3). Where the kept
 * records do not reach back far enough, the folded ones fill the rest at their share.
 */
export function recentByTopic(knowledge: Knowledge, sources: ReadonlySet<EvidenceSource>, groupOf: (source: EvidenceSource) => string, least: RecentWindow): Map<TopicId, Map<string, { items: number; firstTry: number }>> {
  const all = new Map<TopicId, Map<string, { items: number; firstTry: number; records: number }>>();
  const of = (topic: TopicId, source: EvidenceSource) => {
    const groups = all.get(topic) ?? new Map<string, { items: number; firstTry: number; records: number }>();
    all.set(topic, groups);
    const sum = groups.get(groupOf(source)) ?? { items: 0, firstTry: 0, records: 0 };
    groups.set(groupOf(source), sum);
    return sum;
  };
  for (const e of [...knowledge.evidence].reverse()) {
    if (!sources.has(e.source) || e.items === 0) continue;
    for (const topic of new Set(e.topics)) {
      const sum = of(topic, e.source);
      if (sum.items >= least.items && sum.records >= least.records) continue;
      sum.items += e.items;
      sum.firstTry += e.firstTry;
      sum.records += 1;
    }
  }
  for (const [topic, bySource] of Object.entries(knowledge.summaries)) {
    const folded = new Map<string, { items: number; firstTry: number }>();
    for (const source of sources) {
      const s = bySource[source];
      if (!s || s.items === 0) continue;
      const before = folded.get(groupOf(source)) ?? { items: 0, firstTry: 0 };
      folded.set(groupOf(source), { items: before.items + s.items, firstTry: before.firstTry + s.firstTry });
      of(topic, source);
    }
    for (const [group, s] of folded) {
      const sum = all.get(topic)!.get(group)!;
      const rest = Math.min(s.items, Math.max(0, least.items - sum.items));
      sum.items += rest;
      sum.firstTry += (rest * s.firstTry) / s.items;
    }
  }
  return all;
}

export const MEDAL_RANK: Readonly<Record<Medal, number>> = { bronze: 1, silver: 2, gold: 3 };

/** The lesson's medal kept: the better of the one held and `medal`, never lowered (ft_1_39.AC5); then `raise` runs. */
export function keepMedal(knowledge: Knowledge, lesson: string, medal: Medal, raise: Raise = asIs): Knowledge {
  const held = knowledge.medals[lesson];
  if (held && MEDAL_RANK[held] >= MEDAL_RANK[medal]) return raise(knowledge);
  return raise({ ...knowledge, medals: { ...knowledge.medals, [lesson]: medal } });
}
