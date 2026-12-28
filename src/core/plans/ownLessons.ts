/**
 * A teacher's own lessons given to a student (ft_1_43 rule 6, slice 1's rest; core_16 rule 6): every lesson written in the
 * studio that the teacher gives to the player becomes a node of one plan of the player's, the teacher's lessons, in the
 * order given, each suggested after the one before; the node's assignment carries the dates, the priority and the grading.
 * The road shows the plan as any other (ft_1_45). `AX-3 provisional:` one plan for all of a player's given lessons, joined
 * by `suggests` links in the order given (the plans desk, ft_1_43 slice 3, will let the teacher place them in any plan);
 * TODO(R3) in ft_1_43. Pure: no DOM, no engine.
 */
import type { Curriculum } from '../curriculum/curriculum';
import type { DayString } from '../contracts';
import { assignsTo, type AssignedPlayer, type Assignment } from './assignment';
import { dropOwnPlan, giveAssignment, keepOwnPlan, playerAssignments, takeBackAssignment } from './give';
import type { Plan, PlanLink } from './plan';

/** The id of the plan of the teacher's own lessons in a player's curriculum. */
export const OWN_LESSONS_PLAN = 'my-lessons';

/** A lesson id as the studio makes it (`lessonSourceSchema`'s id). */
const LESSON_ID = /^[a-z0-9-]+$/;

/** What the teacher sets when giving a lesson: the assignment without its plan and node. */
export type LessonGiving = Omit<Assignment, 'plan' | 'node'>;

/** The player's plan of the teacher's lessons as kept, or null before any is given. */
export function ownLessonsPlan(curriculum: Pick<Curriculum, 'plans'>): Plan | null {
  return curriculum.plans?.find((p) => p.plan === OWN_LESSONS_PLAN)?.own ?? null;
}

/** The nodes in order, each suggested after the one before. */
function chained(ids: readonly string[]): PlanLink[] {
  return ids.slice(1).map((to, i) => ({ from: ids[i]!, to, kind: 'suggests' as const }));
}

function planOf(ids: readonly string[]): Plan {
  return { schemaVersion: 1, id: OWN_LESSONS_PLAN, nodes: ids.map((id) => ({ id, kind: 'lesson' as const, ref: id })), links: chained(ids) };
}

/**
 * The curriculum with the teacher's lesson `lesson` given: its node at the end of the plan of the teacher's lessons (a
 * lesson already there keeps its place) and its assignment kept, a lesson given again replacing the earlier one's dates.
 */
export function giveOwnLesson(curriculum: Curriculum, lesson: string, giving: LessonGiving): Curriculum {
  if (!LESSON_ID.test(lesson)) throw new RangeError(`not a lesson id: ${lesson}`);
  const ids = (ownLessonsPlan(curriculum)?.nodes ?? []).map((n) => n.id);
  const kept = keepOwnPlan(curriculum, planOf(ids.includes(lesson) ? ids : [...ids, lesson]));
  return giveAssignment(kept, { ...giving, plan: OWN_LESSONS_PLAN, node: lesson });
}

/** The plan of the teacher's lessons as `who` has it on `today`: without the lessons whose opening day is still to come. */
export function openLessonsPlan(plan: Plan, curriculum: Pick<Curriculum, 'assignments'>, who: AssignedPlayer, today: DayString): Plan {
  const mine = (curriculum.assignments ?? []).filter((a) => a.plan === OWN_LESSONS_PLAN && assignsTo(a, who));
  const open = plan.nodes.map((n) => n.id).filter((id) => {
    const given = mine.filter((a) => a.node === id);
    return given.length === 0 || given.some((a) => a.opens === undefined || a.opens <= today);
  });
  return open.length === plan.nodes.length ? plan : planOf(open);
}

/** The teacher's lessons given to `player`, as their assignments, in the plan's order. */
export function ownLessonsGiven(curriculum: Pick<Curriculum, 'plans' | 'assignments'>, player: string): Assignment[] {
  const order = (ownLessonsPlan(curriculum)?.nodes ?? []).map((n) => n.id);
  return playerAssignments(curriculum, player)
    .filter((a) => a.plan === OWN_LESSONS_PLAN && a.node !== undefined && order.includes(a.node))
    .sort((a, b) => order.indexOf(a.node!) - order.indexOf(b.node!));
}

/**
 * The curriculum with the lesson `lesson` taken back from `player`: its assignment and its node go, its neighbours are
 * joined; the last one taken back leaves no plan, as before any was given. Medals and evidence stay (nothing earned is lost).
 */
export function takeBackOwnLesson(curriculum: Curriculum, lesson: string, player: string): Curriculum {
  let next = curriculum;
  for (const a of playerAssignments(next, player).filter((x) => x.plan === OWN_LESSONS_PLAN && x.node === lesson)) next = takeBackAssignment(next, a, player);
  const ids = (ownLessonsPlan(next)?.nodes ?? []).map((n) => n.id).filter((id) => id !== lesson);
  return ids.length > 0 ? keepOwnPlan(next, planOf(ids)) : dropOwnPlan(next, OWN_LESSONS_PLAN);
}
