/**
 * `WorldState` (ft_1_25; the `world` save document; contract A.8): what happened in a player's world. Anything that
 * can be derived from the practice log is derived, not stored (d092). Only the types are here.
 */
import type { Job, TuneKind } from '../band/tune';
import type { CharacterId, DayString, ItemId, PieceId, StringKey } from '../contracts';

export interface WorldState {
  readonly flags: readonly string[];
  readonly items: readonly ItemId[];
  /** The prizes of `items` won with no token lost (ft_1_52 rule 5): they glow in the backpack for good. Optional, as saves from before it have none (d069.3). */
  readonly glowing?: readonly ItemId[];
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
  /** The tunes characters sent to each other by the student (ft_1_95), oldest first; one without `heardAt` is on its way. Optional, as saves from before it have none (d069.3). */
  readonly carried?: readonly CarriedTune[];
}
/** A tune of `from`'s that the student agreed to take to `to`, and when that one heard it, every note right (ISO time). */
export interface CarriedTune {
  readonly piece: PieceId;
  readonly from: CharacterId;
  readonly to: CharacterId;
  readonly askedOn: DayString;
  readonly heardAt?: string;
}
/**
 * How far each musician is won: the counted rounds of what it asked of its own, the day those persuaded it, and the day it joined,
 * with the job whose part the student played for it. Which part is learned and played clean is the practice log's (d092).
 */
export interface BandState {
  readonly musicians: Readonly<Record<CharacterId, { readonly rounds?: number; readonly provenOn?: DayString; readonly joinedOn?: DayString; readonly job?: Job }>>;
  /** The evening each musician last asked the student to (ft_1_83, "Events"), see `EveningRecord`. */
  readonly evenings?: Readonly<Record<CharacterId, EveningRecord>>;
  /** The chords the student gave each tune (ft_1_83 rule 7, step 4): the keys at each place of a chord, none where none was given. */
  readonly chords?: Readonly<Record<string, readonly (readonly number[])[]>>;
  /** The band in the student's room as it was left: the tune, who does which job (`band/seats.ts`, `student` for the student), whether the student's part is the fuller one, the rounds in which a job rests (`band/rounds.ts`), whether the student gives the beat (`band/following.ts`), whether the band goes by the student's `chords` where it has some, and whether the student plays the chords beside the tune, with `both` hands. */
  readonly room?: { readonly tune: string; readonly seats: Readonly<Partial<Record<Job, string>>>; readonly full?: true; readonly rests?: Readonly<Partial<Record<Job, readonly number[]>>>; readonly leads?: true; readonly ownChords?: true; readonly both?: true };
}
/** An evening asked for: the day agreed, what its host wished to hear (`band/wishes.ts`; none where it asked for its own tune), the day it was played, whether every wish came true, and the first day this host ever heard the band to the end, where that was an evening before this one. */
export interface EveningRecord {
  readonly on: DayString;
  readonly wish?: Wish;
  readonly playedOn?: DayString;
  readonly full?: true;
  readonly heardOn?: DayString;
}
/** What a host would like: a kind of tune and, where the band has seats for it, a musician by its instrument. */
export interface Wish {
  readonly kind: TuneKind;
  readonly with?: CharacterId;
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
  /** The lines it said to the student met again, each once, the latest last (ft_1_22.AC22). Optional, as saves from before it have none (d069.3). */
  readonly said?: readonly StringKey[];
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
  /** From saves of the old tug, kept and read by nothing: a lost exchange keeps no character away (ft_1_21.AC28). */
  readonly lastLostTug?: { readonly piece: PieceId; readonly at: string };
}
