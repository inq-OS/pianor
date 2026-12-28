import { describe, expect, it } from 'vitest';
import { titleWithNote, twinNotes, type Titled } from './twinNotes';

const piece = (id: string, title: string, points: number | null, bars: number, notes: number): Titled => ({ id, title, points, bars, notes });
const width = (text: string): number => text.length;

describe('pieces of one title told apart in a list', () => {
  it('ft_1_80.AC12 a title only one piece has needs no note', () => {
    const notes = twinNotes([piece('a', 'River', 4, 8, 30), piece('b', 'River', 45, 8, 30), piece('c', 'Hill', 4, 8, 30)]);
    expect([...notes.keys()]).toEqual(['a', 'b']);
    expect(notes.get('a')).toBe('Beginner');
    expect(notes.get('b')).not.toBe('Beginner');
  });

  it('ft_1_80.AC12 twins are told apart by their bars, then their grade, then their notes, then a number', () => {
    expect([...twinNotes([piece('a', 'River', 4, 8, 30), piece('b', 'River', 5, 12, 30)]).values()]).toEqual(['8 bars', '12 bars']);
    expect([...twinNotes([piece('a', 'River', null, 8, 30), piece('b', 'River', null, 8, 31)]).values()]).toEqual(['30 notes', '31 notes']);
    expect([...twinNotes([piece('a', 'River', 4, 8, 30), piece('b', 'River', 4, 8, 30)]).values()]).toEqual(['1', '2']);
  });

  it('ft_1_80.AC12 the title is cut before the note is', () => {
    expect(titleWithNote('River Song', 'Beginner', 30, width)).toBe('River Song, Beginner');
    expect(titleWithNote('River Song', 'Beginner', 17, width)).toBe('River S… Beginner');
    expect(titleWithNote('River Song', undefined, 6, width)).toBe('River…');
  });

  it('ft_1_80.AC12 a title too long keeps the number it ends in, so studies of one book are told apart', () => {
    expect(titleWithNote('Czerny, Op. 599 No. 2', undefined, 21, width)).toBe('Czerny, Op. 599 No. 2');
    expect(titleWithNote('Czerny, Op. 599 No. 2', undefined, 18, width)).toBe('Czerny, Op.… No. 2');
    expect(titleWithNote('Czerny, Op. 599 No. 13', undefined, 18, width)).toBe('Czerny, Op… No. 13');
    expect(titleWithNote('Czerny, Op. 599 No. 2', undefined, 5, width)).toBe('Czer…');
  });
});
