// Covers ft_0_18.AC8, ft_Y_06.AC6, ft_1_32.AC6, ft_1_11.AC1, ft_0_10.AC6, ft_1_02c.AC1, ft_1_02c.AC3, ft_1_02c.AC4, core_14.AC2, ft_1_39.AC5, core_15.AC3, ft_1_62.AC13.
import { describe, expect, it } from 'vitest';
import profileV1 from '../fixtures/saves/profile.v1.json';
import progressionJson from '../../content/curriculum/progression.json';
import type { PieceResult } from '../../src/core/judge';
import { ProfileRepository, parseProgressionConfig, type BarPlay, type KeyValueStore } from '../../src/core/progression';
import type { ExerciseAnswer } from '../../src/core/progression/exercisePay';
import { DEFAULT_STUDENT_LOOK } from '../../src/core/character/studentLook';
import modifiersJson from '../../content/curriculum/modifiers.json';
import { loadModifierTable } from '../../src/core/progression/modifiers';
import { DEFAULT_LEARN_SETTINGS, START_PROGRESS } from '../../src/core/learn/progress';
import { webPlayerLock, type LockRequester } from '../../src/io/storage/playerLock';
import { ProfileService } from '../../src/game/profile/ProfileService';
import { MemoryStore } from '../../src/io/storage/MemoryStore';
import { chartWith } from '../helpers/charts';
import { compilePiece } from '../../src/core/piece/compile';
import { setLanguage, showTextOf } from '../../src/core/text/language';

const config = parseProgressionConfig(progressionJson);
const CATALOGUE = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];

const result = (chartId: string, accuracy = 1): PieceResult => ({
  chartId, contentVersion: 1, notes: 10, firstTryCorrect: Math.round(accuracy * 10), mistakes: 0, accuracy, rhythmErrorMs: null,
  hints: { noteNames: 0, fingers: 0 }, bothHands: { notes: 0, together: 0 },
});

async function setup(store: KeyValueStore = new MemoryStore(), today = () => new Date('1998-10-05T12:00:00.000Z')) {
  let tick = 0;
  const repository = new ProfileRepository(store, config, {
    now: () => new Date(Date.UTC(1998, 9, 5, 10, tick++)),
    idFactory: (() => { let n = 0; return () => `id-${++n}`; })(),
  });
  const service = await ProfileService.create({ repository, config, catalogue: () => CATALOGUE, now: today });
  return { service, store, repository };
}

describe('ProfileService', () => {
  it('ft_1_07.AC18 the student\'s look is each player\'s own, the default until one is chosen, and is kept over a restart', async () => {
    const store = new MemoryStore();
    const { service } = await setup(store);
    expect(await service.createPlayer('ANNA')).toBe('ok');
    expect(service.studentLook).toEqual(DEFAULT_STUDENT_LOOK);
    const look = { hat: 'tricorn', stripes: 'moss', hair: 'plaits', hairColour: 'auburn' } as const;
    expect(await service.updateStudentLook(look)).toBe(true);
    expect((await setup(store)).service.studentLook).toEqual(look);
    expect(await service.createPlayer('MARI')).toBe('ok');
    expect(service.studentLook).toEqual(DEFAULT_STUDENT_LOOK);
  });

  it('ft_1_25.AC12 the bars, exchanges, rounds and other notes played with a character count for it over a restart, the auto-player\'s and those of nobody do not', async () => {
    const store = new MemoryStore();
    const { service } = await setup(store);
    const bar = { pieceId: 'a', contentVersion: 1, bar: 0, hand: 'right', at: '1998-10-05T12:00:00.000Z', notes: 5, firstTry: 5, wrong: 0, mode: 'wait', tempoPercent: 100 } as unknown as BarPlay;
    await service.recordBarPlays([bar]);
    expect(service.playedWith).toEqual({});
    await service.recordBarPlays([bar, { ...bar, bar: 1, auto: true }], 'fisherman');
    await service.logRound({ kind: 'ember', step: 'one', of: 4, right: 4, wrong: 0, counted: true, by: 'puuvaim' });
    await service.completeExchange({ at: '1998-10-05T10:00:00Z', visitor: 'puuvaim', outcome: 'lost', turns: [{ pair: 'q', wrong: 6, firstTry: 0, notes: 6, worth: 0, token: 'visitor', cracked: false }], xp: 0 });
    await service.playedWithCharacter('scholar', { of: 3, right: 3 });
    service.autoPlayedWithin = () => true;
    await service.playedWithCharacter('scholar', { of: 30, right: 30 });
    await service.logRound({ kind: 'ember', step: 'one', of: 4, right: 4, wrong: 0, counted: true, by: 'scholar' });
    const { playedWith } = (await setup(store)).service;
    expect(playedWith).toMatchObject({ fisherman: { points: 1, of: 5 }, puuvaim: { points: 1, of: 10, right: 4 }, scholar: { points: 0, of: 3 } });
  });

  it('core_16.AC9 the rounds of a trainer are First sight\'s counted passages, the ear trainer\'s sessions and the rhythm trainer\'s whole rounds, for the player in play and any other', async () => {
    const { service } = await setup();
    const id = service.profile.id;
    expect(await service.trainerRoundsOf(id)).toEqual({ sight: 0, ear: 0, rhythm: 0 });
    const passage = { at: '1998-10-05T10:00:00.000Z', day: '1998-10-05', seed: 's', frame: { level: 1, bars: 2, bpm: 60, climb: 0 as const }, focus: 'plain', level: 1, cover: 'none' as const, notes: 4, rightOnTime: 4, beats: 8, beatsKept: 8, slips: 0, recovered: 0, xp: 1 };
    await service.saveSight({ ...service.sightLog, passages: [passage, passage] });
    const session = { at: '1998-10-05T10:00:00.000Z', ms: 1000, items: 9, firstTry: 8, xp: 20, best: 6 };
    await service.addTrainerSession({ trainer: 'ear', ...session });
    await service.addTrainerSession({ trainer: 'note', ...session });
    await service.saveRhythm({ rounds: 2, clean: {} });
    expect(await service.trainerRoundsOf(id)).toEqual({ sight: 2, ear: 1, rhythm: 2 });
    expect(await service.createPlayer('ANNA')).toBe('ok');
    expect(service.profile.id).not.toBe(id);
    expect(await service.trainerRoundsOf(id)).toEqual({ sight: 2, ear: 1, rhythm: 2 });
  });

  it('ft_1_49.AC10 a piece\'s first sight is kept once with its evidence for sight-reading, pays nothing and is no passage', async () => {
    const { service } = await setup();
    const sight = { piece: 'a', at: '1998-10-05T10:00:00.000Z', day: '1998-10-05', tempoPercent: 100, notes: 10, right: 7 };
    expect(service.isUnseen('a')).toBe(true);
    expect(await service.keepPieceSight(sight)).toBe(true);
    expect(await service.keepPieceSight({ ...sight, right: 10 })).toBe(true);
    expect(service.isUnseen('a')).toBe(false);
    expect(service.pieceSight('a')).toEqual(sight);
    expect(service.sightLog.passages).toEqual([]);
    expect(service.progress.totalXp).toBe(0);
    const { evidence } = await service.knowledge();
    expect(evidence).toEqual([{ at: sight.at, topics: ['Q3'], source: 'piece', ref: 'a#sight', items: 10, firstTry: 7 }]);
    const axis = (await service.skillChartOf(service.profile.id))!.axes.find((a) => a.axis === 'sight')!;
    expect(axis).toMatchObject({ estimated: false, opens: 'sight' });
    await service.completePiece(result('b'));
    expect(service.isUnseen('b')).toBe(false);
  });

  it('ft_1_62.AC13 a player\'s map records are of the piece asked for, else the one in hand, else the one being learned, for the player in play and any other', async () => {
    const { service } = await setup();
    const id = service.profile.id;
    expect(await service.pieceRecordsOf(id)).toMatchObject({ piece: undefined, kept: START_PROGRESS, practice: [] });
    const progress = { ...START_PROGRESS, step: 2, lastDay: '1998-10-05' };
    await service.saveLearnProgress('a', progress);
    expect(await service.pieceRecordsOf(id)).toMatchObject({ piece: 'a', kept: { step: 2 } });
    await service.holdPiece('b');
    expect(await service.pieceRecordsOf(id)).toMatchObject({ piece: 'b', kept: START_PROGRESS });
    expect(await service.createPlayer('ANNA')).toBe('ok');
    expect(await service.pieceRecordsOf(id)).toMatchObject({ piece: 'b', kept: START_PROGRESS });
    expect(await service.pieceRecordsOf(id, 'a')).toMatchObject({ piece: 'a', kept: { step: 2 } });
    expect(await service.pieceRecordsOf(service.profile.id)).toMatchObject({ piece: undefined });
    expect(await service.pieceRecordsOf('nobody')).toBeNull();
  });

  it('ft_1_07.AC1: a new install makes no player, and nothing is written until the first name is given', async () => {
    const store = new MemoryStore();
    const repository = new ProfileRepository(store, config, { idFactory: (() => { let n = 0; return () => `id-${++n}`; })() });
    const service = await ProfileService.create({ repository, config, catalogue: () => CATALOGUE, askFirstPlayer: true });
    expect(service.needsFirstPlayer).toBe(true);
    expect(service.profiles).toEqual([]);
    // a change before the name holds in memory only: the stand-in never becomes a saved player
    expect(await service.updateStaffSettings({ lines: 1 })).toBe(false);
    expect(await service.setPieceOn('a', false)).toMatchObject({ saved: false });
    expect(await service.saveWorld(service.profile.id, { flags: ['intro.started'], items: [], met: {}, teacherVisits: [] })).toBe(false);
    expect(await store.keys('')).toEqual([]);
    expect(await service.createPlayer('ANNA')).toBe('ok');
    expect(service.needsFirstPlayer).toBe(false);
    expect(service.profile.name).toBe('ANNA');
    expect(service.profiles.map((p) => p.name)).toEqual(['ANNA']);
    // the next start finds that one player and asks nothing
    const again = await ProfileService.create({ repository, config, catalogue: () => CATALOGUE, askFirstPlayer: true });
    expect(again.needsFirstPlayer).toBe(false);
    expect(again.profile.name).toBe('ANNA');
  });

  it('ft_1_07.AC1: a start whose only saves cannot be read makes no player either: it asks for a name and keeps the damaged save', async () => {
    const store = new MemoryStore();
    await store.set('pianor/v1/player/old/profile', '{ not json');
    const repository = new ProfileRepository(store, config, { idFactory: (() => { let n = 0; return () => `id-${++n}`; })() });
    const service = await ProfileService.create({ repository, config, catalogue: () => CATALOGUE, askFirstPlayer: true });
    expect(service.needsFirstPlayer).toBe(true);
    expect(service.profiles).toEqual([]);
    expect(service.damaged.map((d) => d.id)).toEqual(['old']);
    expect((await store.keys('pianor/v1/player/')).filter((k) => !k.startsWith('pianor/v1/player/old/'))).toEqual([]);
  });

  it("ft_1_07.AC1: an old single-player record is that player's save: it opens as the player and is never asked a name", async () => {
    const store = new MemoryStore();
    await store.set('pianor/v1/profile/old', JSON.stringify({ ...profileV1, id: 'old' }));
    const repository = new ProfileRepository(store, config);
    const service = await ProfileService.create({ repository, config, catalogue: () => CATALOGUE, askFirstPlayer: true });
    expect(service.needsFirstPlayer).toBe(false);
    expect(service.profiles).toHaveLength(1);
    expect(service.damaged).toEqual([]);
  });

  it('starts with a fresh "Player 1" at level 1 with nothing finished', async () => {
    const { service } = await setup();
    expect(service.profile.name).toBe('Player 1');
    expect(service.progress).toMatchObject({ totalXp: 0, level: { level: 1 } });
    expect(service.recordFor('a')).toBeUndefined();
    expect(service.profiles.map((p) => p.name)).toEqual(['Player 1']);
  });

  it('a second "New player" tap while the first is still saving makes no second player', async () => {
    const { service } = await setup();
    await Promise.all([service.createPlayer(), service.createPlayer()]);
    expect(service.profiles.map((p) => p.name)).toEqual(['Player 1', 'Player 2']);
  });

  it('ft_1_13.AC2: finishing a piece earns the piece XP, not the player, keeps the record and reports the events', async () => {
    const { service } = await setup();
    const outcome = await service.completePiece(result('a'));
    expect(outcome.saved).toBe(true);
    expect(outcome.events.map((e) => e.type)).toEqual(['XpAwarded']);
    expect(outcome.after.totalXp).toBe(0);
    expect(service.progress.totalXp).toBe(0);
    expect(service.recordFor('a')).toMatchObject({ completions: 1, bestStars: 3, xp: 70 });
  });

  it('ft_1_13.AC3: practice never levels the player up, so it announces no level and no piece', async () => {
    const { service } = await setup();
    await service.completePiece(result('a'));
    const outcome = await service.completePiece(result('b'));
    expect(outcome.events.map((e) => e.type)).toEqual(['XpAwarded']);
    expect(service.progress.level.level).toBe(1);
  });

  it('progress survives a restart on the same storage', async () => {
    const store = new MemoryStore();
    const first = (await setup(store)).service;
    await first.completePiece(result('a', 0.8));
    const second = (await setup(store)).service;
    expect(second.profile.id).toBe(first.profile.id);
    expect(second.recordFor('a')?.xp).toBe(56); // a first pass at 80 %: (20 + 20) x 0.8 + 24
    expect(second.recordFor('a')?.bestStars).toBe(2);
  });

  it('keeps the attempt for this session and says so when the save fails', async () => {
    const store = new MemoryStore();
    const { service } = await setup(store);
    store.set = () => Promise.reject(new Error('QuotaExceededError'));
    const outcome = await service.completePiece(result('a'));
    expect(outcome.saved).toBe(false);
    expect(service.recordFor('a')?.xp).toBe(70);
  });

  it('adds players, switches between them, and keeps their progress apart', async () => {
    const { service } = await setup();
    await service.completePiece(result('a'));
    await service.createPlayer();
    expect(service.profile.name).toBe('Player 2');
    expect(service.progress.totalXp).toBe(0);
    expect(service.profiles.map((p) => p.name)).toEqual(['Player 1', 'Player 2']);
    await service.completePiece(result('b'));

    await service.switchToNext();
    expect(service.profile.name).toBe('Player 1');
    expect(service.recordFor('a')?.xp).toBe(70);
    await service.switchToNext();
    expect(service.profile.name).toBe('Player 2');
    expect(service.recordFor('b')?.xp).toBe(70);
    expect(service.recordFor('a')).toBeUndefined();
  });

  it('switching with one player does nothing, and switching to a missing player fails quietly', async () => {
    const { service } = await setup();
    await service.switchToNext();
    expect(service.profile.name).toBe('Player 1');
    expect(await service.switchTo('nope')).toBe('unreadable');
    expect(service.profile.name).toBe('Player 1');
  });

  it('the active player is remembered across restarts', async () => {
    const store = new MemoryStore();
    const first = (await setup(store)).service;
    await first.createPlayer('Sam');
    const second = (await setup(store)).service;
    expect(second.profile.name).toBe('Sam');
  });

  it('exports the active player and imports it as a new or replacing player', async () => {
    const { service } = await setup();
    await service.completePiece(result('a'));
    const text = await service.exportActive();

    const other = (await setup()).service; // another device
    expect(await other.importPlayer(text, 'new')).toEqual({ ok: true });
    expect(other.recordFor('a')?.xp).toBe(70);
    expect(other.profiles).toHaveLength(2);

    await other.completePiece(result('b'));
    expect(await other.importPlayer(text, 'replace')).toEqual({ ok: true });
    expect(other.recordFor('a')?.xp).toBe(70);
    expect(other.recordFor('b')).toBeUndefined();
  });

  it('a new player starts with the default staff settings: two lines, bars chosen automatically', async () => {
    const { service } = await setup();
    expect(service.staffSettings).toEqual({ lines: 2, barsPerLine: 'auto' });
  });

  it('changed staff settings are saved, survive a restart, and belong to the player who changed them', async () => {
    const store = new MemoryStore();
    const { service } = await setup(store);
    expect(await service.updateStaffSettings({ lines: 2 })).toBe(true);
    expect(await service.updateStaffSettings({ barsPerLine: 4 })).toBe(true);
    expect(service.staffSettings).toEqual({ lines: 2, barsPerLine: 4 });

    await service.createPlayer();
    expect(service.staffSettings).toEqual({ lines: 2, barsPerLine: 'auto' });
    await service.updateStaffSettings({ lines: 'all' });

    const restarted = (await setup(store)).service; // the second player is active
    expect(restarted.staffSettings).toEqual({ lines: 'all', barsPerLine: 'auto' });
    await restarted.switchToNext();
    expect(restarted.profile.name).toBe('Player 1');
    expect(restarted.staffSettings).toEqual({ lines: 2, barsPerLine: 4 });
  });

  it('ft_Y_12.AC3: the on-screen keyboard is shown for a new player, a hidden one is saved, survives a restart, and belongs to its player', async () => {
    const store = new MemoryStore();
    const { service } = await setup(store);
    expect(service.keyboardSettings).toEqual({ onScreen: true });
    expect(await service.updateKeyboardSettings({ onScreen: false })).toBe(true);
    expect(service.keyboardSettings).toEqual({ onScreen: false });

    await service.createPlayer();
    expect(service.keyboardSettings).toEqual({ onScreen: true });

    const restarted = (await setup(store)).service; // the second player is active
    expect(restarted.keyboardSettings).toEqual({ onScreen: true });
    await restarted.switchToNext();
    expect(restarted.profile.name).toBe('Player 1');
    expect(restarted.keyboardSettings).toEqual({ onScreen: false });
  });

  it('tells its listeners when the keyboard choice may have changed: a new choice, a new player, another player', async () => {
    const { service } = await setup(new MemoryStore());
    const seen: boolean[] = [];
    service.onKeyboardSettings(() => seen.push(service.keyboardSettings.onScreen));
    await service.updateKeyboardSettings({ onScreen: false });
    await service.createPlayer();
    await service.switchToNext();
    expect(seen).toEqual([false, true, false]);
  });

  it('ft_Y_12.AC3: the keyboard choice is kept for this session when the save fails, and an invalid one is refused', async () => {
    const store = new MemoryStore();
    const { service } = await setup(store);
    const set = store.set.bind(store);
    store.set = () => Promise.reject(new Error('QuotaExceededError'));
    expect(await service.updateKeyboardSettings({ onScreen: false })).toBe(false);
    expect(service.keyboardSettings).toEqual({ onScreen: false });
    store.set = set;
    await expect(service.updateKeyboardSettings({ onScreen: 'no' as never })).rejects.toThrow();
    expect(service.keyboardSettings).toEqual({ onScreen: false });
  });

  it('keeps changed settings for this session and says so when the save fails, and never saves invalid ones', async () => {
    const store = new MemoryStore();
    const { service } = await setup(store);
    const set = store.set.bind(store);
    store.set = () => Promise.reject(new Error('QuotaExceededError'));
    expect(await service.updateStaffSettings({ lines: 2 })).toBe(false);
    expect(service.staffSettings.lines).toBe(2);
    store.set = set;
    await expect(service.updateStaffSettings({ lines: 5 as never })).rejects.toThrow();
    expect(service.staffSettings.lines).toBe(2);
  });

  it('play mode and bar numbers are saved per player, survive a restart, and an invalid choice is refused', async () => {
    const store = new MemoryStore();
    const { service } = await setup(store);
    expect(service.playSettings).toEqual({ mode: 'wait', scoreView: 'colour' });
    expect(service.barNumberSettings).toEqual({ mode: 'off' });
    expect(await service.updatePlaySettings({ mode: 'tempo' })).toBe(true);
    expect(await service.updateBarNumberSettings({ mode: 'every2' })).toBe(true);
    await expect(service.updatePlaySettings({ mode: 'fast' as never })).rejects.toThrow();
    await expect(service.updateBarNumberSettings({ mode: 'every3' as never })).rejects.toThrow();
    expect(service.playSettings).toEqual({ mode: 'tempo', scoreView: 'colour' }); // a partial change keeps the rest

    const restarted = (await setup(store)).service;
    expect(restarted.playSettings.mode).toBe('tempo');
    expect(restarted.barNumberSettings).toEqual({ mode: 'every2' });
    await restarted.createPlayer();
    expect(restarted.playSettings.mode).toBe('wait');
    expect(restarted.barNumberSettings).toEqual({ mode: 'off' });
  });

  it('finger numbers: off, top or all is saved per player and survives a restart; an older save with only chordFingers reads as off', async () => {
    const store = new MemoryStore();
    const { service, repository } = await setup(store);
    expect(service.fingerNumbers).toBe('off');
    expect(service.showFingers).toBe(false);
    await service.updateFingerNumbers('top');
    expect(service.fingerNumbers).toBe('top');
    expect(service.showFingers).toBe(true);
    expect(service.chordFingers).toBe(false);
    await service.updateFingerNumbers('all');
    expect(service.fingerNumbers).toBe('all');
    expect(service.chordFingers).toBe(true);
    await service.updateFingerNumbers('off');
    expect(service.fingerNumbers).toBe('off');
    await service.updateFingerNumbers('all');
    const restarted = await ProfileService.create({ repository, config, catalogue: () => CATALOGUE, now: () => new Date('1998-10-05T12:00:00.000Z') });
    expect(restarted.fingerNumbers).toBe('all');
    await restarted.createPlayer();
    expect(restarted.fingerNumbers).toBe('off');
  });

  it('finger numbers: an older save with only chordFingers true reads as OFF on the gear screen', async () => {
    const { service, repository } = await setup();
    const loaded = await repository.load(service.profile.id);
    if (!loaded.ok) throw new Error('the new player should load');
    const older = { ...loaded.profile, settings: { ...loaded.profile.settings, chordFingers: true } };
    delete (older.settings as { showFingers?: boolean }).showFingers;
    await repository.save(older);
    const restarted = await ProfileService.create({ repository, config, catalogue: () => CATALOGUE, now: () => new Date('1998-10-05T12:00:00.000Z') });
    expect(restarted.chordFingers).toBe(true);
    expect(restarted.fingerNumbers).toBe('off');
    expect(restarted.showFingers).toBe(false);
  });

  it('ft_1_32.AC8 saves the learning progress without its measured runs when those do not parse: the step is never lost', async () => {
    const { service } = await setup();
    const kept = { step: 2, wholeStreak: 0, recall: false, confirm: false, misses: 0, medals: ['gold' as const, 'gold' as const], lastDay: '1998-11-22' };
    const tests = [{ day: '1998-11-22', step: 1, bpm: 60, sd: Number.NaN, mad: 0, drift: 0, halts: 0, steady: true }];
    expect(await service.saveLearnProgress('a', { ...kept, tests })).toBe(true);
    expect(service.learnProgressOf('a')).toEqual(kept);
  });

  it('ft_1_32.AC4 a bar played three times perfectly after the piece was learned is kept gold, also when a stage saves its older progress', async () => {
    const { service, repository } = await setup();
    const learned = { step: 3, wholeStreak: 0, recall: false, confirm: false, misses: 0, medals: ['bronze' as const, 'bronze' as const, 'bronze' as const], lastDay: '1998-10-04', learnedAt: '1998-10-04T12:00:00.000Z' };
    expect(await service.saveLearnProgress('a', learned)).toBe(true);
    const play = (minute: number, firstTry: number) => service.recordBarPlays([{
      at: `1998-10-05T12:0${minute}:00.000Z`, pieceId: 'a', bar: 2, notes: 2, firstTry, timing: null, mode: 'wait', tempoPercent: 100, section: null, misses: firstTry < 2 ? [{ tick: 3840, track: 'rh', midi: 61 }] : [],
    }]);
    for (const minute of [0, 1]) expect(await play(minute, 2)).toBe(true);
    expect(service.learnProgressOf('a').gold).toBeUndefined();
    expect(await play(2, 2)).toBe(true);
    expect(service.learnProgressOf('a').gold).toEqual([2]);
    expect(await play(3, 1)).toBe(true); // a slip takes nothing away
    expect(await service.saveLearnProgress('a', { ...learned, misses: 1 })).toBe(true);
    const restarted = await ProfileService.create({ repository, config, catalogue: () => CATALOGUE, now: () => new Date('1998-10-05T12:10:00.000Z') });
    expect(restarted.learnProgressOf('a')).toEqual({ ...learned, misses: 1, gold: [2] });
  });

  it('ft_1_32.AC4 a bar an older save shows gold only by its log stays gold when its next play has a slip', async () => {
    const { service, repository } = await setup();
    const play = (minute: number, firstTry: number) => ({
      at: `1998-10-05T12:0${minute}:00.000Z`, pieceId: 'a', bar: 2, notes: 2, firstTry, timing: null, mode: 'wait' as const, tempoPercent: 100, section: null, misses: firstTry < 2 ? [{ tick: 3840, track: 'rh', midi: 61 }] : [],
    });
    const learned = { step: 3, wholeStreak: 0, recall: false, confirm: false, misses: 0, medals: ['bronze' as const], lastDay: '1998-10-04', learnedAt: '1998-10-04T12:00:00.000Z' };
    expect(await service.saveLearnProgress('a', learned)).toBe(true);
    expect(await service.recordBarPlays([0, 1, 2].map((minute) => play(minute, 2)))).toBe(true);
    const loaded = await repository.load(service.profile.id);
    if (!loaded.ok) throw new Error('the player should load');
    await repository.save({ ...loaded.profile, learning: { a: learned } });
    const updated = await ProfileService.create({ repository, config, catalogue: () => CATALOGUE, now: () => new Date('1998-10-05T12:10:00.000Z') });
    expect(updated.learnProgressOf('a').gold).toBeUndefined();
    expect(await updated.recordBarPlays([play(5, 1)])).toBe(true);
    expect(updated.learnProgressOf('a').gold).toEqual([2]);
  });

  it('ft_1_62.AC4 the piece in hand is kept over a restart, and an older save without it reads as none chosen', async () => {
    const { service, repository } = await setup();
    expect(service.chosenInHand).toBeUndefined();
    expect(await service.holdPiece('a')).toBe(true);
    const restarted = await ProfileService.create({ repository, config, catalogue: () => CATALOGUE, now: () => new Date('1998-10-05T12:00:00.000Z') });
    expect(restarted.chosenInHand).toBe('a');
    const loaded = await repository.load(restarted.profile.id);
    if (!loaded.ok) throw new Error('the player should load');
    expect(loaded.profile.inHand).toBe('a');
    // a save from before ft_1_62 has no piece in hand
    const old = { ...loaded.profile };
    delete old.inHand;
    await repository.save(old);
    const reread = await ProfileService.create({ repository, config, catalogue: () => CATALOGUE, now: () => new Date('1998-10-05T12:00:00.000Z') });
    expect(reread.chosenInHand).toBeUndefined();
  });

  it('learning a piece (ft_1_32): progress per piece and the learning settings survive a restart; an older save reads as nothing started', async () => {
    const { service, repository } = await setup();
    expect(service.learnSettings).toEqual({ stepBars: 1, markers: true, markersFrom: 2, handsApart: false });
    expect(service.learnProgressOf('a')).toEqual({ step: 0, wholeStreak: 0, recall: false, confirm: false, misses: 0, medals: [], lastDay: null });
    const progress = { step: 3, wholeStreak: 0, recall: false, confirm: true, misses: 1, medals: ['gold', 'silver', 'gold'] as const, lastDay: '1998-11-22', bpm: [60, 72], unsteady: 1,
      tests: [{ day: '1998-11-22', step: 2, bpm: 60, sd: 12, mad: 9, drift: -4, halts: 0, steady: true }] };
    expect(await service.saveLearnProgress('a', { ...progress, medals: [...progress.medals] })).toBe(true);
    expect(await service.updateLearnSettings({ stepBars: 2, markersFrom: 1 })).toBe(true);
    const restarted = await ProfileService.create({ repository, config, catalogue: () => CATALOGUE, now: () => new Date('1998-10-05T12:00:00.000Z') });
    expect(restarted.learnProgressOf('a')).toEqual(progress);
    expect(restarted.learnProgressOf('b').step).toBe(0);
    expect(restarted.learnSettings).toEqual({ stepBars: 2, markers: true, markersFrom: 1, handsApart: false });
    await expect(restarted.updateLearnSettings({ markersFrom: 9 })).rejects.toThrow();
    // a save from before ft_1_32 has neither field
    const loaded = await repository.load(restarted.profile.id);
    if (!loaded.ok) throw new Error('the player should load');
    const older = { ...loaded.profile, settings: { ...loaded.profile.settings } };
    delete (older as { learning?: unknown }).learning;
    delete (older.settings as { learn?: unknown }).learn;
    await repository.save(older);
    const oldSave = await ProfileService.create({ repository, config, catalogue: () => CATALOGUE, now: () => new Date('1998-10-05T12:00:00.000Z') });
    expect(oldSave.learnProgressOf('a').step).toBe(0);
    expect(oldSave.learnSettings.stepBars).toBe(1);
  });

  it('saves the gap between the staves per player; a new player starts with the short gap', async () => {
    const store = new MemoryStore();
    const { service } = await setup(store);
    expect(service.staffGap).toBe('short');
    expect(await service.updateStaffGap('wide')).toBe(true);
    await expect(service.updateStaffGap('tall' as never)).rejects.toThrow();
    expect(service.staffGap).toBe('wide');
    const restarted = (await setup(store)).service;
    expect(restarted.staffGap).toBe('wide');
    await restarted.createPlayer();
    expect(restarted.staffGap).toBe('short');
  });

  it('ft_1_02d.AC61 the reading helps stand full for a new player and an old save, and their strength is saved per player', async () => {
    const store = new MemoryStore();
    const { service } = await setup(store);
    expect(service.helperInk).toBe('full');
    expect('helperInk' in service.profile.settings).toBe(false);
    expect(await service.updateHelperInk('faint')).toBe(true);
    await expect(service.updateHelperInk('gone' as never)).rejects.toThrow();
    const restarted = (await setup(store)).service;
    expect(restarted.helperInk).toBe('faint');
    await restarted.createPlayer();
    expect(restarted.helperInk).toBe('full');
  });

  it('ft_1_11.AC1: the note duration helper is off in both hands for a new player and an old save, is saved per hand and player, and survives a restart', async () => {
    const store = new MemoryStore();
    const { service } = await setup(store);
    expect(service.durationHelp).toEqual({ RH: 'off', LH: 'off' });
    // a save written before the helper existed has no field: it still loads, as off (no version bump, d069.3)
    expect('durationHelp' in service.profile.settings).toBe(false);
    expect(await service.updateDurationHelp({ LH: 'band' })).toBe(true);
    expect(await service.updateDurationHelp({ RH: 'ghost' })).toBe(true);
    await expect(service.updateDurationHelp({ LH: 'feet' as never })).rejects.toThrow();
    expect(service.durationHelp).toEqual({ RH: 'ghost', LH: 'band' });
    const restarted = (await setup(store)).service;
    expect(restarted.durationHelp).toEqual({ RH: 'ghost', LH: 'band' });
    await restarted.createPlayer();
    expect(restarted.durationHelp).toEqual({ RH: 'off', LH: 'off' });
  });

  it('ft_1_21.AC9 a finished exchange adds its XP, is saved, and shows in progress after a restart', async () => {
    const store = new MemoryStore();
    const { service } = await setup(store);
    expect((await service.completeExchange({ at: '1998-10-26T10:00:00Z', visitor: 'puuvaim', outcome: 'lost', turns: [{ pair: 'p@0-1+2-3', wrong: 2, firstTry: 8, notes: 9, worth: 9, token: 'visitor', cracked: true }], xp: 8 })).saved).toBe(true);
    expect(service.progress.totalXp).toBe(8);
    const restarted = (await setup(store)).service;
    expect(restarted.progress.totalXp).toBe(8);
    expect(restarted.profile.exchanges).toHaveLength(1);
  });

  it('reports why an import failed and leaves the active player alone', async () => {
    const { service } = await setup();
    const failed = await service.importPlayer('not json', 'new');
    expect(failed.ok).toBe(false);
    expect(service.profile.name).toBe('Player 1');
  });

  it('ft_1_02c.AC1: every piece starts on; one turned off is saved, survives a restart, and belongs to the player who turned it off', async () => {
    const store = new MemoryStore();
    const { service } = await setup(store);
    expect(CATALOGUE.map((p) => service.isPieceOn(p.id))).toEqual([true, true, true]);
    expect(await service.setPieceOn('b', false)).toEqual({ changed: true, saved: true });
    expect(CATALOGUE.map((p) => service.isPieceOn(p.id))).toEqual([true, false, true]);

    await service.createPlayer();
    expect(CATALOGUE.map((p) => service.isPieceOn(p.id))).toEqual([true, true, true]);
    await service.setPieceOn('c', false);

    const restarted = (await setup(store)).service; // the second player is active
    expect(restarted.hiddenPieces).toEqual(['c']);
    await restarted.switchToNext();
    expect(restarted.profile.name).toBe('Player 1');
    expect(restarted.hiddenPieces).toEqual(['b']);
    expect(await restarted.setPieceOn('b', true)).toEqual({ changed: true, saved: true });
    expect(restarted.hiddenPieces).toEqual([]);
  });

  it('ft_1_02c.AC4: turning a piece off keeps its stars and XP, and turning it on shows them again', async () => {
    const { service } = await setup();
    await service.completePiece(result('a', 0.8));
    const before = { record: service.recordFor('a'), xp: service.progress.totalXp, attempts: service.profile.attempts.length };
    await service.setPieceOn('a', false);
    expect(service.recordFor('a')).toEqual(before.record);
    expect(service.progress.totalXp).toBe(before.xp);
    await service.setPieceOn('a', true);
    expect(service.recordFor('a')).toEqual(before.record);
    expect(service.profile.attempts).toHaveLength(before.attempts);
  });

  it('ft_1_02c.AC3: the last piece that is on cannot be turned off, and a piece id that no longer exists is ignored', async () => {
    const { service } = await setup(new MemoryStore());
    await service.setPieceOn('a', false);
    await service.setPieceOn('b', false);
    expect(service.canTurnOff('c')).toBe(false);
    expect(await service.setPieceOn('c', false)).toEqual({ changed: false, saved: true });
    expect(service.isPieceOn('c')).toBe(true);
    expect(service.canTurnOff('a')).toBe(true);

    const stale = (await setup(new MemoryStore())).service;
    await stale.setPieceOn('gone', false); // not a piece on offer: remembered, harmless
    expect(CATALOGUE.map((p) => stale.isPieceOn(p.id))).toEqual([true, true, true]);
    expect(stale.canTurnOff('a')).toBe(true);
  });

  it('ft_1_02c.AC3: the last piece that is on cannot be turned off (no piece is locked by level, ft_1_13.AC3)', async () => {
    const { service } = await setup();
    expect(await service.setPieceOn('a', false)).toEqual({ changed: true, saved: true });
    expect(await service.setPieceOn('b', false)).toEqual({ changed: true, saved: true });
    expect(service.canTurnOff('c')).toBe(false);
    expect(await service.setPieceOn('c', false)).toEqual({ changed: false, saved: true });
    expect(service.isPieceOn('c')).toBe(true);
  });

  it('keeps the change for this session and says so when saving it fails', async () => {
    const store = new MemoryStore();
    const { service } = await setup(store);
    store.set = () => Promise.reject(new Error('QuotaExceededError'));
    expect(await service.setPieceOn('a', false)).toEqual({ changed: true, saved: false });
    expect(service.isPieceOn('a')).toBe(false);
  });

});

describe('ft_1_61.AC1: marking a player young switches their key light on', () => {
  it('switches on another player\'s light and keeps the active player as they are', async () => {
    const { service } = await setup();
    const first = service.profile.id;
    await service.createPlayer('Second');
    const second = service.profile.id;
    expect(await service.switchTo(first)).toBe('ok');
    expect(await service.setKeyLightsOf(second, true)).toBe(true);
    expect(service.keyLights.enabled).toBe(false);
    expect(await service.switchTo(second)).toBe('ok');
    expect(service.keyLights).toMatchObject({ enabled: true, afterWrong: 2 });
  });

  it('switches on the active player\'s light in memory too', async () => {
    const { service } = await setup();
    expect(await service.setKeyLightsOf(service.profile.id, true)).toBe(true);
    expect(service.keyLights.enabled).toBe(true);
  });

  it('a player who cannot be read is not changed', async () => {
    const { service } = await setup();
    expect(await service.setKeyLightsOf('nobody', true)).toBe(false);
  });
});

describe('ft_1_61.AC4: a young player\'s grown wait is kept on the profile', () => {
  it('reads the teacher\'s start until a wait is kept, and the kept wait after a switch away and back', async () => {
    const { service } = await setup();
    const first = service.profile.id;
    expect(service.lightWaitOf({ lightAfterS: 5 })).toEqual({ startS: 5, waitS: 5, recent: '' });
    expect(await service.keepLightWait({ startS: 5, waitS: 7, recent: '101' })).toBe(true);
    await service.createPlayer('Second');
    expect(service.lightWaitOf({ lightAfterS: 5 })).toEqual({ startS: 5, waitS: 5, recent: '' });
    expect(await service.switchTo(first)).toBe('ok');
    expect(service.lightWaitOf({ lightAfterS: 5 })).toEqual({ startS: 5, waitS: 7, recent: '101' });
    // a light gone off is kept as such
    expect(await service.keepLightWait({ startS: 5, waitS: null, recent: '' })).toBe(true);
    expect(service.lightWaitOf({ lightAfterS: 5 }).waitS).toBeNull();
  });
});

describe('ft_1_61.AC22: how far a young player\'s notes have faded is kept on the profile', () => {
  it('is empty until a note is read, then the player\'s own, after a switch away and back and on the teacher\'s page', async () => {
    const { service } = await setup();
    const first = service.profile.id;
    expect(service.youngNotes).toEqual({});
    const notes = { 'treble:E4': { step: 3, recent: '110', day: '2000-01-01' }, 'bass:C3': { step: 0, recent: '1' } } as const;
    expect(await service.keepYoungNotes(notes)).toBe(true);
    await service.createPlayer('Second');
    expect(service.youngNotes).toEqual({});
    expect((await service.youngProgressOf(first))?.notes).toEqual(notes);
    expect(await service.switchTo(first)).toBe('ok');
    expect(service.youngNotes).toEqual(notes);
  });
});

describe('ft_1_07.AC6: rename and delete a player (admin)', () => {
  it('renames the player, trimmed, and refuses a blank name', async () => {
    const { service } = await setup();
    expect(await service.renamePlayer(service.profile.id, '  TUVI ')).toBe('ok');
    expect(service.profile.name).toBe('TUVI');
    expect(service.profiles.map((p) => p.name)).toEqual(['TUVI']);
    expect(await service.renamePlayer(service.profile.id, '   ')).toBe('blank');
    expect(service.profile.name).toBe('TUVI');
  });

  it('ft_1_07.AC10 refuses a name another player has, but a player may keep their own', async () => {
    const { service } = await setup();
    await service.createPlayer('VINT');
    expect(await service.renamePlayer(service.profile.id, 'player 1')).toBe('taken');
    expect(service.profile.name).toBe('VINT');
    expect(await service.renamePlayer(service.profile.id, 'vint')).toBe('ok');
    expect(service.profile.name).toBe('vint');
  });

  it('will not delete the last player', async () => {
    const { service } = await setup();
    expect(await service.deletePlayer(service.profile.id)).toBe(false);
    expect(service.profiles).toHaveLength(1);
  });

  it('deleting a player who is not active keeps the active one', async () => {
    const { service } = await setup();
    const first = service.profile.id;
    await service.createPlayer('Second');
    const second = service.profile.id;
    expect(await service.deletePlayer(first)).toBe(true);
    expect(service.profile.id).toBe(second);
    expect(service.profiles.map((p) => p.id)).toEqual([second]);
  });

  it('deleting the active player makes the first remaining player active', async () => {
    const { service } = await setup();
    const first = service.profile.id;
    await service.createPlayer('Second');
    expect(await service.deletePlayer(service.profile.id)).toBe(true);
    expect(service.profile.id).toBe(first);
    expect(service.profiles.map((p) => p.name)).toEqual(['Player 1']);
  });

  it('deleting the active player opens one with no password before one that has a password', async () => {
    const { service } = await setup();
    const first = service.profile.id;
    await service.createPlayer('Second');
    const second = service.profile.id;
    await service.createPlayer('Third');
    const locks = new Set([first]);
    expect(await service.deletePlayer(service.profile.id, (id) => Promise.resolve(locks.has(id)))).toBe(true);
    expect(service.profile.id).toBe(second);
    // with only a locked player left, that one opens: the last player is never without a way in
    expect(await service.deletePlayer(second, (id) => Promise.resolve(locks.has(id)))).toBe(true);
    expect(service.profile.id).toBe(first);
  });
});

describe('ft_1_07.AC10: new players need a free name, at most 8 players', () => {
  it('ft_1_07.AC10 adds a player with the given name, trimmed, and makes them active', async () => {
    const { service } = await setup();
    expect(await service.createPlayer('  KAI ')).toBe('ok');
    expect(service.profile.name).toBe('KAI');
    expect(service.profiles.map((p) => p.name)).toEqual(['Player 1', 'KAI']);
  });

  it('ft_1_07.AC10 refuses a blank name or one another player has, and adds nobody', async () => {
    const { service } = await setup();
    const first = service.profile.id;
    expect(await service.createPlayer('   ')).toBe('blank');
    expect(await service.createPlayer('PLAYER 1')).toBe('taken');
    expect(service.profiles).toHaveLength(1);
    expect(service.profile.id).toBe(first);
  });

  it('ft_1_07.AC10 adds nobody once there are 8 players, by New player or by import', async () => {
    const { service } = await setup();
    for (let i = 2; i <= 8; i += 1) expect(await service.createPlayer(`P${i}`)).toBe('ok');
    expect(service.canAddPlayer).toBe(false);
    const backup = await service.exportActive();
    expect(await service.createPlayer('NINE')).toBe('full');
    expect(await service.createPlayer()).toBe('full');
    const imported = await service.importPlayer(backup, 'new');
    expect(imported.ok).toBe(false);
    expect(imported.ok === false && imported.full).toBe(true);
    expect(service.profiles).toHaveLength(8);
  });
});

describe('core_10: the practice log in the profile service', () => {
  const barPlay = (pieceId: string, bar: number, section: { first: number; last: number } | null = null): BarPlay => ({
    at: '1998-10-05T12:00:00.000Z', pieceId, bar, notes: 4, firstTry: 3, timing: null, mode: 'wait', tempoPercent: 100, section,
    misses: [{ tick: 960, track: 'rh', midi: 64 }],
  });

  it('core_10.AC1: recorded bar plays are kept for their piece, survive a restart, and an empty list changes nothing', async () => {
    const store = new MemoryStore();
    const { service } = await setup(store);
    expect(await service.recordBarPlays([])).toBe(true);
    expect(service.profile.practice).toEqual({ bars: [] });

    expect(await service.recordBarPlays([barPlay('a', 0), barPlay('b', 0), barPlay('a', 1)])).toBe(true);
    expect(service.practiceFor('a')).toEqual([barPlay('a', 0), barPlay('a', 1)]);
    expect(service.practiceFor('b')).toEqual([barPlay('b', 0)]);
    expect(service.practiceFor('c')).toEqual([]);

    const restarted = (await setup(store)).service;
    expect(restarted.practiceFor('a')).toEqual([barPlay('a', 0), barPlay('a', 1)]);
  });

  it('core_10.AC2: section plays are kept in the log but do not change the stats of the piece', async () => {
    const { service } = await setup();
    await service.completePiece(result('a', 0.8));
    const statsBefore = service.statsFor('a');
    const attemptsBefore = service.profile.attempts.length;

    expect(await service.recordBarPlays([barPlay('a', 2, { first: 2, last: 3 })])).toBe(true);
    expect(service.practiceFor('a')).toEqual([barPlay('a', 2, { first: 2, last: 3 })]);
    expect(service.statsFor('a')).toEqual(statsBefore);
    expect(service.profile.attempts).toHaveLength(attemptsBefore);
  });
});

describe("ProfileService and the teacher's screen (ft_1_26)", () => {
  it("ft_1_26.AC3 saves a player's curriculum in its own document, kept over a reload, and reads another player's practice log", async () => {
    const { service, repository } = await setup();
    const first = service.profile.id;
    expect(await service.curriculumOf(first)).toEqual({ base: 85, pieces: [], calendar: [] });
    const curriculum = { base: 85, pieces: [{ piece: 'a', deadline: '1998-12-01', priority: 6 }], calendar: [] };
    expect(await service.saveCurriculum(first, curriculum)).toBe(true);
    await service.recordBarPlays([{ at: '1998-10-05T12:00:00.000Z', pieceId: 'a', bar: 0, notes: 4, firstTry: 4, timing: null, mode: 'wait', tempoPercent: 100, section: null, misses: [] }]);
    await service.createPlayer('Second');
    expect(service.profile.id).not.toBe(first);
    expect((await service.practiceLogOf(first))?.bars).toHaveLength(1);
    expect((await service.practiceLogOf(service.profile.id))?.bars).toEqual([]);
    const again = await ProfileService.create({ repository, config, catalogue: () => CATALOGUE });
    expect(await again.curriculumOf(first)).toEqual(curriculum);
  });

  it("ft_1_32.AC25 reads any player's learning records of a piece: the active one's from memory, another's from its save", async () => {
    const { service } = await setup();
    const first = service.profile.id;
    const progress = { step: 2, wholeStreak: 0, recall: false, confirm: false, misses: 1, unsteady: 0, medals: [], lastDay: '1998-10-05', bpm: [90], stepBars: 1 as const };
    expect(await service.saveLearnProgress('a', progress)).toBe(true);
    expect(await service.learnProgressFor(first, 'a')).toMatchObject({ step: 2, bpm: [90] });
    await service.createPlayer('Second');
    expect(await service.learnProgressFor(first, 'a')).toMatchObject({ step: 2, bpm: [90] });
    expect(await service.learnProgressFor(service.profile.id, 'a')).toMatchObject({ step: 0 });
    expect(await service.learnProgressFor('nobody', 'a')).toBeNull();
  });

  it('says false when the curriculum cannot be saved, and null when it cannot be read', async () => {
    const { service, store } = await setup();
    const id = service.profile.id;
    const broken = store as MemoryStore & { set: KeyValueStore['set']; get: KeyValueStore['get'] };
    broken.set = () => Promise.reject(new Error('full'));
    expect(await service.saveCurriculum(id, { base: 85, pieces: [], calendar: [] })).toBe(false);
    broken.get = () => Promise.reject(new Error('gone'));
    expect(await service.curriculumOf(id)).toBeNull();
  });
});

describe('ProfileService and the world on Keri (ft_1_22)', () => {
  it('ft_1_22.AC1 a player\'s world starts empty, is saved in its own document, kept over a reload and belongs to that player', async () => {
    const { service, repository } = await setup();
    const first = service.profile.id;
    expect(await service.worldOf(first)).toEqual({ flags: [], items: [], met: {}, teacherVisits: [] });
    const world = { flags: ['met-puuvaim'], items: [], met: {}, teacherVisits: [] };
    expect(await service.saveWorld(first, world)).toBe(true);
    await service.createPlayer('Second');
    expect(await service.worldOf(service.profile.id)).toEqual({ flags: [], items: [], met: {}, teacherVisits: [] });
    const again = await ProfileService.create({ repository, config, catalogue: () => CATALOGUE });
    expect(await again.worldOf(first)).toEqual(world);
  });

  it('says false when the world cannot be saved, and null when it cannot be read', async () => {
    const { service, store } = await setup();
    const id = service.profile.id;
    const broken = store as MemoryStore & { set: KeyValueStore['set']; get: KeyValueStore['get'] };
    broken.set = () => Promise.reject(new Error('full'));
    expect(await service.saveWorld(id, { flags: [], items: [], met: {}, teacherVisits: [] })).toBe(false);
    broken.get = () => Promise.reject(new Error('gone'));
    expect(await service.worldOf(id)).toBeNull();
  });
});

describe('one player in one window at a time (found 1998-11-21: a second tab overwrote the first one\'s progress)', () => {
  /** Two windows on one device: a claim on a player another window holds is refused. */
  function sharedLocks() {
    const owners = new Map<string, string>();
    return (window: string) => ({
      claim: async (id: string, whileBoth?: () => Promise<void>) => {
        const owner = owners.get(id);
        if (owner !== undefined && owner !== window) return false;
        const before = [...owners].filter(([held, by]) => by === window && held !== id);
        owners.set(id, window);
        await whileBoth?.();
        for (const [held] of before) owners.delete(held);
        return true;
      },
      during: <T>(id: string, work: () => Promise<T>): Promise<T | null> => (owners.has(id) && owners.get(id) !== window ? Promise.resolve(null) : work()),
    });
  }

  async function twoWindows() {
    const store = new MemoryStore();
    let tick = 0;
    const repository = new ProfileRepository(store, config, { now: () => new Date(Date.UTC(1998, 9, 5, 10, tick++)), idFactory: (() => { let n = 0; return () => `id-${++n}`; })() });
    const first = await ProfileService.create({ repository, config, catalogue: () => CATALOGUE });
    await first.createPlayer('SAM');
    const locks = sharedLocks();
    const a = await ProfileService.create({ repository, config, catalogue: () => CATALOGUE, lock: locks('a') });
    const b = await ProfileService.create({ repository, config, catalogue: () => CATALOGUE, lock: locks('b') });
    return { a, b, repository, locks, store };
  }

  it('a player open in one window cannot be opened in another, and nothing is written there', async () => {
    const { a, b, repository } = await twoWindows();
    const player1 = a.profiles.find((p) => p.name === 'Player 1')!.id;
    expect(await a.switchTo(player1)).toBe('ok');
    await a.completePiece(result('a'));
    expect(await b.switchTo(player1)).toBe('busy');
    const loaded = await repository.load(player1);
    expect(loaded.ok && loaded.profile.attempts.map((x) => x.pieceId)).toEqual(['a']);
  });

  it('a window that never claimed its player writes nothing over the window that has it', async () => {
    const { a, b, repository } = await twoWindows();
    const sam = a.profiles.find((p) => p.name === 'SAM')!.id;
    // both start with SAM active (the last one made); A opens SAM, B still shows SAM from its start and plays
    expect(await a.switchTo(sam)).toBe('ok');
    await a.completePiece(result('a'));
    const outcome = await b.completePiece(result('b'));
    expect(outcome.saved).toBe(false);
    const loaded = await repository.load(sam);
    expect(loaded.ok && loaded.profile.attempts.map((x) => x.pieceId)).toEqual(['a']);
  });

  it('core_11.AC7 a window that gets its player late shows what the other window saved, and writes nothing older over it', async () => {
    const { a, b, repository } = await twoWindows();
    const sam = a.profile.id;
    const p1 = a.profiles.find((p) => p.name === 'Player 1')!.id;
    await a.completePiece(result('a'));
    await a.addDrillItems(['note:60'], sam);
    expect((await b.addDrillItems(['note:62'], sam))).toBe(false);
    await a.switchTo(p1); // A lets SAM go, as a closed window does
    expect(await b.updateKeyLights({ enabled: true })).toBe(false); // the change made on the old copy is not kept
    expect(b.profile.attempts.map((x) => x.pieceId)).toEqual(['a']);
    expect(await b.updateKeyLights({ enabled: true })).toBe(true);
    expect(await b.addDrillItems(['note:64'], sam)).toBe(true);
    const loaded = await repository.load(sam);
    expect(loaded.ok && [loaded.profile.attempts.map((x) => x.pieceId), loaded.profile.settings.keyLights.enabled]).toEqual([['a'], true]);
    expect((await repository.loadKnowledge(sam)).record!.drill.map((c) => c.item)).toEqual(['note:60', 'note:64']);
  });

  it('core_11.AC7 a window that gets its player late keeps its change when nothing was saved meanwhile', async () => {
    const { a, b } = await twoWindows();
    await a.switchTo(a.profiles.find((p) => p.name === 'Player 1')!.id);
    expect(await b.updateKeyLights({ enabled: true })).toBe(true);
  });

  it('core_11.AC7 renaming or setting a player open in another window is refused and changes nothing there; with that window gone it is done on the newest save', async () => {
    const { a, b, repository } = await twoWindows();
    const sam = a.profile.id;
    const p1 = a.profiles.find((p) => p.name === 'Player 1')!.id;
    await a.completePiece(result('a'));
    const before = await repository.load(sam);
    expect(await b.renamePlayer(sam, 'Mari')).toBe('busy'); // SAM is the one B shows from its start
    expect(await repository.load(sam)).toEqual(before);
    expect(await b.createPlayer('Boss')).toBe('ok');
    expect(await b.renamePlayer(sam, 'Mari')).toBe('busy');
    expect([await b.setKeyLightsOf(sam, true), await b.setLearnSettingsOf(sam, DEFAULT_LEARN_SETTINGS), await b.addDrillItems(['note:60'], sam)]).toEqual([false, false, false]);
    expect(await repository.load(sam)).toEqual(before);
    await a.switchTo(p1);
    expect([await b.renamePlayer(sam, 'Mari'), await b.setKeyLightsOf(sam, true), await b.addDrillItems(['note:60'], sam)]).toEqual(['ok', true, true]);
    const after = await repository.load(sam);
    expect(after.ok && [after.profile.name, after.profile.settings.keyLights.enabled, after.profile.attempts.length]).toEqual(['Mari', true, 1]);
  });

  it('core_11.AC7 a player refused because they are open elsewhere leaves this window its own player: the next piece is saved', async () => {
    const { a, b, repository } = await twoWindows();
    const p1 = a.profiles.find((p) => p.name === 'Player 1')!.id;
    await b.switchTo(p1);
    await b.completePiece(result('a'));
    expect(await b.switchTo(a.profile.id)).toBe('busy');
    expect((await b.completePiece(result('b'))).saved).toBe(true);
    const loaded = await repository.load(p1);
    expect(loaded.ok && loaded.profile.attempts.map((x) => x.pieceId)).toEqual(['a', 'b']);
  });

  it('core_11.AC7 several writes at once on a late claim all wait for the one claim: none is refused by the window itself', async () => {
    const owners = new Set<string>();
    const locks: LockRequester = {
      async request(name, _options, callback) {
        if (owners.has(name)) return callback(null);
        owners.add(name);
        await callback({ name });
        owners.delete(name);
      },
    };
    const { repository, a: maker } = await twoWindows();
    const sam = maker.profile.id;
    const open = () => ProfileService.create({ repository, config, catalogue: () => CATALOGUE, lock: webPlayerLock(locks) });
    const a = await open();
    const b = await open();
    await a.switchTo(a.profiles.find((p) => p.name === 'Player 1')!.id);
    await Promise.resolve();
    expect(await Promise.all([b.updateKeyLights({ enabled: true }), b.addDrillItems(['note:60'], sam), b.addTrainerXp('reading', 5).then((x) => x.saved)])).toEqual([true, true, true]);
    const loaded = await repository.load(sam);
    expect(loaded.ok && [loaded.profile.settings.keyLights.enabled, loaded.profile.trainerXp]).toEqual([true, 5]);
    expect((await repository.loadKnowledge(sam)).record!.drill.map((c) => c.item)).toEqual(['note:60']);
  });

  it('core_11.AC8 writes made together on a late claim are saved in the order they were made: a bar then XP, two bars', async () => {
    const plays = (bar: number): BarPlay[] => [{ at: `1998-10-05T12:00:0${bar}.000Z`, pieceId: 'a', bar, notes: 4, firstTry: 4, timing: null, mode: 'wait', tempoPercent: 100, section: null, misses: [] }];
    for (const second of ['xp', 'bar'] as const) {
      const { a, b, repository } = await twoWindows();
      const sam = a.profile.id;
      await a.switchTo(a.profiles.find((p) => p.name === 'Player 1')!.id);
      const saved = await Promise.all([b.recordBarPlays(plays(1)), second === 'bar' ? b.recordBarPlays(plays(2)) : b.addTrainerXp('reading', 5).then((x) => x.saved)]);
      expect(saved).toEqual([true, true]);
      const loaded = await repository.load(sam);
      expect(loaded.ok && [loaded.profile.practice.bars.map((x) => x.bar), loaded.profile.trainerXp], second).toEqual([b.profile.practice.bars.map((x) => x.bar), b.profile.trainerXp]);
      expect(b.profile.practice.bars, second).toHaveLength(second === 'bar' ? 2 : 1);
    }
  });

  it('core_11.AC8 a rename and a bar in the same moment are both kept, on a player this window holds and on a late claim', async () => {
    const play: BarPlay = { at: '1998-10-05T12:00:01.000Z', pieceId: 'a', bar: 1, notes: 4, firstTry: 4, timing: null, mode: 'wait', tempoPercent: 100, section: null, misses: [] };
    for (const late of [false, true]) {
      const { a, b, repository } = await twoWindows();
      const sam = a.profile.id;
      if (late) await a.switchTo(a.profiles.find((p) => p.name === 'Player 1')!.id);
      const service = late ? b : a;
      expect(await Promise.all([service.renamePlayer(sam, 'Mari'), service.recordBarPlays([play])])).toEqual(['ok', true]);
      const loaded = await repository.load(sam);
      expect(loaded.ok && [loaded.profile.name, loaded.profile.practice.bars.length], late ? 'late' : 'held').toEqual(['Mari', 1]);
    }
  });

  it('core_11.AC7 a switch made while a late write waits stands, and the player left behind is not written', async () => {
    const { a, b, repository } = await twoWindows();
    const sam = a.profile.id;
    const p1 = a.profiles.find((p) => p.name === 'Player 1')!.id;
    await a.completePiece(result('a'));
    const boss = await a.createPlayer('Boss');
    expect(boss).toBe('ok');
    // the late write's look at the save is slow, so the switch is asked for while it waits
    const load = repository.load.bind(repository);
    let slow = true;
    repository.load = async (id) => {
      if (id === sam && slow) {
        slow = false;
        await new Promise((r) => setTimeout(r, 30));
      }
      return load(id);
    };
    const [late, drill, switched] = await Promise.all([b.updateKeyLights({ enabled: true }), b.addDrillItems(['note:60'], sam), b.switchTo(p1)]);
    expect([late, drill, switched, b.profile.id]).toEqual([false, true, 'ok', p1]);
    expect(await a.switchTo(sam)).toBe('ok');
    expect((await b.completePiece(result('b'))).saved).toBe(true);
    const loaded = await repository.load(sam);
    expect(loaded.ok && loaded.profile.attempts.map((x) => x.pieceId)).toEqual(['a']);
  });

  it('core_11.AC7 a player deleted in another window, or whose save cannot be read now, is not written back', async () => {
    const { a, b, store, repository } = await twoWindows();
    const sam = a.profile.id;
    await a.createPlayer('Boss');
    await store.set(`pianor/v1/player/${sam}/profile`, 'xx{');
    expect(await b.updateKeyLights({ enabled: true })).toBe(false);
    expect(await store.get(`pianor/v1/player/${sam}/profile`)).toBe('xx{');
    expect(await a.deletePlayer(sam)).toBe(true);
    expect(await b.updateKeyLights({ enabled: true })).toBe(false);
    expect(await repository.load(sam)).toEqual({ ok: false, reason: 'missing' });
  });

  it('core_11.AC7 opening a player reads the save again under the claim, and its knowledge afresh', async () => {
    const { a, b, repository } = await twoWindows();
    const sam = a.profile.id;
    const p1 = a.profiles.find((p) => p.name === 'Player 1')!.id;
    await a.addDrillItems(['note:60'], sam);
    await a.switchTo(p1);
    expect(await b.addDrillItems(['note:62'], sam)).toBe(true); // B has SAM and its knowledge in memory
    await b.createPlayer('Boss');
    await a.switchTo(sam);
    await a.addDrillItems(['note:64'], sam);
    // A saves a last piece and lets SAM go between B's first look at the save and its claim
    const load = repository.load.bind(repository);
    let first = true;
    repository.load = async (id) => {
      const seen = await load(id);
      if (id === sam && first) {
        first = false;
        await a.completePiece(result('a'));
        await a.switchTo(p1);
      }
      return seen;
    };
    expect(await b.switchTo(sam)).toBe('ok');
    expect(b.profile.attempts.map((x) => x.pieceId)).toEqual(['a']);
    expect(await b.addDrillItems(['note:65'], sam)).toBe(true);
    expect((await repository.loadKnowledge(sam)).record!.drill.map((c) => c.item)).toEqual(['note:60', 'note:62', 'note:64', 'note:65']);
  });

  it('the player a window starts on is claimed at once: a window started later cannot open it (review of d159)', async () => {
    const { a, b } = await twoWindows();
    const sam = a.profiles.find((p) => p.name === 'SAM')!.id;
    expect(a.profile.id).toBe(sam);
    expect(await b.switchTo(sam)).toBe('busy');
  });

  it('picking a player whose save cannot be read keeps the claim on the player still open (review of d159)', async () => {
    const { a, b, store } = await twoWindows();
    const sam = a.profiles.find((p) => p.name === 'SAM')!.id;
    const p1 = a.profiles.find((p) => p.name === 'Player 1')!.id;
    await store.set(`pianor/v1/player/${p1}/profile`, 'xx{');
    expect(await a.switchTo(p1)).toBe('unreadable');
    expect(a.profile.id).toBe(sam);
    expect(await b.switchTo(sam)).toBe('busy');
  });

  it('deleting the open player moves to one this window can have, and the deleted player is never written back (review of d159)', async () => {
    const { a, repository, locks } = await twoWindows();
    await a.createPlayer('KAI');
    const [p1, sam, kai] = ['Player 1', 'SAM', 'KAI'].map((n) => a.profiles.find((p) => p.name === n)!.id) as [string, string, string];
    // a third window holds Player 1; A has KAI open and deletes it
    const c = await ProfileService.create({ repository, config, catalogue: () => CATALOGUE, lock: locks('c') });
    expect(await c.switchTo(p1)).toBe('ok');
    expect(await a.deletePlayer(kai)).toBe(true);
    expect(a.profile.id).toBe(sam);
    await a.completePiece(result('a'));
    expect((await repository.load(kai)).ok).toBe(false);
    expect(a.profiles.map((p) => p.id)).not.toContain(kai);
  });

  it('deleting the open player is refused, changing nothing, when every other player is open in another window (review of d159)', async () => {
    const { a, b } = await twoWindows();
    const [p1, sam] = ['Player 1', 'SAM'].map((n) => a.profiles.find((p) => p.name === n)!.id) as [string, string];
    expect(await b.switchTo(p1)).toBe('ok');
    expect(await a.deletePlayer(sam)).toBe(false);
    expect(a.profile.id).toBe(sam);
    expect(a.profiles.map((p) => p.id)).toContain(sam);
  });

  it('a window that leaves a player frees it for the other', async () => {
    const { a, b } = await twoWindows();
    const [p1, sam] = ['Player 1', 'SAM'].map((n) => a.profiles.find((p) => p.name === n)!.id);
    expect(await a.switchTo(p1!)).toBe('ok');
    expect(await a.switchTo(sam!)).toBe('ok');
    expect(await b.switchTo(p1!)).toBe('ok');
  });
});

describe('ProfileService and the knowledge document (core_14, ft_1_39 slice 2)', () => {
  const record = (n: number) => ({ at: `1998-10-05T12:0${n}:00.000Z`, topics: ['O1'], source: 'trainer' as const, ref: 'ear:single', items: 1, firstTry: 1, latencyMs: 900 });

  it('core_14.AC2 keeps evidence for the active player, written alone and read back on the next start', async () => {
    const { service, store, repository } = await setup();
    const profileText = await store.get(`pianor/v1/player/${service.profile.id}/profile`);
    // written together, kept in order: one write never loses another
    const writes = [service.addEvidence([record(1)]), service.addEvidence([record(2)])];
    expect(await Promise.all(writes)).toEqual([true, true]);
    expect((await repository.loadKnowledge(service.profile.id)).evidence.map((e) => e.at)).toEqual([record(1).at, record(2).at]);
    expect(await store.get(`pianor/v1/player/${service.profile.id}/profile`)).toBe(profileText);
    const again = await ProfileService.create({ repository, config, catalogue: () => CATALOGUE });
    expect((await again.knowledge()).evidence).toHaveLength(2);
  });

  it('core_15 rule 1: keeps the teacher\'s cards for the player, a held one keeps its schedule, and removes only theirs', async () => {
    const { service, repository } = await setup();
    const def = { slug: 'up-a-half', topic: 'D1', kind: 'play', ask: { kind: 'step', semitones: 1, direction: 'up' } };
    await expect(service.keepTeacherCards([{ ...def, topic: 'Z99' }], '1998-11-17T10:00:00.000Z')).rejects.toThrow(/unknown topic/);
    expect((await repository.loadKnowledge(service.profile.id)).cards).toBeUndefined();
    await service.keepTeacherCards([def], '1998-11-17T10:00:00.000Z');
    await service.keepTeacherCards([def], '1998-12-01T10:00:00.000Z');
    const held = (await repository.loadKnowledge(service.profile.id)).cards!;
    expect(held.map((c) => [c.id, c.fsrs.due])).toEqual([['teacher#up-a-half', '1998-11-17T10:00:00.000Z']]);
    await service.removeTeacherCards(['teacher#up-a-half']);
    expect((await repository.loadKnowledge(service.profile.id)).cards).toEqual([]);
  });

  it('core_15 rule 1: the teacher keeps and removes cards for another player by id, the active player\'s untouched', async () => {
    const { service, repository } = await setup();
    const first = service.profile.id;
    expect(await service.createPlayer('ANNA')).toBe('ok');
    const anna = service.profile.id;
    await service.switchTo(first);
    const def = { slug: 'up-a-half', topic: 'D1', kind: 'play', ask: { kind: 'step', semitones: 1, direction: 'up' } };
    expect(await service.keepTeacherCards([def], '1998-11-17T10:00:00.000Z', anna)).toBe(true);
    expect((await repository.loadKnowledge(anna)).cards!.map((c) => c.id)).toEqual(['teacher#up-a-half']);
    expect((await service.knowledge()).cards).toBeUndefined();
    expect(await service.removeTeacherCards(['teacher#up-a-half'], anna)).toBe(true);
    expect((await repository.loadKnowledge(anna)).cards).toEqual([]);
  });

  it('ft_1_39.AC5 keeps a lesson medal raised and never lowered, and says which one is kept', async () => {
    const { service, repository } = await setup();
    expect(await service.keepLessonMedal('half-step', 'silver')).toBe('silver');
    expect(await service.keepLessonMedal('half-step', 'bronze')).toBe('silver');
    expect(await service.keepLessonMedal('half-step', 'gold')).toBe('gold');
    expect((await repository.loadKnowledge(service.profile.id)).medals).toEqual({ 'half-step': 'gold' });
  });

  it('core_15 rule 1: the medal\'s write keeps the lesson\'s recall cards; a later medal keeps the cards as they were', async () => {
    const { service, repository } = await setup();
    const card = (due: string) => ({ id: 'half-step#check', topic: 'D1', ask: { kind: 'name' as const, generator: 'step', args: { semitones: 1, direction: 'up' } }, fsrs: { due, stability: 0, difficulty: 0, reps: 0, lapses: 0 } });
    await service.keepLessonMedal('half-step', 'bronze', [card('1998-10-06T12:00:00.000Z')]);
    await service.keepLessonMedal('half-step', 'gold', [card('1998-10-09T12:00:00.000Z')]);
    const kept = await repository.loadKnowledge(service.profile.id);
    expect([kept.medals, kept.cards?.map((c) => c.fsrs.due)]).toEqual([{ 'half-step': 'gold' }, ['1998-10-06T12:00:00.000Z']]);
  });

  it('core_15.AC3 a round on the major scale, in the write that keeps it, pushes back the half step\'s card it encompasses', async () => {
    const { service, repository } = await setup();
    // reviewed good on its first day, so due three days later
    const fsrs = { due: '1998-10-08T12:00:00.000Z', stability: 3.17, difficulty: 5.28, reps: 1, lapses: 0, last: '1998-10-05T12:00:00.000Z' };
    const card = { id: 'half-step#check', topic: 'D1', ask: { kind: 'name' as const, generator: 'step', args: { semitones: 1, direction: 'up' } }, fsrs };
    await service.keepLessonMedal('half-step', 'gold', [card]);
    expect(await service.addEvidence([{ at: '1998-10-08T12:00:00.000Z', topics: ['E1'], source: 'trainer', ref: 'scales:major', items: 8, firstTry: 8 }])).toBe(true);
    const kept = (await repository.loadKnowledge(service.profile.id)).cards![0]!.fsrs;
    expect(Date.parse(kept.due)).toBeGreaterThan(Date.parse(fsrs.due));
    expect([kept.reps, kept.last]).toEqual([1, fsrs.last]);
    expect((await repository.loadKnowledge(service.profile.id)).reviews).toBeUndefined();
  });

  it('core_14.AC4 core_14.AC5 keeps the ladder and the skill axes\' best values raised as evidence and medals come', async () => {
    const { service, repository } = await setup();
    await service.addEvidence([record(1)]);
    await service.keepLessonMedal('half-step', 'bronze');
    const kept = await repository.loadKnowledge(service.profile.id);
    expect(kept.ladder).toEqual({ O1: 'seen', D1: 'practised' });
    expect(kept.skillBest?.ear).toBeGreaterThan(0);
    expect(kept.skillBest?.theory).toBeGreaterThan(0);
  });

  it('core_14.AC7 core_16.AC5 keeps a test\'s sitting and a teacher\'s mark as evidence, the test\'s best share never lowered', async () => {
    const { service, repository } = await setup();
    const spec = { id: 'steps-test', topics: ['D1', 'D2'], items: 10 };
    expect(await service.addTestResult(spec, { at: '1998-10-05T12:00:00.000Z', items: 10, firstTry: 10 })).toBe(true);
    expect(await service.addTestResult(spec, { at: '1998-10-06T12:00:00.000Z', items: 10, firstTry: 3 })).toBe(true);
    expect(await service.addTestResult(spec, { at: '1998-10-07T12:00:00.000Z', items: 2, firstTry: 2 })).toBe(true);
    expect(await service.addTeacherMarks([{ at: '1998-10-07T13:00:00.000Z', topics: ['P1'], ref: 'touch', mark: 4 }])).toBe(true);
    const kept = await repository.loadKnowledge(service.profile.id);
    expect(kept.tests).toEqual({ 'steps-test': 1 });
    expect(kept.evidence.map((e) => [e.source, e.firstTry])).toEqual([['test', 10], ['test', 3], ['teacher', 0]]);
    expect(kept.ladder).toEqual({ D1: 'mastered', D2: 'mastered', P1: 'mastered' });
  });

  it('core_14.AC7 the teacher marks another player: the marks go into that player\'s knowledge, the active player\'s untouched', async () => {
    const { service, repository } = await setup();
    const first = service.profile.id;
    expect(await service.createPlayer('ANNA')).toBe('ok');
    const anna = service.profile.id;
    await service.switchTo(first);
    expect(await service.addTeacherMarks([
      { at: '1998-10-07T13:00:00.000Z', topics: ['D1'], ref: 'touch', mark: 3 },
      { at: '1998-10-07T13:00:00.000Z', topics: ['D1'], ref: 'expression', mark: 2 },
    ], anna)).toBe(true);
    expect((await repository.loadKnowledge(anna)).evidence.map((e) => [e.ref, e.teacherMark])).toEqual([['touch', 3], ['expression', 2]]);
    expect((await service.knowledge()).evidence).toEqual([]);
  });

  it('core_14.AC6 an import over the active player brings its knowledge, and the next evidence is added to it, not to what was there', async () => {
    const { service, repository } = await setup();
    await service.keepLessonMedal('half-step', 'bronze');
    const backup = await service.exportActive();
    await service.keepLessonMedal('half-step', 'gold');
    await service.addEvidence([record(1)]);
    expect(await service.importPlayer(backup, 'replace')).toEqual({ ok: true });
    expect((await service.knowledge()).medals).toEqual({ 'half-step': 'bronze' });
    await service.addEvidence([record(2)]);
    const kept = await repository.loadKnowledge(service.profile.id);
    expect([kept.medals, kept.evidence.map((e) => e.at)]).toEqual([{ 'half-step': 'bronze' }, [record(2).at]]);
  });

  it('core_14.AC6 a knowledge document the store cannot read is never written over: a record made meanwhile is not kept, the document is', async () => {
    const store = new MemoryStore();
    const { service, repository } = await setup(store);
    const id = service.profile.id;
    await service.addEvidence([record(1)]);
    const fresh = await ProfileService.create({ repository, config, catalogue: () => CATALOGUE });
    const get = store.get.bind(store);
    store.get = async (key: string) => { if (key.endsWith('/knowledge')) throw new Error('blocked'); return get(key); };
    expect((await fresh.knowledge()).evidence).toEqual([]);
    expect(await fresh.addEvidence([record(2)])).toBe(false);
    store.get = get;
    expect((await repository.loadKnowledge(id)).evidence.map((e) => e.at)).toEqual([record(1).at]);
    // once the store reads again, the next record joins the ones kept
    expect(await fresh.addEvidence([record(3)])).toBe(true);
    expect((await repository.loadKnowledge(id)).evidence.map((e) => e.at)).toEqual([record(1).at, record(3).at]);
  });

  it('core_14.AC3 a finished play of a piece writes one record for its bars\' topics, and the play that first makes it retained is marked', async () => {
    const { service, repository } = await setup();
    // two bars of quarter notes in the treble clef; the second with a dotted half
    const chart = chartWith([60, 62, 64, 65].map((midi, i) => ({ tick: i * 480, dur: 480, midi })).concat([{ tick: 1920, dur: 1440, midi: 67 }, { tick: 3360, dur: 480, midi: 65 }]));
    const play = async (day: number, mode: 'wait' | 'tempo' = 'wait', section: { first: number; last: number } | null = null) => {
      const bars: BarPlay[] = [0, 1].filter((b) => !section || (b >= section.first && b <= section.last)).map((bar) => ({
        at: `1998-10-${day}T16:00:0${bar}.000Z`, pieceId: chart.id, bar, notes: bar === 0 ? 4 : 2, firstTry: bar === 0 ? 4 : 2, timing: mode === 'tempo' ? 90 : null, mode, tempoPercent: 100, section, misses: [],
      }));
      await service.recordBarPlays(bars);
      return service.addPlayEvidence(chart, bars);
    };
    expect(await play(10)).toBe(true);
    expect(await play(11, 'tempo', { first: 1, last: 1 })).toBe(true);
    expect(await play(12)).toBe(true);
    expect(await play(13)).toBe(true);
    expect(await play(14)).toBe(true);
    const kept = (await repository.loadKnowledge(service.profile.id)).evidence;
    expect(kept.map((e) => [e.ref, e.items, e.firstTry])).toEqual([['test', 6, 6], ['test:1-1', 2, 2], ['test', 6, 6], ['test#retained', 6, 6], ['test', 6, 6]]);
    // a Wait play has no rhythm topics; the hand never leaves C to G, the five-finger position (P2); the Tempo section has its own bar's, the dotted note among them
    expect(kept[0]!.topics).toEqual(['B1', 'B2', 'B5', 'P2']);
    expect(kept[1]!.topics).toEqual(expect.arrayContaining(['C1', 'C4', 'P7']));
    expect(kept.every((e) => e.source === 'piece' && e.latencyMs === undefined)).toBe(true);
    expect((await service.knowledge()).ladder?.B2).toBe('proficient');
  });

  it('core_15 rule 1: a due card asks what its lesson asks today, and is reviewed so; one that cannot be drawn is not asked, but stays held', async () => {
    const { service, repository } = await setup();
    const fsrs = { due: '1998-10-01T12:00:00.000Z', stability: 0, difficulty: 0, reps: 0, lapses: 0 };
    await service.keepLessonMedal('half-step', 'gold', [
      { id: 'half-step#check', topic: 'D2', ask: { kind: 'name', generator: 'step', args: { semitones: 2, direction: 'up' } }, fsrs },
      { id: 'gone#check', topic: 'D1', ask: { kind: 'name', generator: 'chordName' }, fsrs },
    ]);
    const due = await service.dueCards(new Date('1998-10-05T12:00:00.000Z'));
    expect(due.map((c) => [c.id, c.topic, c.ask.args])).toEqual([['half-step#check', 'D1', { semitones: 1, direction: 'up' }]]);
    expect(await service.reviewRecall([{ card: 'half-step#check', answer: { at: '1998-10-05T12:00:00.000Z', firstTry: true, hint: false, latencyMs: 900 } }])).toBe(true);
    const kept = await repository.loadKnowledge(service.profile.id);
    expect(kept.evidence.map((e) => e.topics)).toEqual([['D1']]);
    expect(kept.cards!.map((c) => [c.id, c.fsrs.reps])).toEqual([['half-step#check', 1], ['gone#check', 0]]);
  });

  it('core_15.AC3 a piece pushes its topics\' cards back while it is read, and no more once it is played by heart, though each play stays evidence', async () => {
    const { service, repository } = await setup();
    const chart = chartWith([60, 62, 64, 65].map((midi, i) => ({ tick: i * 480, dur: 480, midi })));
    const bars = (day: number): BarPlay[] => [{ at: `1998-10-${day}T16:00:00.000Z`, pieceId: chart.id, bar: 0, notes: 4, firstTry: 4, timing: null, mode: 'wait', tempoPercent: 100, section: null, misses: [] }];
    const fsrs = { due: '1998-10-20T12:00:00.000Z', stability: 10, difficulty: 5.28, reps: 2, lapses: 0, last: '1998-10-10T12:00:00.000Z' };
    await service.keepLessonMedal('treble-staff', 'gold', [{ id: 'treble-staff#check', topic: 'B2', ask: { kind: 'name', generator: 'read', args: { of: [{ notes: 'G4' }] } }, fsrs }]);
    const due: string[] = [];
    for (const day of [11, 12, 13, 14]) {
      await service.recordBarPlays(bars(day));
      expect(await service.addPlayEvidence(chart, bars(day))).toBe(true);
      due.push((await repository.loadKnowledge(service.profile.id)).cards![0]!.fsrs.due);
    }
    expect(Date.parse(due[0]!)).toBeGreaterThan(Date.parse(fsrs.due));
    expect(Date.parse(due[1]!)).toBeGreaterThan(Date.parse(due[0]!));
    expect(due.slice(2)).toEqual([due[1], due[1]]);
    expect((await service.knowledge()).evidence).toHaveLength(4);
  });

  it('core_14.AC3 a retained piece whose first retained play kept no record is marked by the next play kept, and only once', async () => {
    const { service, repository } = await setup();
    const chart = chartWith([60, 62, 64, 65].map((midi, i) => ({ tick: i * 480, dur: 480, midi })));
    const bars = (day: number): BarPlay[] => [{ at: `1998-10-${day}T16:00:00.000Z`, pieceId: chart.id, bar: 0, notes: 4, firstTry: 4, timing: null, mode: 'wait', tempoPercent: 100, section: null, misses: [] }];
    for (const day of [10, 12, 13, 14, 15]) {
      await service.recordBarPlays(bars(day));
      // the play of the 13th, the first retained, is logged but writes no record (note names shown)
      if (day !== 13) expect(await service.addPlayEvidence(chart, bars(day))).toBe(true);
    }
    const kept = (await repository.loadKnowledge(service.profile.id)).evidence;
    expect(kept.map((e) => e.ref)).toEqual(['test', 'test', 'test#retained', 'test']);
  });

  it('ft_1_07.AC1: the stand-in of a new install writes no knowledge', async () => {
    const store = new MemoryStore();
    const repository = new ProfileRepository(store, config, { idFactory: () => 'id-1' });
    const service = await ProfileService.create({ repository, config, catalogue: () => CATALOGUE, askFirstPlayer: true });
    expect(await service.addEvidence([record(1)])).toBe(false);
    expect(await service.keepLessonMedal('half-step', 'gold')).toBe('gold');
    expect(await store.keys('')).toEqual([]);
  });
});

describe('the late key light share (ft_Y_06.AC6)', () => {
  async function pieceXpWith(share: number | null, use: 'none' | 'late' | 'atOnce'): Promise<number> {
    const withTable = { ...config, modifiers: loadModifierTable(modifiersJson) };
    const repository = new ProfileRepository(new MemoryStore(), withTable, { idFactory: () => 'id-1' });
    const service = await ProfileService.create({ repository, config: withTable, catalogue: () => CATALOGUE, now: () => new Date('1998-10-05T12:00:00.000Z') });
    if (share !== null) service.setLateLightShare(share);
    await service.completePiece(result('a'), undefined, use);
    return service.profile.attempts.at(-1)!.pieceXp!;
  }

  it('ft_Y_06.AC6 a late light pays half the light\'s cost by default and the share the parent chose after it, and a full share costs what a light from the start does', async () => {
    const none = await pieceXpWith(null, 'none');
    const half = await pieceXpWith(null, 'late');
    const quarter = await pieceXpWith(0.25, 'late');
    const whole = await pieceXpWith(1, 'late');
    const start = await pieceXpWith(1, 'atOnce');
    expect(none).toBeGreaterThan(quarter);
    expect(quarter).toBeGreaterThan(half);
    expect(half).toBeGreaterThan(whole);
    expect(whole).toBe(start);
  });
});

describe('the language and letters of the game\'s texts, for each player (ft_0_18.AC8)', () => {
  it('ft_0_18.AC8 a choice is saved, tells the game at once, and the next player with none is told so', async () => {
    const store = new MemoryStore();
    const repository = new ProfileRepository(store, config, { idFactory: (() => { let n = 0; return () => `id-${++n}`; })() });
    const told: unknown[] = [];
    const service = await ProfileService.create({ repository, config, catalogue: () => CATALOGUE, askFirstPlayer: true, onChanged: (p) => told.push(p.settings.text) });
    await service.createPlayer('ANNA');
    const anna = service.profile.id;
    expect(told.at(-1)).toBeUndefined();
    expect(await service.updateText({ language: 'en' })).toBe(true);
    expect(told.at(-1)).toEqual({ language: 'en' });
    expect(service.textChoice).toEqual({ language: 'en', letterCase: 'normal' });
    await service.updateText({ letterCase: 'smallCaps' });
    expect(service.textChoice).toEqual({ language: 'en', letterCase: 'smallCaps' });
    await service.createPlayer('MARI');
    expect(told.at(-1)).toBeUndefined();
    const saved = await repository.load(anna);
    expect(saved.ok && saved.profile.settings.text).toEqual({ language: 'en', letterCase: 'smallCaps' });
  });

  it('ft_0_18.AC8 a new player starts from the page\'s language, whoever was open: an Estonian game names B as H', async () => {
    setLanguage('et');
    try {
      const { service } = await setup();
      showTextOf({ language: 'en' });
      await service.createPlayer('MARI');
      expect(service.noteNaming).toBe('H');
    } finally {
      setLanguage('en');
    }
  });
});

describe('the reading level and the gap rule in the service (core_22.AC14, ft_0_10.AC12)', () => {
  const answers = (midi: number, n: number) => Array.from({ length: n }, () => ({ item: `note:${midi}`, firstTry: true }));
  /** The level rises on two days of answers (LEVEL_RISE.days): the same answers kept on two days, the first of them twice over. */
  const keepOnTwoDays = async (service: Awaited<ReturnType<typeof setup>>['service'], list: { item: string; firstTry: boolean }[]) => {
    await service.keepAnswers([...list, ...list], false, new Date('1998-10-04T12:00:00.000Z'));
    await service.keepAnswers(list, false, new Date('1998-10-05T12:00:00.000Z'));
  };

  it('core_22.AC14 answers kept raise the reading level, saved on the profile; never lowered', async () => {
    const { service, repository } = await setup();
    await service.createPlayer();
    expect(service.ladderLevels).toEqual({});
    await keepOnTwoDays(service, [...answers(60, 10), ...answers(62, 10)]);
    expect(service.ladderLevel('reading-c4')).toBe(1);
    const saved = await repository.load(service.profile.id);
    expect(saved.ok && saved.profile.ladderLevels).toEqual({ 'reading-c4': 1 });
  });

  it('ft_0_10.AC11 an exercise pays by the service what the student has shown of its item and it has not paid yet, and its step tells how much is left', async () => {
    const { service, repository } = await setup();
    await service.createPlayer();
    let ms = 5000;
    const pay = service.exercisePay(() => ms);
    await service.practiceRecordOf();
    const right: ExerciseAnswer = { how: 'right', full: 10, quickMs: 2500 };
    const worth = { 'note:60': 10, 'note:62': 10 };
    expect([1, 2, 3, 4].map(() => pay('note:60', right))).toEqual([1, 1, 2, 0]);
    ms = 1000;
    expect([1, 2, 3].map(() => pay('note:62', right))).toEqual([1, 1, 8]);
    expect(service.progress.totalXp).toBe(14);
    expect(service.exercisePot(worth)).toEqual({ paid: 14, full: 20 });
    await service.updateNoteNaming('H');
    const saved = await repository.load(service.profile.id);
    expect(saved.ok && saved.profile.trainerItems?.['note:60']?.paid).toBe(4);
  });

  it('ft_0_10.AC11 the pay reads the practice record: a later day begun right pays more, a miss kept there closes the short quick way', async () => {
    let now = new Date(1999, 0, 1, 12);
    const { service } = await setup(new MemoryStore(), () => now);
    await service.createPlayer();
    await service.keepAnswers([{ item: 'note:60', firstTry: true }, { item: 'note:62', firstTry: false }], false, now);
    now = new Date(1999, 0, 2, 12);
    const pay = service.exercisePay(() => 1000);
    await service.practiceRecordOf();
    const right: ExerciseAnswer = { how: 'right', full: 10, quickMs: 2500 };
    expect([1, 2, 3].map(() => pay('note:60', right))).toEqual([3, 1, 6]);
    expect([1, 2, 3, 4, 5, 6].map(() => pay('note:62', right))).toEqual([3, 1, 2, 0, 0, 4]);
  });

  it('ft_0_10.AC11 a visit past midnight reads the day before with its answers: a miss kept in it closes the short quick way, a right answer counts its day', async () => {
    let now = new Date(1999, 0, 1, 23, 50);
    const { service } = await setup(new MemoryStore(), () => now);
    await service.createPlayer();
    const pay = service.exercisePay(() => 1000);
    await service.practiceRecordOf();
    const right: ExerciseAnswer = { how: 'right', full: 10, quickMs: 2500 };
    await service.keepAnswers([{ item: 'note:60', firstTry: true }, { item: 'note:62', firstTry: false }], false, now);
    now = new Date(1999, 0, 2, 0, 5);
    pay('note:64', right);
    await service.practiceRecordOf();
    expect(pay('note:60', right)).toBe(3);
    expect([1, 2, 3].map(() => pay('note:62', right))).toEqual([3, 1, 2]);
  });

  it('core_22.AC15 the ear trainer\'s answers raise the ear level beside the reading level', async () => {
    const { service, repository } = await setup();
    await service.createPlayer();
    const heard = [60, 64, 67].flatMap((midi) => Array.from({ length: 7 }, () => ({ item: `ear:${midi}`, firstTry: true })));
    await keepOnTwoDays(service, heard);
    expect(service.ladderLevel('ear')).toBe(1);
    expect(service.ladderLevel('reading-c4')).toBe(0);
    const saved = await repository.load(service.profile.id);
    expect(saved.ok && saved.profile.ladderLevels).toEqual({ ear: 1 });
  });

  it('core_22.AC16 note values and steps kept from played pieces raise those levels', async () => {
    const { service } = await setup();
    await service.createPlayer();
    const kept = (item: string, n: number) => Array.from({ length: n }, () => ({ item, firstTry: true }));
    await keepOnTwoDays(service, [...kept('value:quarter', 20), ...kept('step:0', 20)]);
    expect(service.ladderLevel('values')).toBe(1);
    expect(service.ladderLevel('intervals')).toBe(1);
  });

  it('core_22.AC25 what the hands did in played pieces raises the hands level, a row of its own on the card', async () => {
    const { service } = await setup();
    await service.createPlayer();
    expect(service.conceptRows.find((row) => row.id === 'hands')).toMatchObject({ reached: 0, top: 11 });
    await keepOnTwoDays(service, ['right-hand', 'left-hand', 'by-turns', 'parallel'].flatMap((thing) => Array.from({ length: 20 }, () => ({ item: `hands:${thing}`, firstTry: true }))));
    expect(service.conceptRows.find((row) => row.id === 'hands')).toMatchObject({ reached: 4, earned: 4 });
  });

  it('ft_0_10.AC12 a practice pass above the student\'s note values level pays the bonus, but only once the student has a level there', async () => {
    const piece = (body: string) => {
      const meta = JSON.stringify({ id: 'a', title: 'A', level: 1, status: 'draft', hands: ['RH'], phrases: [], source: 'test', license: 'CC0-1.0', generator: { kind: 'manual' } });
      return compilePiece({ abc: `X:1\nT:A\nM:4/4\nL:1/4\nK:C\n${body}`, meta }).chart!;
    };
    const quarters = piece('C C C C |');
    const sixteenths = piece('C/4C/4C/4C/4 C C C |');
    const xpOf = async (chart: typeof quarters, valuesLevel: number) => {
      const { service } = await setup();
      await service.createPlayer();
      if (valuesLevel > 0) await keepOnTwoDays(service, Array.from({ length: 20 }, () => ({ item: 'value:quarter', firstTry: true })));
      expect(service.ladderLevel('values')).toBe(valuesLevel);
      const start = service.progress.totalXp;
      await service.completePiece(result('a'), undefined, 'none', { points: 20, spread: 0, ratio: 1 }, chart);
      return service.progress.totalXp - start;
    };
    expect(await xpOf(sixteenths, 0)).toBe(await xpOf(quarters, 0));
    expect(await xpOf(sixteenths, 1)).toBeGreaterThan(await xpOf(quarters, 1));
  });
});
