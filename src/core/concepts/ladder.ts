/**
 * Concept ladders (core_22, d355): one content file per concept, each level adding one new thing, read by every pillar.
 * This file is the content contract and the checks a schema cannot make; what a level allows is read here too, per kind.
 * Pure: no DOM, no engine. The finding rules that say which level a passage needs come with slice 1.2 of
 * docs/architect/program-difficulty.md.
 */
import { z } from 'zod';
import { parseNoteName, spellingToMidi } from '../chart/pitch.ts';
import { NOTE_TICKS, type NoteLength } from '../chart/time.ts';
import { HANDS_THINGS } from './hands.ts';

/** The marks of the values ladder that are not a length: a tie, a note off the beat held past the next, a triplet. */
export const VALUE_MARKS = ['tie', 'syncopation', 'triplet'] as const;
/** The widest melodic step a ladder may name: two octaves. A wider one is reported beyond every ladder. */
export const MAX_INTERVAL_STEPS = 14;
/** The widest interval an ear level may name: three octaves, the span of the ear trainer's widest row (C3 to C6). */
export const MAX_EAR_SEMITONES = 36;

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

/**
 * The rule of an ear level (ft_1_10's questions by ear): the single notes it adds, heard and found on the keys, and the
 * intervals it adds, in semitones, heard up and down from any first note. A passage holds nothing of it: hearing is asked by
 * the ear trainer, never read from written music.
 */
const earRuleSchema = z
  .strictObject({
    kind: z.literal('ear'),
    notes: z.array(spelledNoteSchema).min(1).optional(),
    semitones: z.array(z.int().min(1).max(MAX_EAR_SEMITONES)).min(1).optional(),
  })
  .refine((rule) => rule.notes !== undefined || rule.semitones !== undefined, 'an ear level adds notes or intervals');

/** The rule of a hands level (rule 18): the things of `HANDS_THINGS` it adds, a hand, a way the hands move, keys at once, a voice. */
const handsRuleSchema = z.strictObject({
  kind: z.literal('hands'),
  things: z.array(z.enum(HANDS_THINGS)).min(1),
});

/** A level's rule, by the ladder's kind. A new kind is one more member here, one more case in `thingsOf` and a finder in find.ts. */
const ruleSchema = z.discriminatedUnion('kind', [readingRuleSchema, valuesRuleSchema, intervalsRuleSchema, earRuleSchema, handsRuleSchema]);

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
    kind: z.enum(['reading', 'values', 'intervals', 'ear', 'hands']),
    title: z.string().min(1),
    /** `drafted`: ordered from books, no teacher has read it yet; `read`: a teacher has (program-difficulty section 5.3). */
    status: z.enum(['drafted', 'read']),
    /**
     * A ladder that is one branch of its kind (rule 19: the reading ladder, a branch per hand position): the short mark the
     * screens show it by (its position's note), its place in the teaching order, and the level of each other branch it grows from.
     */
    branch: z.strictObject({ mark: z.string().min(1).max(4), order: z.int().min(1), after: z.record(z.string().min(1), z.int().min(1)) }).optional(),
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
    case 'ear':
      return [...(rule.notes ?? []).map((note) => `ear note ${note}`), ...(rule.semitones ?? []).map((n) => `ear interval ${n}`)];
    case 'hands':
      return [...rule.things];
  }
}

/** Each thing a ladder holds and the level that adds it (the lowest, when a thing is named twice). */
export function levelsByThing(ladder: Ladder): Map<string, number> {
  const levels = new Map<string, number>();
  for (const level of ladder.levels) for (const thing of thingsOf(level.rule)) if (!levels.has(thing)) levels.set(thing, level.level);
  return levels;
}

/**
 * The practice record's item of a note value or a step a finder names (`thingsOf`'s keys): "note quarter" is `value:quarter`,
 * "rest half" `rest:half`, a mark `value:tie`, "interval 2" `step:2`. Null for a thing no ladder level holds (an odd length,
 * a tuplet other than the triplet, a step wider than two octaves) and for reading and ear. A hands thing is `hands:` and
 * its words after "hands" joined by dashes (`hands:over-held`, `hands:right-hand`).
 */
export function itemOfThing(thing: string): string | null {
  const m = /^(note|rest) ([A-Za-z]+)$/u.exec(thing);
  if (m) return m[1] === 'note' ? `value:${m[2]}` : `rest:${m[2]}`;
  if ((VALUE_MARKS as readonly string[]).includes(thing)) return `value:${thing}`;
  const step = /^interval (\d+)$/u.exec(thing);
  if (step) return `step:${step[1]}`;
  return (HANDS_THINGS as readonly string[]).includes(thing) ? `hands:${thing.replace(/^hands /u, '').replaceAll(' ', '-')}` : null;
}

/**
 * The practice record's items a rule adds (ft_1_51): what the student's level on the ladder is raised by (core_22 rule 14).
 * A reading note is its key (`note:60`, either staff); an ear note `ear:60` and an ear interval both ways (`ear:up7`,
 * `ear:down7`), as the ear trainer keeps them; a note value or rest `value:quarter`, `rest:half`, a mark `value:tie`; a step
 * `step:2`. Both staves at once is no item: it is passed by its notes.
 */
export function recordItemsOf(rule: LadderLevel['rule']): string[] {
  switch (rule.kind) {
    case 'reading':
      return (rule.notes ?? []).map((note) => `note:${spelledToMidi(note)}`);
    case 'values':
    case 'intervals':
    case 'hands':
      return thingsOf(rule).flatMap((thing) => itemOfThing(thing) ?? []);
    case 'ear':
      return [...(rule.notes ?? []).map((note) => `ear:${spelledToMidi(note)}`), ...(rule.semitones ?? []).flatMap((n) => [`ear:up${n}`, `ear:down${n}`])];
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

/** Everything the reading branches hold up to each one's level (rule 19); a branch not named allows nothing. */
export function readingAllowed(branches: readonly Ladder[], levels: Readonly<Record<string, number>>): ReadingAllowed {
  const treble = new Set<number>();
  const bass = new Set<number>();
  let bothStaves = false;
  for (const ladder of branches) {
    for (const at of ladder.levels) {
      if (at.level > (levels[ladder.id] ?? 0) || at.rule.kind !== 'reading') continue;
      const into = at.rule.clef === 'bass' ? bass : treble;
      for (const note of at.rule.notes ?? []) into.add(spelledToMidi(note));
      if (at.rule.bothStaves === true) bothStaves = true;
    }
  }
  return { treble, bass, bothStaves };
}
