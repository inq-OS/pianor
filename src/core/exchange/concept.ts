/**
 * The concept character's rules (ft_1_52 slice 1): a character that stands for one concept ladder (core_22) asks its
 * exchange at the student's level on it, mixing pairs made at that level (core_21) into the pairs of the student's book.
 * The made pairs come in through `MadeSource`, a seam the phrase generator's `poolFor` (with its band and board check)
 * drops into; the change of the warm-up is core_19's `Change`. Nothing here makes, scores or changes music. Pure.
 */
import { z } from 'zod';
import type { Chart } from '../chart';
import type { CharacterId, PieceId } from '../contracts';
import type { Pair } from '../phrases/index.ts';
import type { Change, PlayedKind } from '../variation/index.ts';
import { maxTurns, type ExchangeRecord, type ExchangeRules } from './answer';
import { pairsNeeded, pickQuestions, type Askable } from './picker';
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
} satisfies Record<PlayedKind, z.ZodType>;
const changeSchema = z.union(Object.values(CHANGE_SCHEMAS));

/**
 * A concept (ft_1_52 rule 9, `content/concepts/<id>.json`): the ladder it stands for, the change its warm-up plays, the
 * character that carries it and how many of an exchange's questions are made. It touches no judge, staff, exchange or scene.
 */
export const conceptSchema = z
  .object({
    schemaVersion: z.literal(CONCEPT_SCHEMA_VERSION),
    id: z.string().min(1),
    ladder: z.string().min(1),
    change: changeSchema,
    carrier: z.string().min(1),
    madeQuestions: z.number().int().min(0).max(9),
  })
  .strict();

export interface ConceptDef {
  readonly schemaVersion: typeof CONCEPT_SCHEMA_VERSION;
  readonly id: string;
  readonly ladder: string;
  readonly change: Change;
  readonly carrier: CharacterId;
  readonly madeQuestions: number;
}

export function parseConcept(data: unknown): ConceptDef {
  // the schema names only the engine's kinds (core_19 rule 3), so a parsed change is a `Change`
  return conceptSchema.parse(data) as ConceptDef;
}

/** The concept form's numbers (ft_1_52 rule 5). `AX-3 provisional:` three ladder levels a rung, five rungs over fifteen levels. */
export const CONCEPT_RULES = { levelsPerRung: 3 };

/** A pair made for the exchange: its pair and chart, the level it was made at, and whether it is held to that level. */
export interface MadeQuestion {
  readonly id: string;
  readonly pair: Pair;
  readonly chart: Chart;
  readonly level: number;
  /** Its load inside its level's band and the band's sample board passed (ft_1_52 rule 3, core_21 rule 25, d262). */
  readonly held: boolean;
}

/** What the exchange asks the phrase generator for: `count` pairs on one ladder at one level, the same for the same seed. */
export interface MadeRequest {
  readonly ladder: string;
  readonly level: number;
  readonly count: number;
  readonly seed: string;
  /** The student's levels on the other ladders; a ladder not given keeps the generator's company. */
  readonly levels?: Readonly<Record<string, number>>;
}

/** The seam the phrase generator drops into (core_21 `poolFor` with its band and board); fewer pairs when it makes fewer. */
export type MadeSource = (request: MadeRequest) => readonly MadeQuestion[];

/** One question of a concept exchange: a pair of the student's book by its id, or a made pair. */
export type ConceptQuestion = { readonly kind: 'book'; readonly id: string } | { readonly kind: 'made'; readonly made: MadeQuestion };

/** The level the character asks at (rule 1): the student's level on its ladder, at least its first; the ladder's top at most. */
export const askedLevel = (level: number, top: number): number => (Number.isFinite(level) ? Math.max(1, Math.min(top, Math.floor(level))) : 1);

/**
 * The questions of a concept exchange (rules 2 and 3, ft_1_52.AC1, AC2): the book's questions as the stage 1 exchange picks
 * them (the piece in hand first, d362's repeats), with `madeQuestions` of the turns given to made pairs at the student's level,
 * one of them at the next level while the ladder has one, in the later turns. A made pair not held to its level leaves its
 * turn to the book's pair. Null while the book cannot carry an exchange (the character waits, as a stage 1 visitor does).
 */
export function conceptQuestions(input: {
  readonly concept: ConceptDef;
  /** The student's level on the concept's ladder (`ladderLevels`). */
  readonly level: number;
  /** The ladder's highest level. */
  readonly top: number;
  readonly askable: readonly Askable[];
  readonly weekPiece?: PieceId;
  readonly rules: ExchangeRules;
  readonly seed: string;
  readonly made: MadeSource;
  /** The student's levels on the other ladders, for the made pairs' company (core_21). */
  readonly levels?: Readonly<Record<string, number>>;
}): ConceptQuestion[] | null {
  const { concept, rules, seed } = input;
  const book = pickQuestions({ askable: input.askable, ...(input.weekPiece !== undefined ? { weekPiece: input.weekPiece } : {}), rules, seed });
  if (!book) return null;
  const questions: ConceptQuestion[] = book.map((id) => ({ kind: 'book', id }));
  const count = Math.min(concept.madeQuestions, maxTurns(rules));
  if (count === 0) return questions;
  const level = askedLevel(input.level, input.top);
  const up = level < input.top ? 1 : 0;
  const company = input.levels ? { levels: input.levels } : {};
  const atLevel = count - up === 0 ? [] : input.made({ ladder: concept.ladder, level, count: count - up, seed: `${seed}#at`, ...company }).filter((m) => m.held);
  const next = up ? input.made({ ladder: concept.ladder, level: level + 1, count: 1, seed: `${seed}#up`, ...company }).filter((m) => m.held) : [];
  const made = [...atLevel.slice(0, count - up), ...next.slice(0, up)];
  // the made turns at seeded places after the first, the next level's last: the student starts on a pair of their own
  const slots = madeSlots(questions.length, made.length, seed);
  made.forEach((m, i) => {
    questions[slots[i]!] = { kind: 'made', made: m };
  });
  return questions;
}

/** `count` distinct turns for the made pairs, in rising order, never the first turn while there are others. */
function madeSlots(turns: number, count: number, seed: string): number[] {
  const open = Array.from({ length: turns }, (_, i) => i).slice(turns > count ? 1 : 0);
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
 * The concept character is available for Kiur's window (rule 6, ft_1_52.AC5): it stands in an open scene today and the
 * student's book carries an exchange.
 */
export function conceptAvailable(input: { readonly standing: boolean; readonly askable: readonly Askable[]; readonly rules: ExchangeRules }): boolean {
  return input.standing && new Set(input.askable.map((a) => a.id)).size >= pairsNeeded(input.rules);
}

/**
 * Which exchange the carrier runs (rule 7, ft_1_52.AC6): the concept form when it is switched on for this player, else the
 * stage 1 exchange. The teacher's word for the player wins over the default, which is on (the maintainer's word: on from its
 * build, without waiting for the home trial).
 */
export const conceptFormOn = (player: boolean | undefined, byDefault = true): boolean => player ?? byDefault;
