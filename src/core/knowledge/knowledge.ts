/**
 * The knowledge document's value (core_14 rule 6, d325): per player, the evidence (capped, its oldest records folded into a
 * summary per topic and source), and the lesson medals (ft_1_39 slice 2), each raised and never lowered. The ladder and the
 * skill axes (slice 3) are folds over the totals here; the recall cards and their review log (core_15 rule 7) are optional
 * fields (d069.3), absent until a lesson's medal makes the first cards, so a version 1 document without them reads. Saved as the
 * `knowledge` document (`src/core/save/documents.ts`). Pure: no DOM, no engine.
 */
import { z } from 'zod';
import type { Medal } from '../learn/progress';
import { recallCardSchema, recallReviewSchema, type RecallCard, type RecallReview } from '../recall/cards';
import { EVIDENCE_SOURCES, evidenceSchema, topicIdSchema, type Evidence, type EvidenceSource } from './evidence';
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
}

/** `AX-3 provisional:` the records kept for one topic and in all; older ones are folded into the summaries. */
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

/**
 * Adds finished records and keeps the document under `cap` (core_14.AC6): walking from the oldest, a record is folded into
 * the summaries of each of its topics while the total is over the cap or one of its topics is. Folding keeps every topic's
 * totals (`topicTotals`), so the ladder read from them is the same.
 */
export function addEvidence(knowledge: Knowledge, records: readonly Evidence[], cap: KnowledgeCap = KNOWLEDGE_CAP): Knowledge {
  const all = [...knowledge.evidence, ...records];
  const perTopic = new Map<TopicId, number>();
  for (const e of all) for (const t of e.topics) perTopic.set(t, (perTopic.get(t) ?? 0) + 1);
  let total = all.length;
  const summaries: Record<TopicId, SourceTotals> = { ...knowledge.summaries };
  const kept: Evidence[] = [];
  for (const e of all) {
    const fold = total > cap.total || e.topics.some((t) => (perTopic.get(t) ?? 0) > cap.perTopic);
    if (!fold) {
      kept.push(e);
      continue;
    }
    total -= 1;
    for (const t of e.topics) {
      perTopic.set(t, perTopic.get(t)! - 1);
      const bySource = { ...summaries[t] };
      bySource[e.source] = withRecord(bySource[e.source], e);
      summaries[t] = bySource;
    }
  }
  return { ...knowledge, evidence: kept, summaries };
}

/** A topic's totals by source: its summaries and its kept records together. What the ladder (slice 3) reads. */
export function topicTotals(knowledge: Knowledge, topic: TopicId): SourceTotals {
  const totals: SourceTotals = { ...knowledge.summaries[topic] };
  for (const e of knowledge.evidence) {
    if (!e.topics.includes(topic)) continue;
    const one = withRecord(undefined, e);
    const before = totals[e.source];
    totals[e.source] = before ? joined(before, one) : one;
  }
  return totals;
}

const MEDAL_RANK: Record<Medal, number> = { bronze: 1, silver: 2, gold: 3 };

/** The lesson's medal kept: the better of the one held and `medal`, never lowered (ft_1_39.AC5). */
export function keepMedal(knowledge: Knowledge, lesson: string, medal: Medal): Knowledge {
  const held = knowledge.medals[lesson];
  if (held && MEDAL_RANK[held] >= MEDAL_RANK[medal]) return knowledge;
  return { ...knowledge, medals: { ...knowledge.medals, [lesson]: medal } };
}
