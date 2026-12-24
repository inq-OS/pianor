/**
 * `Curriculum` (core_12, ft_1_26, ft_1_25; the `curriculum` save document; contract A.12): the pieces a teacher or a
 * parent set, with deadlines and priorities, the calendar, and the plans and assignments (core_16). Only the types are here.
 */
import type { DayString, PieceId } from '../contracts';
import type { Cast } from '../island/cast';
import type { TeacherKeyLights } from '../lighting/keyLightPolicy';
import type { Assignment, CurriculumPlan } from '../plans/assignment';
import type { HelperRecord } from '../plans/helper';
import type { SightTask } from '../sight/assigned';
import type { YoungPlayer } from '../young/youngPlayer';

export interface Curriculum {
  /** The expected level before priority, default 85. */
  readonly base: number;
  readonly pieces: readonly CurriculumPiece[];
  readonly calendar: readonly CalendarEntry[];
  /**
   * The teacher's weekly test days (ft_1_26.AC9): weekdays, 0 Sunday to 6 Saturday, on which her boat lands and she checks
   * the most urgent piece she has not passed. Absent in older saves and by default: Sunday and Wednesday
   * (`DEFAULT_TEST_WEEKDAYS`); an empty list means none.
   */
  readonly testWeekdays?: readonly number[];
  /**
   * The time of day, `HH:MM` in the player's local time, from which the teacher comes on a weekly test day or a deadline
   * (ft_1_26.AC9). Absent in older saves and by default: from the start of the day.
   */
  readonly testTime?: string;
  /**
   * The teacher's settings of the cast for this player (ft_1_37): each character on or off, its weekdays, its chance, its
   * piece and neediness, and the wanderers sent. Absent in older saves and by default: every character as before.
   */
  readonly cast?: Cast;
  /**
   * The teacher's policy for key lighting in this player's teaching runs (ft_Y_06 rule 6, d336). Absent in older saves and
   * by default: not offered in any teaching run; standalone pieces are never limited.
   */
  readonly keyLights?: TeacherKeyLights;
  /**
   * The teacher marked this player young (ft_1_61): the key light comes after a wait and teaching runs offer it. Absent in
   * older saves and by default: not a young player.
   */
  readonly young?: YoungPlayer;
  /**
   * The plans on this player's road beside the default plan, whose piece nodes are `pieces` (core_16 rule 8). Absent in
   * older saves and by default: the default plan only.
   */
  readonly plans?: readonly CurriculumPlan[];
  /**
   * The plans and plan nodes given to players, with the day each opens, its due day, priority and grading (core_16 rule 6).
   * Absent in older saves and by default: none.
   */
  readonly assignments?: readonly Assignment[];
  /**
   * The teacher's helpers (ft_1_55) by their node id in the plan `helpers`: when each was sent, its due day and the clean
   * plays made. Absent in older saves and by default: none.
   */
  readonly helpers?: Readonly<Record<string, HelperRecord>>;
  /** First sight as the teacher asks it (ft_1_49 rule 13): a focus and passages a day. Absent in older saves and by default: nothing asked. */
  readonly sight?: SightTask;
}
export interface CurriculumPiece {
  readonly piece: PieceId;
  readonly deadline: DayString;
  /**
   * When the teacher set this deadline (ISO time, ft_1_27): a check-up passed before it does not count for it. Absent in older
   * saves: every check-up passed counts.
   */
  readonly setAt?: string;
  /** 1 to 10. */
  readonly priority: number;
  readonly overrides?: {
    readonly base?: number;
    /** X, default 10. */
    readonly lastPlays?: number;
    /** Y, Z, B (d139). */
    readonly retain?: { readonly atLeast: number; readonly belowAtMost: number; readonly byAtMost: number };
  };
}
export interface CalendarEntry {
  readonly day: DayString;
  readonly kind: 'deadline' | 'lesson' | 'test' | 'note';
  /** The teacher's own words; private to the device, never in the repository. */
  readonly text?: string;
  readonly piece?: PieceId;
  /** A `test` entry's time of day, `HH:MM` local, from which she comes (a test the teacher ordered, ft_1_26.AC9); absent: all day. */
  readonly time?: string;
}
