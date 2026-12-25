/**
 * The teacher runs the cast (ft_1_37): per player, each character on or off, the weekdays it may come, how often it comes
 * on them, the piece it teaches in place of its own, and how needy it is (how many wrong keys lose it an answer; the share of a play a wanderer needs). Kept in
 * the player's `curriculum` document as the optional `cast` (d069.3: absent reads as today's behaviour). Under it lie the
 * admin's defaults for every player of the device (ft_1_50, d342): a player meets the layers merged field by field, the
 * teacher's on top (`layeredCast`). Pure.
 */
import type { CharacterDef } from '../character/character';
import type { Nature } from '../character/nature';
import type { CharacterId, DayString, PieceId } from '../contracts';
import type { Curriculum } from '../curriculum/curriculum';
import type { ExchangeRules } from '../exchange/answer';
import type { PresenceRules } from './presenceRules';
import { weekdayOf } from './teacher';

/** What the teacher set for one character; every field optional, absent is the default. */
export interface CastSetting {
  readonly on?: boolean;
  /** Weekdays it may come, 0 Sunday to 6 Saturday; absent every day, empty none. */
  readonly weekdays?: readonly number[];
  /** The chance it turns up on one of its days, 0.1 to 1; absent the presence rules' `appearChance`. */
  readonly chance?: number;
  /** A piece of the player's list it teaches in place of its own (ft_1_37.AC4). */
  readonly piece?: PieceId;
  /** 1 to 5; 3 keeps the usual rules (ft_1_37.AC8). */
  readonly neediness?: number;
  /**
   * The hours it comes on a weekday (ft_1_50.AC8): per weekday ('0' Sunday to '6'), windows `[from, to)` in whole hours of
   * the player's day, sorted and apart; a weekday of `weekdays` with no entry is the whole day (`castHours.ts`).
   */
  readonly hours?: Readonly<Partial<Record<string, readonly HourWindow[]>>>;
  /** How far, in minutes, each edge of a window moves on a day, drawn per day (ft_1_50.AC9); absent none. */
  readonly jitter?: number;
  /** Its musical nature where the admin turned a dial (ft_1_82 rule 3); only the character dashboard sets it. */
  readonly nature?: Nature;
}

/** An hour window of a day, `[from, to)` in whole hours, 0 to 24. */
export type HourWindow = readonly [number, number];

/** A wanderer the teacher sent (ft_1_37.AC6): it stands in a scene on `day`, asking for `piece` or a learned one. */
export interface SentWanderer {
  readonly wanderer: string;
  readonly day: DayString;
  readonly piece?: PieceId;
}

export interface Cast {
  readonly characters?: Readonly<Record<CharacterId, CastSetting>>;
  readonly sent?: readonly SentWanderer[];
}

/** What holds a cast: a player's curriculum (the teacher's, ft_1_37) or the device's cast defaults (the admin's, ft_1_50). */
export interface CastHolder {
  readonly cast?: Cast;
}

export const ALL_WEEKDAYS: readonly number[] = [0, 1, 2, 3, 4, 5, 6];
export const DEFAULT_NEEDINESS = 3;
export const NEEDINESS = { min: 1, max: 5 } as const;
/** One step of neediness moves the needed share this much (ft_1_37.AC8). AX-3 provisional. */
export const NEEDINESS_STEP = 0.1;

export interface ResolvedCastSetting {
  readonly on: boolean;
  readonly weekdays: readonly number[];
  readonly chance: number;
  readonly piece?: PieceId;
  readonly neediness: number;
  readonly hours: Readonly<Partial<Record<string, readonly HourWindow[]>>>;
  readonly jitter: number;
}

/** What of the content's rules a setting falls back on. */
export type CastDefaults = Pick<PresenceRules, 'appearChance' | 'offAtFirst'>;

/** Whether a character comes where nobody has said so either way (ft_1_25.AC11). */
export const onAtFirst = (rules: Pick<PresenceRules, 'offAtFirst'>, character: CharacterId): boolean => !rules.offAtFirst.includes(character);

/**
 * A character's setting with every default filled in: `holder`'s own fields over `base` (the setting under it, such as the
 * admin's default under the teacher's, ft_1_50), then the content's defaults.
 */
export function castSettingOf(holder: CastHolder, character: CharacterId, rules: CastDefaults, base: CastSetting = {}): ResolvedCastSetting {
  const set = layeredSetting(base, holder.cast?.characters?.[character]);
  const resolved: ResolvedCastSetting = {
    on: set.on ?? onAtFirst(rules, character),
    weekdays: [...new Set(set.weekdays ?? ALL_WEEKDAYS)].sort((a, b) => a - b),
    chance: set.chance ?? rules.appearChance,
    neediness: set.neediness ?? DEFAULT_NEEDINESS,
    hours: set.hours ?? {},
    jitter: set.jitter ?? 0,
  };
  return set.piece === undefined ? resolved : { ...resolved, piece: set.piece };
}

/** Whether the setting lets the character come on `day` at all (on, and one of its weekdays). */
export function mayComeOn(setting: Pick<ResolvedCastSetting, 'on' | 'weekdays'>, day: DayString): boolean {
  return setting.on && setting.weekdays.includes(weekdayOf(day));
}

/** The holder with a character's setting changed: `patch` fields replace, an `undefined` one returns to the default. */
export function setCast<T extends CastHolder>(curriculum: T, character: CharacterId, patch: { readonly [K in keyof CastSetting]?: CastSetting[K] | undefined }): T {
  const merged: Record<string, unknown> = { ...(curriculum.cast?.characters?.[character] ?? {}) };
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) delete merged[key];
    else merged[key] = value;
  }
  const characters: Record<CharacterId, CastSetting> = { ...(curriculum.cast?.characters ?? {}) };
  if (Object.keys(merged).length === 0) delete characters[character];
  else characters[character] = merged;
  return { ...curriculum, cast: { ...(curriculum.cast ?? {}), characters } };
}

/** The character as this player meets it: the teacher's piece in place of its own at every level it teaches (ft_1_37.AC4). */
export function castCharacter(def: CharacterDef, curriculum: Curriculum): CharacterDef {
  const piece = curriculum.cast?.characters?.[def.id]?.piece;
  if (piece === undefined) return def;
  const phrases: Partial<Record<1 | 2 | 3, readonly PieceId[]>> = {};
  for (const level of Object.keys(def.phrases)) phrases[Number(level) as 1 | 2 | 3] = [piece];
  return { ...def, phrases };
}

/** The share a play needs at `neediness`: `share` at 3, 10 points a step, between 0 and all the notes (ft_1_37.AC8). */
export function neededShare(share: number, neediness: number): number {
  const moved = share + (neediness - DEFAULT_NEEDINESS) * NEEDINESS_STEP;
  // whole tenths of a per cent, so 0.6 - 0.2 is 0.4 and not 0.39999
  return Math.min(1, Math.max(0, Math.round(moved * 1000) / 1000));
}

/** The exchange's rules for a character of this neediness (ft_1_37.AC8): each step moves the wrong key that loses an answer by one, never before the first. AX-3 provisional. */
export function exchangeRulesFor<T extends Pick<ExchangeRules, 'wrongToLose'>>(rules: T, neediness: number): T {
  return { ...rules, wrongToLose: Math.max(1, rules.wrongToLose + DEFAULT_NEEDINESS - neediness) };
}

/** The piece a character teaches for a conversation's `teach` of `piece`: the teacher's pick in place of its own (ft_1_37.AC4). */
export function castTeachPiece(curriculum: Curriculum | undefined, character: CharacterId, piece: PieceId): PieceId {
  return curriculum?.cast?.characters?.[character]?.piece ?? piece;
}

/**
 * The pieces of a character's own `phrases` that its talk may offer to teach: the piece it would teach (the teacher's pick
 * or its own) is in the game and approved, or picked by the teacher, who approves it by picking it. `offer` says how the
 * game offers a piece (absent: not in the game). A draft is never taught unless the teacher picked it.
 */
export function teachablePieces(def: Pick<CharacterDef, 'id' | 'phrases'>, curriculum: Curriculum | undefined, offer: (piece: PieceId) => 'approved' | 'draft' | undefined): PieceId[] {
  const picked = curriculum?.cast?.characters?.[def.id]?.piece;
  const own = [...new Set(Object.values(def.phrases).flatMap((p) => p ?? []))];
  return own.filter((piece) => {
    const status = offer(castTeachPiece(curriculum, def.id, piece));
    return status === 'approved' || (picked !== undefined && status !== undefined);
  });
}

/**
 * The pieces a conversation reads as taught (`taught`, the player's): a character whose piece the teacher picked has taught
 * its own once the pick is taught, as the pick stands in its own piece's place (ft_1_37.AC4), so the talk goes on.
 */
export function taughtInTalk(taught: readonly PieceId[], def: Pick<CharacterDef, 'id' | 'phrases'>, curriculum: Curriculum | undefined): PieceId[] {
  const picked = curriculum?.cast?.characters?.[def.id]?.piece;
  if (picked === undefined || !taught.includes(picked)) return [...taught];
  return [...new Set([...taught, ...Object.values(def.phrases).flatMap((p) => p ?? [])])];
}

/** `own`'s fields over `base`'s, field by field: a field `own` leaves out is `base`'s. */
export function layeredSetting(base: CastSetting | undefined, own: CastSetting | undefined): CastSetting {
  const merged: Record<string, unknown> = { ...(base ?? {}) };
  for (const [key, value] of Object.entries(own ?? {})) if (value !== undefined) merged[key] = value;
  return merged;
}

/**
 * The cast a player meets (ft_1_50, d342): each layer's settings over the one before, field by field, bottom first: the
 * device's defaults, then the teacher's for the player. ft_Y_26's piece set of a player goes between the two. The wanderers
 * sent are only the top layer's (only the teacher sends one).
 */
export function layeredCast(...layers: readonly (Cast | undefined)[]): Cast {
  const characters: Record<CharacterId, CastSetting> = {};
  for (const layer of layers) {
    for (const [id, own] of Object.entries(layer?.characters ?? {})) characters[id] = layeredSetting(characters[id], own);
  }
  const sent = layers[layers.length - 1]?.sent;
  return { characters, ...(sent === undefined ? {} : { sent }) };
}

/** The player's curriculum as the game plays it: the device's cast defaults under the teacher's cast (ft_1_50). Never saved. */
export function withCastDefaults(curriculum: Curriculum, defaults: Cast | undefined): Curriculum {
  if (defaults?.characters === undefined || Object.keys(defaults.characters).length === 0) return curriculum;
  return { ...curriculum, cast: layeredCast(defaults, curriculum.cast) };
}
