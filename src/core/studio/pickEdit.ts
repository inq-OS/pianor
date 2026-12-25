/**
 * A question answered by picking one of three (core_17 rule 11), as the desk edits it: what its answers are, which one is
 * right, and each one's words or notes. An answer's notes are edited as the teacher's own question's are (`ownAnswer.ts`).
 * Pure: no DOM.
 */
import type { AskedKeys, LessonSource, Pick3, PickKind, PickOption } from '../lessons/source';
import { PlayedPick } from '../lessons/pick';
import { setBlock } from './edit';
import { isTogether, setTogether } from './ownAnswer';

/** Words not written yet, as on a card. */
export const NO_WORDS = '…';
const FIRST_NOTES: readonly PickOption[] = [{ notes: [60] }, { notes: [62] }, { notes: [64] }];

/** The task `at` of step `step` asking to pick one of three, of words not written yet. */
export function askPick(lesson: LessonSource, step: number, at: number): LessonSource {
  const task = lesson.steps[step]?.blocks[at];
  if (task?.type !== 'task' || task.pick) return lesson;
  const pick: Pick3 = { of: 'words', options: [0, 1, 2].map(() => ({ text: NO_WORDS })), right: 0 };
  return setBlock(lesson, step, at, { type: 'task', ...(task.when && { when: task.when }), ...(task.teacherOnly !== undefined && { teacherOnly: task.teacherOnly }), pick });
}

const asAsk = (option: PickOption): AskedKeys => ({ notes: option.notes!, ...(option.chords ? { chords: option.chords } : {}) });
const asOption = ({ notes, chords }: AskedKeys): PickOption => ({ notes, ...(chords ? { chords } : {}) });

/** The answers of another kind: notes stay notes, struck together where they are lit keys; words and notes begin anew. */
export function setPickKind(pick: Pick3, of: PickKind): Pick3 {
  if (of === pick.of) return pick;
  const held = pick.of === 'words' ? FIRST_NOTES : pick.options;
  return { ...pick, of, options: of === 'words' ? pick.options.map(() => ({ text: NO_WORDS })) : of === 'keys' ? held.map((o) => asOption(setTogether(asAsk(o), true))) : [...held] };
}

export const setOption = (pick: Pick3, place: number, option: PickOption): Pick3 => ({ ...pick, options: pick.options.map((o, i) => (i === place ? option : o)) });

/** The notes of answer `place` as a question the desk's keyboard edits; null for words. */
export const optionAsk = (pick: Pick3, place: number): AskedKeys | null => (pick.options[place]?.notes ? asAsk(pick.options[place]) : null);

/** Answer `place` with its notes as `change` makes them; lit keys are always struck together. */
export function changeOption(pick: Pick3, place: number, change: (ask: AskedKeys) => AskedKeys): Pick3 {
  const ask = optionAsk(pick, place);
  if (!ask) return pick;
  const made = change(ask);
  return setOption(pick, place, asOption(pick.of === 'keys' && !isTogether(made) ? setTogether(made, true) : made));
}

/** What the question still lacks: an answer with no words, two answers that are the same, or one that begins another, so playing it could mean either. */
export function pickLacks(pick: Pick3): 'words' | 'same' | 'begins' | null {
  const { options } = pick;
  if (options.some((o) => o.text === NO_WORDS)) return 'words';
  const said = options.map((o) => (o.text === undefined ? JSON.stringify([o.notes, o.chords ?? null]) : o.text.trim().toLowerCase()));
  if (new Set(said).size < options.length) return 'same';
  return pick.of !== 'words' && options.some((o, place) => { const played = new PlayedPick(pick); return o.notes!.map((midi) => played.press(midi)).at(-1) !== place; }) ? 'begins' : null;
}
