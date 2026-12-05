/**
 * Giving and taking back assignments (core_16 rule 6), as the teacher's Plans page does: an assignment is checked against
 * the format and kept in the curriculum document; the same plan and node given again to the same players replaces the
 * earlier one in its place, so a change of dates never leaves two. Pure: no DOM, no engine.
 */
import type { DayString } from '../contracts';
import type { Curriculum } from '../curriculum/curriculum';
import { assignmentSchema, type Assignment } from './assignment';

const sameTarget = (a: Assignment, b: Assignment): boolean =>
  a.plan === b.plan && a.node === b.node && a.group === b.group && a.players.length === b.players.length && a.players.every((p) => b.players.includes(p));

/** The curriculum with `assignment` given; throws when it breaks the format (a priority out of 1 to 10, a bad day). */
export function giveAssignment(curriculum: Curriculum, assignment: Assignment): Curriculum {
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

/** `day` moved by `by` whole days. */
export function shiftDay(day: DayString, by: number): DayString {
  return new Date(Date.parse(`${day}T00:00:00Z`) + by * 86_400_000).toISOString().slice(0, 10);
}
