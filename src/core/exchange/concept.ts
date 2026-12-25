/**
 * The concept character's rules (ft_1_52 slice 1): a character that stands for one concept ladder (core_22) asks its
 * exchange at the student's level on it, mixing pairs made at that level (core_21) into the pairs of the student's book.
 * The made pairs come in through the phrase generator's `MadeSource` (core_21 rule 27); the change of the warm-up is
 * core_19's `Change`. Nothing here makes, scores or changes music. Pure.
 */
import { z } from 'zod';
import type { CharacterId, PieceId } from '../contracts';
import type { DrawnVoice, MadeQuestion, MadeRequest, MadeSource } from '../templates/index.ts';
import type { Change, PlayedKind } from '../variation/index.ts';
import { maxTurns, type ExchangeRecord, type ExchangeRules, type MadeAt } from './answer';
import { pickQuestions, type Askable, type Mistakes } from './picker';
import { Random } from '../random';

export const CONCEPT_SCHEMA_VERSION = 1;

const hand = z.enum(['RH', 'LH']).optional();
/**
 * A change as a concept file writes it: the engine's kinds that make a phrase to play (core_19 rule 3), each with the arguments
 * it takes. Written here and not read from the engine, whose door loads the whole phrase generator; a kind missing here fails
 * the typecheck and a test holds the arguments to the engine's own.
 */
const CHANGE_SCHEMAS = {
  octave: z.object({ kind: z.literal('octave'), arg: z.union([z.literal(1), z.literal(-1)]), hand }).strict(),
  widen: z.object({ kind: z.literal('widen'), arg: z.number().int().min(3).max(8), hand }).strict(),
  key: z.object({ kind: z.literal('key'), arg: z.number().int().min(-7).max(7) }).strict(),
  shift: z.object({ kind: z.literal('shift'), arg: z.number().int().min(-6).max(6).refine((n) => n !== 0) }).strict(),
  dotted: z.object({ kind: z.literal('dotted'), arg: z.union([z.literal(2), z.literal(4), z.literal(8)]), hand }).strict(),
  held: z.object({ kind: z.literal('held'), arg: z.union([z.literal(1), z.literal(5)]) }).strict(),
  mode: z.object({ kind: z.literal('mode'), arg: z.union([z.literal(0), z.literal(3)]) }).strict(),
} satisfies Record<PlayedKind, z.ZodType>;
const changeSchema = z.union(Object.values(CHANGE_SCHEMAS));

/**
 * A concept (ft_1_52 rule 9, `content/concepts/<id>.json`): the ladder it stands for, the change its warm-up plays, the
 * character that carries it, how many of an exchange's questions are made and how many of those are the next level's. It touches no judge, staff, exchange or scene.
 */
export const conceptSchema = z
  .object({
    schemaVersion: z.literal(CONCEPT_SCHEMA_VERSION),
    id: z.string().min(1),
    ladder: z.string().min(1),
    change: changeSchema,
    carrier: z.string().min(1),
    madeQuestions: z.number().int().min(0).max(9),
    aheadQuestions: z.number().int().min(0).max(9),
  })
  .strict();

export interface ConceptDef {
  readonly schemaVersion: typeof CONCEPT_SCHEMA_VERSION;
  readonly id: string;
  readonly ladder: string;
  /** Never a slip, which is heard and not read (core_19 rule 3). */
  readonly change: Change & { readonly kind: PlayedKind };
  readonly carrier: CharacterId;
  readonly madeQuestions: number;
  /** How many of the made questions are asked at the next level up, while the ladder has one. */
  readonly aheadQuestions: number;
}

export function parseConcept(data: unknown): ConceptDef {
  // the schema names only the engine's kinds (core_19 rule 3), so a parsed change is a `Change`
  return conceptSchema.parse(data) as ConceptDef;
}

/** The concept form's numbers. */
export interface ConceptRules {
  /** The concept form runs (1) or the stage 1 exchange does (0), for a player the teacher set nothing for (ft_1_52 rule 7). */
  on: number;
  /** Ladder levels to a rung of the character's prize ladder (rule 5). */
  levelsPerRung: number;
  /** The first exchange of the day starts with a warm-up (1) or with its first question (0) (rule 4). */
  warmUp: number;
}

/**
 * The numbers in force: tunables on the System config page (ft_1_63, the exchange group), read at call time. On from its build
 * (the maintainer's word). `AX-3 provisional:` three ladder levels a rung, five rungs over fifteen levels; a warm-up once a day.
 */
export const CONCEPT_RULES: ConceptRules = { on: 1, levelsPerRung: 3, warmUp: 1 };

/** One question of a concept exchange: a pair of the student's book by its id, or a made pair. */
export type ConceptQuestion = { readonly kind: 'book'; readonly id: string } | { readonly kind: 'made'; readonly made: MadeQuestion };

/** The level the character asks at (rule 1): the student's level on its ladder, at least its first; the ladder's top at most. */
export const askedLevel = (level: number, top: number): number => (Number.isFinite(level) ? Math.max(1, Math.min(top, Math.floor(level))) : 1);

/** What the made questions of an exchange are asked for: the concept, the student's level on its ladder, and the draw's seed. */
export interface MadeAsk {
  readonly concept: ConceptDef;
  /** The student's level on the concept's ladder (`ladderLevels`). */
  readonly level: number;
  /** The ladder's highest level. */
  readonly top: number;
  readonly rules: ExchangeRules;
  readonly seed: string;
  /** The student's levels on the other ladders, for the made pairs' company (core_21). */
  readonly levels?: Readonly<Record<string, number>>;
  /** The voice the character's made pairs are drawn in (ft_1_70). */
  readonly voice?: DrawnVoice;
}

/**
 * The requests an exchange's made questions come from (rule 2): the turns at the student's level, and `aheadQuestions` at the
 * next while the ladder has one. Known before the exchange opens, so the pairs can be made ahead, off the main loop.
 */
export function madeRequests(input: MadeAsk): MadeRequest[] {
  const count = Math.min(input.concept.madeQuestions, maxTurns(input.rules));
  const level = askedLevel(input.level, input.top);
  const up = level < input.top ? Math.min(count, input.concept.aheadQuestions) : 0;
  const request = (at: number, of: number, mark: string): MadeRequest => ({
    ladder: input.concept.ladder, level: at, count: of, seed: `${input.seed}#${mark}`, ...(input.levels ? { levels: input.levels } : {}), ...(input.voice ? { voice: input.voice } : {}),
  });
  return [...(count > up ? [request(level, count - up, 'at')] : []), ...(up ? [request(level + 1, up, 'up')] : [])];
}

/**
 * The questions of a concept exchange (rules 2 and 3, ft_1_52.AC1, AC2): the book's questions as the stage 1 exchange picks
 * them (the piece in hand first, d362's repeats), with `madeQuestions` of the turns given to made pairs at the student's level,
 * `aheadQuestions` of them at the next level while the ladder has one, in the later turns. A made pair not held to its level leaves its
 * turn to the book's pair. Null while the book cannot carry an exchange (the character waits, as a stage 1 visitor does).
 */
export function conceptQuestions(input: MadeAsk & {
  readonly askable: readonly Askable[];
  readonly weekPiece?: PieceId;
  /** The wrong notes at the spots of each pair's answer: those of the piece in hand are asked first (rule 10). */
  readonly mistakes?: Mistakes;
  readonly made: MadeSource;
}): ConceptQuestion[] | null {
  const { rules, seed } = input;
  const book = pickQuestions({ askable: input.askable, ...(input.weekPiece !== undefined ? { weekPiece: input.weekPiece } : {}), ...(input.mistakes ? { mistakes: input.mistakes } : {}), rules, seed });
  if (!book) return null;
  const questions: ConceptQuestion[] = book.map((id) => ({ kind: 'book', id }));
  const made = madeRequests(input).flatMap((request) => input.made(request).filter((m) => m.held).slice(0, request.count));
  // the made turns at seeded places after the first, the next level's last: the student starts on a pair of their own, and
  // the pairs with mistakes, which come first, keep their turns while there are others to give
  const pieceOf = new Map(input.askable.map((p) => [p.id, p.piece]));
  const other = book.findIndex((id) => pieceOf.get(id) !== input.weekPiece || !input.mistakes?.get(id));
  const slots = madeSlots(questions.length, made.length, Math.max(1, other === -1 ? book.length : other), seed);
  made.forEach((m, i) => {
    questions[slots[i]!] = { kind: 'made', made: m };
  });
  return questions;
}

/** The ladder and level each made question of an exchange was made at, and the voice it was drawn in, by its pair, for the exchange's record (core_22 rule 22). */
export const madeLevelsOf = (concept: Pick<ConceptDef, 'ladder'>, questions: readonly ConceptQuestion[]): Map<string, MadeAt> =>
  new Map(questions.flatMap((q) => (q.kind === 'made' ? [[q.made.id, { ladder: concept.ladder, level: q.made.level, ...(q.made.voice ? { voice: q.made.voice.id, voiceShare: q.made.voice.share } : {}) }]] : [])));

/** `count` distinct turns for the made pairs, in rising order, never one of the first `kept` while there are others. */
function madeSlots(turns: number, count: number, kept: number, seed: string): number[] {
  const open = Array.from({ length: turns }, (_, i) => i).slice(Math.max(0, Math.min(kept, turns - count)));
  const random = new Random(`concept-slots#${seed}`);
  const picked: number[] = [];
  while (picked.length < count && open.length > 0) picked.push(open.splice(random.int(0, open.length - 1), 1)[0]!);
  return picked.sort((a, b) => a - b);
}

/** The rung of the character's prize ladder a won exchange at `level` gives (rule 5, ft_1_52.AC4): 1 for the first levels. */
export const conceptRung = (level: number, rungs: number, levelsPerRung = CONCEPT_RULES.levelsPerRung): number =>
  Math.max(1, Math.min(rungs, Math.ceil(Math.max(1, level) / levelsPerRung)));

/** The prize of a finished concept exchange: none unless won; the rung for its level, glowing when no token went to the visitor. */
export function conceptPrize(record: Pick<ExchangeRecord, 'outcome' | 'turns'>, level: number, rungs: number): { readonly rung: number; readonly glow: boolean } | null {
  if (record.outcome !== 'won' || rungs < 1) return null;
  return { rung: conceptRung(level, rungs), glow: record.turns.length > 0 && record.turns.every((t) => t.token === 'student') };
}

/**
 * Which exchange the carrier runs (rule 7, ft_1_52.AC6): the concept form when it is switched on for this player, else the
 * stage 1 exchange. The teacher's word for the player wins over the default (`CONCEPT_RULES.on`).
 */
export const conceptFormOn = (player: boolean | undefined, byDefault = CONCEPT_RULES.on >= 1): boolean => player ?? byDefault;
