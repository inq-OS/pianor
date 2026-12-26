// Covers core_16.AC5, core_14.AC7: a test asked on the keys, its first tries counted, no countdown.
import { describe, expect, it } from 'vitest';
import type { NoteEvent } from '../judge/types';
import type { LessonItems } from '../lessons/lesson';
import { canAsk, TestRun } from './testRun.ts';
import type { TestSpec } from './plan.ts';

const gens = new Map<string, LessonItems>([
  ['D1', { kind: 'step', semitones: 1, direction: 'up' }],
  ['D2', { kind: 'step', semitones: 2, direction: 'up' }],
]);
const spec: TestSpec = { id: 'steps-test', topics: ['D1', 'D2'], items: 4, generated: true };
const on = (midi: number): NoteEvent => ({ kind: 'on', midi, velocity: 80, timeMs: 0, source: 'test' });

function answerAll(run: TestRun, wrongAt: ReadonlySet<number> = new Set()): void {
  for (let i = 0; run.current() !== null; i++) {
    const now = run.current()!;
    if (wrongAt.has(now.index) && now.played === 0) run.press(on(now.item.answer[0]! + 5));
    run.press(on(now.item.answer[now.played]!));
  }
}

describe('a test on the keys (core_16 rule 4, slice 3)', () => {
  it('asks the spec\'s count of items, its topics in turn, each from the topic\'s generator', () => {
    const run = new TestRun(spec, gens, 'seed');
    expect(run.total()).toBe(4);
    const first = run.current()!;
    expect(first.item.answer).toEqual([first.item.shown[0]! + 1]);
    run.press(on(first.item.answer[0]!));
    const second = run.current()!;
    expect(second.item.answer).toEqual([second.item.shown[0]! + 2]);
    expect([first.topic, second.topic]).toEqual(['D1', 'D2']);
  });

  it('core_16.AC5 every item right the first time passes: the result counts the items and first tries', () => {
    let t = 0;
    const run = new TestRun(spec, gens, 'seed', () => (t += 1000));
    answerAll(run);
    const result = run.result('1999-01-01T00:00:00.000Z')!;
    expect(result).toMatchObject({ at: '1999-01-01T00:00:00.000Z', items: 4, firstTry: 4 });
    expect(result.latencyMs).toBeGreaterThan(0);
    expect(run.dots()).toEqual(['right', 'right', 'right', 'right']);
  });

  it('a wrong key keeps the item until it is played right, and it no longer counts as a first try (no countdown, nothing taken)', () => {
    const run = new TestRun(spec, gens, 'seed');
    const first = run.current()!;
    expect(run.press(on(first.item.answer[0]! + 5))).toEqual({ verdict: 'wrong', midi: first.item.answer[0]! + 5 });
    expect(run.current()).toMatchObject({ played: 0, slipped: [0] });
    expect(run.current()!.index).toBe(0);
    answerAll(run, new Set([2]));
    expect(run.result('1999-01-01T00:00:00.000Z')).toMatchObject({ items: 4, firstTry: 2 });
    expect(run.dots()).toEqual(['miss', 'right', 'miss', 'right']);
  });

  it('the answer time is kept in whole milliseconds, as the evidence record takes it', () => {
    let t = 0.3;
    const run = new TestRun(spec, gens, 'seed', () => (t += 1000.37));
    answerAll(run);
    expect(Number.isInteger(run.result('1999-01-01T00:00:00.000Z')!.latencyMs)).toBe(true);
  });

  it('a test left before its last item has no result', () => {
    const run = new TestRun(spec, gens, 'seed');
    run.press(on(run.current()!.item.answer[0]!));
    expect(run.result('1999-01-01T00:00:00.000Z')).toBeNull();
    expect(run.dots()).toEqual(['right', 'open', 'open', 'open']);
  });

  it('a note-off is ignored; a scale item takes each of its notes in order', () => {
    const scale = new TestRun({ id: 's', topics: ['E1'], items: 1 }, new Map([['E1', { kind: 'majorScale' }]]), 'seed');
    expect(scale.press({ ...on(60), kind: 'off' })).toEqual({ verdict: 'ignored' });
    const item = scale.current()!.item;
    for (const midi of item.answer.slice(0, -1)) expect(scale.press(on(midi))).toEqual({ verdict: 'right', itemDone: false });
    expect(scale.press(on(item.answer.at(-1)!))).toEqual({ verdict: 'right', itemDone: true, line: { notes: item.answer, ms: item.answer.map(() => 0), misses: 0 } });
    expect(scale.current()).toBeNull();
  });

  it('ft_1_39.AC12 a chord item takes its keys in any order', () => {
    const run = new TestRun({ ...spec, topics: ['G1'], items: 1 }, new Map<string, LessonItems>([['G1', { kind: 'triad' }]]), 'seed');
    for (const midi of [...run.current()!.item.answer].reverse()) expect(run.press(on(midi)).verdict).toBe('right');
    expect(run.current()).toBeNull();
    expect(run.result('1999-01-01T00:00:00.000Z')).toMatchObject({ items: 1, firstTry: 1 });
  });

  it('ft_0_10.AC10 a finished item carries its line for its pay: its notes, the times of its right keys and its wrong keys', () => {
    const run = new TestRun({ id: 's', topics: ['E1'], items: 1 }, new Map([['E1', { kind: 'majorScale' }]]), 'seed');
    const item = run.current()!.item;
    run.press(on(item.answer[0]! + 1));
    let press: ReturnType<TestRun['press']> = { verdict: 'ignored' };
    item.answer.forEach((midi, i) => { press = run.press({ ...on(midi), timeMs: 500 * i }); });
    expect(press).toEqual({ verdict: 'right', itemDone: true, line: { notes: item.answer, ms: item.answer.map((_, i) => 500 * i), misses: 1 } });
  });

  it('the same seed asks the same items', () => {
    const a = new TestRun(spec, gens, 'x').current()!.item;
    expect(new TestRun(spec, gens, 'x').current()!.item).toEqual(a);
  });

  it('a spec can be asked only when one of its topics has a generator; the others are passed over', () => {
    expect(canAsk(spec, gens)).toBe(true);
    expect(canAsk({ ...spec, topics: ['Z9'] }, gens)).toBe(false);
    const mixed = new TestRun({ ...spec, topics: ['Z9', 'D2'] }, gens, 'seed');
    expect(mixed.current()!.item.answer).toEqual([mixed.current()!.item.shown[0]! + 2]);
    expect(() => new TestRun({ ...spec, topics: ['Z9'] }, gens, 'seed')).toThrow(/steps-test/);
  });

  it('ft_1_57.AC5 tells the key awaited under an id new for each key, the same after a wrong key, and none once over', () => {
    const run = new TestRun(spec, gens, 'seed');
    const first = run.awaited()!;
    expect(first).toEqual({ key: run.current()!.item.answer[0], id: '0:0' });
    run.press(on(first.key + 5));
    expect(run.awaited()).toEqual(first);
    while (run.awaited()) run.press(on(run.awaited()!.key));
    expect(run.current()).toBeNull();
    expect(run.awaited()).toBeNull();
  });
});

