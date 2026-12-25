import { testsPassed, topicsMarked } from '../../core/knowledge/assessment';
import { assignedNodes, DEFAULT_PLAN_ID, piecesDone, type AssignedNode } from '../../core/plans/assignment';
import { PLAN_ROUNDS_MAX, type PlanTrainer } from '../../core/plans/plan';
import type { Road } from '../../core/plans/road';
import { playerRoads, type PlayerRoad } from '../../core/plans/playerRoad';
import { earnedPrizes, givePrizes } from '../../core/plans/prize';
import { ITEMS } from '../adventure/scenesData';
import { rhythmOn } from '../../core/learn/progress';
import { EMPTY_PRACTICE_LOG, type PracticeLog } from '../../core/progression';
import type { Knowledge } from '../../core/knowledge/knowledge';
import { dayString } from '../../io/teacher/teacherDesk';
import type { GameContext } from '../context';
import type { Curriculum } from '../../core/curriculum/curriculum';
import { teacherStatuses } from '../teacher/teacherStatuses';
import { SHIPPED_PLANS } from './shippedPlans';
import type { OwnLessonNames } from '../../core/studio/names';
import { nodeName } from './nodeName';
import type { LessonSource } from '../../core/lessons/source';
import { t } from '../../core/text/strings';
import { KNOWLEDGE_RULES, LESSONS, TEST_SPECS } from '../lessonContent';
import { askableCards } from '../../core/recall/cards';
import { cardTopics } from '../../core/recall/recall';

/** The active player's road (ft_1_45): every plan on it with its road, and the knowledge it was read from. */
export interface RoadData {
  readonly roads: readonly PlayerRoad[];
  /** The player's curriculum could not be read, so a plan may be missing from `roads`. */
  readonly unread: boolean;
  readonly knowledge: Knowledge;
  readonly today: string;
  /** The nodes the opened assignments give the player (`assignedNodes`), for the telephone and Kiur (core_16 rule 6). */
  readonly assigned: readonly AssignedNode[];
  /** The teacher's own lessons (the studio's, ft_1_43.AC7), which the road's lesson nodes may name. */
  readonly ownLessons: readonly LessonSource[];
}

/** Each plan's road by the plan's id. */
export function roadMap(data: Pick<RoadData, 'roads'>): ReadonlyMap<string, Road> {
  return new Map(data.roads.map((r) => [r.plan.id, r.road]));
}

/** What a player's road is read from: their curriculum, their knowledge and the pieces they retained, on a day. */
export interface RoadInput {
  readonly id: string;
  readonly curriculum: Curriculum | null;
  readonly knowledge: Knowledge;
  readonly piecesDone: ReadonlySet<string>;
  /** The rounds played of the trainers a plan may ask for. */
  readonly rounds?: Readonly<Partial<Record<PlanTrainer, number>>>;
  readonly today: string;
}

/** `AX-3 provisional:` the priority a plan's piece is held to when the teacher's own list does not name it: a new assignment's. */
const PLAN_PIECE_PRIORITY = 5;

/**
 * The pieces done for the road: retained at their expected level (core_12). The teacher's own list says at what level; a piece
 * only a plan names, shipped or the teacher's own, is held to the curriculum's base and `PLAN_PIECE_PRIORITY`.
 */
export function roadPiecesDone(curriculum: Curriculum | null, log: PracticeLog, barsOf: (piece: string) => number | undefined, today: string, dayOf: (iso: string) => string): Set<string> {
  if (curriculum === null) return new Set();
  const plans = [...SHIPPED_PLANS.values(), ...(curriculum.plans ?? []).flatMap((p) => (p.own === undefined ? [] : [p.own]))];
  const listed = new Set(curriculum.pieces.map((p) => p.piece));
  const named = new Set(plans.flatMap((p) => p.nodes.flatMap((n) => (n.kind === 'piece' && n.ref !== undefined && !listed.has(n.ref) ? [n.ref] : []))));
  const asked = [...curriculum.pieces, ...[...named].map((piece) => ({ piece, deadline: today, priority: PLAN_PIECE_PRIORITY }))];
  return piecesDone(teacherStatuses({ ...curriculum, pieces: asked }, log, barsOf, today, dayOf));
}

/** Where a player's road is read from: the game's profiles, or the studio's own reading of the saves (ft_1_43 rule 6). */
export interface RoadSource {
  readonly profiles: Pick<GameContext['profiles'], 'curriculumOf' | 'knowledgeOf' | 'practiceLogOf' | 'trainerRoundsOf' | 'learnSettingsOf'>;
  readonly pieces: Pick<GameContext['pieces'], 'find'>;
}

/**
 * Reads what a player's road is made of: their curriculum, their knowledge (medals and tests) and their practice log (the
 * pieces retained, core_12). A part that cannot be read counts as empty, so the road shows what is known.
 */
export async function readRoadInput(context: RoadSource, id: string): Promise<RoadInput> {
  const { profiles, pieces } = context;
  const [curriculum, knowledge, log, rounds, settings] = await Promise.all([
    profiles.curriculumOf(id).catch(() => null), profiles.knowledgeOf(id), profiles.practiceLogOf(id).catch(() => null),
    profiles.trainerRoundsOf(id).catch(() => ({})), profiles.learnSettingsOf(id).catch(() => null),
  ]);
  // a trainer the teacher switched off holds no road up (core_16 rule 1)
  const played = settings !== null && !rhythmOn(settings) ? { ...rounds, rhythm: PLAN_ROUNDS_MAX } : rounds;
  const today = dayString(new Date());
  const done = roadPiecesDone(curriculum, log ?? EMPTY_PRACTICE_LOG, (piece) => pieces.find(piece)?.chart.bars.length, today, (iso) => dayString(new Date(iso)));
  return { id, curriculum, knowledge, piecesDone: done, rounds: played, today };
}

/**
 * The player's roads from `input`, with another curriculum (the teacher's draft, before it is kept) or on another day (the
 * day a draft opens) when given; a test counts passed once its best share reaches its spec's pass share (`testsPassed`).
 */
export function roadsOf(input: RoadInput, curriculum: Curriculum | null = input.curriculum, today: string = input.today): PlayerRoad[] {
  const tests = testsPassed(input.knowledge, TEST_SPECS);
  // a review node is done once the cards of its topics are answered and none is due (ft_1_45 rule 4)
  // on the day asked: now when it is today, else that day's noon (a draft's opening day)
  const now = today === input.today ? new Date() : new Date(`${today}T12:00:00`);
  const held = cardTopics({ ...input.knowledge, cards: askableCards(input.knowledge.cards ?? [], LESSONS) }, now.toISOString(), (iso) => dayString(new Date(iso)));
  const topicOf = (lesson: string) => LESSONS.find((l) => l.id === lesson)?.topic;
  const cards = { ...held, topicOf };
  // a lesson the teacher grades is passed by the mark that masters its topic (core_14.AC7)
  const marks = { passed: topicsMarked(input.knowledge, KNOWLEDGE_RULES.ladder.rules.mastered.teacher.mark), topicOf };
  return playerRoads({ curriculum, shipped: SHIPPED_PLANS, who: { id: input.id }, today, medals: input.knowledge.medals, piecesDone: input.piecesDone, ...(input.rounds ? { rounds: input.rounds } : {}), tests, cards, marks });
}

/** Reads the active player's road (ft_1_45), with the teacher's own lessons it may hold. */
export async function loadRoad(context: Pick<GameContext, 'profiles' | 'pieces' | 'teacher'>): Promise<RoadData> {
  const [input, ownLessons] = await Promise.all([readRoadInput(context, context.profiles.profile.id), context.teacher.lessons().catch(() => [])]);
  const roads = roadsOf(input);
  const assigned = input.curriculum === null ? [] : assignedNodes(input.curriculum, new Map(roads.map((r) => [r.plan.id, r.plan])), { id: input.id }, input.today);
  return { roads, unread: input.curriculum === null, knowledge: input.knowledge, today: input.today, assigned, ownLessons };
}

/** The world's items with the prizes the road's milestones have earned added (core_16 rule 4), only items the game knows. */
export function itemsWithPrizes(roads: readonly PlayerRoad[], items: readonly string[]): readonly string[] {
  return givePrizes(items, roads, new Set(ITEMS.keys()));
}

/**
 * For each prize the roads have earned, what was played to earn it (AX-2.2), for the backpack's tooltip: the nodes its
 * milestone needed, a group by the nodes it holds, named as on the road.
 */
export function prizesEarnedBy(roads: readonly PlayerRoad[], pieces: Pick<GameContext['pieces'], 'find'>, own: OwnLessonNames = []): Map<string, string> {
  const out = new Map<string, string>();
  for (const { plan, road } of roads) {
    const held = (id: string): string[] => {
      const inside = plan.nodes.filter((n) => n.group === id);
      return inside.length === 0 ? [id] : inside.flatMap((n) => held(n.id));
    };
    for (const prize of earnedPrizes(plan, road)) {
      if (out.has(prize.prize)) continue;
      const names = prize.earnedBy.flatMap(held).filter((id) => plan.nodes.find((n) => n.id === id)?.kind !== 'milestone').map((id) => nodeName(plan, id, pieces, own));
      out.set(prize.prize, [...new Set(names)].join(', '));
    }
  }
  return out;
}

/**
 * What Kiur offers from the road (ft_1_45 rule 5): the first plan with a next step, and the step's name as on the road
 * (the suggested node's, or a test's when the test on a link comes first); null when no road has one. The teacher's pieces
 * (the default plan) are offered by the telephone and Kiur's reminders already, so only a plan of lessons and tests is.
 */
export function roadOffer(roads: readonly PlayerRoad[], pieces: Pick<GameContext['pieces'], 'find'>, own: OwnLessonNames = []): { road: PlayerRoad; name: string } | null {
  for (const r of roads) {
    if (r.plan.id === DEFAULT_PLAN_ID) continue;
    if (r.road.suggested !== null) return { road: r, name: nodeName(r.plan, r.road.suggested, pieces, own) };
    if (r.road.suggestedTest !== null) return { road: r, name: t('road.test') };
  }
  return null;
}
