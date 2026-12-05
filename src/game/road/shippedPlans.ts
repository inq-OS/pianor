import type { Plan } from '../../core/plans/plan';
import { LESSON_BOOK_PLAN } from '../lessonContent';

/** The shipped plans by id (`content/curricula/`), in the order the teacher's Plans page offers them: today the lesson book's. */
export const SHIPPED_PLANS: ReadonlyMap<string, Plan> = new Map([[LESSON_BOOK_PLAN.id, LESSON_BOOK_PLAN]]);
