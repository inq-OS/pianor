// Covers core_22.AC19: a save from before the reading branches keeps everything its reading level had reached.
import { describe, expect, it } from 'vitest';
import oldLine from '../../../tests/fixtures/progression/old-reading-line.json';
import { SHIPPED_LADDERS } from '../../../tests/helpers/ladders';
import { ladderRows, readingBranches } from '../concepts';
import { earnedLevels, heldLevels, withLadderLevels, type ProfileData } from './profile';

const branches = readingBranches(SHIPPED_LADDERS);
const saved = (ladderLevels?: Record<string, number>) => ({ ...(ladderLevels ? { ladderLevels } : {}) }) as unknown as ProfileData;

describe('a saved reading level on the branches (core_22.AC19)', () => {
  it('core_22.AC19 an old reading level gives each branch the levels it had reached', () => {
    expect(heldLevels(saved({ reading: 4, ear: 2 }))).toEqual({ 'reading-c4': 4, ear: 2 });
    expect(heldLevels(saved({ reading: 7 }))).toEqual({ 'reading-c4': 4, 'reading-g4': 2, 'reading-c5': 1 });
    expect(heldLevels(saved({ reading: 15 }))).toEqual({ 'reading-c4': 7, 'reading-c3': 5, 'reading-g4': 2, 'reading-c5': 1 });
    expect(heldLevels(saved({ reading: 54 }))).toEqual({ 'reading-c4': 10, 'reading-c3': 7, 'reading-g4': 3, 'reading-c5': 11, 'reading-g2': 4, 'reading-c2': 6, 'reading-c6': 9, 'reading-across': 8 });
  });

  it('core_22.AC19 every note an old reading level had reached is still read, and the player level is never lower', () => {
    // spelled, by staff: A sharp and B flat are two notes to read
    const notesOf = (rule: { clef?: string; notes?: readonly string[]; bothStaves?: boolean }) => (rule.bothStaves ? ['both staves'] : (rule.notes ?? []).map((n) => `${rule.clef} ${n}`));
    const met: string[] = [];
    oldLine.forEach((rule, i) => {
      met.push(...notesOf(rule));
      const levels = heldLevels(saved({ reading: i + 1 }));
      const read = new Set(branches.flatMap((b) => b.levels.filter((l) => l.level <= (levels[b.id] ?? 0)).flatMap((l) => (l.rule.kind === 'reading' ? notesOf(l.rule as Parameters<typeof notesOf>[0]) : []))));
      expect(met.filter((m) => !read.has(m)), `old level ${i + 1}`).toEqual([]);
      expect(ladderRows(branches, levels).reduce((sum, row) => sum + row.reached, 0), `old level ${i + 1}`).toBeGreaterThanOrEqual(i + 1);
    });
  });

  it('core_22.AC19 a branch\'s own level counts once it is higher, and a save with neither holds none', () => {
    expect(heldLevels(saved({ reading: 7, 'reading-c5': 3, 'reading-c4': 2 }))).toEqual({ 'reading-c4': 4, 'reading-g4': 2, 'reading-c5': 3 });
    expect(heldLevels(saved())).toEqual({});
    expect(heldLevels(saved({ reading: 0 }))).toEqual({});
  });

  it('core_22.AC19 the next rise starts from the old level and never lowers it', () => {
    const days: Record<string, [number, number]> = { '1998-10-01': [20, 0], '1998-09-30': [20, 0] };
    const record = { items: { 'note:74': { days, times: [], lates: [] } }, drill: [] };
    const after = withLadderLevels(saved({ reading: 7 }), branches, record);
    expect(heldLevels(after)).toEqual({ 'reading-c4': 4, 'reading-g4': 2, 'reading-c5': 2 });
    expect(withLadderLevels(saved({ reading: 7 }), branches, { items: {}, drill: [] })).toEqual(saved({ reading: 7 }));
  });
});

describe('levels the placing round found (ft_1_74.AC7)', () => {
  const found = (levels: Record<string, number>, earned?: Record<string, number>) => ({ ...saved(earned), placing: { found: levels } }) as unknown as ProfileData;
  /** A record with `level`'s new notes of the first branch answered right on two days. */
  const played = (level: number) => {
    const added = branches[0]!.levels.find((l) => l.level === level)!.rule as { notes?: readonly string[] };
    const midi: Record<string, number> = { C: 60, D: 62, E: 64, F: 65, G: 67, A: 69, B: 71 };
    const items = (added.notes ?? []).filter((n) => /^[A-G]4$/.test(n)).map((n) => [`note:${midi[n[0]!]}`, { days: { '1998-10-01': [30, 0], '1998-09-30': [30, 0] }, times: [], lates: [] }]);
    return { items: Object.fromEntries(items) as Record<string, never>, drill: [] };
  };

  it('ft_1_74.AC7 a found level counts as held, not as earned, and an earned one above it wins', () => {
    expect(heldLevels(found({ 'reading-c4': 6, values: 3 }, { 'reading-c4': 2, values: 5 }))).toEqual({ 'reading-c4': 6, values: 5 });
    expect(earnedLevels(found({ 'reading-c4': 6 }, { 'reading-c4': 2 }))).toEqual({ 'reading-c4': 2 });
  });
  it('ft_1_74.AC7 play that passes the found level earns it and all below it; other play earns none of it', () => {
    const profile = found({ 'reading-c4': 3 });
    expect(earnedLevels(withLadderLevels(profile, branches, played(3)))['reading-c4']).toBe(3);
    expect(withLadderLevels(profile, branches, { items: {}, drill: [] })).toBe(profile);
  });
  it('ft_1_74.AC7 play that passes the level above the found one earns both', () => {
    expect(earnedLevels(withLadderLevels(found({ 'reading-c4': 3 }), branches, played(4)))['reading-c4']).toBe(4);
  });
});
