/**
 * Writing with the piano's keys (ft_1_90 rule 20): a letter is two notes, first its group of eight, then the letter in it.
 * Pure: which steps the board offers, and what a text is after one of them.
 */
import { NAME_LETTERS } from '../text/nameEntry';

/** What the text is for: a player's name takes letters and a hyphen, any other text digits and marks too. */
export type WritingKind = 'name' | 'text';

export type BoardStep =
  | { readonly does: 'group'; readonly letters: string }
  | { readonly does: 'write'; readonly letter: string }
  | { readonly does: 'erase' }
  | { readonly does: 'done' };

/** As many letters as a page has notes. */
const GROUP = 8;
const GROUPS: readonly string[] = Array.from({ length: Math.ceil(NAME_LETTERS.length / GROUP) }, (_, i) => NAME_LETTERS.slice(i * GROUP, (i + 1) * GROUP).join(''));
const DIGITS = '12345678', MARKS = `90-'.,!?`;

const group = (letters: string): BoardStep => ({ does: 'group', letters });
const write = (letter: string): BoardStep => ({ does: 'write', letter });

/** The board's steps, a page of eight first: the groups and what every word needs; with a group chosen, its letters. */
export function boardSteps(kind: WritingKind, chosen: string | null): readonly BoardStep[] {
  if (chosen !== null) return Array.from(chosen, write);
  // a slip beside `done` only adds a space
  const every: BoardStep[] = [{ does: 'erase' }, write(' '), { does: 'done' }];
  return kind === 'name' ? [...GROUPS.map(group), write('-'), ...every] : [...GROUPS.map(group), group(DIGITS), ...every, group(MARKS)];
}

/** A text and what is selected in it (an empty selection is the cursor). */
export interface Written {
  readonly value: string;
  readonly from: number;
  readonly to: number;
}

/** The text after a letter or a letter taken back, in place of what is selected. A text begins with a capital and goes on in small letters; a full one takes no more. */
export function writtenAfter(text: Written, step: BoardStep, max: number): Written {
  const before = text.value.slice(0, text.from), after = text.value.slice(text.to);
  if (step.does === 'erase') {
    const left = text.from < text.to ? before : Array.from(before).slice(0, -1).join('');
    return { value: left + after, from: left.length, to: left.length };
  }
  if (step.does !== 'write' || (max >= 0 && before.length + after.length >= max)) return text;
  const letter = before.trim() === '' ? step.letter : step.letter.toLocaleLowerCase('et');
  const at = before.length + letter.length;
  return { value: before + letter + after, from: at, to: at };
}
