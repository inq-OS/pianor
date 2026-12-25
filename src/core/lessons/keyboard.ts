/**
 * The keyboard under a lesson's staff (ft_1_39 rule 5): the keys it spans, the same in every step so it never moves, on which
 * steps it stands (those whose keys may be lit; the play-along and the check are read from the staff alone), the groups
 * of its black keys, and on which steps the ear beside it sounds the step again. Pure: no DOM, no engine. Never saved.
 */
import { isBlackKey, pitchClass } from '../chart/pitch';
import { itemsRange } from './lesson';
import { KEY_RANGE } from './parts';
import { playedSteps, staffItem, type PlayedStep } from './run';
import type { LessonSource, StepKind } from './source';

/** The steps whose keys are lit, at once or as the help fades. */
const LIT_STEPS: ReadonlySet<StepKind> = new Set(['show', 'copy', 'pitfall', 'try']);

/** Whether the keyboard stands under the staff on this step. */
export function keyboardOn(step: PlayedStep): boolean {
  // a question of the teacher's own is answered, and in the end lit, on the keys
  if (step.task?.ask || step.spotlight?.on === 'keys') return true;
  // over the three answers of a pick only the step's own keys are lit
  if (step.task?.pick) return step.keys.length > 0;
  // a rhythm is tapped on any key, so none is shown
  if (step.staff?.rhythm !== undefined || step.task?.items?.kind === 'rhythm') return false;
  return LIT_STEPS.has(step.kind) ? step.staff !== null || step.keys.length > 0 : step.keys.length > 0;
}

/** Whether the lesson screen shows its ear, the button that sounds the step again; `rhythm`: the student taps a rhythm, or the lesson checks one. */
export function earOn({ task, sound }: PlayedStep, rhythm: boolean): boolean {
  if (task === null) return true;
  // a bar to read is not heard first, and of a question of the teacher's own only its example is heard again
  return !rhythm && (!(task.ask || task.pick) || sound !== null);
}

/** The same for step `at` of a teacher's lesson as written. */
export function earAt(lesson: LessonSource, at: number): boolean {
  const step = playedSteps(lesson)[at]!, { task, staff } = step;
  // the notes asked back are the step's own staff's, else its keys' or its sound's, else the staff's before it (`LessonRun`)
  const staffAsked = task !== null && !task.items && !task.ask && !task.pick && (step.ownStaff || (step.keys.length === 0 && step.sound === null));
  return earOn(step, task?.items?.kind === 'rhythm' || (staffAsked && staff?.rhythm !== undefined));
}

/**
 * The keys from a C to a B or a C that hold every note the lesson's steps show, light, sound or ask. `AX-3 provisional:` two octaves
 * at least, so a small lesson still looks like a piano.
 */
export function keyboardRange(steps: readonly PlayedStep[]): { low: number; high: number } {
  const keys = steps.flatMap((s) => {
    const items = s.task?.items ? itemsRange(s.task.items) : null;
    return [...(s.staff ? staffItem(s.staff).answer : []), ...s.keys, ...(s.task?.ask?.notes ?? []), ...(s.task?.pick?.of === 'keys' ? s.task.pick.options.flatMap((o) => o.notes!) : []), ...(s.sound?.notes ?? []), ...(s.spotlight?.on === 'keys' ? s.spotlight.span ?? [] : []), ...(items ? [items.low, items.high] : [])];
  });
  if (keys.length === 0) return { low: 48, high: 72 };
  const lowest = Math.min(...keys), highest = Math.max(...keys);
  const low = lowest - pitchClass(lowest);
  const high = pitchClass(highest) === 0 ? highest : highest + 11 - pitchClass(highest);
  return { low, high: Math.min(KEY_RANGE.high, Math.max(high, low + 24)) };
}

/** The groups of two and of three black keys that lie whole in the range, low to high. */
export function blackGroups(range: { low: number; high: number }): number[][] {
  const groups: number[][] = [];
  for (let c = range.low - pitchClass(range.low); c <= range.high; c += 12) {
    for (const group of [[c + 1, c + 3], [c + 6, c + 8, c + 10]]) {
      if (group.every((m) => isBlackKey(m) && m >= range.low && m <= range.high)) groups.push(group);
    }
  }
  return groups;
}
