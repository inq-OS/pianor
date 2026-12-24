// Covers ft_1_82.AC13 (the tune a character tells, as the student's book has it).
import { afterEach, describe, expect, it } from 'vitest';
import { setLanguage } from '../core/text/language';
import { asInBook, tuneTitle } from './humming';
import type { Piece } from './pieceList';

afterEach(() => setLanguage('en'));

describe('the tune a character was humming (ft_1_82)', () => {
  it('ft_1_82.AC13 a tune is known by its title, as the book writes it where the student has it', () => {
    const book = [{ chart: { id: 'syne', title: 'Auld Lang Syne', titles: { et: 'Eesti nimi' } } }] as unknown as Piece[];
    const title = tuneTitle('auld-lang-syne')!;
    expect(asInBook(title, book, [])).toEqual({ title: 'Auld Lang Syne', inBook: true });
    setLanguage('et');
    expect(asInBook(title, book, [])).toEqual({ title: 'Eesti nimi', inBook: true });
    // turned off for the student, or never in the book
    expect(asInBook(title, book, ['syne'])).toEqual({ title: 'Auld Lang Syne', inBook: false });
    expect(asInBook(title, [], [])).toEqual({ title: 'Auld Lang Syne', inBook: false });
    expect(tuneTitle('no-such-tune')).toBeNull();
  });
});
