// Covers ft_1_13.AC1, ft_1_13.AC2, ft_1_13.AC3.
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import progressionJson from '../../../content/curriculum/progression.json';
import fixture from '../../../tests/fixtures/saves/profile.v17.json';
import type { PieceResult } from '../judge/types';
import { parseProgressionConfig } from './config';
import { parseProfile } from './migrate';
import { deriveProgress, emptyProfile, profileSchema, recordAttempt, addExchangeRecord } from './profile';
import { computePassXp, levelForXp } from './xp';

const config = parseProgressionConfig(progressionJson);
/** A saved record as the game holds it today. */
const todayOf = (raw: unknown) => {
  const parsed = parseProfile(raw, config);
  if (!parsed.ok) throw new Error(parsed.errors.join('; '));
  return parsed.profile;
};
const NOW = new Date('1998-11-01T12:00:00.000Z');
const fresh = () => emptyProfile('p1', 'Test', '1998-10-01T00:00:00.000Z');
const result = (chartId: string, accuracy = 1): PieceResult => ({
  chartId, contentVersion: 1, notes: 10, firstTryCorrect: Math.round(accuracy * 10), mistakes: 0, accuracy, rhythmErrorMs: null,
  hints: { noteNames: 0, fingers: 0 }, bothHands: { notes: 0, together: 0 },
});

const exchange = (xp: number) => ({ at: NOW.toISOString(), visitor: 'puuvaim', outcome: 'won' as const, turns: [{ pair: 'q', wrong: 0, firstTry: 8, notes: 8, worth: xp - 5, token: 'student' as const, cracked: false }], xp });

describe('piece XP and piece level (ft_1_13)', () => {
  it('ft_1_13.AC1: a piece earns the ft_0_10 XP of each of its passes, and its level comes from the piece curve', () => {
    let profile = fresh();
    for (const accuracy of [0.5, 1, 1]) profile = recordAttempt(profile, result('a', accuracy), config, NOW).profile;
    profile = recordAttempt(profile, result('b'), config, NOW).profile;
    const expected =
      computePassXp(result('a', 0.5), { completions: 0, bestStars: 0 }, config, 100).total +
      computePassXp(result('a', 1), { completions: 1, bestStars: 1 }, config, 100).total +
      computePassXp(result('a', 1), { completions: 2, bestStars: 3 }, config, 100).total;
    const record = deriveProgress(profile, config).pieces['a']!;
    expect(record.xp).toBe(expected);
    expect(record.level).toEqual(levelForXp(expected, config.pieceLevels));
    expect(deriveProgress(profile, config).pieces['b']!.xp).toBe(70);
  });

  it('ft_1_13.AC1: is a pure function of the history: the same attempts give the same piece XP, saved XP or not', () => {
    const saved = todayOf(fixture);
    const once = deriveProgress(saved, config).pieces;
    expect(deriveProgress(structuredClone(saved), config).pieces).toEqual(once);
    for (const record of Object.values(once)) expect(record.xp).toBeGreaterThan(0);
  });

  it('ft_1_13.AC2: a pass with no measure of its play pays the player nothing, and reports the piece XP it earned', () => {
    const out = recordAttempt(fresh(), result('a'), config, NOW);
    expect(out.after.totalXp).toBe(0);
    expect(out.attempt.xp.total).toBe(0);
    expect(out.events).toEqual([expect.objectContaining({ type: 'XpAwarded', pieceId: 'a', xp: expect.objectContaining({ total: 70 }), totalXp: 0 })]);
    expect(out.events[0]).toMatchObject({ piece: { xp: 70, before: { level: 1 }, after: levelForXp(70, config.pieceLevels) } });
  });

  it('ft_1_13.AC2: XP saved before is kept, and exchanges still add player XP', () => {
    const saved = todayOf(fixture);
    const before = deriveProgress(saved, config).totalXp;
    const played = recordAttempt(saved, result('little-steps'), config, NOW);
    expect(played.after.totalXp).toBe(before);
    const fought = addExchangeRecord(played.profile, exchange(30), config);
    expect(fought.after.totalXp).toBe(before + 30);
  });

  it('ft_1_13.AC3: a level-up announces no unlocked pieces: player levels lock no piece', () => {
    const out = addExchangeRecord(fresh(), exchange(300), config);
    expect(out.events.map((e) => e.type)).toEqual(['LevelUp', 'SkillLevelUp']);
  });

  it('ft_1_13.AC1: piece XP and level never go down, and the player XP never moves, however passes come (property)', async () => {
    await fc.assert(
      fc.property(fc.array(fc.tuple(fc.constantFrom('a', 'b'), fc.double({ min: 0, max: 1, noNaN: true })), { maxLength: 20 }), (plays) => {
        let profile = fresh();
        for (const [piece, accuracy] of plays) {
          const out = recordAttempt(profile, result(piece, accuracy), config, NOW);
          const was = out.before.pieces[piece];
          const now = out.after.pieces[piece]!;
          expect(now.xp).toBeGreaterThan(was?.xp ?? 0);
          expect(now.level.level).toBeGreaterThanOrEqual(was?.level.level ?? 1);
          expect(out.after.totalXp).toBe(0);
          profile = out.profile;
        }
        expect(profileSchema.safeParse(profile).success).toBe(true);
      }),
    );
  });
});
