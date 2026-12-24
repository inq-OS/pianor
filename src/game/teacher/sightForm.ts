import type { Curriculum } from '../../core/curriculum/curriculum';
import type { SightTask, TaskFocus } from '../../core/sight/assigned';

/**
 * The teacher's First sight page for one player (ft_1_49 rule 13): a focus and passages a day, or nothing asked. Every press
 * changes the draft the page shows; Save keeps it (d286). Pure; `TeacherSightScene` draws it. Nothing asked leaves `sight`
 * out of the curriculum (d069.3).
 */

/** The page's draft: the focus is remembered while nothing is asked, so None and back changes no choice. */
export interface SightDraft {
  readonly perDay: number | null;
  readonly focus: TaskFocus;
}

/** `AX-3 provisional:` like the piece being learned comes first, as the trainer's own default does (d335). */
export const sightDraft = (task: SightTask | undefined): SightDraft => ({ perDay: task?.perDay ?? null, focus: task?.focus ?? { kind: 'piece' } });

const taskOf = ({ perDay, focus }: SightDraft): SightTask | undefined => (perDay === null ? undefined : { perDay, focus });

export const sightChanged = (saved: SightTask | undefined, draft: SightDraft): boolean => JSON.stringify(sightDraft(saved)) !== JSON.stringify(draft) && !(saved === undefined && draft.perDay === null);

/** The curriculum with the draft's task in it, or with none. */
export function withSight(curriculum: Curriculum, draft: SightDraft): Curriculum {
  const next = { ...curriculum };
  delete (next as { sight?: SightTask }).sight;
  const sight = taskOf(draft);
  return sight ? { ...next, sight } : next;
}

/** The key focus from the key shown (C major, no notes outside it, while another focus is on): one sharp more (`by` 1) or fewer (-1), held at seven. */
export function stepKey(focus: TaskFocus, by: -1 | 0 | 1): TaskFocus {
  if (focus.kind !== 'key') return { kind: 'key', fifths: by, chromatic: false };
  return { ...focus, fifths: Math.max(-7, Math.min(7, focus.fifths + by)) };
}
