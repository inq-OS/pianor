/**
 * The studio document's value (core_17 slice 3, rule 5 and rule 9): the teacher's own lessons (each a master in format 2,
 * with the shipped lesson and version a copy came from) and their variants, kept per install in the `studio` save
 * document (`studioDocument` in `src/core/save/documents.ts`). The teacher's own words are kept as written, never as
 * string keys. Every change returns a new value; nothing is changed in place (undo keeps the old one, ft_1_43 rule 8).
 * `AX-3 provisional:` the teacher's plans stay in the curriculum document (core_16 slice 4) and their own pieces come later,
 * each as an optional field (d069.3). TODO(R3) in core_17. Pure: no DOM, no storage.
 */
import { z } from 'zod';
import { LESSON_TITLE_MAX, lessonSourceSchema, type LessonSource, type StepKind } from '../lessons/source';

/** The default template's steps (core_17 rule 7, ft_1_39). */
const DEFAULT_STEPS: readonly StepKind[] = ['show', 'copy', 'pitfall', 'try', 'playAlong', 'check'];
import { ownLessonName } from './names';
import { variantSchema } from '../lessons/variant';
import { planSchema } from '../plans/plan';

const fromSchema = z.object({ lesson: z.string().min(1), version: z.number().int().min(1) }).strict();

export const studioLessonSchema = z.object({
  source: lessonSourceSchema,
  /** A copy of a shipped lesson: which, and the version copied (rule 9: a newer one is offered beside the copy, never applied). */
  from: fromSchema.exactOptional(),
  /** Edited since its version was made: a draft of the next one, until `saveLesson` makes it (optional, d069.3). */
  draft: z.literal(true).exactOptional(),
}).strict();
export type StudioLesson = z.infer<typeof studioLessonSchema>;

export const studioSchema = z.object({
  lessons: z.array(studioLessonSchema),
  variants: z.array(variantSchema),
  /** The teacher's own plans, as the plans desk writes them (ft_1_43 rule 5): one still being written may not pass `checkPlan` yet (optional, d069.3). */
  plans: z.array(planSchema).exactOptional(),
  /** The ids of lessons and plans no longer held: a student may have been given one or hold its medal, so no other lesson takes it (optional, d069.3). */
  gone: z.array(z.string().min(1)).exactOptional(),
}).strict();
export type Studio = z.infer<typeof studioSchema>;

export const emptyStudio = (): Studio => ({ lessons: [], variants: [] });

/** The lesson with this id, or null. */
export function studioLesson(studio: Studio, id: string): StudioLesson | null {
  return studio.lessons.find((l) => l.source.id === id) ?? null;
}

/** `base`, else `base-2`, `base-3`, ...: the first id no lesson or plan of the studio has or had. */
export function freeId(studio: Studio, base: string): string {
  const taken = new Set([...studio.lessons.map((l) => l.source.id), ...(studio.plans ?? []).map((p) => p.id), ...(studio.gone ?? [])]);
  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${base}-${n}`)) n++;
  return `${base}-${n}`;
}

/**
 * A copy of a shipped lesson as the teacher's own master (rule 9): its steps and notes as shipped, each `say` block's string
 * key written out in `words` (the language the teacher reads), version 1, and `from` naming the lesson and version copied.
 */
export function copyShippedLesson(studio: Studio, shipped: LessonSource, words: (key: string) => string): Studio {
  const steps = shipped.steps.map((step) => ({
    ...step,
    blocks: step.blocks.map((block) => (block.type === 'say' ? { ...block, text: words(block.text) } : block)),
  }));
  const source = lessonSourceSchema.parse({ ...shipped, id: freeId(studio, `my-${shipped.id}`), version: 1, steps });
  return { ...studio, lessons: [...studio.lessons, { source, from: { lesson: shipped.id, version: shipped.version } }] };
}

/** A new lesson of the teacher's on `topic`: the six steps of the default template (core_17 rule 7), nothing in them yet. */
export function newLesson(studio: Studio, topic: string): Studio {
  const source = lessonSourceSchema.parse({ schemaVersion: 2, id: freeId(studio, 'my-lesson'), version: 1, topic, needs: [], steps: DEFAULT_STEPS.map((kind) => ({ kind, blocks: [] })) });
  return { ...studio, lessons: [...studio.lessons, { source }] };
}

/** The lesson `id` under the teacher's own name, at most `LESSON_TITLE_MAX` characters; an empty name gives it its topic's again. A name is not a new version. */
export function renameLesson(studio: Studio, id: string, name: string): Studio {
  const title = name.trim().slice(0, LESSON_TITLE_MAX).trim();
  return {
    ...studio,
    lessons: studio.lessons.map((l) => {
      if (l.source.id !== id) return l;
      const source = { ...l.source };
      delete source.title;
      return { ...l, source: title === '' ? source : { ...source, title } };
    }),
  };
}

/** A second lesson like `id`, right after it: version 1 of its own, still naming the shipped lesson it came from, called as the first with `mark` after it (a long name cut to hold the mark). */
export function duplicateLesson(studio: Studio, id: string, mark: string): Studio {
  const at = studio.lessons.findIndex((l) => l.source.id === id);
  const held = studio.lessons[at];
  if (!held) return studio;
  const copy: StudioLesson = { ...withoutDraft(held), source: { ...held.source, id: freeId(studio, id), version: 1 } };
  const name = ownLessonName(studio.lessons.map((l) => l.source), id);
  const title = `${name.slice(0, LESSON_TITLE_MAX - mark.length - 1).trim()} ${mark}`;
  const named = renameLesson({ ...studio, lessons: [copy] }, copy.source.id, title).lessons;
  return { ...studio, lessons: [...studio.lessons.slice(0, at + 1), ...named, ...studio.lessons.slice(at + 1)] };
}

/** `after` remembering the ids of the lessons and plans `before` held and it does not: what a removal or an undone new lesson leaves. */
export function rememberGone(before: Studio, after: Studio): Studio {
  const idsOf = (studio: Studio) => [...studio.lessons.map((l) => l.source.id), ...(studio.plans ?? []).map((p) => p.id)];
  const held = new Set(idsOf(after));
  const gone = new Set([...(before.gone ?? []), ...(after.gone ?? []), ...idsOf(before)].filter((id) => !held.has(id)));
  const next = { ...after };
  delete next.gone;
  return gone.size === 0 ? next : { ...next, gone: [...gone] };
}

/** The studio without the lesson `id` and the variants of it; its id is never given to another lesson. */
export function removeLesson(studio: Studio, id: string): Studio {
  return rememberGone(studio, { ...studio, lessons: studio.lessons.filter((l) => l.source.id !== id), variants: studio.variants.filter((v) => v.lesson !== id) });
}

/** The master saved as its next version (rule 5); a lesson the studio does not hold is refused. */
export function saveLesson(studio: Studio, lesson: LessonSource): Studio {
  const held = studioLesson(studio, lesson.id);
  if (!held) throw new Error(`the studio holds no lesson ${lesson.id}`);
  const source = lessonSourceSchema.parse({ ...lesson, version: held.source.version + 1 });
  return { ...studio, lessons: studio.lessons.map((l) => (l === held ? { ...withoutDraft(l), source } : l)) };
}

function withoutDraft(lesson: StudioLesson): StudioLesson {
  const kept = { ...lesson };
  delete kept.draft;
  return kept;
}

/** Whether two states of a lesson differ in more than its name, which is no new version. */
export function lessonChanged(a: LessonSource, b: LessonSource): boolean {
  const body = ({ topic, needs, steps, keyboard, letters, encompasses }: LessonSource) => JSON.stringify([topic, needs, steps, keyboard, letters, encompasses]);
  return body(a) !== body(b);
}

/** The next version of every lesson left as a draft (a tab closed on the desk): what the desk makes when it starts. The same studio when there is none. */
export function saveDrafts(studio: Studio): Studio {
  return studio.lessons.filter((l) => l.draft).reduce((s, l) => saveLesson(s, l.source), studio);
}

/**
 * The lesson as the teacher is writing it, kept without a new version (each edit is saved as it is made, rule 8 of ft_1_43);
 * `saveLesson` makes the version when the teacher leaves the lesson. `AX-3 provisional:` a version per visit to the lesson,
 * not per keystroke; a tab closed on the desk leaves the draft, which `saveDrafts` makes a version of on the next start.
 */
export function draftLesson(studio: Studio, lesson: LessonSource): Studio {
  const held = studioLesson(studio, lesson.id);
  if (!held) throw new Error(`the studio holds no lesson ${lesson.id}`);
  const source = lessonSourceSchema.parse({ ...lesson, version: held.source.version });
  return { ...studio, lessons: studio.lessons.map((l) => (l === held ? { ...l, source, draft: true as const } : l)) };
}
