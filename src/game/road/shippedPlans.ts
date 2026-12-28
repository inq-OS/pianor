import firstMonthJson from '../../../content/curricula/first-month.json';
import firstStepsJson from '../../../content/curricula/first-steps.json';
import firstWeeksJson from '../../../content/curricula/first-weeks.json';
import manoucheJson from '../../../content/curricula/manouche.json';
import stylesJson from '../../../content/curricula/styles.json';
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
 * The beginner's first weeks (`content/curricula/first-weeks.json`): where the keys lie by the black keys, a tune for the right
 * hand and reading by steps and skips, a tune for the left hand, then new music and the ear, and chords last, with the half
 * and the whole step, and a milestone whose prize is the compass. `AX-3 provisional:` until the year 1 plan of the base course
 * replaces it (TODO(R3) in core_16).
 */
export const FIRST_WEEKS_PLAN = loadPlan(firstWeeksJson, PLAN_REFS);

/**
 * The jazz manouche course (`content/curricula/manouche.json`, ft_1_58 rule 11): one idiom a stage, its lessons first and
 * then the piece built on them. The teacher picks it by name; it is no template of the starter. `AX-3 provisional:` the order.
 */
export const MANOUCHE_PLAN = loadPlan(manoucheJson, PLAN_REFS);

/**
 * The course through twelve styles (`content/curricula/styles.json`, ft_1_94 rule 12): what a style's rhythm or scale asks, as
 * lessons, then its beginner's piece, and the full pieces last. The teacher picks it by name. `AX-3 provisional:` the order.
 */
export const STYLES_PLAN = loadPlan(stylesJson, PLAN_REFS);

/** The plans before the first weeks (`first-month.json`, `first-steps.json`): given no more, kept as they were for a student who has one. */
export const FIRST_MONTH_PLAN = loadPlan(firstMonthJson, PLAN_REFS);
export const FIRST_STEPS_PLAN = loadPlan(firstStepsJson, PLAN_REFS);

/** The shipped plans the teacher's Plans page and its starter offer, by id, in their order. */
export const OFFERED_PLANS: ReadonlyMap<string, Plan> = new Map([[FIRST_WEEKS_PLAN.id, FIRST_WEEKS_PLAN], [LESSON_BOOK_PLAN.id, LESSON_BOOK_PLAN], [MANOUCHE_PLAN.id, MANOUCHE_PLAN], [STYLES_PLAN.id, STYLES_PLAN]]);

/** Every shipped plan a student may have, by id (`content/curricula/`): those offered, and those given before. */
export const SHIPPED_PLANS: ReadonlyMap<string, Plan> = new Map([...OFFERED_PLANS, [FIRST_MONTH_PLAN.id, FIRST_MONTH_PLAN], [FIRST_STEPS_PLAN.id, FIRST_STEPS_PLAN]]);
