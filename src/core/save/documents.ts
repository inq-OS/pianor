/**
 * The five save documents of a player (core_11; d136; contract A.2): `profile`, `practiceLog`, `world`, `curriculum` and
 * `knowledge` (core_14, d325), each with its own `schemaVersion` (starting at 1), its own frozen migration steps and golden fixtures
 * (`tests/fixtures/saves/documents/`). The repository (`src/core/progression/repository.ts`) reads and writes them, one
 * key each, through `KeyValueStore`. Pure: no storage here.
 */
import { z } from 'zod';
import { storedDaySchema } from '../contracts';
import type { Curriculum } from '../curriculum/curriculum';
import type { WorldState } from '../island/worldState';
import { formatIssues } from '../issues';
import { SANCTUARY_AFTER } from '../lighting/keyLightPolicy';
import { evidenceSchema } from '../knowledge/evidence';
import { emptyKnowledge, knowledgeSchema, type Knowledge } from '../knowledge/knowledge';
import { learnProgressSchema } from '../learn/progress';
import { assignmentSchema, curriculumPlanSchema } from '../plans/assignment';
import { helperRecordSchema } from '../plans/helper';
import { profileAfterRecord17, validateProfile } from '../progression/migrate';
import { barPlaySchema, coldBarSchema, playSummarySchema, practiceLogSchema, type PracticeLog } from '../progression/practiceLog';
import { PROFILE_SCHEMA_VERSION, exchangeRecordSchema, savedAttemptSchema, tugRecordSchema, type ProfileData } from '../progression/profile';
import { trainerItemSeenSchema } from '../progression/trainerReward';
import { recallCardSchema, recallReviewSchema } from '../recall/cards';
import { baselineSchema, sightRecordSchema } from '../sight/log';
import { drillCardSchema, practiceItemKeySchema, practiceItemSchema } from '../trainer/noteBook';
import { trainerSessionSchema } from '../trainer/session';
import { upgradeToCurrent } from '../upgrade';
import { emptyStudio, studioSchema, type Studio } from '../studio/studio';
import type { DroppedEntry, InstallDocumentName, SaveDocument, SaveDocumentName } from './document';

export type { DroppedEntry, SaveDocument, SaveDocumentName } from './document';

/** Every document, in the order they are written and exported. */
export const SAVE_DOCUMENT_NAMES: readonly SaveDocumentName[] = ['profile', 'practiceLog', 'world', 'curriculum', 'knowledge'];

/** A stored document that cannot be read: not JSON, not valid, or from a newer game. Old data never throws. */
export class SaveDocumentError extends Error {}

type Raw = Record<string, unknown> & { schemaVersion: number };
type Migration = SaveDocument<unknown>['migrations'][number];

/**
 * The document's lists and tables whose entries stand alone, by their path (`sight.passages`), each with its entry's schema: an
 * entry that cannot be read costs only itself. `numbered`: the entries are numbered 1, 2, 3 ... (`n`) and keep being so; `key`:
 * the schema of a table's keys.
 */
type EntryRule = { readonly schema: z.ZodType; readonly numbered?: true; readonly key?: z.ZodType };
type EntryLists = Readonly<Record<string, z.ZodType | EntryRule>>;

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** `value` with what stands at `path` changed by `change`; `value` itself when nothing stands there. */
function changedAt(value: Record<string, unknown>, path: readonly string[], change: (at: unknown) => unknown): Record<string, unknown> {
  const [head, ...rest] = path as [string, ...string[]];
  const at = value[head];
  if (at === undefined) return value;
  if (rest.length === 0) return { ...value, [head]: change(at) };
  return isRecord(at) ? { ...value, [head]: changedAt(at, rest, change) } : value;
}

/** Whether `entry` can be read; if not it is named in `dropped`. An entry in `known` was found readable before. */
function reads(where: string, entry: unknown, schema: z.ZodType, dropped: DroppedEntry[], known?: WeakSet<object>): boolean {
  const isObject = typeof entry === 'object' && entry !== null;
  if (isObject && known?.has(entry)) return true;
  // as it reads back from its text: an absent field and an undefined one are the same there
  const result = schema.safeParse(known ? JSON.parse(JSON.stringify(entry) ?? 'null') : entry);
  if (!result.success) dropped.push({ where, why: formatIssues(result.error).join('; '), entry });
  else if (isObject) known?.add(entry);
  return result.success;
}

/** `value` with only the readable entries in its lists and tables. */
function mended(value: Record<string, unknown>, lists: EntryLists, dropped: DroppedEntry[], known?: WeakSet<object>): Record<string, unknown> {
  let out = value;
  for (const [name, rule] of Object.entries(lists)) {
    const { schema, numbered, key: keys }: EntryRule = 'schema' in rule ? rule : { schema: rule };
    out = changedAt(out, name.split('.'), (at) => {
      if (Array.isArray(at)) {
        const kept = at.filter((entry, i) => reads(`${name}.${i}`, entry, schema, dropped, known));
        return numbered ? kept.map((entry: { n: number }, i) => (entry.n === i + 1 ? entry : { ...entry, n: i + 1 })) : kept;
      }
      if (!isRecord(at)) return at;
      const goodKey = (key: string, entry: unknown) => {
        const result = keys?.safeParse(key);
        if (result?.success === false) dropped.push({ where: `${name}.${key}`, why: formatIssues(result.error).join('; '), entry });
        return result?.success !== false;
      };
      return Object.fromEntries(Object.entries(at).filter(([key, entry]) => goodKey(key, entry) && reads(`${name}.${key}`, entry, schema, dropped, known)));
    });
  }
  return out;
}

/** `value` with its lists and tables emptied. */
function withoutEntries(value: Record<string, unknown>, lists: EntryLists): Record<string, unknown> {
  return Object.keys(lists).reduce((v, name) => changedAt(v, name.split('.'), (at) => (Array.isArray(at) ? [] : isRecord(at) ? {} : at)), value);
}

/** Builds a document from its version, its steps, a validator of the current shape and its lists and tables of entries that stand alone. */
function document<T>(
  name: SaveDocumentName | InstallDocumentName,
  schemaVersion: number,
  migrations: readonly Migration[],
  empty: () => T,
  validate: (current: Record<string, unknown>) => T,
  lists: EntryLists = {},
): SaveDocument<T> {
  const self: SaveDocument<T> = {
    name,
    schemaVersion,
    migrations,
    empty,
    parse(text, dropped) {
      if (text === null) return empty();
      let raw: unknown;
      try {
        raw = JSON.parse(text);
      } catch (e) {
        throw new SaveDocumentError(`${name}: not valid JSON: ${e instanceof Error ? e.message : String(e)}`);
      }
      const upgraded = upgradeToCurrent(raw, (from) => {
        const step = migrations.find((m) => m.from === from);
        return step && ((doc) => step.migrate(doc) as Raw);
      }, schemaVersion, {
        noVersion: `${name}: no schemaVersion`,
        newer: (version, understood) => `${name}: version ${version} is newer than this game understands (${understood})`,
        noStep: (version) => `${name}: no migration from version ${version}`,
      }, (message) => new SaveDocumentError(message));
      const value: Record<string, unknown> = { ...upgraded };
      delete value.schemaVersion;
      return validate(dropped ? mended(value, lists, dropped) : value);
    },
    serialize: (value) => JSON.stringify({ schemaVersion, ...value }),
    checkedText(value, known, dropped) {
      const kept = mended(value as Record<string, unknown>, lists, dropped, known);
      self.parse(self.serialize(withoutEntries(kept, lists) as T)); // everything but the entries, which are checked above
      return self.serialize(kept as T);
    },
  };
  return self;
}

function check<S extends z.ZodType>(name: SaveDocumentName | InstallDocumentName, schema: S, value: unknown): z.infer<S> {
  const result = schema.safeParse(value);
  if (!result.success) throw new SaveDocumentError(`${name}: ${formatIssues(result.error).join('; ')}`);
  return result.data;
}

/** A document's stored text read without throwing: the value, or why it cannot be read. With `dropped`, unreadable entries are left out (`SaveDocument.parse`). */
export function readDocument<T>(doc: SaveDocument<T>, text: string | null, dropped?: DroppedEntry[]): { ok: true; value: T } | { ok: false; errors: string[] } {
  try {
    return { ok: true, value: doc.parse(text, dropped) };
  } catch (e) {
    return { ok: false, errors: [e instanceof Error ? e.message : String(e)] };
  }
}

/** The profile document's value: the profile without its old record version and without the practice log. */
export type ProfileCore = Omit<ProfileData, 'schemaVersion' | 'practice'>;

/**
 * The profile record version a version-1 profile document holds. Frozen (d064): a change to the profile after the split
 * is a step of this document (its version 2, d136), never a new profile record version (core_11.AC5).
 */
export const PROFILE_DOCUMENT_V1_HOLDS = 17;

/**
 * Version 2 of the profile document (d290): the tug records in place of the old battle records, the old campaign and its
 * battle setting gone (`profileAfterRecord17`, frozen). The input is not changed.
 */
const profileV1ToV2: Migration = { from: 1, migrate: (doc) => ({ ...profileAfterRecord17(doc as Record<string, unknown>), schemaVersion: 2 }) };

/** The profile document: everything the profile held, less the practice log (d136). */
export function profileDocument(): SaveDocument<ProfileCore> {
  return document<ProfileCore>('profile', 2, [profileV1ToV2], () => {
    throw new SaveDocumentError('profile: a player has no empty profile; create one with the repository');
  }, (value) => {
    const parsed = validateProfile({ ...value, schemaVersion: PROFILE_SCHEMA_VERSION, practice: { bars: [] } });
    if (!parsed.ok) throw new SaveDocumentError(`profile: ${parsed.errors.join('; ')}`);
    return splitProfile(parsed.profile).core;
  }, {
    attempts: { schema: savedAttemptSchema, numbered: true }, tugs: { schema: tugRecordSchema, numbered: true },
    exchanges: exchangeRecordSchema, trainerSessions: trainerSessionSchema, trainerItems: trainerItemSeenSchema,
    learning: learnProgressSchema, 'sight.passages': sightRecordSchema, 'sight.baselines': baselineSchema,
  });
}

/** The practice log document (core_10, d092). */
export const practiceLogDocument: SaveDocument<PracticeLog> = document<PracticeLog>(
  'practiceLog', 1, [], () => ({ bars: [] }), (value) => check('practiceLog', practiceLogSchema, value),
  { bars: barPlaySchema, coldBars: coldBarSchema, wholePlays: playSummarySchema },
);

const day = storedDaySchema;

/** What is known of one character met. */
const metSchema = z.object({
  firstDay: day,
  lastDay: day,
  generatedName: z.string().min(1).exactOptional(),
  taught: z.array(z.string().min(1)),
  taughtOn: z.record(z.string().min(1), day).exactOptional(),
  tugs: z.object({ won: z.int().min(0), lost: z.int().min(0), bestLevel: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]) }),
  lastLostTug: z.object({ piece: z.string().min(1), at: z.string().min(1) }).exactOptional(),
});
const visitSchema = z.object({ day, piece: z.string().min(1), result: z.enum(['passed', 'notYet']) });
const giftSchema = z.object({ day, wanderer: z.string().min(1), item: z.string().min(1) });

const worldStateSchema = z.object({
  flags: z.array(z.string().min(1)),
  items: z.array(z.string().min(1)),
  met: z.record(z.string().min(1), metSchema),
  teacherVisits: z.array(visitSchema),
  // ft_1_37: added without a version step (d069.3)
  wandererGifts: z.array(giftSchema).exactOptional(),
  // ft_1_22.AC12: added without a version step (d069.3)
  pairs: z.record(z.string().min(1), z.object({ heardOn: day, mineOn: day.exactOptional() })).exactOptional(),
});

/** The world document: `WorldState` (ft_1_25; contract A.8). */
export const worldDocument: SaveDocument<WorldState> = document<WorldState>(
  'world', 1, [], () => ({ flags: [], items: [], met: {}, teacherVisits: [] }), (value) => check('world', worldStateSchema, value),
  { met: metSchema, teacherVisits: visitSchema, wandererGifts: giftSchema },
);

/** A time of day, `HH:MM` (24 h). */
const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'a time of day is HH:MM');

/** One character's or wanderer's cast setting (ft_1_37): the teacher's per player, the admin's for the device (ft_1_50). */
export const castSettingSchema = z.object({
  on: z.boolean().exactOptional(),
  weekdays: z.array(z.int().min(0).max(6)).exactOptional(),
  chance: z.number().min(0).max(1).exactOptional(),
  piece: z.string().min(1).exactOptional(),
  neediness: z.int().min(1).max(5).exactOptional(),
  // ft_1_50.AC8, AC9: added without a version step (d069.3); absent, the whole of each of its days, no variance
  hours: z.partialRecord(z.enum(['0', '1', '2', '3', '4', '5', '6']), z.array(z.tuple([z.int().min(0).max(23), z.int().min(1).max(24)]).refine(([from, to]) => from < to))).exactOptional(),
  jitter: z.int().min(0).max(180).exactOptional(),
});

const curriculumPieceSchema = z.object({
  piece: z.string().min(1),
  deadline: day,
  priority: z.int().min(1).max(10),
  overrides: z.object({
    base: z.number().min(0).max(100).exactOptional(),
    lastPlays: z.int().min(1).exactOptional(),
    retain: z.object({ atLeast: z.number(), belowAtMost: z.number(), byAtMost: z.number() }).exactOptional(),
  }).exactOptional(),
});

const calendarEntrySchema = z.object({
  day,
  kind: z.enum(['deadline', 'lesson', 'test', 'note']),
  text: z.string().exactOptional(),
  piece: z.string().min(1).exactOptional(),
  time: clock.exactOptional(),
});

const curriculumSchema = z.object({
  base: z.number().min(0).max(100),
  pieces: z.array(curriculumPieceSchema),
  calendar: z.array(calendarEntrySchema),
  // ft_1_26.AC9: added without a version step (d069.3); absent, the defaults (Sunday and Wednesday, from the day's start)
  testWeekdays: z.array(z.int().min(0).max(6)).exactOptional(),
  testTime: clock.exactOptional(),
  // ft_1_37: added without a version step (d069.3); absent, every character as before
  cast: z.object({
    characters: z.record(z.string().min(1), castSettingSchema).exactOptional(),
    sent: z.array(z.object({ wanderer: z.string().min(1), day, piece: z.string().min(1).exactOptional() })).exactOptional(),
  }).exactOptional(),
  // ft_Y_06 rule 6: added without a version step (d069.3); absent, no key light is offered in a teaching run
  keyLights: z.object({
    allow: z.boolean().exactOptional(),
    characters: z.array(z.string().min(1)).exactOptional(),
    maxLevel: z.int().min(1).exactOptional(),
    pieces: z.record(z.string().min(1), z.enum(['allow', 'deny'])).exactOptional(),
    sanctuary: z.object({ after: z.int().min(SANCTUARY_AFTER.min).max(SANCTUARY_AFTER.max), unit: z.enum(['bar', 'piece']) }).exactOptional(),
  }).exactOptional(),
  // ft_1_61: added without a version step (d069.3); absent, not a young player
  young: z.object({
    lightAfterS: z.int().min(1).max(15),
    // ft_1_61 slice 2b: each absent reads as on
    grows: z.literal(false).exactOptional(), ring: z.literal(false).exactOptional(), prizes: z.literal(false).exactOptional(),
    // ft_1_61 slice 3: absent, the staff, the classroom colours, letters on, three colours to a tune of the row; holds off
    // (rule 11: notes first; `true` asks for holding, an older `false` still reads as off)
    stage: z.enum(['row', 'staff']).exactOptional(), colours: z.literal('blind').exactOptional(),
    letters: z.literal(false).exactOptional(), holds: z.boolean().exactOptional(), rowColours: z.int().min(2).max(7).exactOptional(),
    // ft_1_61 slice 4: absent, the staff's notes coloured and its lines and spaces tinted
    staffColours: z.literal(false).exactOptional(), tint: z.literal(false).exactOptional(),
    // ft_1_61 rule 11: absent, the shine and the shimmer on and the marks off
    shine: z.literal(false).exactOptional(), shimmer: z.literal(false).exactOptional(), marks: z.literal(true).exactOptional(),
    // ft_1_61: absent, Kiur hops on the colour row
    kiur: z.literal(false).exactOptional(),
  }).exactOptional(),
  // core_16 rule 8: added without a version step (d069.3); absent, the default plan of the pieces only and no assignments
  plans: z.array(curriculumPlanSchema).exactOptional(),
  assignments: z.array(assignmentSchema).exactOptional(),
  // ft_1_55: added without a version step (d069.3); absent, no helper
  helpers: z.record(z.string().min(1), helperRecordSchema).exactOptional(),
});

/** The curriculum document: `Curriculum` (core_12; contract A.12). Base 85 by d139. */
export const curriculumDocument: SaveDocument<Curriculum> = document<Curriculum>(
  'curriculum', 1, [], () => ({ base: 85, pieces: [], calendar: [] }), (value) => check('curriculum', curriculumSchema, value),
  { pieces: curriculumPieceSchema, calendar: calendarEntrySchema, plans: curriculumPlanSchema, assignments: assignmentSchema, helpers: helperRecordSchema },
);

/** The knowledge document: evidence per topic, the lesson medals, and (optional, d069.3) the ladder and the axes' best values (core_14 rule 6, d325). New at version 1 with nothing to move. */
export const knowledgeDocument: SaveDocument<Knowledge> = document<Knowledge>(
  'knowledge', 1, [], emptyKnowledge, (value) => check('knowledge', knowledgeSchema, value),
  { evidence: evidenceSchema, cards: recallCardSchema, reviews: recallReviewSchema, 'record.items': { schema: practiceItemSchema, key: practiceItemKeySchema }, 'record.drill': drillCardSchema },
);

/**
 * The studio document, one per install (core_17 slice 3, rule 9; d325): the teacher's own lessons and their variants. New at
 * version 1 with nothing to move. Stored under `STUDIO_KEY`, beside the players, never inside one.
 */
export const studioDocument: SaveDocument<Studio> = document<Studio>(
  'studio', 1, [], emptyStudio, (value) => check('studio', studioSchema, value),
);

/** Where the studio document is kept in the save store. */
export const STUDIO_KEY = 'pianor/v1/studio';

/** The profile as the game holds it, split into what the profile and practice-log documents store. */
export function splitProfile(profile: ProfileData): { core: ProfileCore; practiceLog: PracticeLog } {
  const { practice, ...rest } = profile;
  const core: Partial<ProfileData> = { ...rest };
  delete core.schemaVersion;
  return { core: core as ProfileCore, practiceLog: practice };
}

/** The two documents joined into the profile the game holds. */
export function joinProfile(core: ProfileCore, practiceLog: PracticeLog): ProfileData {
  return { ...core, schemaVersion: PROFILE_SCHEMA_VERSION, practice: practiceLog };
}
