import type { Rect } from '../../../core/layout/rect';
import { boardSteps, writtenAfter, type BoardStep } from '../../../core/navigation/pianoLetters';
import { WRITING_DONE } from '../textField';
import { NAV_TAG_SMALL } from '../sharp/pianoNavShapes';
import type { PianoTarget } from './PianoNavigator';

/** The board: a row of cells, each a tag over its letters, in layout cells. */
const CELLS = 8, PAD = 2, LETTERS_H = 15, TAG_H = Math.ceil(NAV_TAG_SMALL.h) + 1;
export const BOARD_H = TAG_H + LETTERS_H + 2 * PAD;

type Field = HTMLInputElement | HTMLTextAreaElement;

/** What a cell shows: a group's letters in two lines, a letter, or the mark of what it does. */
const shows = (step: BoardStep): string => {
  if (step.does === 'group') return `${step.letters.slice(0, 4)}\n${step.letters.slice(4)}`;
  if (step.does === 'write') return step.letter === ' ' ? '␣' : step.letter;
  return step.does === 'erase' ? '⌫' : '✓';
};

/**
 * Writing into the page's text field with the piano's notes (ft_1_90 rule 20): while a field has the typing, its letters
 * stand on the notes in place of the screen's things. It works on the field as a hand at the keyboard would, so no screen
 * with a field has code of its own for it. A password's field is left out: every key would sound the word out.
 */
export class PianoWriting {
  private chosen: string | null = null;

  /** The field that has the typing now, or null. */
  private field(): Field | null {
    const at = document.activeElement;
    if (at instanceof HTMLTextAreaElement || (at instanceof HTMLInputElement && at.type === 'text')) return at;
    this.chosen = null;
    return null;
  }

  get on(): boolean {
    return this.field() !== null;
  }

  /** The board's things, their cells in a row across `board`. */
  targets(board: Rect): PianoTarget[] {
    const field = this.field();
    if (!field) return [];
    const wide = (board.w - 2 * PAD) / CELLS;
    return boardSteps(field.dataset.pianoWrites === 'name' ? 'name' : 'text', this.chosen).map((step, i): PianoTarget => {
      const x = board.x + PAD + (i % CELLS) * wide;
      return {
        name: shows(step).replace('\n', ''), order: i, cell: shows(step),
        rect: { x: x + 1, y: board.y + PAD + TAG_H, width: wide - 2, height: LETTERS_H },
        smallTagAt: { x: x + wide / 2, y: board.y + PAD + TAG_H / 2 },
        point: () => undefined, press: () => this.press(field, step),
      };
    });
  }

  private press(field: Field, step: BoardStep): void {
    if (step.does === 'group') {
      this.chosen = step.letters;
      return;
    }
    this.chosen = null;
    if (step.does === 'done') {
      // a field that is kept in its own way says so; any other is kept by Enter
      if (field.dispatchEvent(new CustomEvent(WRITING_DONE, { cancelable: true }))) this.typeKey(field, 'Enter');
      return;
    }
    const next = writtenAfter({ value: field.value, from: field.selectionStart ?? field.value.length, to: field.selectionEnd ?? field.value.length }, step, field.maxLength);
    field.value = next.value;
    field.setSelectionRange(next.from, next.to);
    field.dispatchEvent(new Event('input', { bubbles: true }));
  }

  /** One step back: from a group's letters to the groups, then out of the field as Esc goes. False where the screen itself goes back. */
  back(): boolean {
    const field = this.field();
    if (!field) return false;
    if (this.chosen !== null) {
      this.chosen = null;
      return true;
    }
    if (field.dataset.screenKeys) return false;
    this.typeKey(field, 'Escape');
    return true;
  }

  /** The notes were put away. */
  closed(): void {
    this.chosen = null;
  }

  private typeKey(field: Field, key: 'Enter' | 'Escape'): void {
    field.dispatchEvent(new KeyboardEvent('keydown', { key, code: key, bubbles: true, cancelable: true }));
  }
}
