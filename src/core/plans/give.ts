/**
 * Giving and taking back assignments (core_16 rule 6), as the teacher's Plans page does: an assignment is checked against
 * the format and kept in the curriculum document; the same plan and node given again to the same players replaces the
 * earlier one in its place, so a change of dates never leaves two. Pure: no DOM, no engine.
 */
import { isCalendarDay, type DayString } from '../contracts';
import type { Curriculum } from '../curriculum/curriculum';
import { assignmentSchema, curriculumPlanSchema, type Assignment } from './assignment';
import type { Plan } from './plan';

const sameTarget = (a: Assignment, b: Assignment): boolean =>
  a.plan === b.plan && a.node === b.node && a.group === b.group && a.players.length === b.players.length && a.players.every((p) => b.players.includes(p));

/** The curriculum with `assignment` given; throws when it breaks the format (a priority out of 1 to 10, a bad day, a day not on the calendar). */
export function giveAssignment(curriculum: Curriculum, assignment: Assignment): Curriculum {
  for (const d of [assignment.opens, assignment.due]) if (d !== undefined && !isCalendarDay(d)) throw new RangeError(`no such day: ${d}`);
  const checked = assignmentSchema.parse(assignment);
  const held = curriculum.assignments ?? [];
  const at = held.findIndex((a) => sameTarget(a, checked));
  const assignments = at < 0 ? [...held, checked] : held.map((a, i) => (i === at ? checked : a));
  return { ...curriculum, assignments };
}

/** The assignments given to the player by id, in the document's order. */
export function playerAssignments(curriculum: Pick<Curriculum, 'assignments'>, player: string): Assignment[] {
  return (curriculum.assignments ?? []).filter((a) => a.players.includes(player));
}

/**
 * The curriculum with `assignment` taken back: from `player` alone when named and the assignment has other players, else
 * removed whole. No assignment left leaves no field, as a document written before plans.
 */
export function takeBackAssignment(curriculum: Curriculum, assignment: Assignment, player?: string): Curriculum {
  const kept = (curriculum.assignments ?? []).flatMap((a) => {
    if (a !== assignment) return [a];
    const others = player === undefined ? [] : a.players.filter((p) => p !== player);
    return others.length > 0 || (player !== undefined && a.group !== undefined) ? [{ ...a, players: others }] : [];
  });
  if (kept.length > 0) return { ...curriculum, assignments: kept };
  const rest = { ...curriculum };
  delete (rest as { assignments?: unknown }).assignments;
  return rest;
}

/**
 * The curriculum with `plan` kept as the teacher's own plan (core_16 rule 7: a copy of a template), listed in its plans so
 * the player's road shows it; an own plan of the same id is replaced in its place. Checked as the saved document is.
 */
export function keepOwnPlan(curriculum: Curriculum, plan: Plan): Curriculum {
  const entry = curriculumPlanSchema.parse({ plan: plan.id, own: plan });
  const held = curriculum.plans ?? [];
  const at = held.findIndex((p) => p.plan === plan.id);
  return { ...curriculum, plans: at < 0 ? [...held, entry] : held.map((p, i) => (i === at ? entry : p)) };
}

/** The curriculum without the plan `id` in its plans; none left leaves no field, as a document written before plans. */
export function dropOwnPlan(curriculum: Curriculum, id: string): Curriculum {
  const kept = (curriculum.plans ?? []).filter((p) => p.plan !== id);
  if (kept.length > 0) return { ...curriculum, plans: kept };
  const rest = { ...curriculum };
  delete (rest as { plans?: unknown }).plans;
  return rest;
}

/** The id of a new copy of `template`: the template's with `own`, numbered from 2 past the ids taken. */
export function ownPlanId(template: string, taken: readonly string[]): string {
  const base = `${template}-own`;
  if (!taken.includes(base)) return base;
  let n = 2;
  while (taken.includes(`${base}-${n}`)) n += 1;
  return `${base}-${n}`;
}

/** `day` moved by `by` whole days. */
export function shiftDay(day: DayString, by: number): DayString {
  return new Date(Date.parse(`${day}T00:00:00Z`) + by * 86_400_000).toISOString().slice(0, 10);
}
