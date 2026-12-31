// Covers ft_0_10.AC1, ft_0_16.AC4, ft_Y_06.AC5.
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import progressionJson from '../../../content/curriculum/progression.json';
import fixture from '../../../tests/fixtures/saves/profile.v17.json';
import type { PieceResult } from '../judge/types';
import { starsFor } from '../scoring/stars';
import { parseProgressionConfig } from './config';
import { parseProfile } from './migrate';
import { DEFAULT_PLAY_SETTINGS } from '../judge/playSettings';
import { DEFAULT_STAFF_SETTINGS } from '../layout/staffSettings';
import { DEFAULT_PIECES_SETTINGS } from './pieceSwitch';
import { PROFILE_SCHEMA_VERSION, deriveProgress, emptyProfile, profileSchema, recordAttempt, addExchangeRecord, addPlayedWith, playedWithCharacters, type ProfileData } from './profile';
import { computePassXp, computeXp, type PieceHistory } from './xp';
import modifiersJson from '../../../content/curriculum/modifiers.json';
import { loadModifierTable } from './modifiers';

const config = parseProgressionConfig(progressionJson);
/** A saved record as the game holds it today. */
const todayOf = (raw: unknown) => {
  const parsed = parseProfile(raw, config);
  if (!parsed.ok) throw new Error(parsed.errors.join('; '));
  return parsed.profile;
};
const NOW = new Date('1998-10-05T12:00:00.000Z');
const profile = todayOf(fixture);

const result = (chartId: string, accuracy = 1, extra: Partial<PieceResult> = {}): PieceResult => ({
  chartId, contentVersion: 1, notes: 10, firstTryCorrect: Math.round(accuracy * 10), mistakes: 0, accuracy, rhythmErrorMs: null,
  hints: { noteNames: 0, fingers: 0 }, bothHands: { notes: 0, together: 0 }, ...extra,
});

describe('the save fixture of the last record version (v17), as the game holds it today', () => {
  it('is a valid profile, with the staff settings of the player', () => {
    expect(profile.attempts).toHaveLength(4);
    expect(profile.settings).toEqual({ staff: { lines: 2, barsPerLine: 4 }, play: { mode: 'tempo', scoreView: 'number' }, pieces: { hidden: ['rest-waltz', 'a-piece-that-no-longer-exists'] }, keyboard: { onScreen: false }, barNumbers: { mode: 'every2' }, noteNaming: 'B', staffGap: 'wide', keyLights: { enabled: false, afterWrong: 0 }, earTrainer: { seconds: 2, repeat: false } });
    expect(profile.tugs.map((b) => [b.characterId, b.won, b.xp])).toEqual([['wobble', true, 30], ['wobble', false, 4], ['wobble', true, 30], ['wobble', true, 38], ['wobble', false, 5]]);
  });

  it('folds to 331 XP from the pieces and the tugs, level 3, with a record per piece', () => {
    const progress = deriveProgress(profile, config);
    expect(progress.totalXp).toBe(70 + 25 + 64 + 65 + 30 + 4 + 30 + 38 + 5); // pieces and tugs
    expect(progress.level).toMatchObject({ level: 3, xpIntoLevel: 81 });
    expect(progress.pieces['little-steps']).toEqual({
      // the piece XP is worked out again with today's rules (ft_1_13): 70 + 15, where the save gave the player 70 + 25 then
      completions: 2, xp: 85, level: { level: 2, xpIntoLevel: 35, xpForLevel: 100, progress: 0.35 }, bestStars: 3, bestAccuracy: 1, bestGrade: 5, firstCompletedAt: '1998-10-01T10:00:00.000Z', lastPlayedAt: '1998-10-01T10:05:00.000Z',
    });
    expect(progress.pieces['rest-waltz']).toMatchObject({ completions: 2, bestStars: 3, bestAccuracy: 1 });
  });

  it('stores exactly the XP the rules of its time awarded for those results, in order', () => {
    // recorded before the defaults were made harder; earned XP and stars are never recomputed
    const recordedWith = parseProgressionConfig({ ...progressionJson, xp: { ...progressionJson.xp, replayFactor: 0.5, hintDiscount: { noteNames: 0.25, fingers: 0.25 } } });
    const history = new Map<string, PieceHistory>();
    for (const a of profile.attempts) {
      const previous = history.get(a.pieceId) ?? { completions: 0, bestStars: 0 as const };
      expect(computeXp(a.result, previous, recordedWith), `attempt ${a.n}`).toEqual(a.xp);
      expect(starsFor(a.result.accuracy)).toBe(a.stars);
      history.set(a.pieceId, { completions: previous.completions + 1, bestStars: Math.max(previous.bestStars, a.stars) as 1 | 2 | 3 });
    }
  });
});

describe('profile schema', () => {
  const broken = (mutate: (p: ProfileData) => void) => {
    const copy = structuredClone(profile);
    mutate(copy);
    return profileSchema.safeParse(copy);
  };

  it('rejects attempt numbers out of order and a piece id that does not match the result', () => {
    const outOfOrder = broken((p) => { p.attempts[1]!.n = 5; });
    expect(outOfOrder.success).toBe(false);
    expect(outOfOrder.error?.issues.map((i) => i.message)).toContain('attempt numbers must be 1, 2, 3 ... (found 5 at position 2)');
    expect(broken((p) => { p.attempts[0]!.pieceId = 'other'; }).success).toBe(false);
  });

  it('rejects bad stars, accuracy, negative XP and an empty name', () => {
    expect(broken((p) => { (p.attempts[0] as { stars: number }).stars = 4; }).success).toBe(false);
    expect(broken((p) => { p.attempts[0]!.result.accuracy = 1.5; }).success).toBe(false);
    expect(broken((p) => { p.attempts[0]!.xp.total = -5; }).success).toBe(false);
    expect(broken((p) => { p.name = ''; }).success).toBe(false);
  });

  it('rejects staff settings that are not offered, or missing settings', () => {
    expect(broken((p) => { (p.settings.staff as { lines: unknown }).lines = 5; }).success).toBe(false);
    expect(broken((p) => { (p.settings.staff as { barsPerLine: unknown }).barsPerLine = 'many'; }).success).toBe(false);
    expect(broken((p) => { delete (p as Partial<ProfileData>).settings; }).success).toBe(false);
  });

  it('rejects pieces settings that are not a list of ids, or missing', () => {
    expect(broken((p) => { (p.settings.pieces as { hidden: unknown }).hidden = 'rest-waltz'; }).success).toBe(false);
    expect(broken((p) => { delete (p.settings as Partial<ProfileData['settings']>).pieces; }).success).toBe(false);
  });

  it('ft_Y_12.AC3: the on-screen keyboard setting is on or off, and a player who has never chosen has it on', () => {
    expect(emptyProfile('p', 'P', NOW.toISOString()).settings.keyboard).toEqual({ onScreen: true });
    expect(profile.settings.keyboard).toEqual({ onScreen: false });
    expect(broken((p) => { (p.settings.keyboard as { onScreen: unknown }).onScreen = 'yes'; }).success).toBe(false);
    expect(broken((p) => { delete (p.settings as Partial<ProfileData['settings']>).keyboard; }).success).toBe(false);
  });

  it('ft_0_16.AC7: the bar numbers setting is one of four modes, and a player who has never chosen has them off', () => {
    expect(emptyProfile('p', 'P', NOW.toISOString()).settings.barNumbers).toEqual({ mode: 'off' });
    expect(profile.settings.barNumbers).toEqual({ mode: 'every2' });
    expect(broken((p) => { (p.settings.barNumbers as { mode: unknown }).mode = 'every3'; }).success).toBe(false);
    expect(broken((p) => { delete (p.settings as Partial<ProfileData['settings']>).barNumbers; }).success).toBe(false);
  });

  it('rejects tugs out of order or with negative XP', () => {
    expect(PROFILE_SCHEMA_VERSION).toBe(17);
    expect(fixture.schemaVersion).toBe(17);
    expect(broken((p) => { p.tugs[1]!.n = 5; }).success).toBe(false);
    expect(broken((p) => { p.tugs[0]!.xp = -1; }).success).toBe(false);
  });
});

describe('a new profile', () => {
  it('starts with the default staff settings and an empty log', () => {
    const p = emptyProfile('p1', 'Test', '1998-10-01T00:00:00.000Z');
    expect(p).toMatchObject({ schemaVersion: PROFILE_SCHEMA_VERSION, attempts: [], tugs: [], settings: { staff: DEFAULT_STAFF_SETTINGS, play: DEFAULT_PLAY_SETTINGS, pieces: DEFAULT_PIECES_SETTINGS } });
    expect(profileSchema.safeParse(p).success).toBe(true);
  });

  it('lights the awaited key only after two wrong presses by default', () => {
    expect(emptyProfile('p1', 'Test', '1998-10-01T00:00:00.000Z').settings.keyLights).toEqual({ enabled: false, afterWrong: 2 });
  });
});

describe('recordAttempt', () => {
  const fresh = () => emptyProfile('p1', 'Test', '1998-10-01T00:00:00.000Z');

  it('adds an attempt that gives the player no XP (ft_1_13.AC2) and reports the piece XP as an event', () => {
    const out = recordAttempt(fresh(), result('little-steps'), config, NOW);
    expect(out.attempt).toMatchObject({ n: 1, at: NOW.toISOString(), pieceId: 'little-steps', stars: 3, xp: { kind: 'first', total: 0 } });
    expect(out.profile.attempts).toHaveLength(1);
    expect(out.after.totalXp).toBe(0);
    expect(out.after.pieces['little-steps']).toMatchObject({ xp: 70, completions: 1 });
    expect(out.events).toEqual([expect.objectContaining({ type: 'XpAwarded', pieceId: 'little-steps', stars: 3, xp: expect.objectContaining({ total: 70 }), totalXp: 0, newBest: false, v: 1 })]);
  });

  it('does not change the profile it was given, or earlier attempts', () => {
    const start = fresh();
    const frozen = structuredClone(start);
    const once = recordAttempt(start, result('a'), config, NOW);
    expect(start).toEqual(frozen);
    const twice = recordAttempt(once.profile, result('a'), config, NOW);
    expect(twice.profile.attempts[0]).toEqual(once.attempt);
  });

  it('marks a new personal best only when stars rise on a repeat', () => {
    const first = recordAttempt(fresh(), result('a', 0.5), config, NOW);
    expect(first.events[0]).toMatchObject({ newBest: false });
    const better = recordAttempt(first.profile, result('a', 1), config, NOW);
    expect(better.events[0]).toMatchObject({ newBest: true, xp: { kind: 'improved' } });
    const same = recordAttempt(better.profile, result('a', 1), config, NOW);
    expect(same.events[0]).toMatchObject({ newBest: false });
  });

  it('keeps the best five-star grade a piece has earned and calls a higher grade a new best', () => {
    // 95 and 100 percent are both three saved stars, but four and five of the five the player sees
    const first = recordAttempt(fresh(), result('a', 0.95), config, NOW);
    expect(first.after.pieces['a']).toMatchObject({ bestStars: 3, bestGrade: 4 });
    const perfect = recordAttempt(first.profile, result('a', 1), config, NOW);
    expect(perfect.attempt.stars).toBe(3);
    expect(perfect.events[0]).toMatchObject({ newBest: true, xp: { kind: 'replay' } });
    expect(perfect.after.pieces['a']).toMatchObject({ bestStars: 3, bestGrade: 5 });
    const worse = recordAttempt(perfect.profile, result('a', 0.8), config, NOW);
    expect(worse.events[0]).toMatchObject({ newBest: false });
    expect(worse.after.pieces['a']).toMatchObject({ bestGrade: 5 });
  });

  it('ft_Y_06.AC5 a lit key costs the piece its share of XP, half of it when the key came only after wrong presses', () => {
    const withTable = { ...config, modifiers: loadModifierTable(modifiersJson) };
    const plain = recordAttempt(fresh(), result('a'), withTable, NOW);
    const atOnce = recordAttempt(fresh(), result('a'), withTable, NOW, undefined, [], ['litKey']);
    const late = recordAttempt(fresh(), result('a'), withTable, NOW, undefined, [], ['litKey'], true);
    expect(plain.after.pieces['a']!.xp).toBe(70);
    expect(atOnce.after.pieces['a']!.xp).toBe(42); // 70 x 0.6
    expect(late.after.pieces['a']!.xp).toBe(56); // 70 x 0.8
    expect(late.attempt).toMatchObject({ helps: ['litKey'], litKeyLate: true });
    expect(atOnce.attempt).not.toHaveProperty('litKeyLate');
    expect(late.events[0]).toMatchObject({ type: 'XpAwarded', xp: expect.objectContaining({ total: 56 }) });
    // the saved attempt reads back as it was written, and the fold gives the same XP again
    expect(profileSchema.parse(late.profile).attempts[0]).toEqual(late.attempt);
    expect(deriveProgress(late.profile, withTable).pieces['a']!.xp).toBe(56);
  });

  it('a later change of the rules does not rewrite the player XP awarded before', () => {
    const richer = parseProgressionConfig({ ...progressionJson, xp: { ...progressionJson.xp, completion: 500 } });
    expect(deriveProgress(profile, richer).totalXp).toBe(deriveProgress(profile, config).totalXp);
  });

  it('the player XP and level never move, however attempts come (property, ft_1_13.AC2)', async () => {
    await fc.assert(
      fc.property(
        fc.array(
          fc.tuple(fc.constantFrom('a', 'b', 'c'), fc.double({ min: 0, max: 1, noNaN: true }), fc.integer({ min: 0, max: 10 }), fc.integer({ min: 0, max: 10 })),
          { maxLength: 25 },
        ),
        (plays) => {
          let current = fresh();
          let lastXp = 0;
          let lastLevel = 1;
          for (const [piece, accuracy, names, together] of plays) {
            const played = result(piece, accuracy, { hints: { noteNames: names, fingers: 0 }, bothHands: { notes: 10, together } });
            const out = recordAttempt(current, played, config, NOW);
            expect(out.after.totalXp).toBe(lastXp);
            expect(out.after.level.level).toBeGreaterThanOrEqual(lastLevel);
            expect(out.attempt.n).toBe(current.attempts.length + 1);
            lastXp = out.after.totalXp;
            lastLevel = out.after.level.level;
            current = out.profile;
          }
          expect(profileSchema.safeParse(current).success).toBe(true);
        },
      ),
    );
  });
});

describe('addExchangeRecord', () => {
  const fresh = () => emptyProfile('p1', 'Test', '1998-10-01T00:00:00.000Z');
  const won = { at: NOW.toISOString(), visitor: 'puuvaim', outcome: 'won' as const, turns: [{ pair: 'q', wrong: 0, firstTry: 30, notes: 30, worth: 30, token: 'student' as const, cracked: false }], xp: 30 };

  it('ft_1_21.AC28 a finished exchange is kept and its XP counts, won or lost; a profile without exchanges still loads', () => {
    const turn = { pair: 'p@0-1+2-3', wrong: 2, firstTry: 3, notes: 5, worth: 7.5, token: 'visitor' as const, cracked: true };
    const out = addExchangeRecord(fresh(), { at: NOW.toISOString(), visitor: 'puuvaim', outcome: 'lost', turns: [turn], xp: 5 }, config);
    expect(out.profile.exchanges).toHaveLength(1);
    expect(out.after.totalXp).toBe(out.before.totalXp + 5);
    expect(profileSchema.parse(out.profile).exchanges).toEqual(out.profile.exchanges);
    expect(profileSchema.parse(fresh()).exchanges).toBeUndefined();
  });

  it('ft_1_21.AC28 the same exchange played over and over in a day pays less from the third time, and in full the next day; kept records stay', () => {
    const turns = ['a', 'b'].map((pair) => ({ pair, wrong: 0, firstTry: 8, notes: 8, worth: 8, token: 'student' as const, cracked: false }));
    const at = (iso: string) => ({ at: iso, visitor: 'puuvaim', outcome: 'won' as const, turns, xp: 16 });
    let p = fresh();
    // the player's day is two hours ahead: the last one, late in the evening by the clock of the record, is the next day
    const dayOf = (iso: string) => new Date(Date.parse(iso) + 2 * 3_600_000).toISOString().slice(0, 10);
    for (const iso of ['2000-01-10T08:00:00Z', '2000-01-10T09:00:00Z', '2000-01-10T10:00:00Z', '2000-01-10T11:00:00Z', '2000-01-10T22:30:00Z']) p = addExchangeRecord(p, at(iso), config, dayOf).profile;
    expect(p.exchanges!.map((e) => e.xp)).toEqual([16, 16, 8, 4, 16]);
  });

  it('ft_1_25.AC12 what is played with a character is counted by day; an older save has it in its exchanges and in the rounds a character asked for, never the auto-player\'s', () => {
    const dayOf = (iso: string) => iso.slice(0, 10), round = { kind: 'ember', step: 'one', of: 4, right: 4, wrong: 0, counted: true };
    const old = { ...addExchangeRecord(fresh(), won, config).profile, rounds: [{ ...round, at: '2000-01-02T10:00:00Z', by: 'puuvaim' }, { ...round, at: '2000-01-02T11:00:00Z', by: 'fisherman', auto: true as const }, { ...round, at: '2000-01-02T12:00:00Z' }] };
    expect(Object.keys(playedWithCharacters(old, dayOf))).toEqual(['puuvaim']);
    expect(playedWithCharacters(old, dayOf).puuvaim).toMatchObject({ points: 2 });
    const more = addPlayedWith(old, 'puuvaim', { of: 10, right: 8 }, '2000-01-03T10:00:00Z', dayOf);
    expect(more.playedWith?.puuvaim).toEqual({ points: 2.5, on: '2000-01-03', of: 10, right: 8, worth: 0.5 });
    // once kept, the record alone counts: the lists it was read from drop their oldest
    expect(playedWithCharacters({ ...more, exchanges: [], rounds: [] }, dayOf)).toEqual(more.playedWith);
  });

  it('ft_1_21.AC9 an old save\'s tugs keep their XP, and an exchange adds to it', () => {
    const tug = { n: 1, at: '1998-10-01T10:00:00.000Z', characterId: 'puuvaim', pieceId: 'little-steps', won: false, potentialXp: 30, exchanges: 1, xp: 4 };
    const old = profileSchema.parse({ ...fresh(), tugs: [tug] });
    const out = addExchangeRecord(old, won, config);
    expect([out.before.totalXp, out.after.totalXp]).toEqual([4, 34]);
    expect(out.profile.tugs).toEqual([tug]);
  });

  it('an exchange that crosses a level reports the level-up, and keeps piece records apart', () => {
    const out = addExchangeRecord(addExchangeRecord(fresh(), { ...won, turns: [{ ...won.turns[0]!, firstTry: 90, notes: 90, worth: 90 }] }, config).profile, won, config);
    expect(out.events.map((e) => e.type)).toEqual(['LevelUp']);
    expect(out.after.pieces).toEqual({});
  });

  it('does not change the profile it was given', () => {
    const start = fresh();
    const frozen = structuredClone(start);
    addExchangeRecord(start, won, config);
    expect(start).toEqual(frozen);
  });
});

describe('a Tempo pass is graded by its play score (ft_0_10 reward signals)', () => {
  const offBeat = result('tempo-piece', 1, { timing: { played: 10, onTime: 0, early: 0, late: 10, missed: 0, meanAbsErrorMs: 200, score: 0 } });

  it('saves the grade, takes its stars from it and shows its five-star grade', () => {
    const { attempt, after } = recordAttempt(emptyProfile('p', 'P', NOW.toISOString()), offBeat, config, NOW, { mode: 'tempo', tempoPercent: 100 });
    expect(attempt).toMatchObject({ stars: 1, grade: 0.7 });
    expect(after.pieces['tempo-piece']).toMatchObject({ bestAccuracy: 0.7, bestGrade: 1 });
  });

  it('a Wait pass saves no grade: it is its accuracy', () => {
    const { attempt } = recordAttempt(emptyProfile('p', 'P', NOW.toISOString()), result('w', 0.8), config, NOW);
    expect(attempt.grade).toBeUndefined();
  });
});

describe('the consistency bonus (ft_0_10 reward signals)', () => {
  it('a piece pays it once, on the pass that first makes it retained with clean passes on 3 days', () => {
    let p = emptyProfile('p', 'P', NOW.toISOString());
    const paid: number[] = [];
    for (const day of ['1998-10-01', '1998-10-01', '1998-10-02', '1998-10-03', '1998-10-04']) {
      const outcome = recordAttempt(p, result('steady'), config, new Date(`${day}T10:00:00.000Z`));
      paid.push(outcome.attempt.pieceXp! - computePassXp(result('steady'), { completions: p.attempts.length, bestStars: p.attempts.length ? 3 : 0 }, config, 100).total);
      p = outcome.profile;
    }
    expect(paid).toEqual([0, 0, 0, config.xp.consistencyBonus, 0]);
  });
});
