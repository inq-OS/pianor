import type { DayString } from '../../core/contracts';
import type { Assignment, Grading } from '../../core/plans/assignment';
import type { Curriculum } from '../../core/curriculum/curriculum';
import { dropOwnPlan, giveAssignment, keepOwnPlan, playerAssignments, shiftDay, takeBackAssignment } from '../../core/plans/give';
import { planSchema, type Plan } from '../../core/plans/plan';
import { giveOwnLesson, OWN_LESSONS_PLAN, takeBackOwnLesson } from '../../core/plans/ownLessons';

/**
 * The assignment the teacher's Plans page is writing (core_16 rule 6): the plan, the day it opens, the due day, the priority
 * and the grading. Pure; `TeacherPlansScene` draws it.
 */
export interface PlanDraft {
  readonly plan: string;
  /** A teacher's own lesson given alone (ft_1_43.AC7): `plan` is then the plan of the teacher's lessons. */
  readonly lesson?: string;
  /** A plan the teacher wrote in the studio (ft_1_43 rule 5): the student is given it as it now is. */
  readonly own?: Plan;
  readonly opens: DayString;
  readonly due: DayString | null;
  readonly priority: number;
  readonly grading: Grading;
}

export type PlanField = 'opens' | 'due' | 'priority';

/** One page of a list that holds `fits` rows a page: the page asked, kept within the pages there are (a row taken back may end the last one). */
export function listPage<T>(rows: readonly T[], page: number, fits: number): { rows: readonly T[]; page: number; pages: number } {
  const size = Math.max(1, Math.floor(fits));
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const at = Math.min(Math.max(0, page), pages - 1);
  return { rows: rows.slice(at * size, (at + 1) * size), page: at, pages };
}

/** The steps of a day field and of the priority. */
export const DAY_STEPS: readonly number[] = [-7, -1, 1, 7];
export const PRIORITY_STEPS: readonly number[] = [-1, 1];

/** A draft giving the teacher's own lesson `lesson` alone (ft_1_43.AC7), with the same first values as a plan's. */
export function newLessonDraft(lesson: string, today: DayString): PlanDraft {
  return { ...newPlanDraft(OWN_LESSONS_PLAN, today), lesson };
}

/** A draft giving the plan `own` the teacher wrote, with the same first values as a shipped plan's. */
export function newOwnPlanDraft(own: Plan, today: DayString): PlanDraft {
  return { ...newPlanDraft(own.id, today), own };
}

/** How a plan of the teacher's stands to what the player was given: not given, given as it is, or changed in the studio since. */
export function ownPlanGiven(curriculum: Pick<Curriculum, 'plans'>, own: Plan): 'no' | 'same' | 'changed' {
  const kept = curriculum.plans?.find((p) => p.plan === own.id)?.own;
  return kept === undefined ? 'no' : JSON.stringify(planSchema.parse(kept)) === JSON.stringify(planSchema.parse(own)) ? 'same' : 'changed';
}

/** `AX-3 provisional:` a new assignment opens today, with no due day, priority 5 (the middle of 1 to 10) and graded by medal. */
export function newPlanDraft(plan: string, today: DayString): PlanDraft {
  return { plan, opens: today, due: null, priority: 5, grading: 'medal' };
}

/**
 * A field stepped by `by`: the opening day never before today, and a due day before it moves along with it; a due day
 * starts from the opening day and stepped before it is none again; the priority stays within 1 to 10.
 */
export function stepPlanDraft(draft: PlanDraft, field: PlanField, by: number, today: DayString): PlanDraft {
  switch (field) {
    case 'opens': {
      const next = shiftDay(draft.opens, by);
      const opens = next < today ? today : next;
      return { ...draft, opens, due: draft.due !== null && draft.due < opens ? opens : draft.due };
    }
    case 'due': {
      if (draft.due === null) return by > 0 ? { ...draft, due: shiftDay(draft.opens, by) } : draft;
      const next = shiftDay(draft.due, by);
      return { ...draft, due: next < draft.opens ? null : next };
    }
    case 'priority':
      return { ...draft, priority: Math.min(10, Math.max(1, draft.priority + by)) };
  }
}

/** The draft as the assignment of its whole plan to `player`, or of its lesson's node when it gives a lesson. */
export function draftAssignment(draft: PlanDraft, player: string): Assignment {
  return {
    plan: draft.plan, ...(draft.lesson !== undefined ? { node: draft.lesson } : {}), players: [player], opens: draft.opens, ...(draft.due !== null ? { due: draft.due } : {}), priority: draft.priority, grading: draft.grading,
  };
}

/** The curriculum with the draft given to `player`: its plan's assignment (with a copy of the plan, when the teacher wrote it), or its lesson put on the plan of the teacher's lessons. */
export function giveDraft(curriculum: Curriculum, draft: PlanDraft, player: string): Curriculum {
  if (draft.lesson === undefined) return giveAssignment(draft.own ? keepOwnPlan(curriculum, draft.own) : curriculum, draftAssignment(draft, player));
  return giveOwnLesson(curriculum, draft.lesson, { players: [player], opens: draft.opens, ...(draft.due !== null ? { due: draft.due } : {}), priority: draft.priority, grading: draft.grading });
}

/**
 * The curriculum with a plan taken back from `player`: the assignment asked (null for an own plan kept without one), and with
 * an own plan every assignment of it, so the road no longer shows it. A teacher's own lesson goes alone; the others stay.
 */
export function takeBackGiven(curriculum: Curriculum, plan: string, assignment: Assignment | null, player: string): Curriculum {
  if (plan === OWN_LESSONS_PLAN) return assignment?.node === undefined ? curriculum : takeBackOwnLesson(curriculum, assignment.node, player);
  const next = assignment ? takeBackAssignment(curriculum, assignment, player) : curriculum;
  if (!curriculum.plans?.some((p) => p.plan === plan && p.own !== undefined)) return next;
  return dropOwnPlan(playerAssignments(next, player).filter((a) => a.plan === plan).reduce((c, a) => takeBackAssignment(c, a, player), next), plan);
}

/** The assignment of the same plan or lesson the player holds now, whatever its dates have become; null when it was taken back since. */
export const heldNow = (curriculum: Curriculum, asked: Pick<Assignment, 'plan' | 'node'>, player: string): Assignment | null =>
  playerAssignments(curriculum, player).find((a) => a.plan === asked.plan && a.node === asked.node) ?? null;

/** The curriculum with the days of an assignment changed for its player; as it was when they no longer hold it. */
export function changeDays(curriculum: Curriculum, asked: Pick<Assignment, 'plan' | 'node'>, player: string, opens: DayString, due: DayString | null): Curriculum {
  const held = heldNow(curriculum, asked, player);
  if (!held) return curriculum;
  const next: Assignment = { ...held, opens };
  if (due === null) delete next.due; else next.due = due;
  return { ...curriculum, assignments: curriculum.assignments!.map((a) => (a === held ? next : a)) };
}
