import { describe, expect, it } from 'vitest';
import { shippedLadders } from '../../../tests/helpers/ladders';
import type { Chart } from '../chart';
import { WaitMode, type JudgeEvent } from '../judge';
import { compilePiece } from '../piece/compile';
import { afterTune, answersOfTune, believe, chanceOf, heldBack, nextAsk, pickTune, PLACING_RULES, placedLevels, shares, startPlacing, surely, timesAsked, type Outcome, type PlacingAnswer, type PlacingState } from './index';

const ladders = shippedLadders('reading', 'values', 'intervals');
const meta = JSON.stringify({ id: 't', title: 'T', level: 1, status: 'draft', hands: ['RH'], phrases: [], source: 'test', license: 'CC0-1.0', generator: { kind: 'manual' } });
const tune = (abc: string): Chart => compilePiece({ abc: `X:1\nT:t\nM:4/4\nL:1/4\nQ:1/4=100\nK:C\n${abc}|]\n`, meta }).chart!;

/** The tune played in Wait mode, a quarter in 600 ms; `late` steps come that much later, `wrong` ones after a wrong key. */
function play(chart: Chart, { late = {}, wrong = [], beatMs = 600 }: { late?: Record<number, number>; wrong?: readonly number[]; beatMs?: number } = {}): JudgeEvent[] {
  const mode = new WaitMode(chart);
  const events: JudgeEvent[] = [];
  let at = 0, tick = 0;
  chart.notes.forEach((n, k) => {
    at += ((n.tick - tick) / chart.ppq) * beatMs + (late[k] ?? 0);
    tick = n.tick;
    for (const midi of [...(wrong.includes(k) ? [n.midi + 6] : []), n.midi]) events.push(...mode.handle({ kind: 'on', midi, velocity: 80, timeMs: at, source: 'virtual' }));
  });
  return events;
}

const even = (top: number) => shares(Array.from({ length: top + 1 }, () => 1));
const answer = (ladder: string, level: number, outcome: Outcome, weight = 1): PlacingAnswer => ({ kind: 'step', asked: [{ ladder, level, weight }], outcome });

/** A student who reads each ladder up to `reads`, answering every tune cleanly below it and wrongly above. */
function round(reads: Record<string, number>, state: PlacingState = startPlacing(), tuneMs = 18_000): PlacingState {
  for (let ask = nextAsk(state, ladders); ask; ask = nextAsk(state, ladders)) {
    const good = ask.level <= (reads[ask.ladder] ?? 0);
    const one: PlacingAnswer = ask.ladder === 'values'
      ? { kind: 'length', asked: [{ ...ask, weight: 1 }], outcome: good ? 'right' : 'wrong' }
      : answer(ask.ladder, ask.level, good ? 'quick' : 'wrong');
    state = afterTune(state, ask, [one, one, one], tuneMs, ladders);
  }
  return state;
}

describe('what a tune of the placing round tells (ft_1_74.AC1)', () => {
  it('ft_1_74.AC1 a key right at once is quick, one found late is slow, one after a wrong key is wrong', () => {
    const chart = tune('C D E F|G F E D|C4');
    const { answers } = answersOfTune(chart, play(chart, { late: { 3: 1500 }, wrong: [6] }), ladders);
    const steps = answers.filter((a) => a.kind === 'step');
    expect(steps.map((a) => a.outcome)).toEqual(['right', 'quick', 'quick', 'slow', 'quick', 'quick', 'wrong', 'quick', 'quick']);
    expect(steps[4]!.asked).toEqual([expect.objectContaining({ ladder: 'reading-c4', level: 4 }), expect.objectContaining({ ladder: 'intervals', level: 2 })]);
  });
  it('ft_1_74.AC1 a tune worked out note by note is slow throughout, however even it is', () => {
    const chart = tune('C D E F|G F E D|C4');
    const { answers } = answersOfTune(chart, play(chart, { beatMs: 3200 }), ladders);
    expect(answers.filter((a) => a.kind === 'step').map((a) => a.outcome)).toEqual(['right', ...Array.from({ length: 8 }, () => 'slow')]);
    const { pace } = answersOfTune(chart, play(chart), ladders);
    expect(answersOfTune(chart, play(chart, { beatMs: 1600 }), ladders, pace).answers.filter((a) => a.outcome === 'slow')).toHaveLength(8);
  });
  it('ft_1_74.AC1 a note under an octave line is asked where it is printed', () => {
    const asked = (chart: Chart) => answersOfTune(chart, play(chart), ladders).answers.map((a) => a.asked);
    expect(asked(tune("!8va(!c d e d!8va)!"))).toEqual(asked(tune('C D E D')));
  });
  it('ft_1_74.AC1 a length held as written is right, one held as another is wrong', () => {
    const chart = tune('C D E F|G2 F2|E D C D|C4');
    const lengths = (events: JudgeEvent[]) => answersOfTune(chart, events, ladders).answers.filter((a) => a.kind === 'length' && a.asked[0]!.level === 2).map((a) => a.outcome);
    expect(lengths(play(chart))).toEqual(['right', 'right']);
    // both half notes held as quarters
    expect(lengths(play(chart, { late: { 5: -600, 6: -600 } }))).toEqual(['wrong', 'wrong']);
  });
  it('ft_1_74.AC1 a long stop after a long note is slow too, and a long note held a little long is not', () => {
    const chart = tune('C D E F|C4|D E F G|C4');
    const after = (ms: number) => answersOfTune(chart, play(chart, { late: { 5: ms } }), ladders).answers.filter((a) => a.kind === 'step')[5]!.outcome;
    expect(after(1500)).toBe('slow');
    expect(after(400)).toBe('quick');
    // an even tune a good deal slower than an earlier one: no stop anywhere
    const { pace } = answersOfTune(chart, play(chart), ladders);
    expect(answersOfTune(chart, play(chart, { beatMs: 1000 }), ladders, pace).answers.filter((a) => a.outcome === 'slow')).toEqual([]);
  });
  it('ft_1_74.AC1 a gap that holds two things is one answer, laid to the harder', () => {
    const chart = tune('C D E F|C/ D E F/ C|C D E F|C4');
    const { answers } = answersOfTune(chart, play(chart, { late: { 6: 600 } }), ladders);
    const wrong = answers.filter((a) => a.kind === 'length' && a.outcome === 'wrong');
    expect(wrong).toHaveLength(1);
    expect(wrong[0]!.asked.length).toBeGreaterThan(1);
  });
  it('ft_1_74.AC1 a chord left after a right key and a wrong one is wrong, one left half pressed is no answer', () => {
    const chart = tune('C D E F|[CE] D C D|C4');
    const mode = new WaitMode(chart);
    const press = (...keys: number[]) => keys.flatMap((midi, k) => mode.handle({ kind: 'on', midi, velocity: 80, timeMs: k * 600, source: 'virtual' }));
    const steps = (events: JudgeEvent[]) => answersOfTune(chart, events, ladders).answers.filter((a) => a.kind === 'step').map((a) => a.outcome);
    const half = press(60, 62, 64, 65, 60);
    expect(steps(half)).toHaveLength(4);
    expect(steps([...half, ...press(70)]).at(-1)).toBe('wrong');
  });
  it('ft_1_74.AC1 a length is counted in a tune only where the play can answer it: not on the last note', () => {
    const ask = { ladder: 'values', level: 2 };
    const [last, inside] = [tune('C D E F|C D E2'), tune('C D E F|C2 D E|C4')].map((chart) => ({ chart }));
    expect([last, inside].map((x) => timesAsked(x!.chart, ladders, ask))).toEqual([0, 1]);
    expect(pickTune([last!, inside!], ask, ladders)).toBe(inside);
    expect(pickTune([last!], ask, ladders)).toBeNull();
  });
  it('ft_1_74.AC1 a thing met ten times counts as three answers, not ten', () => {
    const chart = tune('C C C C|C C C C|C C D2');
    const { answers } = answersOfTune(chart, play(chart), ladders);
    const weight = answers.flatMap((a) => a.asked).filter((a) => a.ladder === 'intervals' && a.level === 1).reduce((sum, a) => sum + a.weight, 0);
    expect(weight).toBeCloseTo(3);
  });
  it('ft_1_74.AC1 of the tunes made for a level the one that shows it most for its length is played', () => {
    const [long, plain, best] = [tune('C D E F|C D C D|C D C D|C D C D|C D C D|C4'), tune('C D C D|C D E C'), tune('F E F D|C F D C')].map((chart) => ({ chart }));
    const ask = { ladder: 'reading-c4', level: 3 };
    expect([long, plain, best].map((x) => timesAsked(x!.chart, ladders, ask))).toEqual([1, 0, 3]);
    expect(pickTune([long!, plain!, best!], ask, ladders)).toBe(best);
    expect(pickTune([], ask, ladders)).toBeNull();
  });
});

describe('what the round believes of a student (ft_1_74.AC2)', () => {
  it('ft_1_74.AC2 a right key makes the levels that hold it likelier, a wrong one less', () => {
    const before = { 'reading-c4': even(10) };
    expect(chanceOf(believe(before, answer('reading-c4', 5, 'quick'))['reading-c4']!, 5)).toBeGreaterThan(chanceOf(before['reading-c4'], 5));
    expect(chanceOf(believe(before, answer('reading-c4', 5, 'wrong'))['reading-c4']!, 5)).toBeLessThan(chanceOf(before['reading-c4'], 5));
  });
  it('ft_1_74.AC2 a wrong key is laid to what is not read yet, not to what surely is', () => {
    const surelyReads = shares([...Array.from({ length: 10 }, () => 0.001), 1]);
    const after = believe({ 'reading-c4': surelyReads, intervals: even(15) }, { kind: 'step', outcome: 'wrong', asked: [{ ladder: 'reading-c4', level: 4, weight: 1 }, { ladder: 'intervals', level: 6, weight: 1 }] });
    expect(chanceOf(after['reading-c4']!, 4)).toBeGreaterThan(0.95);
    expect(chanceOf(after.intervals!, 6)).toBeLessThan(0.35);
  });
  it('ft_1_74.AC2 one tune alone never says more than ten times what was thought', () => {
    const before = even(10);
    let after = { x: before as readonly number[] };
    for (let n = 0; n < 30; n++) after = believe(after, answer('x', 8, 'quick')) as { x: readonly number[] };
    const held = heldBack(before, after.x, 10);
    expect(held.reduce((a, b) => a + b, 0)).toBeCloseTo(1);
    expect(held[10]! / held[0]!).toBeCloseTo(10);
  });
  it('ft_1_74.AC2 the level given is the highest one read with nine chances in ten', () => {
    expect(surely([0.05, 0.05, 0.6, 0.3], 0.9)).toBe(2);
    expect(surely([0.5, 0.5], 0.9)).toBe(0);
  });
});

describe('the round (ft_1_74.AC3, ft_1_74.AC4)', () => {
  it('ft_1_74.AC3 it starts in the first position and ends within three tunes for who reads nothing, giving no level', () => {
    const state = round({});
    expect(state.asked[0]).toEqual(PLACING_RULES.first);
    expect(state.asked.length).toBeLessThanOrEqual(3);
    expect(placedLevels(state)).toEqual({});
  });
  it('ft_1_74.AC3 no ladder is given a level above the highest that came out right', () => {
    const chart = tune('F D F C|D F E F|C4');
    const { answers } = answersOfTune(chart, play(chart), ladders);
    const highest = (id: string) => Math.max(0, ...answers.flatMap((a) => a.asked).filter((a) => a.ladder === id).map((a) => a.level));
    const levels = placedLevels(afterTune(startPlacing(), PLACING_RULES.first, answers, 18_000, ladders));
    expect(Object.keys(levels).length).toBeGreaterThan(1);
    for (const [id, level] of Object.entries(levels)) expect(level, id).toBeLessThanOrEqual(highest(id));
    // twelve clean tunes at one level still say nothing of the levels above it
    let state = startPlacing({ values: 2 });
    for (let n = 0; n < 12; n++) state = afterTune(state, { ladder: 'values', level: 5 }, [{ kind: 'length', asked: [{ ladder: 'values', level: 5, weight: 1 }], outcome: 'right' }, { kind: 'length', asked: [{ ladder: 'values', level: 9, weight: 1 }], outcome: 'wrong' }], 1000, ladders);
    expect(placedLevels(state).values).toBeLessThanOrEqual(5);
  });
  it('ft_1_74.AC3 it does not start on a level without tunes', () => {
    expect(nextAsk(startPlacing(), ladders, () => false)).toBeNull();
    expect(nextAsk(startPlacing(), ladders, (a) => a.level !== PLACING_RULES.first.level)).toEqual(expect.objectContaining({ ladder: 'reading-c4' }));
  });
  it('ft_1_74.AC3 it climbs in leaps for who reads everything, and stops asking when the time is up', () => {
    const top = Object.fromEntries(ladders.map((l) => [l.id, l.levels.length]));
    const state = round(top);
    expect(state.asked.length).toBeLessThan(20);
    expect(state.ms).toBeLessThan(PLACING_RULES.minutes * 60_000 + 18_000);
    const levels = placedLevels(state);
    expect(Object.values(levels).reduce((a, b) => a + b, 0)).toBeGreaterThan(45);
    for (const [id, level] of Object.entries(levels)) expect(level).toBeLessThanOrEqual(top[id]!);
  });
  it('ft_1_74.AC3 it never gives a level above what a steady student reads, and comes near it', () => {
    const reads = { 'reading-c4': 8, 'reading-c3': 5, 'reading-g4': 2, 'reading-c5': 5, values: 8, intervals: 5 };
    const levels = placedLevels(round(reads));
    for (const [id, level] of Object.entries(levels)) expect(level, id).toBeLessThanOrEqual((reads as Record<string, number>)[id] ?? 0);
    expect(Object.values(levels).reduce((a, b) => a + b, 0)).toBeGreaterThan(20);
  });
  it('ft_1_74.AC3 a branch is asked only once what it grows from is read, note lengths and leaps once C4 to G4 are', () => {
    const state = round({ 'reading-c4': 3 });
    expect(new Set(state.asked.map((a) => a.ladder))).toEqual(new Set(['reading-c4']));
  });
  it('ft_1_74.AC3 the same level is asked at most twice, and a level with no tunes never', () => {
    const state = round({ 'reading-c4': 8, 'reading-c3': 5, values: 8, intervals: 5 });
    const times = new Map<string, number>();
    for (const a of state.asked) times.set(`${a.ladder}:${a.level}`, (times.get(`${a.ladder}:${a.level}`) ?? 0) + 1);
    expect(Math.max(...times.values())).toBeLessThanOrEqual(PLACING_RULES.mostTimes);
    const second = nextAsk(afterTune(startPlacing(), PLACING_RULES.first, [], 1000, ladders), ladders, (a) => a.ladder === 'values')!;
    expect(second).toBeNull();
  });
  it('ft_1_74.AC4 a second round goes on from the levels held, finds more and never gives less', () => {
    const top = Object.fromEntries(ladders.map((l) => [l.id, l.levels.length]));
    const first = placedLevels(round(top));
    const second = placedLevels(round(top, startPlacing(first)));
    const sum = (levels: Record<string, number>) => Object.values(levels).reduce((a, b) => a + b, 0);
    expect(sum(second)).toBeGreaterThan(sum(first));
    // a student who has levels and plays badly today keeps them
    expect(placedLevels(round({}, startPlacing(first)))).toEqual(expect.objectContaining(first));
  });
});
