import { describe, expect, it } from 'vitest';
import { NAME_LETTERS } from '../text/nameEntry';
import { boardSteps, writtenAfter, type Written } from './pianoLetters';

const letters = (kind: 'name' | 'text') => boardSteps(kind, null).flatMap((s) => (s.does === 'group' ? Array.from(s.letters) : s.does === 'write' ? [s.letter] : []));
const typed = (value: string, from = value.length, to = from): Written => ({ value, from, to });

describe('ft_1_90.AC21 a text is written with two notes a letter', () => {
  it('every letter of the names stands in a group of at most eight, and a name has all it needs on one page', () => {
    for (const kind of ['name', 'text'] as const) {
      expect(letters(kind)).toEqual(expect.arrayContaining([...NAME_LETTERS, ' ', '-']));
      for (const step of boardSteps(kind, null)) if (step.does === 'group') expect(boardSteps(kind, step.letters).length).toBeLessThanOrEqual(8);
    }
    expect(boardSteps('name', null)).toHaveLength(8);
    expect(letters('name')).not.toContain('1');
    expect(letters('text')).toEqual(expect.arrayContaining(['0', '9', '?', '.']));
  });
  it('the step that ends the text is on the first page', () => {
    for (const kind of ['name', 'text'] as const) expect(boardSteps(kind, null).slice(0, 8)).toContainEqual({ does: 'done' });
  });
  it('a text begins with a capital and goes on in small letters', () => {
    let text = typed('');
    for (const letter of ['Õ', 'U', ' ', 'A']) text = writtenAfter(text, { does: 'write', letter }, 60);
    expect(text).toEqual(typed('Õu a'));
  });
  it('a letter takes the place of what is selected', () => {
    expect(writtenAfter(typed('Untitled', 0, 8), { does: 'write', letter: 'K' }, 60)).toEqual(typed('K'));
    expect(writtenAfter(typed('Untitled', 0, 8), { does: 'erase' }, 60)).toEqual(typed(''));
  });
  it('erase takes one letter back, and nothing from an empty text; a full text takes no more', () => {
    expect(writtenAfter(typed('Kõ'), { does: 'erase' }, 60)).toEqual(typed('K'));
    expect(writtenAfter(typed(''), { does: 'erase' }, 60)).toEqual(typed(''));
    expect(writtenAfter(typed('abc'), { does: 'write', letter: 'D' }, 3)).toEqual(typed('abc'));
    expect(writtenAfter(typed('abc'), { does: 'write', letter: 'D' }, -1)).toEqual(typed('abcd'));
  });
});
