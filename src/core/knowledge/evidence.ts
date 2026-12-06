/**
 * Evidence (core_14 rule 2, contract `Evidence` in `docs/architect/program-curriculum.md` section 3): one record per finished
 * unit of a source (a trainer round, a lesson step, a piece's play, a recall answer, a test, a teacher's mark), with its
 * topics, the items asked, how many were right the first time and, where the source measures one, the median answer time. A
 * record has the shape of a learning statement (rule 7): `asStatement` maps it to who, did, what and result, so a later
 * export (ft_Y_07) needs no new model. Pure: no DOM, no engine.
 */
import { z } from 'zod';
import type { TopicId } from './topics';

export const EVIDENCE_SOURCES = ['piece', 'trainer', 'lesson', 'recall', 'test', 'teacher'] as const;
export type EvidenceSource = (typeof EVIDENCE_SOURCES)[number];

/** A learning-catalog id (`G1`) or a teacher's own topic (`t-<slug>`). */
export const topicIdSchema = z.string().regex(/^([A-R]\d+|t-[a-z0-9]+(-[a-z0-9]+)*)$/, 'a topic is a catalog id or t-<slug>');

export const evidenceSchema = z
  .object({
    at: z.string().datetime(),
    topics: z.array(topicIdSchema).min(1),
    source: z.enum(EVIDENCE_SOURCES),
    ref: z.string().min(1),
    items: z.int().min(0),
    firstTry: z.int().min(0),
    latencyMs: z.int().min(0).exactOptional(),
    teacherMark: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]).exactOptional(),
  })
  .strict()
  .refine((e) => e.firstTry <= e.items, { message: 'more first tries than items' });

export interface Evidence {
  /** ISO time the unit finished. */
  readonly at: string;
  readonly topics: readonly TopicId[];
  readonly source: EvidenceSource;
  /** Piece id, lesson id and step, trainer and its setting, card id. */
  readonly ref: string;
  /** Answers or notes asked, and how many of them were right the first time. */
  readonly items: number;
  readonly firstTry: number;
  /** The median answer time, where the source measures one. */
  readonly latencyMs?: number;
  /** A mark the teacher gives for what the game cannot hear. */
  readonly teacherMark?: 1 | 2 | 3 | 4;
}

/** What the student did, by source: the verb of the statement. */
const VERBS = { piece: 'played', trainer: 'answered', lesson: 'studied', recall: 'recalled', test: 'tested', teacher: 'marked' } as const;

export interface LearningStatement {
  readonly actor: { readonly player: string };
  readonly verb: (typeof VERBS)[EvidenceSource];
  readonly object: { readonly ref: string; readonly topics: readonly TopicId[] };
  readonly result: Pick<Evidence, 'items' | 'firstTry' | 'latencyMs' | 'teacherMark'>;
  readonly timestamp: string;
}

/** A record as a learning statement: who (the player), did (by its source), what (its ref and topics), result. */
export function asStatement(player: string, e: Evidence): LearningStatement {
  return {
    actor: { player },
    verb: VERBS[e.source],
    object: { ref: e.ref, topics: e.topics },
    result: {
      items: e.items,
      firstTry: e.firstTry,
      ...(e.latencyMs !== undefined ? { latencyMs: e.latencyMs } : {}),
      ...(e.teacherMark !== undefined ? { teacherMark: e.teacherMark } : {}),
    },
    timestamp: e.at,
  };
}

/** Ends the ref of a piece's first whole play kept while core_12 says it is retained (`marksRetained`). */
export const RETAINED_MARK = '#retained';

/** Whether a record marks its piece retained: such a record is never folded (core_14.AC6), so the mark and what reads it stay. */
export const marksPieceRetained = (e: Pick<Evidence, 'source' | 'ref'>): boolean => e.source === 'piece' && e.ref.endsWith(RETAINED_MARK);
