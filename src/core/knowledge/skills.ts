/**
 * The skill axes (core_14 rule 5, contract `SkillAxis`), from `content/curriculum/skills.json`: each axis is the weighted
 * mean of its feeds, 0 to 100, so an axis is added or reweighted as content, without code (program-curriculum choice 7).
 * Feeds: a first-try share over some sources' records on some topics (each topic's newest answers), grown by the items answered up to a full count (more
 * correct repetitions for more, AX-1); the mean ladder rung of some topics; the number of pieces retained. Every value comes
 * from evidence (AX-2.2). The current value can be weighted by each topic's recall strength (core_15); the best value is kept
 * in the knowledge document and never lowered (core_14.AC5). Pure: no DOM, no engine.
 */
import { z } from 'zod';
import { EVIDENCE_SOURCES } from './evidence';
import { MASTERY, recentByTopic, totalsByTopic, type Knowledge, type Mastery, type Raise } from './knowledge';
import { ladderOf, loadLadderRules, PRACTISED_RULES, raiseLadder, type LadderContext } from './ladder';
import type { TopicId } from './topics';

const AREA = /^[A-R]$/;
const pick = { topics: z.array(z.string().min(1)).optional(), areas: z.array(z.string().regex(AREA, 'an area is a catalog letter A to R')).optional() };
const weight = z.number().positive().default(1);

const feedSchema = z.discriminatedUnion('measure', [
  z.object({ measure: z.literal('share'), sources: z.array(z.enum(EVIDENCE_SOURCES)).min(1), ...pick, full: z.int().min(1), weight }).strict(),
  z.object({ measure: z.literal('ladder'), ...pick, weight }).strict(),
  z.object({ measure: z.literal('retained'), full: z.int().min(1), weight }).strict(),
]);

export const skillTableSchema = z.object({
  schemaVersion: z.literal(1),
  note: z.string().optional(),
  /** A share reads each topic's newest answers this far back, so the axis tells what the student knows now; pieces' notes are read whole. */
  recent: z.object({ items: z.int().min(1), records: z.int().min(1) }).strict().default({ items: 100, records: 10 }),
  axes: z.array(z.object({
    id: z.string().regex(/^[a-z][a-z0-9-]*$/),
    /** What a press on the axis opens on the skill chart (ft_1_47 rule 4): a trainer of the room's stand by its id, or `piano`. */
    opens: z.string().regex(/^[a-z][a-z0-9-]*$/).optional(),
    feeds: z.array(feedSchema).min(1),
  }).strict()).min(1),
}).strict();

export type SkillTable = z.infer<typeof skillTableSchema>;
export type SkillFeed = SkillTable['axes'][number]['feeds'][number];
/** An axis's value by its id, each 0 to 100. */
export type SkillValues = Record<string, number>;

/** How far back an axis reads each topic's answers; `content/curriculum/skills.json` holds the same (a test keeps them equal), and the game reads these (ft_1_63). */
export const RECENT_RULES = { items: 100, records: 10 };

/** Validate the table: its shape, one row per axis, and every topic a known one (the unknown ones named). */
export function loadSkillTable(json: unknown, topics: ReadonlySet<TopicId>): SkillTable {
  const table = skillTableSchema.parse(json);
  const ids = table.axes.map((a) => a.id);
  const twice = ids.filter((id, i) => ids.indexOf(id) !== i);
  if (twice.length > 0) throw new Error(`skill axes: an axis twice: ${twice.join(', ')}`);
  const named = table.axes.flatMap((a) => a.feeds.flatMap((f) => ('topics' in f ? (f.topics ?? []) : [])));
  const unknown = [...new Set(named.filter((id) => !topics.has(id)))];
  if (unknown.length > 0) throw new Error(`skill axes: unknown topics: ${unknown.join(', ')}`);
  return table;
}

/** What the axes read: the ladder's context, the table, and every known topic (a ladder feed counts the new ones too). */
export interface KnowledgeRules {
  readonly ladder: LadderContext;
  readonly skills: SkillTable;
  readonly topics: readonly TopicId[];
}

/** A topic's recall strength 0..1 (core_15's retrievability); full when none is given. */
export type RecallStrength = (topic: TopicId) => number;
const full: RecallStrength = () => 1;

/** The sources that ask answers; a piece's share is of all its notes ever played, as a new piece is no slip back. */
const ANSWERS = new Set(EVIDENCE_SOURCES.filter((s) => s !== 'piece'));

const picks = (f: { topics?: readonly string[] | undefined; areas?: readonly string[] | undefined }) => {
  const topics = new Set(f.topics ?? []);
  const areas = new Set(f.areas ?? []);
  return (topic: TopicId) => topics.has(topic) || (areas.has(topic[0]!) && /^[A-R]\d/.test(topic));
};

/** Whether `topic` feeds axis `axis` (one of its feeds picks it by topic or area); false for an axis the table lacks. */
export function feedsAxis(table: SkillTable, axis: string, topic: TopicId): boolean {
  return table.axes.find((a) => a.id === axis)?.feeds.some((f) => f.measure !== 'retained' && picks(f)(topic)) ?? false;
}

/**
 * Each axis's current value, 0 to 100 to a tenth (core_14.AC5): a pure function of the document and the table. `strength`
 * weights each topic's part (a share's first tries, a ladder's rung); a feed of pieces retained is not weighted (pieces are
 * not on the recall clock, program-curriculum choice 3).
 */
export function skillValues(knowledge: Knowledge, rules: KnowledgeRules, strength: RecallStrength = full): SkillValues {
  const totals = totalsByTopic(knowledge);
  const recent = recentByTopic(knowledge, ANSWERS, (source) => source, rules.skills.recent);
  let rungs: Map<TopicId, Mastery> | undefined;
  const top = MASTERY.length - 1;

  const feedValue = (f: SkillFeed): number | null => {
    switch (f.measure) {
      case 'share': {
        const has = picks(f);
        let items = 0;
        let weighted = 0;
        for (const [topic, bySource] of totals) {
          if (!has(topic)) continue;
          const s = Math.min(1, Math.max(0, strength(topic)));
          for (const source of f.sources) {
            const all = bySource[source];
            if (!all || all.items === 0) continue;
            // a topic weighs as much as it was asked, at the share right of its newest answers
            const now = recent.get(topic)?.get(source) ?? all;
            items += all.items;
            weighted += (all.items * now.firstTry * s) / now.items;
          }
        }
        return items === 0 ? null : (100 * weighted * Math.min(1, items / f.full)) / items;
      }
      case 'ladder': {
        rungs ??= ladderOf(knowledge, rules.ladder);
        const has = picks(f);
        const topics = [...new Set([...rules.topics, ...(f.topics ?? [])])].filter(has);
        if (topics.length === 0) return 0;
        const sum = topics.reduce((n, t) => n + (MASTERY.indexOf(rungs!.get(t) ?? 'new') / top) * Math.min(1, Math.max(0, strength(t))), 0);
        return (100 * sum) / topics.length;
      }
      case 'retained': {
        const mark = rules.ladder.rules.proficient.piece.retained;
        const pieces = new Set(knowledge.evidence.filter((e) => e.source === 'piece' && e.ref.endsWith(mark)).map((e) => e.ref));
        return (100 * Math.min(f.full, pieces.size)) / f.full;
      }
    }
  };

  const values: SkillValues = {};
  for (const axis of rules.skills.axes) {
    let sum = 0;
    let weights = 0;
    for (const f of axis.feeds) {
      const v = feedValue(f);
      if (v === null) continue;
      sum += v * f.weight;
      weights += f.weight;
    }
    values[axis.id] = weights === 0 ? 0 : Math.round((10 * sum) / weights) / 10;
  }
  return values;
}

/** Each axis's best value: the higher of the one kept and its value at full strength now; never lower (core_14.AC5). */
export function skillBest(knowledge: Knowledge, rules: KnowledgeRules): SkillValues {
  const now = skillValues(knowledge, rules);
  const best: SkillValues = {};
  for (const [axis, value] of Object.entries(now)) best[axis] = Math.max(value, knowledge.skillBest?.[axis] ?? 0);
  return best;
}

/** Keeps each axis's best value, raised and never lowered; the document as it was when nothing rose. */
export function raiseSkills(knowledge: Knowledge, rules: KnowledgeRules): Knowledge {
  const kept = knowledge.skillBest ?? {};
  const best = { ...kept, ...skillBest(knowledge, rules) };
  const rose = Object.entries(best).some(([axis, v]) => v > (kept[axis] ?? 0));
  return rose ? { ...knowledge, skillBest: best } : knowledge;
}

/**
 * The rules as the game uses them: the two content tables, the known topics and each lesson's topic, checked. The numbers of
 * the System config page are read from their objects at every use, so a tried value counts at once.
 */
export function loadKnowledgeRules(ladderJson: unknown, skillsJson: unknown, topics: readonly TopicId[], lessons: readonly { readonly id: string; readonly topic: TopicId }[]): KnowledgeRules {
  const ladder = loadLadderRules(ladderJson);
  const { sources } = ladder.practised.answers;
  return {
    ladder: {
      rules: { ...ladder, practised: { ...ladder.practised, get answers() { return { sources, ...PRACTISED_RULES }; } } },
      lessonTopics: Object.fromEntries(lessons.map((l) => [l.id, l.topic])),
    },
    skills: { ...loadSkillTable(skillsJson, new Set(topics)), recent: RECENT_RULES },
    topics,
  };
}

/** What `addEvidence` and `keepMedal` run before a fold: the ladder raised, then the axes' best values (AX-1.1). */
export const raiseKnowledge = (rules: KnowledgeRules): Raise => (knowledge) => raiseSkills(raiseLadder(knowledge, rules.ladder), rules);
