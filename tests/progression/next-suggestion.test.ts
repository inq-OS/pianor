// Covers core_26.AC2, core_26.AC4 to core_26.AC9: the suggestion over a real save, as the room and the map read it.
import { describe, expect, it } from 'vitest';
import progressionJson from '../../content/curriculum/progression.json';
import { DEFAULT_LEARN_SETTINGS, START_PROGRESS } from '../../src/core/learn/progress';
import { startTempoProgress } from '../../src/core/autotrain/progress';
import { START_PERFORMANCE } from '../../src/core/learn/performance';
import { START_PULSE } from '../../src/core/learn/pulse';
import { ProfileRepository, parseProgressionConfig } from '../../src/core/progression';
import type { GameContext } from '../../src/game/context';
import type { Piece } from '../../src/game/pieceList';
import { readExercise } from '../../src/game/pieceMap/exercise';
import { comingPieces, handLeft, readHand } from '../../src/game/pieceMap/hand';
import { readSuggestion } from '../../src/game/pieceMap/suggestion';
import { EAR_LADDER, READING_LADDERS } from '../../src/game/profile/ladders';
import { ProfileService } from '../../src/game/profile/ProfileService';
import { shapeChart } from '../../src/core/trainer/shapeTrainer';
import { MemoryStore } from '../../src/io/storage/MemoryStore';
import { chartWith } from '../helpers/charts';

const NOW = new Date('1998-10-05T12:00:00');
const day = (n: number) => new Date(1998, 9, 5 + n, 12);
const config = parseProgressionConfig(progressionJson);

/** A one-hand tune from middle C up, harder with every point. */
const piece = (id: string, difficulty: number, over: Partial<Piece> = {}): Piece => ({
  chart: chartWith([0, 1, 2, 3].map((i) => ({ tick: 480 * i, dur: 480, midi: 60 })), { id, title: id }), status: 'approved', level: 1, unlockLevel: 1, source: 'test', difficulty, ...over,
});
const PIECES = [piece('phrase', 1, { tags: ['phrase'] }), piece('song-page', 2, { tags: ['song-part'] }), piece('hard-page', 12, { tags: ['song-part'] }), piece('mine', 3, { own: true }), piece('hard-mine', 12, { own: true }), piece('draft', 3, { status: 'draft' }), piece('easy', 4), piece('middle', 8), piece('hard', 12)];
/** Middle C to G on the treble staff: several levels of reading above a new student. */
const ACROSS: Piece = { ...piece('across', 14), chart: chartWith([0, 1, 2, 3, 4].map((i) => ({ tick: 480 * i, dur: 480, midi: [60, 62, 64, 65, 67][i]! })), { id: 'across', title: 'across' }) };
/** The scale of C in the right hand. */
const SCALE: Piece = { ...piece('whole-scale', 14), chart: { ...shapeChart({ fifths: 0, mode: 'major', shape: 'scale', hand: 'RH' }), id: 'whole-scale' } };
PIECES.push(ACROSS, SCALE);

/** The first numbers of an old book on the shelf, all easier than any tune. */
const NUMBERS = [1, 2, 3].map((n) => piece(`number-${n}`, n, { styles: ['exercise'] }));

async function game(store = new MemoryStore(), numbers: readonly Piece[] = []) {
  const repository = new ProfileRepository(store, config, { now: () => NOW });
  const profiles = await ProfileService.create({ repository, config, catalogue: () => PIECES.map((p) => ({ id: p.chart.id })), now: () => NOW });
  const all = () => [...PIECES, ...numbers];
  const context = { profiles, pieces: { list: () => PIECES, numbers: () => numbers, all, bookNumbers: (book: string) => new Map(book === 'czerny-op599' ? numbers.map((p, i) => [i + 1, [p]]) : []), find: (id: string) => all().find((p) => p.chart.id === id) }, teacher: { lessons: () => Promise.resolve([]) } } as unknown as GameContext;
  const hand = async (now = NOW) => {
    const { held, next } = await readHand(context, now);
    return { held: held?.chart.id, from: held?.from, next: next?.id };
  };
  return { store, profiles, context, hand };
}
const teacherGives = (profiles: ProfileService, pieces: { piece: string; deadline: string }[]) =>
  profiles.saveCurriculum(profiles.profile.id, { base: 85, calendar: [], pieces: pieces.map((p) => ({ ...p, priority: 5 })) });

describe('the piece suggested to play next', () => {
  it('core_26.AC1 a player with nothing in hand gets the easiest step, never a phrase, a part of a song, an own piece or a draft', async () => {
    const { hand } = await game();
    expect(await hand()).toEqual({ held: 'easy', from: 'suggested', next: undefined });
  });

  it('ft_1_59.AC13 of an old book on the shelf only its next number may be suggested, whatever later ones ask', async () => {
    const { profiles, context } = await game(undefined, NUMBERS);
    // every tune off, so only the book is left to choose from
    for (const p of PIECES.slice(1)) await profiles.setPieceOn(p.chart.id, false);
    // a suggestion stays for its day, so each is asked on another
    const suggested = (n: number) => readSuggestion(context, null, day(n))?.id;
    expect(suggested(0)).toBe('number-1');
    await profiles.saveLearnProgress('number-1', { ...START_PROGRESS, learnedAt: '1998-10-01T12:00:00.000Z' });
    expect(suggested(1)).toBe('number-2');
    // one turned off is passed over
    await profiles.setPieceOn('number-2', false);
    expect(suggested(2)).toBe('number-3');
  });

  it('core_26.AC1 a piece the student knows still shows what they can play once the teacher has switched it off', async () => {
    const { profiles, hand } = await game();
    await profiles.saveLearnProgress('hard', { ...START_PROGRESS, learnedAt: '1998-10-01T12:00:00.000Z' });
    const before = (await hand()).held;
    const { profiles: other, hand: later } = await game();
    await other.saveLearnProgress('hard', { ...START_PROGRESS, learnedAt: '1998-10-01T12:00:00.000Z' });
    await other.setPieceOn('hard', false);
    expect((await later()).held).toBe(before);
    expect(before).not.toBe('easy');
  });

  it.each(['hard-page', 'hard-mine'])('core_26.AC1 a part of a song and a piece of their own the student knows (%s) tell as much of what they can play as a whole piece', async (id) => {
    const learned = { ...START_PROGRESS, learnedAt: '1998-10-01T12:00:00.000Z' };
    const [fresh, whole, beside] = [await game(), await game(), await game()];
    await whole.profiles.saveLearnProgress('hard', learned);
    await beside.profiles.saveLearnProgress(id, learned);
    expect((await fresh.hand()).held).toBe('easy');
    expect([(await whole.hand()).held, (await beside.hand()).held]).toEqual(['across', 'across']);
  });

  it('core_26.AC2 a teacher\'s plan with a next step silences it, homework past its day too; a plan all done does not', async () => {
    const { profiles, hand } = await game();
    await teacherGives(profiles, [{ piece: 'hard', deadline: '1998-10-09' }]);
    expect(await hand()).toEqual({ held: 'hard', from: 'week', next: undefined });
    await teacherGives(profiles, [{ piece: 'hard', deadline: '1998-10-01' }]);
    expect(await hand()).toEqual({ held: 'hard', from: 'plan', next: undefined });
    // nor is anything pointed at beside a piece left alone
    await profiles.holdPiece('middle');
    expect(await hand(day(9))).toEqual({ held: 'middle', from: 'chosen', next: undefined });
    expect(profiles.suggestions).toEqual([]);
  });

  it('core_26.AC2 with every step of the plan done the next piece is suggested again', async () => {
    const { profiles, hand } = await game();
    const plan = { plan: 'own', own: { schemaVersion: 1, id: 'own', nodes: [{ id: 'half-step', kind: 'lesson', ref: 'half-step' }], links: [] } };
    await profiles.saveCurriculum(profiles.profile.id, { base: 85, calendar: [], pieces: [], plans: [plan] } as never);
    expect(await hand()).toEqual({ held: undefined, from: undefined, next: undefined });
    await profiles.keepLessonMedal('half-step', 'gold', []);
    expect(await hand()).toEqual({ held: 'easy', from: 'suggested', next: undefined });
  });

  it('core_26.AC2 nothing is suggested while the teacher\'s plan cannot be read', async () => {
    const { profiles, hand } = await game();
    profiles.curriculumOf = () => Promise.resolve(null);
    expect(await hand()).toEqual({ held: undefined, from: undefined, next: undefined });
  });

  it('core_26.AC1 the room opens without waiting for it: the pieces are looked through after, and not for a player who has left', async () => {
    const { context } = await game();
    let looks = 0;
    const { list, find } = context.pieces;
    Object.assign(context.pieces, { list: () => (looks++, list()), find: (id: string) => (looks++, find(id)) });
    const reading = readHand(context, NOW);
    expect(looks).toBe(0);
    expect((await reading).held?.chart.id).toBe('easy');
    expect(looks).toBeGreaterThan(0);
    // the player changes before they are looked through
    const { profiles: others, context: its } = await game();
    const first = others.profile.id;
    await others.createPlayer('OTHER');
    const other = others.profiles.find((p) => p.name === 'OTHER')!.id;
    await others.switchTo(first);
    let goOn = () => {};
    const read = others.curriculumOf.bind(others);
    others.curriculumOf = async (id) => { await new Promise<void>((resolve) => { goOn = resolve; }); return read(id); };
    const again = readHand(its, NOW);
    await others.switchTo(other);
    goOn();
    expect(await again).toEqual({ held: null, next: null });
    expect(others.suggestions).toEqual([]);
  });

  it('ft_1_82.AC20 the pieces before the student are those their map showed last: the one in hand, then the one suggested, only what is still to learn', async () => {
    const { profiles, hand } = await game(), coming = () => comingPieces(profiles).map((c) => c.id);
    expect(coming()).toEqual([]);
    await hand();
    expect(coming()).toEqual(['easy']);
    await profiles.holdPiece('middle');
    await hand(day(9));
    expect(coming()).toEqual(['middle', 'easy']);
    // every step done, and no day kept of it, as in an old save
    await profiles.saveLearnProgress('middle', { ...START_PROGRESS, step: 99 });
    expect(coming()).toEqual(['easy']);
  });

  it('ft_1_62.AC11 the room opens with the piece its map showed last, only for that player and never over a newer choice of their own', async () => {
    const { profiles, context, hand } = await game();
    expect(handLeft(context)).toBeUndefined();
    await hand();
    expect(handLeft(context)?.chart.id).toBe('easy');
    const first = profiles.profile.id;
    await profiles.createPlayer('OTHER');
    await profiles.switchTo(profiles.profiles.find((p) => p.name === 'OTHER')!.id);
    expect(handLeft(context)).toBeUndefined();
    await profiles.switchTo(first);
    await profiles.holdPiece('middle');
    expect(handLeft(context)).toBeUndefined();
    // their own choice, once the map showed it: also one left idle, which waits for the road
    await hand(day(9));
    expect(handLeft(context)?.chart.id).toBe('middle');
  });

  it('ft_1_82.AC20 another player has their own pieces before them, also when the map of the one who left is read late', async () => {
    const { profiles, context, hand } = await game(), coming = () => comingPieces(profiles).map((c) => c.id);
    const first = profiles.profile.id;
    await profiles.createPlayer('OTHER');
    const other = profiles.profiles.find((p) => p.name === 'OTHER')!.id;
    await profiles.switchTo(first);
    await hand();
    const read = profiles.curriculumOf.bind(profiles);
    let goOn = () => {};
    profiles.curriculumOf = async (id) => { await new Promise<void>((resolve) => { goOn = resolve; }); return read(id); };
    const late = readHand(context, NOW), release = goOn;
    profiles.curriculumOf = read;
    await profiles.switchTo(other);
    expect(coming()).toEqual([]);
    await hand();
    expect(coming()).toEqual(['easy']);
    release();
    await late;
    expect(coming()).toEqual(['easy']);
  });

  it('core_26.AC4 a piece just picked or being worked on stands alone; one left for days has the next piece beside it', async () => {
    const { profiles, hand } = await game();
    await profiles.holdPiece('hard');
    expect(await hand()).toEqual({ held: 'hard', from: 'chosen', next: undefined });
    expect(await hand(day(5))).toEqual({ held: 'hard', from: 'chosen', next: 'easy' });
    await profiles.saveLearnProgress('hard', { ...START_PROGRESS, step: 1, medals: ['gold'], lastDay: '1998-10-10' });
    expect(await hand(day(6))).toEqual({ held: 'hard', from: 'chosen', next: undefined });
    expect(await hand(day(10))).toEqual({ held: 'hard', from: 'chosen', next: 'easy' });
  });

  it('core_26.AC4 a piece worked on in a later stage is being worked on, however long ago its notes were', async () => {
    const { profiles, hand } = await game();
    await profiles.holdPiece('hard');
    const notes = { ...START_PROGRESS, step: 1, medals: ['gold' as const], lastDay: '1998-10-05' };
    const stages = { pulse: { ...START_PULSE, lastDay: '1998-10-20' }, tempo: { ...startTempoProgress(4, 50), lastDay: '1998-10-20' }, performance: { ...START_PERFORMANCE, lastDay: '1998-10-20' } };
    for (const [stage, kept] of Object.entries(stages)) {
      await profiles.saveLearnProgress('hard', { ...notes, [stage]: kept });
      expect([stage, (await hand(day(16))).next]).toEqual([stage, undefined]);
      expect([stage, (await hand(day(25))).next]).toEqual([stage, 'easy']);
    }
  });

  it('core_26.AC5 a suggestion is kept by its day and marked when it is taken, once a day, over a restart', async () => {
    const { store, profiles, hand } = await game();
    await hand();
    await hand();
    expect(profiles.suggestions).toEqual([{ day: '1998-10-05', piece: 'easy', step: expect.any(Number) }]);
    await profiles.holdPiece('easy');
    expect((await game(store)).profiles.suggestions).toEqual([{ day: '1998-10-05', piece: 'easy', step: expect.any(Number), taken: true }]);
  });

  /** The name of the exercise beside `id`, just taken in hand; its tune holds one note the student has not read yet. */
  const beside = async (g: Awaited<ReturnType<typeof game>>, id = 'hard', now = NOW) => {
    await g.profiles.holdPiece(id);
    return (await readExercise(g.context, PIECES.find((p) => p.chart.id === id)!.chart, now))?.name('B') ?? null;
  };
  const session = (trainer: 'note' | 'shape', at = NOW) => ({ trainer, at: at.toISOString(), ms: 60_000, items: 20, firstTry: 15, xp: 0, best: 5 });

  it('core_26.AC7 beside a piece being worked on whose notes the student does not read yet stands the note trainer, never a teacher\'s plan\'s step beside it', async () => {
    const g = await game();
    expect(await beside(g, 'across')).toBe('Note names');
    await teacherGives(g.profiles, [{ piece: 'easy', deadline: '1998-10-09' }]);
    expect(await beside(g, 'across')).toBeNull();
    g.profiles.curriculumOf = () => Promise.resolve(null);
    expect(await beside(g, 'across')).toBeNull();
  });

  it('core_26.AC7 none for a student who reads the piece, nor once the trainer has nothing left to pay', async () => {
    const g = await game();
    Object.defineProperty(g.profiles, 'ladderLevels', { value: Object.fromEntries([...READING_LADDERS, EAR_LADDER].map((l) => [l.id, l.levels.length])) });
    expect(await beside(g, 'across')).toBeNull();
    const paid = await game();
    paid.profiles.exercisePot = () => ({ paid: 90, full: 90 });
    expect(await beside(paid, 'across')).toBeNull();
  });

  it('core_26.AC9 for a student who reads it all, the scale of the piece until its item has paid all it holds', async () => {
    const g = await game();
    Object.defineProperty(g.profiles, 'ladderLevels', { value: Object.fromEntries([...READING_LADDERS, EAR_LADDER].map((l) => [l.id, l.levels.length])) });
    expect(await beside(g, 'whole-scale')).toBe('Scale of C major');
    // a round pays a part of it: tomorrow it is asked again
    await g.profiles.addTrainerSession(session('shape'));
    expect(await beside(g, 'whole-scale')).toBeNull();
    expect(await beside(g, 'whole-scale', day(1))).toBe('Scale of C major');
    g.profiles.exercisePot = (worth) => (Object.keys(worth)[0] === 'shape:0_major_scale_RH' ? { paid: 10, full: 10 } : { paid: 0, full: 10 });
    expect(await beside(g, 'whole-scale', day(2))).toBeNull();
  });

  it('core_26.AC8 a session of it ends it for the day, kept with its record over a restart; another trainer\'s does too, and leaves it not taken', async () => {
    const g = await game();
    await beside(g, 'across');
    const other = await game();
    await beside(other, 'across');
    await other.profiles.addTrainerSession(session('shape'));
    expect(await beside(other, 'across')).toBeNull();
    expect(other.profiles.exerciseSuggestions[0]).not.toHaveProperty('taken');
    await g.profiles.addTrainerSession(session('note'));
    expect(await beside(g, 'across')).toBeNull();
    const again = await game(g.store);
    expect(again.profiles.exerciseSuggestions).toEqual([{ day: '1998-10-05', trainer: 'note', lag: expect.any(Number), taken: true }]);
    expect(await beside(again, 'across', day(1))).toBe('Note names');
  });

  it('core_26.AC8 a session that runs past midnight counts for the day it began, when the exercise was suggested', async () => {
    const g = await game();
    await beside(g, 'across', new Date('1998-10-05T23:55:00'));
    await g.profiles.addTrainerSession({ ...session('note', new Date('1998-10-06T00:05:00')), ms: 15 * 60_000 });
    expect(g.profiles.exerciseSuggestions).toEqual([expect.objectContaining({ day: '1998-10-05', taken: true })]);
    expect(await beside(g, 'across', day(1))).toBe('Note names');
  });

  it('core_26.AC8 a record that cannot be read costs only itself', async () => {
    const g = await game();
    await beside(g, 'across');
    await g.profiles.keepExerciseSuggestions([{ day: '1998-10-04', trainer: 'drums', lag: 2 } as never, ...g.profiles.exerciseSuggestions]);
    expect((await game(g.store)).profiles.exerciseSuggestions).toEqual([{ day: '1998-10-05', trainer: 'note', lag: expect.any(Number) }]);
  });

  it('core_26.AC6 no exercise for a player whose teacher switched the suggestion off', async () => {
    const g = await game();
    await g.profiles.updateLearnSettings({ ...DEFAULT_LEARN_SETTINGS, suggest: false });
    expect(await beside(g, 'across')).toBeNull();
    expect(g.profiles.exerciseSuggestions).toEqual([]);
  });

  it('core_26.AC6 is off for a player whose teacher switched it off, and passes over a piece the teacher hid', async () => {
    const { profiles, hand } = await game();
    await profiles.setPieceOn('easy', false);
    expect((await hand()).held).toBe('middle');
    await profiles.updateLearnSettings({ ...DEFAULT_LEARN_SETTINGS, suggest: false });
    expect(await hand()).toEqual({ held: undefined, from: undefined, next: undefined });
  });
});
