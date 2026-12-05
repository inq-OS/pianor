import type { DayString } from '../../core/contracts';
import type { Assignment, Grading } from '../../core/plans/assignment';
import { shiftDay } from '../../core/plans/give';

/**
 * The assignment the teacher's Plans page is writing (core_16 rule 6): the plan, the day it opens, the due day, the priority
 * and the grading. Pure; `TeacherPlansScene` draws it.
 */
export interface PlanDraft {
  readonly plan: string;
  readonly opens: DayString;
  readonly due: DayString | null;
  readonly priority: number;
  readonly grading: Grading;
}

export type PlanField = 'opens' | 'due' | 'priority';

/** The steps of a day field and of the priority. */
export const DAY_STEPS: readonly number[] = [-7, -1, 1, 7];
export const PRIORITY_STEPS: readonly number[] = [-1, 1];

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

/** The draft as the assignment of its whole plan to `player`. */
export function draftAssignment(draft: PlanDraft, player: string): Assignment {
  return {
    plan: draft.plan, players: [player], opens: draft.opens, ...(draft.due !== null ? { due: draft.due } : {}), priority: draft.priority, grading: draft.grading,
  };
}
