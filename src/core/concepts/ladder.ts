/**
 * Concept ladders (core_22, d355): one content file per concept, each level adding one new thing, read by every pillar.
 * This file is the content contract and the checks a schema cannot make; what a level allows is read here too, per kind.
 * Pure: no DOM, no engine. The finding rules that say which level a passage needs come with slice 1.2 of
 * docs/architect/program-difficulty.md.
 */
import { z } from 'zod';
import { parseNoteName, spellingToMidi } from '../chart/pitch.ts';
import { NOTE_TICKS, type NoteLength } from '../chart/time.ts';

/** The marks of the values ladder that are not a length: a tie, a note off the beat held past the next, a triplet. */
export const VALUE_MARKS = ['tie', 'syncopation', 'triplet'] as const;
/** The widest melodic step a ladder may name: two octaves. A wider one is reported beyond every ladder. */
export const MAX_INTERVAL_STEPS = 14;

/** A spelled note, as content writes it: "C4", "F#4", "Bb4". */
const spelledNoteSchema = z.string().regex(/^[A-G](#|b)?[0-8]$/, 'a spelled note such as C4, F#4 or Bb4');

/** The rule of a reading level: notes it adds on one clef, or reading both staves at once. */
const readingRuleSchema = z
  .strictObject({
    kind: z.literal('reading'),
    clef: z.enum(['treble', 'bass']).optional(),
    notes: z.array(spelledNoteSchema).min(1).optional(),
    bothStaves: z.boolean().optional(),
  })
  .refine((rule) => (rule.clef === undefined) === (rule.notes === undefined), 'notes and their clef come together');

const lengthSchema = z.enum(Object.keys(NOTE_TICKS) as [NoteLength, ...NoteLength[]]);

/** The rule of a note-values level: note lengths, rest lengths (a whole rest is any bar's full rest) or marks it adds. */
const valuesRuleSchema = z.strictObject({
  kind: z.literal('values'),
  notes: z.array(lengthSchema).min(1).optional(),
  rests: z.array(lengthSchema).min(1).optional(),
  marks: z.array(z.enum(VALUE_MARKS)).min(1).optional(),
});

/** The rule of an intervals level: the melodic steps it adds, as the distance on the staff (0 the same note, 1 a step, 2 a third). */
const intervalsRuleSchema = z.strictObject({
  kind: z.literal('intervals'),
  steps: z.array(z.int().min(0).max(MAX_INTERVAL_STEPS)).min(1),
});

/** A level's rule, by the ladder's kind. A new kind is one more member here, one more case in `thingsOf` and a finder in find.ts. */
const ruleSchema = z.discriminatedUnion('kind', [readingRuleSchema, valuesRuleSchema, intervalsRuleSchema]);

const sourceSchema = z.strictObject({
  /** How a level names it. */
  id: z.string().min(1),
  /** The book, method, syllabus or doc. */
  name: z.string().min(1),
  /** What of it this ladder follows. */
  what: z.string().min(1),
});

const levelSchema = z.strictObject({
  level: z.int().min(1),
  /** The one new thing, in words for the ladder's sheet and the teacher's page. */
  adds: z.string().min(1),
  /** The ids of the sources that put it here. */
  sources: z.array(z.string().min(1)).min(1),
  /** Where the sources disagree: the other order, in words; the sheet prints it (program-difficulty section 4.3). */
  contested: z.string().min(1).optional(),
  rule: ruleSchema,
});

export const ladderSchema = z
  .strictObject({
    schemaVersion: z.literal(1),
    id: z.string().regex(/^[a-z][a-z0-9-]*$/),
    kind: z.enum(['reading', 'values', 'intervals']),
    title: z.string().min(1),
    /** `drafted`: ordered from books, no teacher has read it yet; `read`: a teacher has (program-difficulty section 5.3). */
    status: z.enum(['drafted', 'read']),
    sources: z.array(sourceSchema).min(1),
    levels: z.array(levelSchema),
  })
  .superRefine((ladder, ctx) => {
    ladder.levels.forEach((level, i) => {
      if (level.rule.kind !== ladder.kind) ctx.addIssue({ code: 'custom', path: ['levels', i, 'rule', 'kind'], message: `a ${ladder.kind} ladder holds only ${ladder.kind} rules` });
    });
  });

export type Ladder = z.infer<typeof ladderSchema>;
export type LadderLevel = Ladder['levels'][number];

/** Reads a ladder file; throws on anything the schema refuses. */
export function parseLadder(data: unknown): Ladder {
  return ladderSchema.parse(data);
}

/** The MIDI number of a spelled note ("C4" is 60). */
export function spelledToMidi(note: string): number {
  return spellingToMidi(parseNoteName(note));
}

/**
 * The things a rule adds, as keys that are equal when the thing is the same: "treble C4", "both staves", "note quarter",
 * "rest whole", "tie", "interval 2". The finders of find.ts name what they find in a passage by the same keys.
 */
export function thingsOf(rule: LadderLevel['rule']): string[] {
  switch (rule.kind) {
    case 'reading':
      return [...(rule.notes ?? []).map((note) => `${rule.clef} ${note}`), ...(rule.bothStaves === true ? ['both staves'] : [])];
    case 'values':
      return [...(rule.notes ?? []).map((length) => `note ${length}`), ...(rule.rests ?? []).map((length) => `rest ${length}`), ...(rule.marks ?? [])];
    case 'intervals':
      return rule.steps.map((steps) => `interval ${steps}`);
  }
}

/** The faults a schema cannot see: levels not numbered 1, 2, 3 ..., a level that adds nothing new, a source nobody lists. */
export function ladderProblems(ladder: Ladder): string[] {
  const problems: string[] = [];
  const known = new Set<string>();
  for (const source of ladder.sources) {
    if (known.has(source.id)) problems.push(`source ${source.id} is listed twice`);
    known.add(source.id);
  }
  if (ladder.levels.length === 0) problems.push('the ladder has no levels');
  const seen = new Set<string>();
  ladder.levels.forEach((level, i) => {
    const before = i === 0 ? 0 : ladder.levels[i - 1]!.level;
    if (level.level !== before + 1) problems.push(i === 0 ? `the first level is ${level.level}, not 1` : `level ${level.level} follows level ${before}`);
    for (const id of level.sources) if (!known.has(id)) problems.push(`level ${level.level} names an unknown source ${id}`);
    const fresh = thingsOf(level.rule).filter((thing) => !seen.has(thing));
    if (fresh.length === 0) problems.push(`level ${level.level} adds nothing new`);
    for (const thing of fresh) seen.add(thing);
  });
  return problems;
}

/** What reading at a level allows: the notes met so far on each clef (MIDI numbers, in the order met), and whether both staves are read. */
export interface ReadingAllowed {
  readonly treble: ReadonlySet<number>;
  readonly bass: ReadonlySet<number>;
  readonly bothStaves: boolean;
}

/** Everything a reading ladder holds up to and including `level`; level 0 allows nothing. */
export function readingAllowed(ladder: Ladder, level: number): ReadingAllowed {
  const treble = new Set<number>();
  const bass = new Set<number>();
  let bothStaves = false;
  for (const at of ladder.levels) {
    if (at.level > level || at.rule.kind !== 'reading') continue;
    const into = at.rule.clef === 'bass' ? bass : treble;
    for (const note of at.rule.notes ?? []) into.add(spelledToMidi(note));
    if (at.rule.bothStaves === true) bothStaves = true;
  }
  return { treble, bass, bothStaves };
}
