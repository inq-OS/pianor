import type { DayString, PieceId } from '../../core/contracts';
import type { Curriculum } from '../../core/curriculum/curriculum';
import { MAX_WEEK_HELPERS, MAX_WEEK_PIECES, type Week } from '../../core/errands/week';
import { helperState, helpersOf } from '../../core/plans/helper';
import { practiceMinutesOn, weekOf } from '../../core/progression/practiceTime';
import type { PracticeLog } from '../../core/progression';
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
  const helpers = input.curriculum === null ? [] : helpersOf(input.curriculum, input.player).flatMap((h) => {
    const state = helperState(h, input.today);
    return state === 'done' || h.piece.length > 120 ? [] : [{
      id: h.id.slice(0, 64), piece: h.piece, title: (input.titleOf(h.piece) ?? h.piece).slice(0, 80) || h.piece.slice(0, 80), from: h.from, to: h.to,
      ...(h.hand === undefined ? {} : { hand: h.hand }), plays: h.plays, clean: Math.min(h.clean, h.plays), state, due: h.due,
    }];
  }).slice(-MAX_WEEK_HELPERS);
  const set = new Map((input.curriculum?.pieces ?? []).map((p) => [p.piece, p]));
  return {
    player: input.player,
    written: input.now.getTime(),
    minutes: practiceMinutesOn(input.log, days, input.dayOf).map((m) => Math.min(24 * 60, Math.round(m))),
    today: Math.max(0, days.indexOf(input.today)),
    level: Math.max(1, Math.floor(input.level)),
    progress: Math.min(1, Math.max(0, input.progress)),
    // with the piece's id and priority, so the phone can change it (ft_Y_18 step 9)
    pieces: statuses.slice(0, MAX_WEEK_PIECES).map((s) => ({
      ...(s.piece.length <= 120 ? { piece: s.piece } : {}),
      title: (input.titleOf(s.piece) ?? s.piece).slice(0, 80) || s.piece.slice(0, 80),
      deadline: set.get(s.piece)?.deadline ?? input.today,
      ...(set.has(s.piece) ? { priority: set.get(s.piece)!.priority } : {}),
      level: s.level === null ? null : Math.min(100, Math.max(0, Math.round(s.level))),
      expected: Math.min(200, Math.max(0, Math.round(s.expected))),
    })),
    ...(helpers.length > 0 ? { helpers } : {}),
  };
}
