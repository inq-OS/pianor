import type { DayString, PieceId } from '../../core/contracts';
import type { Curriculum } from '../../core/curriculum/curriculum';
import { MAX_WEEK_PIECES, type Week } from '../../core/errands/week';
import { practiceMinutesOn, weekOf } from '../../core/progression/practiceTime';
import type { PracticeLog } from '../../core/progression';
import type { Got, HomeStatus } from '../../io/home/homeClient';
import { teacherStatuses } from './teacherStatuses';

/** What the room knows of its player when it writes the week (ft_Y_18.AC6). */
export interface WeekInput {
  readonly player: string;
  readonly now: Date;
  readonly today: DayString;
  readonly log: PracticeLog;
  /** None when the player has no curriculum yet. */
  readonly curriculum: Curriculum | null;
  /** The level with its fraction, as the progress store keeps it, and the share of its XP filled. */
  readonly level: number;
  readonly progress: number;
  readonly titleOf: (piece: PieceId) => string | undefined;
  readonly barsOf: (piece: PieceId) => number | undefined;
  readonly dayOf: (iso: string) => DayString;
}

/**
 * The player's week for the phone page (ft_Y_18.AC6), from the same numbers the desk and the teacher's list show: the
 * minutes of each day this week from Monday, the level and its XP share, and the curriculum pieces most urgent first with
 * deadline, level and what the teacher expects. A piece this build lacks is named by its id.
 */
export function weekSummary(input: WeekInput): Week {
  const days = weekOf(input.today);
  const statuses = input.curriculum ? teacherStatuses(input.curriculum, input.log, input.barsOf, input.today, input.dayOf) : [];
  const deadlines = new Map((input.curriculum?.pieces ?? []).map((p) => [p.piece, p.deadline]));
  return {
    player: input.player,
    written: input.now.getTime(),
    minutes: practiceMinutesOn(input.log, days, input.dayOf).map((m) => Math.min(24 * 60, Math.round(m))),
    today: Math.max(0, days.indexOf(input.today)),
    level: Math.max(1, Math.floor(input.level)),
    progress: Math.min(1, Math.max(0, input.progress)),
    pieces: statuses.slice(0, MAX_WEEK_PIECES).map((s) => ({
      title: (input.titleOf(s.piece) ?? s.piece).slice(0, 80) || s.piece.slice(0, 80),
      deadline: deadlines.get(s.piece) ?? input.today,
      level: s.level === null ? null : Math.min(100, Math.max(0, Math.round(s.level))),
      expected: Math.min(200, Math.max(0, Math.round(s.expected))),
    })),
  };
}

/** Whether the room writes its player's week: only a paired phone reads it, and only while the helper is on (ft_Y_18 step 5). */
export function weekWanted(status: Got<HomeStatus> | null): boolean {
  return status !== null && status.ok && status.value.on && status.value.paired;
}
