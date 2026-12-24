/**
 * `WorldState` (ft_1_25; the `world` save document; contract A.8): what happened in a player's world. Anything that
 * can be derived from the practice log is derived, not stored (d092). Only the types are here.
 */
import type { Job } from '../band/tune';
import type { CharacterId, DayString, ItemId, PieceId } from '../contracts';

export interface WorldState {
  readonly flags: readonly string[];
  readonly items: readonly ItemId[];
  readonly met: Readonly<Record<CharacterId, MetRecord>>;
  readonly teacherVisits: readonly { readonly day: DayString; readonly piece: PieceId; readonly result: 'passed' | 'notYet'; /** When it was held (ISO time); absent in older saves. */ readonly at?: string }[];
  /**
   * The keepsakes wanderers gave (ft_1_37.AC9), one a wanderer a day; the item is in `items` too. Optional, as saves from
   * before it have none (the `world` document stays version 1, d069.3).
   */
  readonly wandererGifts?: readonly { readonly day: DayString; readonly wanderer: string; readonly item: ItemId; /** What was played for it. */ readonly piece?: PieceId }[];
  /**
   * The question-and-answer pairs met in exchanges, by pair id (ft_1_22.AC12): the day first asked, and the first later day
   * answered with no wrong key. Optional, as saves from before it have none (d069.3).
   */
  readonly pairs?: Readonly<Record<string, PairDays>>;
  /**
   * The help given to characters who were unwell (ft_1_73), by character: the counted rounds since it was last well and the day of
   * the last one, the day it last became well, and the picture of what it was helped with. Optional, as saves from before it have none (d069.3).
   */
  readonly helped?: Readonly<Record<CharacterId, { readonly rounds: number; readonly on?: DayString; readonly wellOn?: DayString; readonly of?: string }>>;
  /** The student's band (ft_1_83): see `BandState`. Optional, as saves from before it have none (d069.3). */
  readonly band?: BandState;
}
/**
 * How far each musician is won: the counted rounds of what it asked of its own, the day those persuaded it, and the day it joined,
 * with the job whose part the student played for it. Which part is learned and played clean is the practice log's (d092).
 */
export interface BandState {
  readonly musicians: Readonly<Record<CharacterId, { readonly rounds?: number; readonly provenOn?: DayString; readonly joinedOn?: DayString; readonly job?: Job }>>;
  /** The evening each musician asked the student to (ft_1_83, "Events"): the day agreed, and the day it was played. */
  readonly evenings?: Readonly<Record<CharacterId, { readonly on: DayString; readonly playedOn?: DayString }>>;
  /** The band in the student's room as it was left: the tune, who does which job (`band/seats.ts`, `student` for the student), whether the student's part is the fuller one, and the rounds in which a job rests (`band/rounds.ts`). */
  readonly room?: { readonly tune: string; readonly seats: Readonly<Partial<Record<Job, string>>>; readonly full?: true; readonly rests?: Readonly<Partial<Record<Job, readonly number[]>>> };
}
export interface PairDays {
  readonly heardOn: DayString;
  readonly mineOn?: DayString;
}
export interface MetRecord {
  readonly firstDay: DayString;
  readonly lastDay: DayString;
  /** When the character last said what it remembers of the student (ft_1_22.AC14, ISO time). Optional, as saves from before it have none (d069.3). */
  readonly toldAt?: string;
  /** For a `generated` name, drawn once. */
  readonly generatedName?: string;
  /** The phrase book is these, over all characters. */
  readonly taught: readonly PieceId[];
  /**
   * The day each of `taught` was taught: a heard phrase becomes mine when played clean on a later day (ft_1_22.AC5).
   * Optional, as saves from before it have none (the `world` document stays version 1, d069.3).
   */
  readonly taughtOn?: Readonly<Record<PieceId, DayString>>;
  readonly tugs: { readonly won: number; readonly lost: number; readonly bestLevel: 0 | 1 | 2 | 3 };
  /** The last lost tug's piece and ISO time: the cool-down counts clean plays of that piece from here (ft_1_25.AC3). */
  readonly lastLostTug?: { readonly piece: PieceId; readonly at: string };
}
