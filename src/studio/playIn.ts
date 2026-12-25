/**
 * Writing by playing (ft_1_43 rule 3): what a key pressed on the piano does to the block chosen on the lessons desk. On a
 * staff it is written after the chosen note, keys pressed together as a chord; on a keys or sound block it lights or goes
 * out, as a click does; into a question it writes the answer, or the one of three chosen. Pure: no DOM, no MIDI.
 */
import type { LessonSource } from '../core/lessons/source';
import { setBlock, toggleNote } from '../core/studio/edit';
import { playAnswer } from '../core/studio/ownAnswer';
import { changeOption } from '../core/studio/pickEdit';
import { setStaff } from '../core/studio/spotEdit';
import { playNote } from '../core/studio/staffEdit';
import type { DeskState } from './tools';

/** `AX-3 provisional:` keys this close after one another are one chord, as in the piece maker (`ENTRY_CONFIG.chordMs`). */
export const CHORD_MS = 80;

/** The lesson with key `midi` played into it and what is chosen then; null when the block chosen takes no keys. `sinceLastMs`, the time since the key before it. */
export function playKey(lesson: LessonSource, desk: DeskState, midi: number, sinceLastMs: number): { lesson: LessonSource; then: Partial<DeskState> } | null {
  const chosen = desk.chosen, block = chosen === null ? undefined : lesson.steps[desk.step]?.blocks[chosen];
  if (chosen === null || !block) return null;
  if (block.type === 'keys' || block.type === 'sound') {
    const notes = toggleNote(block.notes, midi);
    return notes.length === 0 ? null : { lesson: setBlock(lesson, desk.step, chosen, { ...block, notes }), then: { chosen } };
  }
  if (block.type === 'task' && block.ask) return { lesson: setBlock(lesson, desk.step, chosen, { ...block, ask: playAnswer(block.ask, midi, desk.fresh === true, sinceLastMs <= CHORD_MS) }), then: { chosen } };
  if (block.type === 'task' && block.pick && block.pick.of !== 'words') {
    const option = desk.option ?? 0;
    return { lesson: setBlock(lesson, desk.step, chosen, { ...block, pick: changeOption(block.pick, option, (ask) => playAnswer(ask, midi, desk.fresh === true, sinceLastMs <= CHORD_MS)) }), then: { chosen, option } };
  }
  if (block.type !== 'staff') return null;
  if (desk.fresh) return { lesson: setStaff(lesson, desk.step, chosen, { ...block, notes: [midi], marks: [] }), then: { chosen, note: 0 } };
  const made = playNote(block, midi, desk.note ?? null, sinceLastMs <= CHORD_MS && desk.note != null);
  return made.block === block ? null : { lesson: setStaff(lesson, desk.step, chosen, made.block), then: { chosen, note: made.at } };
}
