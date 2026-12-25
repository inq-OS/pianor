import { describe, expect, it } from 'vitest';
import { DEFAULT_PIECES_SETTINGS, piecesSettingsSchema, type PiecesSettings } from './pieceSwitch';
import { TIDY_RULES, WORKSET_RULES, firstFill, isInWorkset, lastWorkset, takenOut, tidyCandidates, tidyDueToday, withPutBack, withFirstFill, withInWorkset, withOutOfWorkset, withTidyShown, withWorksetOpened, worksetIds, worksetsMade, type TidyFrom, tidySongs } from './worksets';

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

  it('ft_1_65.AC9 a piece put in keeps when, until it is in no workset; the first fill keeps its time for each piece', () => {
    let s: PiecesSettings = withFirstFill(DEFAULT_PIECES_SETTINGS, ['a'], at(1));
    expect(s.worksetAdded).toEqual({ a: at(1) });
    s = withInWorkset(s, 2, 'b', true, at(3));
    s = withInWorkset(s, 3, 'b', true, at(5));
    expect(s.worksetAdded).toEqual({ a: at(1), b: at(3) });
    s = withInWorkset(s, 2, 'b', false);
    expect(s.worksetAdded?.b).toBe(at(3));
    s = withOutOfWorkset(s, 3, ['b']);
    s = withOutOfWorkset(s, 1, ['a']);
    expect(s.worksetAdded).toBeUndefined();
    expect(piecesSettingsSchema.safeParse(s).success).toBe(true);
  });

  describe('the tidy card (rule 8)', () => {
    const ids = Array.from({ length: TIDY_RULES.overPieces + 1 }, (_, i) => `p${i}`);
    const from = (change: Partial<TidyFrom> = {}): TidyFrom => ({
      ids, lastPlayed: () => at(30), added: {}, mastered: new Set(), kept: new Set(), now: new Date(at(31)), ...change,
    });

    it('ft_1_65.AC9 a workset no longer than the limit offers nothing', () => {
      expect(tidyCandidates(from({ ids: ids.slice(1), lastPlayed: () => at(1) }))).toEqual([]);
    });

    it('ft_1_65.AC9 offers mastered pieces after their days, any piece after its days and pieces never played since put in, the longest first', () => {
      const played: Record<string, string> = { p0: at(31 - TIDY_RULES.masteredDays), p1: at(31 - TIDY_RULES.masteredDays + 1), p2: at(31 - TIDY_RULES.idleDays), p3: at(31 - TIDY_RULES.idleDays + 1) };
      const got = tidyCandidates(from({
        lastPlayed: (id) => (id === 'p4' || id === 'p5' ? undefined : played[id] ?? at(30)),
        mastered: new Set(['p0', 'p1']),
        added: { p4: at(31 - TIDY_RULES.unplayedDays), p5: at(31 - TIDY_RULES.unplayedDays + 1) },
      }));
      expect(got).toEqual([
        { id: 'p2', reason: 'idle', days: TIDY_RULES.idleDays },
        { id: 'p4', reason: 'unplayed', days: TIDY_RULES.unplayedDays },
        { id: 'p0', reason: 'mastered', days: TIDY_RULES.masteredDays },
      ]);
    });

    it('ft_1_65.AC9 never offers the teacher\'s pieces or a half-learned one, nor one with no time put in, and at most the rows', () => {
      expect(tidyCandidates(from({ lastPlayed: () => at(1), kept: new Set(ids) }))).toEqual([]);
      expect(tidyCandidates(from({ lastPlayed: () => undefined }))).toEqual([]);
      expect(tidyCandidates(from({ lastPlayed: () => at(1) }))).toHaveLength(TIDY_RULES.rows);
    });

    it('ft_1_65.AC9 shows at most once a day', () => {
      const s = withTidyShown(DEFAULT_PIECES_SETTINGS, '2000-01-05');
      expect(tidyDueToday(s, '2000-01-05')).toBe(false);
      expect(tidyDueToday(s, '2000-01-06')).toBe(true);
      expect(tidyDueToday(DEFAULT_PIECES_SETTINGS, '2000-01-05')).toBe(true);
    });
  });
});

describe('the tidy card and the versions of a song', () => {
  const now = new Date('2000-03-01T12:00:00Z');
  const versionsOf = (id: string): readonly string[] => (id.startsWith('a-') ? ['a-easy', 'a-full'] : [id]);
  const from = (over: Partial<TidyFrom> = {}): TidyFrom => ({ ids: ['a-easy', 'b', 'a-full'], lastPlayed: () => undefined, added: {}, mastered: new Set(), kept: new Set(), now, ...over });

  it('ft_1_80.AC6 a song is one row, and rests only when none of its versions was played lately', () => {
    const songs = tidySongs(from({ lastPlayed: (id) => ({ 'a-easy': '2000-01-01T12:00:00Z', 'a-full': '2000-02-29T12:00:00Z' })[id] }), versionsOf);
    expect(songs.ids).toEqual(['a-easy', 'b']);
    expect(songs.lastPlayed('a-easy')).toBe('2000-02-29T12:00:00Z');
    expect(songs.lastPlayed('b')).toBeUndefined();
  });

  it('ft_1_80.AC6 a song is kept for any version of it, and mastered only with all', () => {
    const songs = tidySongs(from({ kept: new Set(['a-full']), mastered: new Set(['a-full', 'b']), added: { 'a-easy': '2000-01-01T12:00:00Z', 'a-full': '2000-02-01T12:00:00Z' } }), versionsOf);
    expect([...songs.kept]).toEqual(['a-easy']);
    expect([...songs.mastered]).toEqual(['b']);
    expect(songs.added).toEqual({ 'a-easy': '2000-02-01T12:00:00Z' });
  });

  it('ft_1_65.AC5 a piece taken out is put back at its old place with its old put-in time', () => {
    let s: PiecesSettings = withFirstFill(DEFAULT_PIECES_SETTINGS, ['a', 'b', 'c'], at(1));
    const out = takenOut(s, 1, ['b'])!;
    expect(out).toEqual({ n: 1, ids: ['b'], index: 1, added: { b: at(1) } });
    s = withOutOfWorkset(s, 1, ['b']);
    s = withInWorkset(s, 1, 'd', true, at(4));
    s = withPutBack(s, out);
    expect(worksetIds(s, 1)).toEqual(['a', 'b', 'c', 'd']);
    expect(s.worksetAdded?.b).toBe(at(1));
    expect(takenOut(s, 2, ['b'])).toBeNull();
    expect(piecesSettingsSchema.safeParse(s).success).toBe(true);
  });
});
