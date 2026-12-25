/**
 * `Conversation` (ft_1_22, ft_1_27; contract A.6): a talk as data, stepped by a pure interpreter. File:
 * `content/conversations/<id>.json`. The schema checks the shape only; references (an unreachable node, a missing key, a
 * branch that does not reach playing or leaving within 4 presses) are the linter's.
 */
import { ailmentPictureSchema, type AilmentPicture } from '../ailment/ailment';
import { BAND_MOMENTS, type BandMoment } from '../band/evening';
import { ASKINGS, type Asking } from '../band/persuade';
import { JOBS, type Job } from '../band/tune';
import { CARRY_MOMENTS, type CarryMoment } from '../island/carriedTunes';
import { HALF_HELD, type HalfHeld } from '../halves/held';
import { z } from 'zod';
import {
  idSchema, pieceIdSchema, stringKeySchema,
  type CharacterId, type ConversationId, type ItemId, type NodeId, type PieceId, type StringKey,
} from '../contracts';
import { RECALL_KINDS, type RecallKind } from './recall';

export type Speaker = 'character' | 'student' | 'kiur';

export interface Conversation {
  readonly schemaVersion: 1;
  readonly id: ConversationId;
  readonly start: NodeId;
  readonly nodes: Readonly<Record<NodeId, ConversationNode>>;
  /** What the character says to a student it meets again (ft_1_22.AC14): lines by what it remembers, or by the moment. */
  readonly recalls?: Readonly<Partial<Record<RecallKind, readonly StringKey[]>>>;
  /** What it says of another character or wanderer who stands elsewhere on the island now, by that one's id; `{place}` is where (ft_1_22.AC15). */
  readonly sees?: Readonly<Record<CharacterId, readonly StringKey[]>>;
}
export interface ConversationNode {
  readonly speaker: Speaker;
  readonly line: StringKey;
  /** The first time a talk comes to such a node, a line of `recalls` is said in place of `line`, if one fits. */
  readonly recall?: true;
  /** A node whose condition fails is skipped to `next`. */
  readonly when?: Condition;
  /** At most 3; the student's lines. */
  readonly choices?: readonly Choice[];
  /** Without choices; none ends the talk. */
  readonly next?: NodeId;
  /** Applied when the node is shown. */
  readonly effects?: readonly Effect[];
}
/** @public */
export interface Choice { readonly text: StringKey; readonly next: NodeId; readonly when?: Condition }

export type Condition =
  | { readonly flag: string } | { readonly notFlag: string }
  | { readonly hasItem: ItemId } | { readonly met: CharacterId }
  | { readonly taught: PieceId }
  /** The per-player knowledge switch (d132). */
  | { readonly knowledge: boolean }
  /** Whether the student has enough pairs to be asked an exchange (ft_1_21.AC24, `minPairs`). */
  | { readonly exchange: boolean }
  /** The character is unwell today and asks for help (ft_1_73). */
  | { readonly unwell: boolean }
  /** It asks for the same rounds for the pleasure of it, their steps all cleared (ft_1_73.AC11): it is not unwell then. */
  | { readonly pleasure: boolean }
  /** The student comes back from making the character well (ft_1_73). */
  | { readonly helped: boolean }
  /** What the character is unwell with today, or was just made well of, by its picture (ft_1_73). */
  | { readonly ails: AilmentPicture }
  /** Which half of a tune the student carries (ft_1_88): none, this character's own, or the other one's. */
  | { readonly half: HalfHeld }
  /** The character's whole song can be asked now: learned, every part of it on, and no teacher's pick in its place (ft_1_36.AC19). */
  | { readonly wholeSong: boolean }
  /** A tune the character taught has not been played for some days (ft_1_22.AC17). */
  | { readonly tuneMissed: boolean }
  /** The student comes back from playing it: every note right the first time, or not. */
  | { readonly tunePlayed: 'whole' | 'slips' }
  /** A tune sent from one character to another by the student (ft_1_95): this one has one to send, waits for the one on its way, or has just heard it, whole or not. */
  | { readonly carry: CarryMoment }
  /** Where the student stands with the character as a musician of their band (ft_1_83), see `BandMoment`. */
  | { readonly band: BandMoment }
  | { readonly all: readonly Condition[] } | { readonly any: readonly Condition[] };

export type Effect =
  | { readonly setFlag: string } | { readonly clearFlag: string }
  | { readonly give: ItemId } | { readonly take: ItemId }
  /** Starts a teaching exchange (A.10). */
  | { readonly teach: PieceId }
  /** Starts the exchange of question and answer (ft_1_21.AC26). */
  /** `song`: the character's whole song, to its end (ft_1_36.AC19). */
  | { readonly exchange: true | 'song' }
  /** Starts the last word, a song sung line by line in turns (ft_1_85); `calls`: it opens on a bird's call. */
  | { readonly lastWord: true | 'calls' }
  /** Starts the round both play from one page (ft_1_86); `sung`: one people sing, whenever one suits; `made`: one nobody has seen before, every time. */
  | { readonly boatRound: true | 'sung' | 'made' }
  /** Starts the tune that goes round the fire (ft_1_87). */
  | { readonly ember: true }
  /** Starts the half of a tune the character knows, or puts it to the half the student carries (ft_1_88). */
  | { readonly halves: true }
  /** Starts bars traded over the character's tune, four and four (ft_1_93). */
  | { readonly trade: true }
  /** Starts the rounds that help the character with its ailment (ft_1_73). */
  | { readonly help: true }
  /** The tune the character taught, played whole from the staff (ft_1_22.AC17). */
  | { readonly playTune: true }
  /** The student takes the tune to its friend, or plays it there (ft_1_95). */
  | { readonly carry: 'take' | 'play' }
  /** What wins the character for the student's band (ft_1_83): the rounds of its beat, of the chords under its dance, of new pages read at sight, of calls found by ear, of a second voice against its tune, of that tune played softly or from memory, of questions answered or of bars traded, learning its part of a job, going on with the part begun, practising the one learned, playing it to the character; then saying yes to its evening, trying the tune together before it, and the evening itself. */
  | { readonly band: Asking | Job | 'resume' | 'practice' | 'play' | 'agree' | 'rehearse' | 'evening' | 'room' }
  /** The teacher's check-up (ft_1_27). */
  | { readonly checkup: PieceId }
  /** Opens a knowledge topic. */
  | { readonly topic: string }
  | { readonly leave: true };

const flagSchema = z.string().min(1);

const conditionSchema: z.ZodType<Condition> = z.lazy(() =>
  z.union([
    z.strictObject({ flag: flagSchema }),
    z.strictObject({ notFlag: flagSchema }),
    z.strictObject({ hasItem: idSchema }),
    z.strictObject({ met: idSchema }),
    z.strictObject({ taught: pieceIdSchema }),
    z.strictObject({ knowledge: z.boolean() }),
    z.strictObject({ exchange: z.boolean() }),
    z.strictObject({ unwell: z.boolean() }),
    z.strictObject({ pleasure: z.boolean() }),
    z.strictObject({ helped: z.boolean() }),
    z.strictObject({ ails: ailmentPictureSchema }),
    z.strictObject({ half: z.enum(HALF_HELD) }),
    z.strictObject({ tuneMissed: z.boolean() }),
    z.strictObject({ wholeSong: z.boolean() }),
    z.strictObject({ tunePlayed: z.enum(['whole', 'slips']) }),
    z.strictObject({ carry: z.enum(CARRY_MOMENTS) }),
    z.strictObject({ band: z.enum(BAND_MOMENTS) }),
    z.strictObject({ all: z.array(conditionSchema).min(1) }),
    z.strictObject({ any: z.array(conditionSchema).min(1) }),
  ]),
);

const effectSchema = z.union([
  z.strictObject({ setFlag: flagSchema }),
  z.strictObject({ clearFlag: flagSchema }),
  z.strictObject({ give: idSchema }),
  z.strictObject({ take: idSchema }),
  z.strictObject({ teach: pieceIdSchema }),
  z.strictObject({ exchange: z.union([z.literal(true), z.literal('song')]) }),
  z.strictObject({ lastWord: z.union([z.literal(true), z.literal('calls')]) }),
  z.strictObject({ boatRound: z.union([z.literal(true), z.literal('sung'), z.literal('made')]) }),
  z.strictObject({ ember: z.literal(true) }),
  z.strictObject({ halves: z.literal(true) }),
  z.strictObject({ trade: z.literal(true) }),
  z.strictObject({ help: z.literal(true) }),
  z.strictObject({ playTune: z.literal(true) }),
  z.strictObject({ carry: z.enum(['take', 'play']) }),
  z.strictObject({ band: z.enum([...ASKINGS, ...JOBS, 'resume', 'practice', 'play', 'agree', 'rehearse', 'evening', 'room']) }),
  z.strictObject({ checkup: pieceIdSchema }),
  z.strictObject({ topic: z.string().min(1) }),
  z.strictObject({ leave: z.literal(true) }),
]);

const choiceSchema = z.strictObject({ text: stringKeySchema, next: idSchema, when: z.exactOptional(conditionSchema) });

const nodeSchema = z.strictObject({
  speaker: z.enum(['character', 'student', 'kiur']),
  line: stringKeySchema,
  recall: z.exactOptional(z.literal(true)),
  when: z.exactOptional(conditionSchema),
  choices: z.exactOptional(z.array(choiceSchema).min(1).max(3)),
  next: z.exactOptional(idSchema),
  effects: z.exactOptional(z.array(effectSchema)),
});

export const conversationSchema: z.ZodType<Conversation> = z.strictObject({
  schemaVersion: z.literal(1),
  id: idSchema,
  start: idSchema,
  nodes: z.record(idSchema, nodeSchema),
  recalls: z.exactOptional(z.partialRecord(z.enum(RECALL_KINDS), z.array(stringKeySchema).min(1))),
  sees: z.exactOptional(z.record(idSchema, z.array(stringKeySchema).min(1))),
});
