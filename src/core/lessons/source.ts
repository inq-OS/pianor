/**
 * A lesson's source in format 2 (core_17 slice 1, rule 2 and rule 10): ordered steps, each a list of blocks (`say`, `note`,
 * `staff`, `keys`, `fingers`, `sound`, `task`), every block with an optional condition (audience, levels, groups, players) and the flags
 * `short` (in the short form) and `teacherOnly`. The shipped lessons are kept in it; format 1 migrates to it
 * (`migrateLesson`), and a source reads back as the runner's six steps (`lessonFromSource`), so a lesson plays step for step
 * as before. Variants, resolution by the conditions and the short form come with slice 2. Pure: no DOM, no engine.
 */
import { z } from 'zod';
import type { Lesson, LessonItems } from './lesson';
import { encompassesSchema, itemsSchema, keyboardSchema, keySchema, lessonSchema, lettersSchema, markSchema, PITFALL_REASONS, staffWriting, type StaffWriting } from './parts';
import type { StaffSign } from './phrase';
import { KEY_KINDS } from './keyQuestions';

/** Rule 7: the six steps of ft_1_39 and the three core_17 adds. */
export const STEP_KINDS = ['show', 'copy', 'pitfall', 'try', 'playAlong', 'check', 'recap', 'listen', 'explain'] as const;
export type StepKind = (typeof STEP_KINDS)[number];

/** `AX-3 provisional:` the audiences a block may be for (the age bands of ft_1_23 by name). */
export const AUDIENCES = ['child', 'teen', 'adult'] as const;

/** Whom a block is for; absent, everyone. */
const whenSchema = z.object({
  audience: z.array(z.enum(AUDIENCES)).min(1).optional(),
  levels: z.tuple([z.number().int().min(1), z.number().int().min(1)]).optional(),
  groups: z.array(z.string().min(1)).min(1).optional(),
  players: z.array(z.string().min(1)).min(1).optional(),
}).strict();

const flags = { short: z.boolean().optional(), teacherOnly: z.boolean().optional(), when: whenSchema.optional() };
export type BlockWhen = z.infer<typeof whenSchema>;
const notes = z.array(keySchema).min(1);

/** How a step's finger marks treat the marks of the steps before (ft_1_44 rule 6): kept bright, gone, or dimmed by age. */
export const MARKS_MODES = ['add', 'replace', 'fade'] as const;

/**
 * A finger mark on a key (ft_1_44 rule 1): the key, the finger 1 (thumb) to 5, the hand (the right when left out) and the slot
 * along the key, 0 at the front edge (the first free one when left out; a black key has three, `fingerView` keeps it on the key).
 */
export const fingerMarkSchema = z.object({
  midi: keySchema,
  finger: z.number().int().min(1).max(5),
  hand: z.enum(['R', 'L']).exactOptional(),
  slot: z.number().int().min(0).max(4).exactOptional(),
}).strict();
export type FingerMarkBlock = z.infer<typeof fingerMarkSchema>;

/**
 * A question of the teacher's own, answered on the keys (core_17 rule 11): its notes, together or one after another as `chords`
 * says (the size of each strike), where they stand or in any octave. The student does not see them.
 */
const askSchema = z.object({ notes, chords: z.array(z.number().int().min(1)).min(1).exactOptional(), anyOctave: z.boolean().exactOptional() }).strict()
  .refine((ask) => ask.chords === undefined || ask.chords.reduce((sum, n) => sum + n, 0) === ask.notes.length, 'the strikes do not add up to the notes');
export type AskedKeys = z.infer<typeof askSchema>;

/** What the three answers of a pick are: words, notes on a small staff, or keys lit on a small keyboard. */
export const PICK_KINDS = ['words', 'staff', 'keys'] as const;
export type PickKind = (typeof PICK_KINDS)[number];

/** One answer to pick: its words, or its notes, together or one after another as `chords` says. */
const optionSchema = z.object({ text: z.string().min(1).exactOptional(), notes: notes.exactOptional(), chords: z.array(z.number().int().min(1)).min(1).exactOptional() }).strict()
  .refine((option) => option.chords === undefined || option.chords.reduce((sum, n) => sum + n, 0) === option.notes?.length, 'the strikes do not add up to the notes');
export type PickOption = z.infer<typeof optionSchema>;

/** A question answered by picking the right one of three (core_17 rule 11); the student sees them in another order each time. */
const pickSchema = z.object({ of: z.enum(PICK_KINDS), options: z.array(optionSchema).length(3), right: z.number().int().min(0).max(2) }).strict()
  .refine((pick) => pick.options.every((option) => (pick.of === 'words' ? option.text !== undefined && option.notes === undefined : option.notes !== undefined && option.text === undefined)), 'an answer that is not of its kind');
export type Pick3 = z.infer<typeof pickSchema>;

/** The pen's inks. */
export const PEN_INKS = ['red', 'blue', 'green'] as const;
export type PenInk = (typeof PEN_INKS)[number];
/** What a kept stroke is held to: the staff, the keyboard, or the picture where a step has neither (`src/core/layout/keptDrawing.ts`); `at`, the strike it stands by. */
export const STROKE_HOLDS = ['staff', 'keys', 'page'] as const;
export const keptStrokeSchema = z.object({ ink: z.enum(PEN_INKS), on: z.enum(STROKE_HOLDS), at: z.number().int().min(0).exactOptional(), points: z.array(z.tuple([z.number(), z.number()])).min(1) }).strict();
export type KeptStroke = z.infer<typeof keptStrokeSchema>;

/** Where a step leads (core_17 rule 11), by the ids of steps: after a right answer (left out: the step after it), and after a wrong one (left out: the same step until it is right). */
const waySchema = z.object({ right: z.string().min(1).exactOptional(), wrong: z.string().min(1).exactOptional() }).strict();

/**
 * A step's blocks: words said (a string key in a shipped lesson, d326), the teacher's own notes, notes drawn with their marks,
 * keys lit, finger marks on the keys (ft_1_44), notes sounded (drawn or not), and the task the student plays (items made by
 * a generator, how many, or the pitfall's reason; a task with neither plays the step's notes). A `spotlight` dims the picture
 * but the staff or the keys, or only what its `span` says: the places of its first and last note, or its first and last key.
 * A `drawing` is what the teacher's pen drew in live mode and kept (ft_1_43 rule 7).
 */
export const blockSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('say'), text: z.string().min(1), ...flags }).strict(),
  z.object({ type: z.literal('note'), text: z.string().min(1), ...flags }).strict(),
  z.object({ type: z.literal('staff'), notes, marks: z.array(markSchema), ...staffWriting, ...flags }).strict(),
  z.object({ type: z.literal('keys'), notes, ...flags }).strict(),
  z.object({ type: z.literal('sound'), notes, shown: z.boolean(), ...flags }).strict(),
  z.object({ type: z.literal('fingers'), marks: z.array(fingerMarkSchema).min(1), mode: z.enum(MARKS_MODES).optional(), ...flags }).strict(),
  z.object({ type: z.literal('task'), items: itemsSchema.optional(), count: z.number().int().min(1).max(20).optional(), reason: z.enum(PITFALL_REASONS).optional(), ask: askSchema.exactOptional(), pick: pickSchema.exactOptional(), ...flags }).strict(),
  z.object({ type: z.literal('spotlight'), on: z.enum(['staff', 'keys', 'ear']), span: z.tuple([z.number().int().min(0), z.number().int().min(0)]).exactOptional(), ...flags }).strict(),
  z.object({ type: z.literal('drawing'), strokes: z.array(keptStrokeSchema).min(1), ...flags }).strict(),
]);
export type Block = z.infer<typeof blockSchema>;

/**
 * A step: its kind and blocks; an `id` names it for a variant when two steps share a kind (a step a variant adds has one).
 * `roots`: it is played once for each, its notes that many half steps up or down from how they are written (core_17 rule 11,
 * `roots.ts`); `withRoot`: it moves with the step before it, so an example and its question go round the roots together.
 */
export const stepSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/).optional(), kind: z.enum(STEP_KINDS), blocks: z.array(blockSchema), way: waySchema.exactOptional(),
  roots: z.array(z.number().int().min(-12).max(12)).min(1).max(12).exactOptional(), withRoot: z.literal(true).exactOptional(),
}).strict();
export type LessonStep = z.infer<typeof stepSchema>;

/** The step leading where `way` says; an empty one is left out. */
export function stepWithWay(step: LessonStep, way: { right?: string | undefined; wrong?: string | undefined }): LessonStep {
  const held = { ...step }, { right, wrong } = way;
  delete held.way;
  return right === undefined && wrong === undefined ? held : { ...held, way: { ...(right === undefined ? {} : { right }), ...(wrong === undefined ? {} : { wrong }) } };
}

/** The most characters of a lesson's own name: what a row of the register's Plans page holds beside its count. */
export const LESSON_TITLE_MAX = 32;

export const lessonSourceSchema = z.object({
  schemaVersion: z.literal(2),
  id: z.string().regex(/^[a-z0-9-]+$/),
  /** Rule 5: each save of a master is a new version. */
  version: z.number().int().min(1),
  topic: z.string().min(1),
  /** The name the teacher gave their own lesson; without one, and for every shipped lesson, its topic's name. */
  title: z.string().trim().min(1).max(LESSON_TITLE_MAX).exactOptional(),
  needs: z.array(z.string().min(1)),
  keyboard: keyboardSchema.exactOptional(),
  letters: lettersSchema.exactOptional(),
  encompasses: z.array(encompassesSchema).optional(),
  steps: z.array(stepSchema).min(1),
}).strict();
export type LessonSource = z.infer<typeof lessonSourceSchema>;

/** How a staff writes its notes, only what it says. */
export function writingOf({ names, fifths, fingers, chords, rhythm, measure, firstBar, ties, slurs, change, clefs, beats, signs, repeats }: StaffWriting): StaffWriting {
  return {
    ...(names === undefined ? {} : { names }),
    ...(fifths === undefined ? {} : { fifths }),
    ...(fingers === undefined ? {} : { fingers: [...fingers] }),
    ...(chords === undefined ? {} : { chords: [...chords] }),
    ...(rhythm === undefined ? {} : { rhythm }),
    ...(measure === undefined ? {} : { measure }),
    ...(firstBar === undefined ? {} : { firstBar }),
    ...(ties === undefined ? {} : { ties: [...ties] }),
    ...(change === undefined ? {} : { change: [...change] }),
    ...(clefs === undefined ? {} : { clefs }),
    ...(slurs === undefined ? {} : { slurs: slurs.map(([from, to]): [number, number] => [from, to]) }),
    ...(beats === undefined ? {} : { beats: [...beats] }),
    ...(signs === undefined ? {} : { signs: signs.map(([at, sign]): [number, StaffSign] => [at, sign]) }),
    ...(repeats === undefined ? {} : { repeats: repeats.map((r) => ({ ...r })) }),
  };
}

type Format1 = Omit<Lesson, 'schemaVersion'> & { schemaVersion: 1 };

/** A format 1 lesson as format 2, version 1: its six steps in order, each field a block. Throws for one that is not a whole format 1 lesson. */
export function migrateLesson(json: unknown): LessonSource {
  const v1 = lessonSchema.parse(json);
  const say = (line: string | undefined): Block[] => (line === undefined ? [] : [{ type: 'say', text: line }]);
  return lessonSourceSchema.parse({
    schemaVersion: 2,
    id: v1.id,
    version: 1,
    topic: v1.topic,
    needs: v1.needs,
    ...(v1.keyboard === undefined ? {} : { keyboard: v1.keyboard }),
    ...(v1.letters === undefined ? {} : { letters: v1.letters }),
    ...(v1.encompasses === undefined ? {} : { encompasses: v1.encompasses }),
    steps: [
      { kind: 'show', blocks: [...say(v1.show.line), { type: 'staff', notes: v1.show.notes, marks: v1.show.marks, ...writingOf(v1.show) }] },
      { kind: 'copy', blocks: [{ type: 'task' }] },
      { kind: 'pitfall', blocks: [...say(v1.pitfall.line), { type: 'staff', notes: v1.pitfall.notes, marks: v1.pitfall.marks, ...writingOf(v1.pitfall) }, { type: 'task', reason: v1.pitfall.reason }] },
      { kind: 'try', blocks: [...say(v1.try.line), { type: 'task', items: v1.try.items }] },
      { kind: 'playAlong', blocks: [...say(v1.playAlong.line), { type: 'staff', notes: v1.playAlong.notes, marks: v1.playAlong.marks, ...writingOf(v1.playAlong) }, { type: 'task' }] },
      { kind: 'check', blocks: [...say(v1.check.line), { type: 'task', items: v1.check.items, count: v1.check.count }] },
    ],
  });
}

/**
 * The runner's six steps read from a source (format 1's shape): each step's first `say` its line, its `staff` its notes and
 * marks, its `task` the items, the count or the pitfall's reason. Throws, naming the step, when one the runner plays is
 * missing or lacks what it needs. `AX-3 provisional:` blocks with a condition or `teacherOnly`, and the steps core_17 adds,
 * are left to slice 2's resolution.
 */
export function lessonFromSource(source: LessonSource): Format1 {
  const step = (kind: StepKind) => {
    const found = source.steps.find((s) => s.kind === kind);
    if (!found) throw new Error(`lesson ${source.id}: no ${kind} step`);
    const plain = found.blocks.filter((b) => !b.teacherOnly && b.when === undefined);
    const first = <T extends Block['type']>(type: T) => plain.find((b): b is Extract<Block, { type: T }> => b.type === type);
    return { first, need: <T extends Block['type']>(type: T) => first(type) ?? fail(`lesson ${source.id}: the ${kind} step has no ${type}`) };
  };
  const line = (s: ReturnType<typeof step>) => s.first('say')?.text;
  const show = step('show'), pitfall = step('pitfall'), tried = step('try'), along = step('playAlong'), check = step('check');
  const staff = (s: ReturnType<typeof step>) => {
    const b = s.need('staff');
    return { notes: b.notes, marks: b.marks, ...writingOf(b) };
  };
  const showLine = line(show);
  return {
    schemaVersion: 1,
    id: source.id,
    topic: source.topic,
    needs: source.needs,
    ...(source.keyboard === undefined ? {} : { keyboard: source.keyboard }),
    ...(source.letters === undefined ? {} : { letters: source.letters }),
    ...(source.encompasses === undefined ? {} : { encompasses: source.encompasses }),
    show: { ...(showLine === undefined ? {} : { line: showLine }), ...staff(show) },
    pitfall: { ...pitfallLine(source.id, line(pitfall), pitfall.first('staff')?.rhythm !== undefined || ['read', 'dynamics', 'find'].includes(tried.need('task').items?.kind ?? '')), ...staff(pitfall), reason: pitfall.need('task').reason ?? fail(`lesson ${source.id}: the pitfall's task has no reason`) },
    try: asks(source.id, 'try', line(tried), tried.need('task').items),
    playAlong: { line: needLine(source.id, 'playAlong', line(along)), ...staff(along) },
    check: {
      ...asks(source.id, 'check', line(check), check.need('task').items),
      count: check.need('task').count ?? fail(`lesson ${source.id}: the check step's task has no count`),
    },
  };
}

/** The pitfall's mark, which a bar of rhythm, notes to read, loudness signs and a tune to find a place in may do without: the staff says it all. */
function pitfallLine(id: string, line: string | undefined, bare: boolean): { line?: string } {
  return bare && line === undefined ? {} : { line: needLine(id, 'pitfall', line) };
}

/** A step that asks items: notes to read and a rhythm may stand with no line (their icon says it), and so may those that always write their own sign on every item; any other item needs its mark. */
function asks(id: string, kind: 'try' | 'check', line: string | undefined, items: LessonItems | undefined): { line?: string; items: LessonItems } {
  if (!items) return fail(`lesson ${id}: the ${kind} step's task has no items`);
  return ['read', 'rhythm', 'minorScale', 'relativeMinor', 'seventh', 'place', 'numeral', 'tritone', 'cadence', 'parallel', 'signature', 'invert', 'resolve', 'scale', 'progression', 'pattern', 'slash', 'blues', 'tone', 'staffPlace', 'position', 'symbol', 'harmony', 'secondary', 'nearest', 'crossing', 'dynamics', 'find', ...KEY_KINDS].includes(items.kind) && line === undefined ? { items } : { line: needLine(id, kind, line), items };
}

function needLine(id: string, kind: StepKind, line: string | undefined): string {
  return line ?? fail(`lesson ${id}: the ${kind} step says nothing`);
}

function fail(message: string): never {
  throw new Error(message);
}
