import { describe, expect, it } from 'vitest';
import { oneEntryEach, songTitleKey, versionGroups, versionToOpen, type VersionPiece, type VersionUse } from './versions';

const piece = (id: string, title: string, points: number | null = 10, composer?: string): VersionPiece => ({ id, title, points, ...(composer ? { composer } : {}) });
const use = (over: Partial<VersionUse> = {}): VersionUse => ({ chosen: [], assigned: () => false, lastPlayed: () => undefined, ...over });

describe('versions of a song', () => {
  it('ft_1_80.AC1 pieces of one title are versions of one song, easiest first', () => {
    const groups = versionGroups([piece('river-full', 'River', 40), piece('river-beginner', 'River', 12), piece('hill', 'Hill'), piece('river-eighths', ' river ', 20)]);
    expect(groups.get('river-full')).toEqual(['river-beginner', 'river-eighths', 'river-full']);
    expect(groups.get('river-beginner')).toBe(groups.get('river-full'));
    expect(groups.has('hill')).toBe(false);
  });

  it('ft_1_80.AC1 a version word in brackets and accents do not part versions; a number or another word does', () => {
    expect(songTitleKey('Manoir de mes rêves (beginner)')).toBe(songTitleKey('Manoir de mes reves'));
    expect(songTitleKey('River (easy version)')).toBe('river');
    expect(songTitleKey('Study No. 2')).not.toBe(songTitleKey('Study No. 12'));
    expect(songTitleKey('River (Verse)')).not.toBe('river');
    expect(songTitleKey('(Easy)')).toBe('easy');
  });

  it('ft_1_80.AC1 the same title by two composers is two songs, and a piece naming none then stays alone', () => {
    const groups = versionGroups([piece('m1', 'Minuet', 1, 'A. Bach'), piece('m2', 'Minuet', 2, 'B. Petzold'), piece('m3', 'Minuet', 3, 'A. Bach'), piece('m4', 'Minuet', 4)]);
    expect(groups.get('m1')).toEqual(['m1', 'm3']);
    expect(groups.has('m2')).toBe(false);
    expect(groups.has('m4')).toBe(false);
    expect(versionGroups([piece('a', 'Waltz', 1, 'C. One'), piece('b', 'Waltz', 2)]).get('b')).toEqual(['a', 'b']);
  });

  it('ft_1_80.AC1 a version of unknown difficulty comes last, and ties keep one order', () => {
    expect(versionGroups([piece('c', 'X', null), piece('b', 'X', 5), piece('a', 'X', 5)]).get('a')).toEqual(['a', 'b', 'c']);
  });

  it('ft_1_80.AC2 a song opens at the teacher\'s version, else the one switched to, else the one played last, else the easiest', () => {
    const ids = ['easy', 'mid', 'full'];
    const played: Record<string, string> = { easy: '2000-01-01T10:00:00Z', mid: '2000-01-03T10:00:00Z' };
    const lastPlayed = (id: string) => played[id];
    expect(versionToOpen(ids, use())).toBe('easy');
    expect(versionToOpen(ids, use({ lastPlayed }))).toBe('mid');
    expect(versionToOpen(ids, use({ lastPlayed, chosen: ['other', 'full'] }))).toBe('full');
    // one kept from before its version was turned off and on again gives way to the later one
    expect(versionToOpen(ids, use({ chosen: ['easy', 'full'] }))).toBe('full');
    expect(versionToOpen(ids, use({ lastPlayed, chosen: ['full'], assigned: (id) => id === 'easy' }))).toBe('easy');
  });

  it('ft_1_80.AC1 a list holds a song once, where its first version stood', () => {
    const groups = versionGroups([piece('a1', 'A', 1), piece('a2', 'A', 2), piece('b', 'B')]);
    expect(oneEntryEach(['a2', 'b', 'a1'], groups, (g) => g[0]!)).toEqual(['a1', 'b']);
  });
});
