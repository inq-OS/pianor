/**
 * The teacher now (ft_1_27.AC2, ft_1_25.AC4): where her boat is, which piece she waits to hear, and when she comes later today.
 * One answer for the room, where she stands in the doorway, and the map, where her boat sails in. Pure. AX-3 provisional.
 */
import type { DayString, PieceId } from '../contracts';
import type { Curriculum } from '../curriculum/curriculum';
import { dayNumber } from '../curriculum/evaluate';
import type { PieceStatus } from '../curriculum/play';
import { teacherBoat, type PresenceRules } from './presenceRules';
import { checkupsDue, nextTestTime, passedPieces, teacherDays } from './teacher';
import type { WorldState } from './worldState';

/** The boat on the day she comes, before her time: not landed yet. */
const TODAY_COMING = 0.99;

export interface TeacherTodayInput {
  readonly day: DayString;
  /** The time of day now, in minutes after midnight (local): she comes from her test time on (ft_1_26.AC9). */
  readonly minutes: number;
  readonly curriculum: Curriculum;
  /** The curriculum's statuses, most urgent first (`curriculumStatuses`). */
  readonly statuses: readonly PieceStatus[];
  readonly world: WorldState;
}

export interface TeacherToday {
  /** Her boat: 0 far out to 1 landed, and the whole days until she comes; null while none is on its way. */
  readonly boat: { readonly progress: number; readonly days: number } | null;
  /** She has landed and waits to hear this piece, due on `deadline`; null when she is not here. */
  readonly checkup: { readonly piece: PieceId; readonly deadline: DayString } | null;
  /** The next time of day she comes today, in minutes after midnight, when she is not here yet; null when none. */
  readonly next: number | null;
}

/**
 * Her boat comes for the deadlines of the pieces she has not passed, and for every test day. On her day it has landed only
 * while she waits for a check-up; before her time it is still coming, after her last check-up of the day gone.
 */
export function teacherToday({ day, minutes, curriculum, statuses, world }: TeacherTodayInput, rules: Pick<PresenceRules, 'boatDays'>): TeacherToday {
  const passed = passedPieces(world, curriculum);
  const owed: Curriculum = { ...curriculum, pieces: curriculum.pieces.filter((p) => !passed.has(p.piece)) };
  const piece = checkupsDue(day, curriculum, statuses, world, minutes)[0];
  const deadline = curriculum.pieces.find((p) => p.piece === piece)?.deadline;
  const checkup = piece === undefined || deadline === undefined ? null : { piece, deadline };
  const next = checkup === null ? nextTestTime(day, owed, minutes) : null;
  const days = teacherDays(owed, day), coming = teacherBoat(day, days, rules);
  if (coming === null) return { boat: null, checkup, next };
  if (coming.progress < 1) {
    const today = dayNumber(day);
    return { boat: { progress: coming.progress, days: Math.min(...days.map((d) => dayNumber(d) - today).filter((n) => n >= 0)) }, checkup, next };
  }
  if (checkup !== null) return { boat: { progress: 1, days: 0 }, checkup, next };
  return { boat: next === null ? null : { progress: TODAY_COMING, days: 0 }, checkup, next };
}

/**
 * Whether her landing is shown as the student comes to the room (ft_1_27.AC2): she waits to hear a piece, she was not seen today
 * yet (landing, or already in the room), and the student has nothing begun or open there.
 */
export function landingDue(today: Pick<TeacherToday, 'checkup'>, { seenToday, busy }: { readonly seenToday: boolean; readonly busy: boolean }): boolean {
  return today.checkup !== null && !seenToday && !busy;
}
