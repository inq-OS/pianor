// Covers ft_0_10.AC3 and the ft_0_10 reward signals: a piece's XP is saved per pass and never falls when the rules change.
import { describe, expect, it } from 'vitest';
import modifiersJson from '../../../content/curriculum/modifiers.json';
import progressionJson from '../../../content/curriculum/progression.json';
import type { PieceResult } from '../judge/types';
import { parseProgressionConfig, type ProgressionConfig } from './config';
import { loadModifierTable } from './modifiers';
import { deriveProgress, emptyProfile, recordAttempt, type ProfileData } from './profile';

const today: ProgressionConfig = { ...parseProgressionConfig(progressionJson), modifiers: loadModifierTable(modifiersJson) };
/** Every number lower than today's: a tuning that would lower a recomputed piece's XP. */
const lower: ProgressionConfig = {
  ...today,
  xp: { ...today.xp, completion: 5, accuracy: 5, firstTimeBonus: 0, improvementPerStar: 1, replayFactor: 0.05, bothHandsMaxBonus: 0 },
  modifiers: loadModifierTable({ ...modifiersJson, helps: { ...modifiersJson.helps, litKey: { factor: 0.1 } } }),
};

const result = (chartId: string, accuracy: number): PieceResult => ({
  chartId, contentVersion: 1, notes: 20, firstTryCorrect: Math.round(accuracy * 20), mistakes: 0, accuracy, rhythmErrorMs: null,
  hints: { noteNames: 0, fingers: 0 }, bothHands: { notes: 0, together: 0 },
});

function played(): ProfileData {
  let p = emptyProfile('p1', 'Mia', '2026-01-01T00:00:00.000Z');
  const at = (m: number) => new Date(Date.UTC(2026, 0, 2, 10, m));
  p = recordAttempt(p, result('a', 0.6), today, at(0)).profile;
  p = recordAttempt(p, result('a', 0.9), today, at(5)).profile;
  p = recordAttempt(p, result('a', 1), today, at(9), { mode: 'wait', tempoPercent: 100 }, [], ['litKey'], true).profile;
  p = recordAttempt(p, result('b', 1), today, at(12)).profile;
  return p;
}

describe('piece XP survives a change of the rules (golden)', () => {
  it('each pass saves the XP it earned its piece', () => {
    expect(played().attempts.map((a) => a.pieceXp)).toEqual([42, 62, 52, 70]) // 12 + 18 + 12 at 60 %; 20 + 27 + 15; (20 + 30 + 15) x 0.8 for a late key light; 70;
  });

  it('lowering every number in progression.json and modifiers.json changes no piece XP or level', () => {
    const p = played();
    const before = deriveProgress(p, today).pieces;
    const after = deriveProgress(p, lower).pieces;
    expect(after.a!.xp).toBe(before.a!.xp);
    expect(after.b!.xp).toBe(before.b!.xp);
    expect(after.a!.level).toEqual(before.a!.level);
  });

  it('an attempt saved before passes saved their piece XP keeps the XP of the rules of its time', () => {
    const p = played();
    const old: ProfileData = { ...p, attempts: p.attempts.map((a) => { const copy = { ...a }; delete copy.pieceXp; return copy; }) };
    expect(deriveProgress(old, lower).pieces.a!.xp).toBe(deriveProgress(old, today).pieces.a!.xp);
  });
});

describe('the frozen rules of older passes', () => {
  it('keep the rules and star limits of their time: a first pass at 60 % pays 58, its improvement to two stars 62', () => {
    const p = played();
    const old: ProfileData = { ...p, attempts: p.attempts.map((a) => { const copy = { ...a }; delete copy.pieceXp; return copy; }) };
    // 0.6 then 0.9: 20 + 18 + 20 (the old first pass, not scaled) + 20 + 27 + 15 (one more star)
    expect(deriveProgress({ ...old, attempts: old.attempts.slice(0, 2) }, today).pieces.a!.xp).toBe(58 + 62);
  });
});
