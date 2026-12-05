import firstStepsJson from '../../../content/curricula/first-steps.json';
import { loadPlan, type Plan } from '../../core/plans/plan';
import { ITEMS } from '../adventure/scenesData';
import { LESSON_BOOK_PLAN, LESSONS, TEST_SPECS } from '../lessonContent';

/** What a shipped plan may name: the lessons, the test specs and the items its milestones give (core_16 slice 3). */
export const PLAN_REFS = {
  lessons: new Set(LESSONS.map((l) => l.id)),
  tests: new Set(TEST_SPECS.map((t) => t.id)),
  prizes: new Set(ITEMS.keys()),
} as const;

/**
 * The beginner's first plan (`content/curricula/first-steps.json`): pieces of levels 1 and 2, the half and the whole step,
 * the steps test on the way to the last piece, and a milestone whose prize is the compass. `AX-3 provisional:` until the
 * architect's year 1 plan of the base course replaces it (TODO(architect, R3) in core_16).
 */
export const FIRST_STEPS_PLAN = loadPlan(firstStepsJson, PLAN_REFS);

/** The shipped plans by id (`content/curricula/`), in the order the teacher's Plans page offers them. */
export const SHIPPED_PLANS: ReadonlyMap<string, Plan> = new Map([[FIRST_STEPS_PLAN.id, FIRST_STEPS_PLAN], [LESSON_BOOK_PLAN.id, LESSON_BOOK_PLAN]]);
