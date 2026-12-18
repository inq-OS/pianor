import { describe, expect, it } from 'vitest';
import { DEFAULT_PIECES_SETTINGS, piecesSettingsSchema, type PiecesSettings } from './pieceSwitch';
import { WORKSET_RULES, firstFill, isInWorkset, lastWorkset, withFirstFill, withInWorkset, withWorksetOpened, worksetIds, worksetsMade } from './worksets';

const at = (day: number) => new Date(Date.UTC(2000, 0, day)).toISOString();

describe('worksets (ft_1_65)', () => {
  it('ft_1_65.AC1 a piece is put into a workset and taken out of it, and the other worksets keep theirs', () => {
    let s: PiecesSettings = withFirstFill(DEFAULT_PIECES_SETTINGS, []);
    s = withInWorkset(s, 2, 'a', true);
    s = withInWorkset(s, 2, 'b', true);
    s = withInWorkset(s, 1, 'a', true);
    expect(worksetIds(s, 2)).toEqual(['a', 'b']);
    expect(isInWorkset(s, 1, 'a')).toBe(true);
    s = withInWorkset(s, 2, 'a', false);
    expect(worksetIds(s, 2)).toEqual(['b']);
    expect(worksetIds(s, 1)).toEqual(['a']);
    // putting it in twice keeps it once
    expect(worksetIds(withInWorkset(s, 2, 'b', true), 2)).toEqual(['b']);
    expect(piecesSettingsSchema.safeParse(s).success).toBe(true);
  });

  it('ft_1_65.AC2 the first fill takes the pinned pieces, then the teacher\'s, then those played within the days, latest first, each once', () => {
    const now = new Date(Date.UTC(2000, 0, 30));
    const played = [
      { id: 'old', lastPlayedAt: at(30 - WORKSET_RULES.firstFillDays - 1) },
      { id: 'recent', lastPlayedAt: at(28) },
      { id: 'latest', lastPlayedAt: at(29) },
      { id: 'pin', lastPlayedAt: at(29) },
    ];
    expect(firstFill({ played, assigned: ['teacher', 'recent'], pinned: ['pin'], now })).toEqual(['pin', 'teacher', 'recent', 'latest']);
  });

  it('ft_1_65.AC2 the worksets are filled once: absent before, workset 1 filled and the others empty after, and the book opens at 1 when it holds pieces', () => {
    expect(worksetsMade(DEFAULT_PIECES_SETTINGS)).toBe(false);
    expect(lastWorkset(DEFAULT_PIECES_SETTINGS)).toBe(null);
    const filled = withFirstFill(DEFAULT_PIECES_SETTINGS, ['a', 'b']);
    expect(worksetsMade(filled)).toBe(true);
    expect([worksetIds(filled, 1), worksetIds(filled, 2), worksetIds(filled, 3)]).toEqual([['a', 'b'], [], []]);
    expect(lastWorkset(filled)).toBe(1);
    // a new player with nothing to fill from: made, but the book opens at All
    const empty = withFirstFill(DEFAULT_PIECES_SETTINGS, []);
    expect(worksetsMade(empty)).toBe(true);
    expect(lastWorkset(empty)).toBe(null);
  });

  it('ft_1_65.AC3 the workset opened last is kept, and one opened while all three are absent still makes them', () => {
    const s = withWorksetOpened(DEFAULT_PIECES_SETTINGS, 3);
    expect(lastWorkset(s)).toBe(3);
    expect(worksetsMade(s)).toBe(true);
    expect(piecesSettingsSchema.safeParse(s).success).toBe(true);
  });
});
