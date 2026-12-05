/**
 * The teacher's report per topic (ft_1_43 rule 6's reading back, core_14.AC7): the topic's rung on the mastery ladder, its
 * last three results with a trend sign, the answer time, and the teacher's latest mark per quality. Read from the kept
 * records only (folded ones are summed and have no order). Pure: no DOM, no engine.
 */
import type { Evidence } from './evidence';
import type { Knowledge, Mastery } from './knowledge';
import type { TopicId } from './topics';

/** What a teacher marks that the game cannot hear (core_14 rule 5), each 1 to 4. */
export const TEACHER_QUALITIES = ['touch', 'posture', 'expression'] as const;
export type TeacherQuality = (typeof TEACHER_QUALITIES)[number];

/** `AX-3 provisional:` a change of the first-try share above this is a trend up or down; below it, flat. */
export const TREND_STEP = 0.05;

export interface TopicReport {
  readonly topic: TopicId;
  readonly rung: Mastery;
  /** The last three results that asked items, newest first: the first-try share and when. */
  readonly last: readonly { readonly share: number; readonly at: string }[];
  /** From the oldest of `last` to the newest; null with fewer than two. */
  readonly trend: 'up' | 'down' | 'flat' | null;
  /** The middle answer time (ms) of the last three records that have one; null with none. */
  readonly latencyMs: number | null;
  /** The teacher's latest mark per quality. */
  readonly marks: Partial<Record<TeacherQuality, 1 | 2 | 3 | 4>>;
}

export function topicReport(knowledge: Knowledge, topic: TopicId): TopicReport {
  const mine = knowledge.evidence.filter((e) => e.topics.includes(topic));
  const results = mine.filter((e) => e.items > 0);
  const last = results.slice(-3).reverse().map((e) => ({ share: e.firstTry / e.items, at: e.at }));
  const trend = last.length < 2 ? null : trendOf(last.at(-1)!.share, last[0]!.share);
  const times = mine.filter((e): e is Evidence & { latencyMs: number } => e.latencyMs !== undefined).slice(-3).map((e) => e.latencyMs).sort((a, b) => a - b);
  const marks: Partial<Record<TeacherQuality, 1 | 2 | 3 | 4>> = {};
  for (const e of mine) if (e.source === 'teacher' && e.teacherMark !== undefined && isQuality(e.ref)) marks[e.ref] = e.teacherMark;
  return {
    topic, rung: knowledge.ladder?.[topic] ?? 'new', last, trend,
    latencyMs: times.length === 0 ? null : times[Math.floor((times.length - 1) / 2)]!, marks,
  };
}

function trendOf(from: number, to: number): 'up' | 'down' | 'flat' {
  return to - from > TREND_STEP ? 'up' : from - to > TREND_STEP ? 'down' : 'flat';
}

function isQuality(ref: string): ref is TeacherQuality {
  return (TEACHER_QUALITIES as readonly string[]).includes(ref);
}
