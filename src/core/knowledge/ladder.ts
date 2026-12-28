/**
 * The mastery ladder of a topic (core_14 rule 3, contract `Mastery`): `new`, `seen`, `practised`, `proficient`, `mastered`,
 * each reached by the rules of `content/curriculum/knowledge.json` read over the topic's evidence: its totals by source
 * (`topicTotals`, which a fold never changes), its kept recall and piece records, and the medals of its lessons. A topic's
 * rung is the highest whose rule holds. The rung reached is kept in the knowledge document and never lowered (core_14.AC4,
 * AX-1.1): `raiseLadder` runs before old records are folded away, so what the evidence once reached stays reached. Pure: no
 * DOM, no engine.
 */
import { z } from 'zod';
import { EVIDENCE_SOURCES } from './evidence';
import { MASTERY, MEDAL_RANK, recentByTopic, totalsByTopic, type Knowledge, type Mastery, type ReachedRung, type SourceTotals } from './knowledge';
import type { TopicId } from './topics';

const share = z.number().min(0).max(1);
const strict = <T extends z.ZodRawShape>(shape: T) => z.object(shape).strict();

export const ladderRulesSchema = strict({
  schemaVersion: z.literal(1),
  note: z.string().optional(),
  ladder: strict({
    /** A first item answered (of any source); a lesson record or a medal is a lesson shown; a teacher's mark is the topic heard. */
    seen: strict({ items: z.int().min(1) }),
    /** A medal of at least this colour for a lesson of the topic, or the first tries over the newest `last` answers of these sources (whole records, so a few more). */
    practised: strict({
      medal: z.enum(['bronze', 'silver', 'gold']),
      answers: strict({ sources: z.array(z.enum(EVIDENCE_SOURCES)).min(1), firstTry: z.int().min(1), share, last: z.int().min(1) }),
    }),
    /** Recall reviews passed (a record at this first-try share) on separate days, or a piece record whose ref ends in `retained`. */
    proficient: strict({ recall: strict({ reviews: z.int().min(1), share }), piece: strict({ retained: z.string().min(1) }) }),
    /** A link's test at this first-try share, or a teacher's mark of at least this. */
    mastered: strict({ test: strict({ share }), teacher: strict({ mark: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]) }) }),
  }),
});

export type LadderRules = z.infer<typeof ladderRulesSchema>['ladder'];

/**
 * How many of a topic's newest answers call it practised; `content/curriculum/knowledge.json` holds the same (a test keeps
 * them equal). The game reads these, so that a value set on the System config page counts (ft_1_63).
 */
export const PRACTISED_RULES = { firstTry: 20, share: 0.85, last: 80 };

/** Validate the content table and give its rules. */
export function loadLadderRules(json: unknown): LadderRules {
  return ladderRulesSchema.parse(json).ladder;
}

/** What the ladder reads beside the document: its rules, and each lesson's topic (a medal counts for it). */
export interface LadderContext {
  readonly rules: LadderRules;
  readonly lessonTopics: Readonly<Record<string, TopicId>>;
}

interface TopicFacts {
  totals: SourceTotals;
  /** The newest answers the practised rung reads. */
  recent: { items: number; firstTry: number };
  recallDays: Set<string>;
  retained: boolean;
  medal: number;
}

const rank = (rung: Mastery | undefined) => (rung ? MASTERY.indexOf(rung) : 0);
const higher = (a: Mastery, b: Mastery | undefined): Mastery => (rank(b) > rank(a) ? b! : a);

/** The facts of every topic with evidence or a medal, in one walk over the document. */
function factsOf(knowledge: Knowledge, ctx: LadderContext): Map<TopicId, TopicFacts> {
  const facts = new Map<TopicId, TopicFacts>();
  const of = (topic: TopicId) => {
    let f = facts.get(topic);
    if (!f) facts.set(topic, (f = { totals: {}, recent: { items: 0, firstTry: 0 }, recallDays: new Set(), retained: false, medal: 0 }));
    return f;
  };
  for (const [topic, totals] of totalsByTopic(knowledge)) of(topic).totals = totals;
  const { sources, last } = ctx.rules.practised.answers;
  for (const [topic, groups] of recentByTopic(knowledge, new Set(sources), () => 'answers', { items: last, records: 1 })) of(topic).recent = groups.get('answers')!;
  const { recall, piece } = ctx.rules.proficient;
  for (const e of knowledge.evidence) {
    // `AX-3 provisional:` a day is the record's UTC date
    const passed = e.source === 'recall' && e.items > 0 && e.firstTry / e.items >= recall.share;
    const retained = e.source === 'piece' && e.ref.endsWith(piece.retained);
    if (!passed && !retained) continue;
    for (const topic of e.topics) {
      if (passed) of(topic).recallDays.add(e.at.slice(0, 10));
      if (retained) of(topic).retained = true;
    }
  }
  for (const [lesson, medal] of Object.entries(knowledge.medals)) {
    const topic = ctx.lessonTopics[lesson];
    if (topic) of(topic).medal = Math.max(of(topic).medal, MEDAL_RANK[medal]);
  }
  return facts;
}

/** The highest rung whose rule holds for these facts. `AX-3 provisional:` a rung needs no lower one first. */
function rungFrom(f: TopicFacts, rules: LadderRules): Mastery {
  const t = f.totals;
  if ((t.test?.bestShare ?? 0) >= rules.mastered.test.share || (t.teacher?.bestMark ?? 0) >= rules.mastered.teacher.mark) return 'mastered';
  if (f.recallDays.size >= rules.proficient.recall.reviews || f.retained) return 'proficient';
  const { items, firstTry } = f.recent;
  if (f.medal >= MEDAL_RANK[rules.practised.medal] || (firstTry >= rules.practised.answers.firstTry && items > 0 && firstTry / items >= rules.practised.answers.share)) return 'practised';
  const asked = Object.values(t).reduce((n, s) => n + s.items, 0);
  // `AX-3 provisional:` a teacher's mark of any value is the topic seen, since the teacher heard it played
  if (asked >= rules.seen.items || t.lesson !== undefined || t.teacher !== undefined || f.medal > 0) return 'seen';
  return 'new';
}

/** The rung the topic's evidence and medals reach now, without the rung kept. */
export function evidenceRung(knowledge: Knowledge, topic: TopicId, ctx: LadderContext): Mastery {
  const f = factsOf(knowledge, ctx).get(topic);
  return f ? rungFrom(f, ctx.rules) : 'new';
}

/** Every topic's rung: the higher of the one kept and the one its evidence reaches; a topic not listed is `new`. */
export function ladderOf(knowledge: Knowledge, ctx: LadderContext): Map<TopicId, Mastery> {
  const rungs = new Map<TopicId, Mastery>();
  for (const [topic, rung] of Object.entries(knowledge.ladder ?? {})) rungs.set(topic, rung);
  for (const [topic, f] of factsOf(knowledge, ctx)) rungs.set(topic, higher(rungFrom(f, ctx.rules), rungs.get(topic)));
  return rungs;
}

/** A topic's rung (contract `Mastery`): never lower than the one kept. */
export function rungOf(knowledge: Knowledge, topic: TopicId, ctx: LadderContext): Mastery {
  return higher(evidenceRung(knowledge, topic, ctx), knowledge.ladder?.[topic]);
}

/** Keeps each topic's rung reached, raised and never lowered (core_14.AC4); the document as it was when nothing rose. */
export function raiseLadder(knowledge: Knowledge, ctx: LadderContext): Knowledge {
  const kept = knowledge.ladder ?? {};
  const raised: Record<TopicId, ReachedRung> = { ...kept };
  let rose = false;
  for (const [topic, rung] of ladderOf(knowledge, ctx)) {
    if (rung === 'new' || rank(rung) <= rank(kept[topic])) continue;
    raised[topic] = rung;
    rose = true;
  }
  return rose ? { ...knowledge, ladder: raised } : knowledge;
}
