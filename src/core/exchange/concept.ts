/**
 * The concept character's rules (ft_1_52 slice 1): a character that stands for one concept ladder (core_22) asks its
 * exchange at the student's level on it, mixing pairs made at that level (core_21) into the pairs of the student's book.
 * The made pairs come in through the phrase generator's `MadeSource` (core_21 rule 27); the change of the warm-up is
 * core_19's `Change`. Nothing here makes, scores or changes music. Pure.
 */
import { z } from 'zod';
import { branchesToClimb, readingBranches, readingPlace, type Ladder } from '../concepts';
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
 * A concept (ft_1_52 rule 9, `content/concepts/<id>.json`): the ladder it stands for (`READING` for all its branches), the change its warm-up plays, the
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

/** The ladder of a concept that stands for reading: every branch of the reading ladder, one a hand position (rule 11, core_22 rule 19). */
export const READING = 'reading';

/** A made question with the ladder it was made on, its `place` where that ladder is one of several, and whether it is above the student's level there. */
export interface ConceptMade {
  readonly kind: 'made';
  readonly made: MadeQuestion;
  readonly ladder: string;
  readonly place?: number;
  readonly next: boolean;
}

/** One question of a concept exchange: a pair of the student's book by its id, or a made pair. */
export type ConceptQuestion = { readonly kind: 'book'; readonly id: string } | ConceptMade;

/** The level the character asks at (rule 1): the student's level on its ladder, at least its first; the ladder's top at most. */
export const askedLevel = (level: number, top: number): number => (Number.isFinite(level) ? Math.max(1, Math.min(top, Math.floor(level))) : 1);

/** A ladder the made questions climb: the student's level on it (0: a branch not begun), its highest, and how many levels lie on the ground under it (a reading branch). */
export interface Climb {
  readonly ladder: string;
  readonly level: number;
  readonly top: number;
  readonly ground?: number;
}

/** The one ladder of a concept: a student who has not begun it starts at its first level. */
const ownClimb = (ladder: string, level: number, top: number): Climb => ({ ladder, level: askedLevel(level, top), top });

/** The ids of the ladders a concept stands for: its own, or every reading branch. */
export const laddersOf = (concept: Pick<ConceptDef, 'ladder'>, ladders: readonly Ladder[]): string[] =>
  concept.ladder === READING ? readingBranches(ladders).map((l) => l.id) : ladders.filter((l) => l.id === concept.ladder).map((l) => l.id);

/**
 * What a concept asks of a student at these levels (rules 1 and 11): the level it shows, the highest there is, and the ladders
 * its made questions climb in turn. A concept of reading climbs the branches that lag most, one a made question, and shows all
 * the reading levels the student holds; at the top of every branch it asks the last ones. Null for a ladder there is not.
 */
export function conceptClimbs(concept: Pick<ConceptDef, 'ladder' | 'madeQuestions'>, ladders: readonly Ladder[], levels: Readonly<Record<string, number>>): { readonly level: number; readonly top: number; readonly climbs: readonly Climb[] } | null {
  const levelOn = (l: Ladder) => Math.min(levels[l.id] ?? 0, l.levels.length);
  if (concept.ladder !== READING) {
    const ladder = ladders.find((l) => l.id === concept.ladder);
    if (!ladder) return null;
    const [level, top] = [levelOn(ladder), ladder.levels.length];
    return { level, top, climbs: [ownClimb(ladder.id, level, top)] };
  }
  const branches = readingBranches(ladders);
  if (branches.length === 0) return null;
  const count = Math.max(1, concept.madeQuestions);
  const open = branchesToClimb(branches, levels);
  const sum = (of: (l: Ladder) => number) => branches.reduce((n, l) => n + of(l), 0);
  return {
    level: sum(levelOn), top: sum((l) => l.levels.length),
    climbs: (open.length > 0 ? open.slice(0, count) : branches.slice(-count)).map((l) => ({ ladder: l.id, level: levelOn(l), top: l.levels.length, ground: readingPlace(branches, l.id, 0) })),
  };
}

/** A dot of a concept's plate (rule 8): a level reached, the next one, one after it; of reading, a hand position read to its top, one asked now, any other. */
export type DotState = 'reached' | 'next' | 'ahead';

/** A dot a level of a ladder of `top`. */
export const levelDots = (level: number, top: number): DotState[] =>
  Array.from({ length: top }, (_, i) => (i < level ? 'reached' : i === Math.max(0, Math.floor(level)) ? 'next' : 'ahead'));

/**
 * The dots of a concept's plate for a student at these levels: a dot a level, of reading a dot a hand position in teaching
 * order, ringed where `climbs`, those an exchange began with, are; without them the ones it would ask now.
 */
export function conceptDots(concept: Pick<ConceptDef, 'ladder' | 'madeQuestions'>, ladders: readonly Ladder[], levels: Readonly<Record<string, number>>, climbs?: readonly Climb[]): DotState[] {
  const asked = conceptClimbs(concept, ladders, levels);
  if (!asked) return [];
  if (concept.ladder !== READING) return levelDots(asked.level, asked.top);
  return readingBranches(ladders).map((l) => ((levels[l.id] ?? 0) >= l.levels.length ? 'reached' : (climbs ?? asked.climbs).some((c) => c.ladder === l.id) ? 'next' : 'ahead'));
}

/** What the made questions of an exchange are asked for: the concept, the student's level on its ladder, and the draw's seed. */
export interface MadeAsk {
  readonly concept: ConceptDef;
  /** The student's level on the concept's ladder (`ladderLevels`); of reading, all branches together. */
  readonly level: number;
  /** The ladder's highest level. */
  readonly top: number;
  /** The ladders its made questions climb in turn (`conceptClimbs`); without them, the concept's own. */
  readonly climbs?: readonly Climb[];
  readonly rules: ExchangeRules;
  readonly seed: string;
  /** The student's levels on the other ladders, for the made pairs' company (core_21). */
  readonly levels?: Readonly<Record<string, number>>;
  /** The voice the character's made pairs are drawn in (ft_1_70). */
  readonly voice?: DrawnVoice;
}

/**
 * The requests an exchange's made questions come from (rule 2), each with the climb it is for: the ladders in turn, at the
 * student's level first and the last `aheadQuestions` at the next while the ladder has one.
 */
function climbRequests(input: MadeAsk): { readonly climb: Climb; readonly request: MadeRequest }[] {
  const count = Math.min(input.concept.madeQuestions, maxTurns(input.rules));
  const climbs = input.climbs ?? [ownClimb(input.concept.ladder, input.level, input.top)];
  const asked = new Map<string, { climb: Climb; request: MadeRequest }>();
  for (let i = 0; i < count; i++) {
    const climb = climbs[i % climbs.length]!;
    const up = i >= count - input.concept.aheadQuestions && climb.level < climb.top;
    const level = up ? climb.level + 1 : Math.max(1, climb.level);
    const mark = up ? 'up' : 'at', key = `${climb.ladder}#${mark}`;
    asked.set(key, { climb, request: {
      ladder: climb.ladder, level, count: (asked.get(key)?.request.count ?? 0) + 1, seed: `${input.seed}#${mark}`, ...(input.levels ? { levels: input.levels } : {}), ...(input.voice ? { voice: input.voice } : {}),
    } });
  }
  return [...asked.values()];
}

/** The requests an exchange's made questions come from: known before it opens, so the pairs can be made ahead, off the main loop. */
export const madeRequests = (input: MadeAsk): MadeRequest[] => climbRequests(input).map(({ request }) => request);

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
  const made = climbRequests(input).flatMap(({ climb, request }) => input.made(request).filter((m) => m.held).slice(0, request.count).map((m): ConceptMade => ({
    kind: 'made', made: m, ladder: climb.ladder, ...(climb.ground === undefined ? {} : { place: climb.ground + m.level }), next: m.level > climb.level,
  })));
  // the made turns at seeded places after the first, the next level's last: the student starts on a pair of their own, and
  // the pairs with mistakes, which come first, keep their turns while there are others to give
  const pieceOf = new Map(input.askable.map((p) => [p.id, p.piece]));
  const other = book.findIndex((id) => pieceOf.get(id) !== input.weekPiece || !input.mistakes?.get(id));
  const slots = madeSlots(questions.length, made.length, Math.max(1, other === -1 ? book.length : other), seed);
  made.forEach((m, i) => {
    questions[slots[i]!] = m;
  });
  return questions;
}

/** The ladder and level each made question of an exchange was made at, and the voice it was drawn in, by its pair, for the exchange's record (core_22 rule 22). */
export const madeLevelsOf = (questions: readonly ConceptQuestion[]): Map<string, MadeAt> =>
  new Map(questions.flatMap((q) => (q.kind === 'made' ? [[q.made.id, { ladder: q.ladder, level: q.made.level, ...(q.place === undefined ? {} : { place: q.place }), ...(q.made.voice ? { voice: q.made.voice.id, voiceShare: q.made.voice.share } : {}) }]] : [])));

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
