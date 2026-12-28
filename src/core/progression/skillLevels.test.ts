import { describe, expect, it } from 'vitest';
import type { PieceResult } from '../judge/types';
import { parseProgressionConfig } from './config';
import progressionJson from '../../../content/curriculum/progression.json';
import { addTrainerXp, addExchangeRecord, deriveProgress, emptyProfile, payExercise, payLine, profileSchema, recordAttempt, type ProfileData } from './profile';
import { SKILL_AXES } from './skillChart';
import { skillOfItem, skillOfLadder, skillOfTopic, skillStanding, trainedXp, type SkillStandings } from './skillLevels';

const config = parseProgressionConfig(progressionJson);
const DAY = '1998-10-26';
const RIGHT = { how: 'right', full: 10 } as const;
const profile = (): ProfileData => emptyProfile('p1', 'Test', '1998-10-26T10:00:00Z');
const sum = (skills: SkillStandings) => SKILL_AXES.reduce((total, skill) => total + skills[skill].xp, 0);
const result = (chartId: string): PieceResult => ({
  chartId, contentVersion: 1, notes: 20, firstTryCorrect: 20, mistakes: 0, accuracy: 1, rhythmErrorMs: null, hints: { noteNames: 0, fingers: 0 }, bothHands: { notes: 0, together: 0 },
});

describe('the six skills (ft_1_79)', () => {
  it('ft_1_79.AC1 every exercise, lesson, topic and ladder trains one skill', () => {
    expect(['note:60', 'steady:x', 'slow:x', 'shape:0_major_scale_RH', 'touch:portato_RH', 'joined:x', 'ear:up7', 'slip:a:1', 'byear:x', 'chord:C-major', 'pair:C>F', 'modes:x', 'tune:values:3', 'tune:reading-c4:2', 'piece:a', 'tug:fox:a'].map(skillOfItem))
      .toEqual(['reading', 'rhythm', 'rhythm', 'technique', 'technique', 'technique', 'ear', 'ear', 'ear', 'theory', 'theory', 'theory', 'rhythm', 'reading', 'repertoire', 'repertoire']);
    expect(['B1', 'C2', 'E2', 'O1', 'P3'].map(skillOfTopic)).toEqual(['reading', 'rhythm', 'theory', 'ear', 'technique']);
    expect(['reading-g2', 'values', 'intervals', 'ear', 'hands'].map(skillOfLadder)).toEqual(['reading', 'rhythm', 'reading', 'ear', 'technique']);
  });

  it('ft_1_79.AC1 all XP goes into the skills, whatever paid it', () => {
    let p = payExercise(profile(), 'note:60', RIGHT, 1, DAY, config).profile;
    p = payExercise(p, 'ear:up7', { ...RIGHT, full: 10.6 }, 1, DAY, config).profile;
    p = payLine(p, 'recall:a', { notes: [60, 64, 67], ms: [0, 1000, 2000], misses: 0 }, DAY, config, 'rhythm').profile;
    p = addTrainerXp(p, 'technique', 33.3, config).profile;
    p = addExchangeRecord(p, { at: '1998-10-26T10:00:00Z', visitor: 'puuvaim', outcome: 'won', turns: [{ pair: 'q', wrong: 0, firstTry: 30, notes: 30, worth: 30, token: 'student' as const, cracked: false }], xp: 30 }, config).profile;
    const { skills, totalXp } = deriveProgress(p, config);
    expect(sum(skills)).toBe(totalXp);
    expect([skills.reading.xp, skills.ear.xp]).toEqual([10, 10]);
    expect(skills.technique.xp).toBeGreaterThanOrEqual(33);
    expect(skills.repertoire.xp).toBeGreaterThan(0);
    expect(profileSchema.parse(JSON.parse(JSON.stringify(p)))).toEqual(p);
  });

  it('ft_1_79.AC1 a piece in Tempo mode trains the beat as well: half of its XP is rhythm', () => {
    const xp = { kind: 'first', completion: 0, accuracy: 0, bonus: 0, replayFactor: 1, hintFactor: 1, bothHandsMultiplier: 1, total: 25 } as never;
    const wait = recordAttempt(profile(), result('a'), config, new Date('1998-10-26T10:00:00Z')).profile;
    const as = (mode: 'wait' | 'tempo') => deriveProgress({ ...wait, attempts: wait.attempts.map((a) => ({ ...a, xp, play: { mode, tempoPercent: 100 } })) }, config).skills;
    expect([as('wait').rhythm.xp, as('wait').repertoire.xp]).toEqual([0, 25]);
    expect([as('tempo').rhythm.xp, as('tempo').repertoire.xp]).toEqual([12, 13]);
  });

  it('ft_1_79.AC1 an exchange with a character trains the concept its phrases were made for', () => {
    const turn = { pair: 'x', wrong: 0, firstTry: 4, notes: 4, token: 'student', cracked: false } as const;
    const exchanged = (ladder?: string) => deriveProgress({ ...profile(), exchanges: [{ at: '1998-10-26T10:00:00Z', visitor: 'v', outcome: 'won', turns: [{ ...turn, ...(ladder ? { made: { ladder, level: 2 } } : {}) }], xp: 9 }] }, config).skills;
    expect(exchanged('intervals').reading.xp).toBe(9);
    expect(exchanged('values').rhythm.xp).toBe(9);
    expect(exchanged().repertoire.xp).toBe(9);
  });

  it('ft_1_79.AC2 a level takes 50 XP more than the one before, with no last one', () => {
    expect([0, 49, 50, 149, 150, 300].map((xp) => skillStanding(xp).level)).toEqual([1, 1, 2, 2, 3, 4]);
    expect(skillStanding(160)).toEqual({ xp: 160, level: 3, intoLevel: 10, forLevel: 150 });
    expect(skillStanding(100_000).level).toBeGreaterThan(60);
  });

  it('ft_1_79.AC3 XP from before the skills is shared out by what was answered, all of it, once', () => {
    const items = { 'note:60': { n: 30, day: DAY, today: 1 }, 'chord:C-major': { n: 10, day: DAY, today: 1 }, 'piece:a': { n: 90, day: DAY, today: 1 } };
    const old: ProfileData = { ...profile(), trainerXp: 101, trainerItems: items };
    expect(trainedXp(old)).toEqual({ reading: 76, rhythm: 0, technique: 0, ear: 0, theory: 25, repertoire: 0 });
    // the next answers are to chords only: they take nothing from reading
    let p = old;
    for (let i = 0; i < 50; i++) p = payExercise(p, 'chord:D-minor', RIGHT, 1, DAY, config).profile;
    expect(trainedXp(p)).toMatchObject({ reading: 76, theory: 35 });
    expect(p.trainerXp).toBe(111);
  });

  it('ft_1_79.AC3 an exchange won or a piece played before the next exercise takes nothing from an older save\'s skills', () => {
    const old: ProfileData = { ...profile(), trainerXp: 300, trainerItems: { 'note:60': { n: 5, day: DAY, today: 1 } } };
    let p = recordAttempt(old, result('a'), config, new Date('1998-10-26T10:00:00Z')).profile;
    for (let i = 0; i < 5; i++) p = addExchangeRecord(p, { at: '1998-10-26T10:00:00Z', visitor: 'puuvaim', outcome: 'won', turns: [{ pair: 'q', wrong: 0, firstTry: 30, notes: 30, worth: 30, token: 'student' as const, cracked: false }], xp: 30 }, config).profile;
    expect(deriveProgress(p, config).skills.reading).toEqual(deriveProgress(old, config).skills.reading);
  });

  it('ft_1_79.AC3 a save that kept no answers has its trainer XP in reading', () => {
    expect(trainedXp({ ...profile(), trainerXp: 40 })).toMatchObject({ reading: 40, theory: 0 });
  });

  it('ft_1_79.AC4 a skill that rises says which one and from where to where', () => {
    const near = addTrainerXp(profile(), 'ear', 49, config);
    expect(near.rises).toEqual([]);
    expect(addTrainerXp(near.profile, 'reading', 1, config).rises).toEqual([]);
    expect(addTrainerXp(near.profile, 'ear', 101, config).rises).toEqual([{ skill: 'ear', from: 1, to: 3 }]);
  });
});
