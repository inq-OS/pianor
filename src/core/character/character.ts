/**
 * `CharacterDef` (ft_1_22, ft_1_25, ft_1_21; contract A.5): who a character is. File: `content/characters/<id>.json`.
 * No real person and nothing from a copyrighted novel (ft_1_21); a name on screen is the character's own, never a label word.
 */
import { z } from 'zod';
import { ailmentsSchema, type Ailment } from '../ailment/ailment';
import { moodSchema, type MoodTrait } from './mood';
import {
  idSchema, pieceIdSchema, stringKeySchema, styleTagSchema,
  type ActorId, type CharacterId, type ConversationId, type ItemId, type PieceId, type PlaceId, type SceneId, type StringKey, type StyleTag,
} from '../contracts';
import { songIdOfChart } from '../song/chartId';
import { MOVES, type Move } from '../exchange/moveIds';
import { habitSchema, type Habit } from '../island/habits';
import { likesSchema, type Likes } from '../island/haunts';

export type CharacterKind = 'spirit' | 'visitor' | 'ghost' | 'teacher';

export type CharacterName =
  /** "Vana Toomas" */
  | { readonly kind: 'named'; readonly name: StringKey }
  /** "Vanamees" (an old man) */
  | { readonly kind: 'generic'; readonly name: StringKey }
  /** "Ats Kala", drawn once per player from the seeded random and kept in `WorldState`. */
  | { readonly kind: 'generated'; readonly pool: 'et-given-family' };

export interface CharacterDef {
  readonly schemaVersion: 1;
  readonly id: CharacterId;
  readonly kind: CharacterKind;
  readonly name: CharacterName;
  readonly styles: readonly StyleTag[];
  /** How it ties to music (d132). */
  readonly musicTie: StringKey;
  readonly actor: ActorId;
  readonly conversation: ConversationId;
  /** What it teaches, by level; ids of phrase pieces (difficulty 1 to 3, d138). */
  readonly phrases: Readonly<Partial<Record<1 | 2 | 3, readonly PieceId[]>>>;
  /**
   * The prize ladder (d132, ft_1_21.AC18): the item a won exchange gives, by the level it was asked at, the first for level 1; each level beaten
   * gives a better one than the last, the last rung for the final level (the whole song, ft_1_32 slice 4).
   */
  readonly prizes?: readonly ItemId[];
  /** d169: the lines (string keys it says in its talk) that teach something of its specialty; at least one. */
  readonly lessons?: readonly StringKey[];
  /** d132: meeting counted in practice minutes, never in hours. */
  readonly meet: {
    readonly practiceMinutes: number;
    /** It heard the student's band and came for that (ft_1_83): met only once they have played the evening of this musician. */
    readonly evening?: CharacterId;
  };
  /** What it may be unwell with (ft_1_73), one on a day: the musical need and its own picture of it; its name and cause are in its talk. */
  readonly ailments?: readonly Ailment[];
  /** The voice its made phrases are drawn in (ft_1_70), by the id of a pack in `content/voices`; none draws as the books do. */
  readonly voice?: string;
  /** Its own move in the exchange (ft_1_21.AC37, d351); absent, it always asks plainly. */
  readonly move?: Move;
  /** How far its mood may stand from its usual place on a day (ft_1_73 rule 6); absent, its music is the same every day. */
  readonly mood?: MoodTrait;
  /** The only scenes it may be present in; absent, any scene of Keri (d376). */
  readonly scenes?: readonly SceneId[];
  /** The kinds of place that draw it, each with how much more than one not named (d376). */
  readonly likes?: Likes;
  /** What draws it elsewhere at an hour, in a wind or once the student has played enough for it (ft_1_25.AC8, AC9); the later the stronger. */
  readonly habits?: readonly Habit[];
  /** Where it stands in a scene, by the scene's place id; absent the scene's last place (`characterPlace`). */
  readonly places?: Readonly<Record<SceneId, PlaceId>>;
}

const characterNameSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('named'), name: stringKeySchema }),
  z.strictObject({ kind: z.literal('generic'), name: stringKeySchema }),
  z.strictObject({ kind: z.literal('generated'), pool: z.literal('et-given-family') }),
]);

const minutes = z.number().min(0);

/** The string key of a taught piece's story, one line (d263); a whole song's id has a colon, which no key holds. */
export function aboutKey(piece: PieceId): string {
  return `piece.${piece.replace(':', '-')}.about`;
}

export const characterDefSchema: z.ZodType<CharacterDef> = z.strictObject({
  schemaVersion: z.literal(1),
  id: idSchema,
  kind: z.enum(['spirit', 'visitor', 'ghost', 'teacher']),
  name: characterNameSchema,
  styles: z.array(styleTagSchema),
  musicTie: stringKeySchema,
  actor: idSchema,
  conversation: idSchema,
  /** JSON keys are text: '1' to '3' read as the levels 1 to 3. */
  phrases: z.partialRecord(z.enum(['1', '2', '3']), z.array(pieceIdSchema)),
  prizes: z.exactOptional(z.array(idSchema).min(1)),
  lessons: z.exactOptional(z.array(stringKeySchema).min(1)),
  meet: z.strictObject({ practiceMinutes: minutes, evening: z.exactOptional(idSchema) }),
  ailments: z.exactOptional(ailmentsSchema),
  voice: z.exactOptional(idSchema),
  move: z.exactOptional(z.enum(MOVES)),
  mood: z.exactOptional(moodSchema),
  scenes: z.exactOptional(z.array(idSchema)),
  likes: z.exactOptional(likesSchema),
  habits: z.exactOptional(z.array(habitSchema).min(1)),
  places: z.exactOptional(z.record(idSchema, idSchema)),
});

/** The prize a won exchange at `level` gives (ft_1_21.AC18): that rung of the character's ladder, none past its top or without one. */
export function prizeFor(def: Pick<CharacterDef, 'prizes'>, level: number): ItemId | undefined {
  return Number.isInteger(level) && level >= 1 ? def.prizes?.[level - 1] : undefined;
}

/**
 * Which character teaches each phrase piece (the piece book's character group): every piece any
 * character lists under `phrases`, at any level, by its id; the first character listed wins a piece two share. A whole song
 * is no piece of theirs: played from the songs list it is not learned first (its pieces come first, ft_1_36 rule 15).
 */
export function phrasePieceCharacters(characters: Iterable<Pick<CharacterDef, 'id' | 'phrases'>>): ReadonlyMap<PieceId, CharacterId> {
  const owners = new Map<PieceId, CharacterId>();
  for (const character of characters) {
    for (const pieces of Object.values(character.phrases)) for (const piece of pieces ?? []) if (songIdOfChart(piece) === null && !owners.has(piece)) owners.set(piece, character.id);
  }
  return owners;
}

/**
 * The world flag set when the student asks a character who it is (ft_1_22.AC10): until then the
 * character is shown as "???"; meeting it and talking is not enough. A conversation sets it with `setFlag`.
 */
export function knownFlag(id: CharacterId): string {
  return `known-${id}`;
}

/** Whether the student has asked `id` who it is (`knownFlag` among the world's flags). */
export function characterKnown(flags: readonly string[], id: CharacterId): boolean {
  return flags.includes(knownFlag(id));
}
