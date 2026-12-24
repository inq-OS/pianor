import { describe, expect, it } from 'vitest';
import { strings, t } from './strings';
import { stringsEt } from './strings.et';

describe('t', () => {
  it('returns the text for a key', () => {
    expect(t('screen.tooSmall')).toBe('Make me bigger + F11!');
  });

  it('fills placeholders and leaves unknown ones visible', () => {
    expect(t('menu.level', { level: 2 })).toBe('Rank 2');
    expect(t('results.speed', { percent: 90 })).toBe('Fastest: 90%');
    expect(t('menu.level')).toBe('Rank {level}');
  });

  it('picks the singular word after a count of one and the plural after any other count', () => {
    expect(t('talk.kiur.tugWon', { right: 1, total: 1 })).toBe('1 of 1 line fell into place.');
    expect(t('talk.kiur.tugWon', { right: 0, total: 3 })).toBe('0 of 3 lines fell into place.');
    expect(t('intro.teacher.practise', { n: 1 })).toBe('You learned it. Now practice it: play it 1 more time.');
    expect(t('intro.teacher.practise', { n: 3 })).toBe('You learned it. Now practice it: play it 3 more times.');
  });

  it('every singular-or-plural choice names a count its string fills', () => {
    for (const catalog of [strings, stringsEt]) {
      for (const [key, value] of Object.entries(catalog)) {
        const filled = new Set([...value.matchAll(/\{(\w+)\}/g)].map((m) => m[1]));
        for (const choice of value.matchAll(/\{(\w+)\|[^|{}]*\|[^|{}]*\}/g)) expect(filled.has(choice[1]), key).toBe(true);
      }
    }
  });

  it('has no empty strings', () => {
    for (const value of Object.values(strings)) {
      expect(value.length).toBeGreaterThan(0);
    }
  });

  it('writes English in US spelling: practice, color, harbor', () => {
    const british = /\b(practis\w*|colour\w*|harbour\w*|favourite\w*|centre\w*)\b/i;
    expect(Object.values(strings).filter((value) => british.test(value))).toEqual([]);
  });
});
