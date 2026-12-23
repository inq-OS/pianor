import firstMonthJson from '../../../content/curricula/first-month.json';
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
 * The beginner's first month (`content/curricula/first-month.json`): a tune for the right hand, one for the left, then new
 * music and the ear, and chords last, with the half and the whole step, and a milestone whose prize is the compass.
 * `AX-3 provisional:` until the year 1 plan of the base course replaces it (TODO(R3) in core_16).
 */
export const FIRST_MONTH_PLAN = loadPlan(firstMonthJson, PLAN_REFS);

/** The first plan before it (`content/curricula/first-steps.json`): given no more, kept as it was for a student who has it. */
export const FIRST_STEPS_PLAN = loadPlan(firstStepsJson, PLAN_REFS);

/** The shipped plans the teacher's Plans page and its starter offer, by id, in their order. */
export const OFFERED_PLANS: ReadonlyMap<string, Plan> = new Map([[FIRST_MONTH_PLAN.id, FIRST_MONTH_PLAN], [LESSON_BOOK_PLAN.id, LESSON_BOOK_PLAN]]);

/** Every shipped plan a student may have, by id (`content/curricula/`): those offered, and those given before. */
export const SHIPPED_PLANS: ReadonlyMap<string, Plan> = new Map([...OFFERED_PLANS, [FIRST_STEPS_PLAN.id, FIRST_STEPS_PLAN]]);
