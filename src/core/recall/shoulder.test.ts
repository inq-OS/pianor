// Covers ft_1_46.AC1, ft_1_46.AC2, ft_1_46.AC3, ft_1_46.AC4, core_17.AC5 (the short form a miss plays).
import { describe, expect, it } from 'vitest';
import type { RecallCard } from './cards.ts';
import { kiurComes, kiurComesInScene, SHOULDER_RULES, ShoulderRun } from './shoulder.ts';

const card = (id: string, topic = 'D1', args: Record<string, unknown> = { semitones: 1, direction: 'up' }): RecallCard => ({
  id, topic, ask: { kind: 'name', generator: 'step', args }, fsrs: { due: '2000-01-01T00:00:00.000Z', stability: 1, difficulty: 5, reps: 1, lapses: 0 },
});
const on = (midi: number) => ({ kind: 'on' as const, midi, velocity: 80, timeMs: 0, source: 'test' });

/** Presses the current item's answer, right, all its notes. */
function answer(run: ShoulderRun): void {
  for (const midi of run.current()!.item.answer.slice(run.current()!.played)) run.press(on(midi));
}

describe('Kiur asks on the shoulder (ft_1_46)', () => {
  it('ft_1_46.AC1 ft_1_46.AC4 he comes on the day\'s first room visit with due cards, never while something else is on', () => {
    expect(kiurComes({ firstVisitToday: true, askedToday: false, due: 2, busy: false })).toBe(true);
    expect(kiurComes({ firstVisitToday: false, askedToday: false, due: 2, busy: false })).toBe(false);
    expect(kiurComes({ firstVisitToday: true, askedToday: false, due: 0, busy: false })).toBe(false);
    // the game started again the same day: its first visit is not the day's
    expect(kiurComes({ firstVisitToday: true, askedToday: true, due: 2, busy: false })).toBe(false);
    // a tug, a teaching, a check-up or a test (the room's talk, the intro) keeps him away
    expect(kiurComes({ firstVisitToday: true, askedToday: false, due: 2, busy: true })).toBe(false);
  });

  it('ft_1_46.AC4 once more in a scene: with cards still due, never a second time that day, never while something else is on', () => {
    expect(kiurComesInScene({ askedInSceneToday: false, due: 2, busy: false })).toBe(true);
    expect(kiurComesInScene({ askedInSceneToday: true, due: 2, busy: false })).toBe(false);
    expect(kiurComesInScene({ askedInSceneToday: false, due: 0, busy: false })).toBe(false);
    // a tug, a teaching, a script or a talk in the scene keeps him away
    expect(kiurComesInScene({ askedInSceneToday: false, due: 2, busy: true })).toBe(false);
  });

  it('ft_1_46.AC1 asks at most three cards, each answered on the keys', () => {
    const run = new ShoulderRun([card('a'), card('b', 'D2'), card('c', 'D3'), card('d', 'D4')], 'seed');
    expect(SHOULDER_RULES.cards).toBe(3);
    expect(run.total()).toBe(3);
    for (let i = 0; i < 3; i++) answer(run);
    expect(run.current()).toBeNull();
    expect(run.answers().map((a) => [a.card, a.answer.firstTry])).toEqual([['a', true], ['b', true], ['c', true]]);
    expect(run.dots()).toEqual(['right', 'right', 'right']);
  });

  it('ft_1_39.AC12 a chord card takes its keys in any order', () => {
    const chord = { ...card('a', 'G1'), ask: { kind: 'name' as const, generator: 'triad', args: {} } };
    const run = new ShoulderRun([chord], 'seed');
    for (const midi of [...run.current()!.item.answer].reverse()) expect(run.press(on(midi)).verdict).toBe('right');
    expect(run.answers().map((a) => a.answer.firstTry)).toEqual([true]);
  });

  it('ft_1_46.AC2 a miss keeps the miss as the rating, plays the short form to copy with the keys lit, and the card is not asked again', () => {
    const run = new ShoulderRun([card('a'), card('b', 'D2')], 'seed', undefined, () => 1000);
    const now = run.current()!;
    const wrong = now.item.answer[0]! + 5;
    expect(run.press(on(wrong))).toMatchObject({ verdict: 'wrong' });
    // the answer is kept as a miss at once
    expect(run.answers()).toEqual([{ card: 'a', answer: expect.objectContaining({ firstTry: false }) }]);
    // the short form: the item's answer, played to Kiur's keys, each awaited key lit
    expect(run.current()).toMatchObject({ card: { id: 'a' }, phase: 'copy' });
    expect(run.lit()).toEqual([now.item.answer[0]]);
    answer(run);
    // on to the next card; a is not asked again in this visit
    expect(run.current()).toMatchObject({ card: { id: 'b' }, phase: 'ask' });
    answer(run);
    expect(run.current()).toBeNull();
    expect(run.answers().map((a) => a.card)).toEqual(['a', 'b']);
    expect(run.dots()).toEqual(['miss', 'right']);
  });

  it('ft_1_46.AC2 core_17.AC5 a missed lesson card plays its lesson\'s short form to copy; a card with none copies its own answer', () => {
    const short = (c: RecallCard) => (c.id === 'half-step#check' ? { shown: [], answer: [60, 62, 64, 65] } : null);
    const run = new ShoulderRun([card('half-step#check'), card('teacher#x', 'D2')], 'seed', undefined, () => 0, undefined, short);
    run.press(on(run.current()!.item.answer[0]! + 5));
    expect(run.current()).toMatchObject({ phase: 'copy', item: { shown: [], answer: [60, 62, 64, 65] } });
    expect(run.lit()).toEqual([60]);
    for (const midi of [60, 62, 64, 65]) run.press(on(midi));
    expect(run.current()).toMatchObject({ card: { id: 'teacher#x' }, phase: 'ask' });
    const asked = run.current()!.item;
    run.press(on(asked.answer[0]! + 5));
    expect(run.current()!.item).toEqual(asked);
  });

  it('ft_1_39.AC12 the short form copied after a miss keeps its chords, struck in any order', () => {
    const short = () => ({ shown: [], answer: [60, 60, 63, 67], chords: [1, 3] });
    const run = new ShoulderRun([card('triads#check')], 'seed', undefined, () => 0, undefined, short);
    run.press(on(run.current()!.item.answer[0]! + 5));
    expect(run.lit()).toEqual([60]);
    run.press(on(60));
    expect(run.lit()).toEqual([60, 63, 67]);
    for (const midi of [67, 63, 60]) expect(run.press(on(midi)).verdict).toBe('right');
    expect(run.current()).toBeNull();
  });

  it('ft_1_46.AC3 the cards left unanswered when he is sent off are named, so they stay due', () => {
    const run = new ShoulderRun([card('a'), card('b', 'D2'), card('c', 'D3')], 'seed');
    answer(run);
    expect(run.answers().map((a) => a.card)).toEqual(['a']);
    expect(run.dots()).toEqual(['right', 'open', 'open']);
  });

  it('ft_1_46 an ask lights no key; a card pays once as a line, and the short form after a miss pays with the miss counted (ft_0_10.AC10)', () => {
    const paid: { key: string; misses: number }[] = [];
    const run = new ShoulderRun([card('a'), card('b', 'D2')], 'seed', (key, line) => { paid.push({ key, misses: line.misses }); return 0; });
    expect(run.lit()).toEqual([]);
    answer(run);
    expect(paid).toEqual([{ key: 'recall:a', misses: 0 }]);
    run.press(on(run.current()!.item.answer[0]! + 5));
    answer(run);
    expect(paid).toEqual([{ key: 'recall:a', misses: 0 }, { key: 'recall:b', misses: 1 }]);
  });

  it('ft_1_46 the answer time runs from the card shown to its last note', () => {
    let now = 0;
    const run = new ShoulderRun([card('a')], 'seed', undefined, () => now);
    now = 2500;
    answer(run);
    expect(run.answers()[0]!.answer.latencyMs).toBe(2500);
  });
});
