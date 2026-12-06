import type { TemplateGoal } from '../../core/plans/plan';
import type { TemplateWish } from '../../core/plans/template';

/**
 * What the teacher tells the starter (core_16 rule 7) on the Plans page: the player's age and level, each may be left
 * unknown, how many weeks, and the goal. Pure; `TeacherPlansScene` draws it.
 */
export interface StarterDraft {
  readonly age: number | null;
  readonly level: number | null;
  readonly weeks: number;
  readonly goal: TemplateGoal;
}

export type StarterField = 'age' | 'level' | 'weeks';

export const STARTER_STEPS: Readonly<Record<StarterField, readonly number[]>> = { age: [-1, 1], level: [-1, 1], weeks: [-4, -1, 1, 4] };

/** Each field's range; stepped below its least, the age and the level are unknown again. */
const RANGE: Readonly<Record<StarterField, readonly [number, number]>> = { age: [4, 99], level: [1, 10], weeks: [1, 52] };
/** Where an unknown age or level starts when stepped up. */
const FIRST: Readonly<Record<'age' | 'level', number>> = { age: 6, level: 1 };


/** `AX-3 provisional:` the starter opens with the age unknown, level 1, four weeks and reading as the goal. */
export function newStarterDraft(): StarterDraft {
  return { age: null, level: 1, weeks: 4, goal: 'reading' };
}

/** A field stepped by `by`, within its range; the age and the level stepped below their least are unknown. */
export function stepStarter(draft: StarterDraft, field: StarterField, by: number): StarterDraft {
  const [least, most] = RANGE[field];
  if (field === 'weeks') return { ...draft, weeks: Math.min(most, Math.max(least, draft.weeks + by)) };
  const now = draft[field];
  if (now === null) return by > 0 ? { ...draft, [field]: FIRST[field] } : draft;
  const next = now + by;
  return { ...draft, [field]: next < least ? null : Math.min(most, next) };
}

/** The draft as the starter's wish, an unknown age or level left out. */
export function starterWish(draft: StarterDraft): TemplateWish {
  return { ...(draft.age !== null ? { age: draft.age } : {}), ...(draft.level !== null ? { level: draft.level } : {}), weeks: draft.weeks, goal: draft.goal };
}
