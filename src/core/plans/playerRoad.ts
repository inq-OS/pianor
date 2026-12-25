/**
 * The plans on the student's road as the road screen draws them (ft_1_45, over core_16): the default plan of the teacher's
 * pieces, then each plan the curriculum lists or an opened assignment gives, each with its road and due days. A plan is the
 * teacher's own copy where the curriculum keeps one, else the shipped plan of that id; a plan nobody knows, and a plan with
 * no nodes, is passed over, so a player with no plan has no road (ft_1_45.AC4). Pure: no DOM, no engine.
 */
import { helperSeal } from './helper';
import type { DayString } from '../contracts';
import type { Curriculum } from '../curriculum/curriculum';
import { assignedNodes, DEFAULT_PLAN_ID, defaultPlan, dueDays, roadPlanIds, type AssignedPlayer } from './assignment';
import { openLessonsPlan, OWN_LESSONS_PLAN } from './ownLessons';
import type { Plan, PlanTrainer } from './plan';
import { reviewTopics } from './review';
import { road, type Road } from './road';

export interface PlayerRoadInput {
  /** The player's curriculum; null when they have none. */
  readonly curriculum: Pick<Curriculum, 'pieces' | 'plans' | 'assignments' | 'helpers'> | null;
  /** The shipped plans by id (`content/curricula/`). */
  readonly shipped: ReadonlyMap<string, Plan>;
  readonly who: AssignedPlayer;
  readonly today: DayString;
  /** Each lesson's medal by lesson id (the knowledge document's `medals`). */
  readonly medals: Readonly<Record<string, unknown>>;
  /** The pieces retained at their level (core_12, `piecesDone`), by piece id. */
  readonly piecesDone: ReadonlySet<string>;
  /** The test specs passed (`testsPassed`). */
  readonly tests: ReadonlySet<string>;
  /** The rounds played of each trainer a plan may ask for; a trainer node is done at the number it asks (`AX-3 provisional:` rounds played before the plan was given count). */
  readonly rounds?: Readonly<Partial<Record<PlanTrainer, number>>>;
  /**
   * The topics the teacher's marks pass (`topicsMarked`), with each lesson's topic: a lesson an assignment has the teacher
   * grade is done by them, not by its medal. A lesson whose topic is not known cannot be marked and keeps its medal.
   */
  readonly marks?: { readonly passed: ReadonlySet<string>; topicOf(lesson: string): string | undefined };
  /**
   * The topics the player holds recall cards of and those due (`cardTopics`), with each lesson's topic: a review node is
   * done once every topic it reviews (`reviewTopics`) holds a card and none is due. Absent, no review is done.
   */
  readonly cards?: { readonly held: ReadonlySet<string>; readonly due: ReadonlySet<string>; topicOf(lesson: string): string | undefined };
}

export interface PlayerRoad {
  readonly plan: Plan;
  readonly road: Road;
  /** Due days by node id. */
  readonly due: Readonly<Record<string, DayString>>;
  /** The seal of each helper step that is done, by node id (ft_1_55.AC9): glowing when every play was clean. */
  readonly seals?: Readonly<Record<string, 'plain' | 'glowing'>>;
}

/** The plan `id` as the player has it: the pieces, the teacher's own copy, or the shipped one. */
function planOnRoad(input: PlayerRoadInput, curriculum: NonNullable<PlayerRoadInput['curriculum']>, id: string): Plan | undefined {
  if (id === DEFAULT_PLAN_ID) return defaultPlan(curriculum);
  const plan = curriculum.plans?.find((p) => p.plan === id)?.own ?? input.shipped.get(id);
  return plan && id === OWN_LESSONS_PLAN ? openLessonsPlan(plan, curriculum, input.who, input.today) : plan;
}

/** The plans on the player's road, in `roadPlanIds`'s order, each with its road. */
export function playerRoads(input: PlayerRoadInput): PlayerRoad[] {
  const curriculum = input.curriculum;
  if (curriculum === null) return [];
  return roadPlanIds(curriculum, input.who, input.today).flatMap((id): PlayerRoad[] => {
    const plan = planOnRoad(input, curriculum, id);
    if (plan === undefined || plan.nodes.length === 0) return [];
    const due = dueDays(plan, curriculum, input.who, input.today);
    // a piece node is done when its piece is retained, whatever the node is named
    const done = new Set(plan.nodes.filter((n) => n.kind === 'piece' && n.ref !== undefined && input.piecesDone.has(n.ref)).map((n) => n.id));
    // a trainer is done when the rounds it asks for are played
    for (const n of plan.nodes) if (n.kind === 'trainer' && (input.rounds?.[n.ref as PlanTrainer] ?? 0) >= (n.plays ?? 1)) done.add(n.id);
    // a helper step is done when its clean plays are made; its seal glows when none was missed (ft_1_55.AC9)
    const seals: Record<string, 'plain' | 'glowing'> = {};
    for (const n of plan.nodes) {
      const made = n.kind === 'helper' && n.plays !== undefined ? curriculum.helpers?.[n.id] : undefined;
      const seal = made === undefined ? 'none' : helperSeal({ clean: made.clean, plays: n.plays!, slips: made.slips });
      if (seal !== 'none') {
        done.add(n.id);
        seals[n.id] = seal;
      }
    }
    const cards = input.cards;
    if (cards) {
      for (const n of plan.nodes.filter((x) => x.kind === 'review')) {
        const topics = reviewTopics(plan, n.id, cards.topicOf);
        if (topics.length > 0 && topics.every((t) => cards.held.has(t) && !cards.due.has(t))) done.add(n.id);
      }
    }
    const teacher: Record<string, boolean> = {};
    for (const n of assignedNodes(curriculum, new Map([[plan.id, plan]]), input.who, input.today)) {
      const topic = n.grading === 'teacher' && n.kind === 'lesson' && n.ref !== undefined ? input.marks?.topicOf(n.ref) : undefined;
      if (topic !== undefined) teacher[n.node] = input.marks!.passed.has(topic);
    }
    return [{ plan, due, seals, road: road(plan, { medals: input.medals, teacher, done, due, today: input.today, tests: input.tests }) }];
  });
}

/** The first plan on the road with a step to take next, a node or a link's test; null when no plan has one. */
export function nextRoad(roads: readonly PlayerRoad[]): PlayerRoad | null {
  return roads.find((r) => r.road.suggested !== null || r.road.suggestedTest !== null) ?? null;
}
