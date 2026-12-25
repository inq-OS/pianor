import { describe, expect, it } from 'vitest';
import numbersJson from '../../../content/dev/learners.json';
import { learnPlan } from '../learn/plan';
import { PULSE_RULES, pulsePlan, type PulseNote, type PulseRun } from '../learn/pulse';
import { compilePiece } from '../piece/compile';
import { autotrainJourney } from './autotrain';
import { ABILITY_GRADES } from './grades';
import { LEARNER_THEORIES, loadLearnerNumbers, withLearnerNumbers } from './learner';
import { PieceStudent } from './pieceStudent';
import { playInOrder, playPulse, playTempo, pulseByGate, STAGE_ORDERS, trialOrder, trialPulse, trialTempo } from './stageTrial';

const meta = JSON.stringify({ id: 't', title: 'T', level: 1, status: 'draft', hands: ['RH'], phrases: [], source: 'test', license: 'CC0-1.0', generator: { kind: 'manual' } });
const pieceOf = (abc: string) => compilePiece({ abc: `X:1\nT:t\nM:4/4\nL:1/4\nQ:1/4=80\nK:C\n${abc}|]\n`, meta }).chart!;
const piece = pieceOf('C D E F|G F E D|C E D F|E D C2|G F E D|C D E F|E G F D|C4');
const shipped = loadLearnerNumbers(numbersJson);
const alike = ['startSpread=0', 'speedSpread=0'];
const flawless = withLearnerNumbers(shipped, [...alike, 'slipShare=0', 'startRight=1', 'spreadMsNew=10', 'spreadMsKnown=10', 'thinkShareNew=0', 'thinkShareKnown=0', 'comfortNew=6']);
const crowd = { pieceId: 'p', firstSight: 1, learners: 1, seed: 1, days: 3 };
const student = (numbers = flawless, firstSight = 1) => new PieceStudent(piece, { pieceId: 'p', numbers, theory: 'fading', seed: 1, firstSight });

describe('a simulated learner through Learn\'s Pulse and Tempo stages (ft_1_71)', () => {
  it.each(LEARNER_THEORIES)('ft_1_71.AC9 who plays everything right and in time goes through the Pulse plan once (%s)', (theory) => {
    const who = new PieceStudent(piece, { pieceId: 'p', numbers: flawless, theory, seed: 1, firstSight: 1 });
    const { wonOn, runsAt, progress } = playPulse(piece, who, { bpm: [80] }, 'perfect', 4, 3);
    expect(wonOn).toBe(1);
    expect(runsAt).toEqual(pulsePlan(piece).map((step) => step.runs));
    expect(progress.bpm).toBeGreaterThan(76);
    // the stage's days are its own: the learner's go on from the day it began
    expect(new Set(who.log.map((play) => play.at.slice(0, 10)))).toEqual(new Set(['2000-01-05']));
  });

  it('ft_1_71.AC9 who stops to think before every other note never wins Pulse, whatever the gate', () => {
    const halting = withLearnerNumbers(flawless, ['thinkShareNew=0.5', 'thinkShareKnown=0.5']);
    const trial = trialPulse(piece, 'every', { ...crowd, numbers: halting });
    for (const theory of LEARNER_THEORIES) {
      expect(trial.rows[theory]).toMatchObject({ gaveUp: 1, days: 3 });
      // every note comes right, but half of them late
      expect(trial.rows[theory].nextDay).toBeCloseTo(0.5, 5);
    }
    expect(trial.held[0]).toMatchObject({ step: 0, holds: 'yes' });
  });

  it('ft_1_71.AC9 by the line a Pulse run counts with a few wrong keys or keys off the beat, without it with none; the game reads the joins and the whole piece so', () => {
    const note = (band: PulseNote['band']): PulseNote => ({ step: 0, tick: 0, bar: 0, timeMs: 0, writtenMs: 0, deviation: 0, band });
    const run = (off: number, wrong: number, more: Partial<PulseRun> = {}): PulseRun => ({
      notes: Array.from({ length: 40 }, (_, i) => note(i < off ? 'out' : 'gold')), bars: [], complete: true, clean: wrong === 0, drift: 0, drifted: false, spread: 0, stops: 0, searches: 0, quarterMs: 700, bpm: 80, counts: off + wrong === 0, medal: null,
      wrongSteps: Array.from({ length: wrong }, () => ({ step: 1, tick: 0, bar: 0 })), ...more,
    });
    const whole = pulsePlan(piece).at(-1)!, first = pulsePlan(piece)[0]!;
    const counts = (gate: Parameters<typeof pulseByGate>[0], step: typeof whole, played: PulseRun) => pulseByGate(gate, { kind: 'step', step }, played).counts;
    expect(counts('perfect', whole, run(1, 0))).toBe(false);
    expect(counts('whole', whole, run(1, 1))).toBe(true);
    expect(counts('whole', first, run(1, 0))).toBe(false);
    expect([first, { ...first, kind: 'join' as const }, whole].map((step) => counts('long', step, run(1, 1)))).toEqual([false, true, true]);
    expect(counts('every', first, run(1, 0))).toBe(true);
    expect(counts('every', whole, run(5, 0))).toBe(false);
    expect(counts('every', whole, run(1, 0, { drift: 0.2, drifted: true }))).toBe(false);
    expect(counts('every', whole, run(1, 0, { complete: false }))).toBe(false);
    expect(counts('perfect', whole, run(0, 0))).toBe(true);
    // a full stop ends the count, as in a Tempo pass
    const stopped = run(0, 0);
    expect(counts('every', whole, { ...stopped, notes: [note('stop'), ...stopped.notes.slice(1)], stops: 1, counts: false })).toBe(false);
  });

  it.each(STAGE_ORDERS)('ft_1_71.AC9 who plays everything right and in time wins Notes and Pulse with the same runs in either order (%s)', (order) => {
    const { wonOn, notesOn, runs } = playInOrder(piece, student(), order, 3);
    expect([wonOn, notesOn]).toEqual([1, 1]);
    expect(runs).toBe([...learnPlan(piece), ...pulsePlan(piece)].reduce((sum, step) => sum + step.runs, 0));
  });

  it('ft_1_71.AC9 in turn, a Pulse step comes before Notes is learned, and one that never counts does not hold Notes up', () => {
    const numbers = withLearnerNumbers(flawless, ['thinkShareNew=0.5', 'thinkShareKnown=0.5']);
    const halting = (habits = {}) => new PieceStudent(piece, { pieceId: 'p', numbers, theory: 'fading', seed: 1, firstSight: 1, habits });
    const turns = playInOrder(piece, halting(), 'turns', 3), first = playInOrder(piece, halting(), 'notes-first', 3);
    for (const { wonOn, notesOn } of [turns, first]) expect([wonOn, notesOn]).toEqual([null, 1]);
    expect(trialOrder(piece, 'turns', { ...crowd, numbers }).fading).toMatchObject({ gaveUp: 1, notesDays: 1 });
    // a day too short for all the notes: in turn the first Pulse step is tried until it gives way (the laps of its hard bars are no tries), else not at all
    const tried = (order: (typeof STAGE_ORDERS)[number]) => playInOrder(piece, halting({ stepsADay: 200 }), order, 1).runsAt[learnPlan(piece).length] ?? 0;
    expect([tried('turns'), tried('notes-first')]).toEqual([PULSE_RULES.chunkTries, 0]);
  });

  it('ft_1_71.AC9 the Tempo stage climbs from the pace learned at to the written tempo and is won, a day\'s music a day', () => {
    const won = playTempo(piece, student(), 48, 2, 10);
    expect(won).toMatchObject({ won: true, start: 60, end: 100 });
    const slips = playTempo(piece, student(withLearnerNumbers(shipped, alike), 0.6), 48, 2, 3);
    expect(slips).toMatchObject({ won: false, sessions: 3 });
    // a day holds about 600 steps of music, not as many runs as the stage would give
    expect(slips.runs).toBeLessThan((3 * 700) / 4);
  });

  it('ft_1_71.AC9 the Tempo trial tells the climb and why bars failed', () => {
    const row = trialTempo(piece, 'fading', { ...crowd, numbers: flawless });
    expect(row).toMatchObject({ gaveUp: 0, end: 100, missed: { wrong: 0, uneven: 0, stop: 0 } });
    const wrong = trialTempo(piece, 'fading', { ...crowd, numbers: withLearnerNumbers(flawless, ['slipShare=0.2']) });
    expect(wrong.missed.wrong).toBeGreaterThan(0.3);
  });

  it('ft_1_71.AC9 the Tempo stage plays a repeat twice, each time under its written bar', () => {
    const repeated = pieceOf('C D E F|G F E D:|C E G E|C4');
    const { won, progress } = autotrainJourney(repeated, { ...ABILITY_GRADES[4]!, spreadMs: 5, rightShare: 1 }, { seed: 1, sessions: 3 });
    expect(won).toBe(true);
    expect(progress.held).toEqual(repeated.bars.map(() => 100));
  });

  it('ft_1_71.AC9 any of the learner\'s numbers can be set otherwise for a trial, never one it does not have', () => {
    expect(withLearnerNumbers(shipped, ['spreadMsKnown=30']).numbers.spreadMsKnown).toMatchObject({ value: 30, from: 'invented' });
    expect(withLearnerNumbers(shipped, [])).toEqual(shipped);
    for (const bad of ['spread=30', 'spreadMsKnown', 'spreadMsKnown=x', 'slipShare=2']) expect(() => withLearnerNumbers(shipped, [bad])).toThrow();
  });
});
