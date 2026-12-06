import { describe, expect, it } from 'vitest';
import { parentText } from './parentText';

describe('parentText: words a parent typed, shown to the student in the game\'s lettering (ft_Y_17)', () => {
  it('ft_Y_17.AC4 starts a text typed in lowercase with a capital, as every line of the game starts', () => {
    expect(parentText('make the bed')).toBe('Make the bed');
    expect(parentText('õpi noodid')).toBe('Õpi noodid');
  });

  it('keeps the rest as typed, and a text already starting with a capital as it is', () => {
    expect(parentText('Call Grandma at 5')).toBe('Call Grandma at 5');
    expect(parentText('feed the cat. then Tuvi')).toBe('Feed the cat. then Tuvi');
  });

  it('skips leading spaces and marks to find the first letter', () => {
    expect(parentText('  "tidy up"')).toBe('"Tidy up"');
    expect(parentText('3 dishes')).toBe('3 dishes');
    expect(parentText('')).toBe('');
  });
});
