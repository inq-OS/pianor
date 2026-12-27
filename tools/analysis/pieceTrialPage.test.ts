import { describe, expect, it } from 'vitest';
import type { GateTrial, HeldStep, OrderTrialRow, PieceTrial, PieceTrialRow, TempoTrialRow } from '../../src/core/autoplay';
import { renderOrders, renderPieces, renderTempo } from './pieceTrialPage';

const row = (more: Partial<PieceTrialRow> = {}): PieceTrialRow => ({ days: 9, slowDays: 20, gaveUp: 0, unready: 0, runs: 300, nextDay: 0.94, weekLater: 0.93, ...more });
const all = <T>(v: T) => ({ fading: v, 'two-store': v, 'known-or-not': v });
const held = (firstBar: number, lastBar: number, runs: number, holds: HeldStep['holds'] = 'yes'): HeldStep => ({ step: lastBar, kind: 'join', firstBar, lastBar, share: all(0.5), runs: all(runs), holds });
const gate = (rows: PieceTrialRow, at: readonly HeldStep[] = []): GateTrial => ({ rows: all(rows), held: at });
const trial: PieceTrial = {
  piece: 'march', bars: 32, steps: 120, costsForNothing: { whole: 'split', long: 'yes', every: null },
  gates: { perfect: gate(row({ days: 60, slowDays: 60, gaveUp: 0.75 }), [held(0, 7, 40), held(0, 15, 210), held(16, 23, 35, 'split')]), whole: gate(row()), long: gate(row({ days: 6 })), every: gate(row({ days: 5 })) },
};
const setup = { learners: 8, seed: 1, days: 60, firstSight: 0.8, set: [] };

describe('the page of learners taken through pieces (ft_1_71)', () => {
  it('ft_1_71.AC8 holds the gates beside each other, a crowd that gave up as more days than were tried', () => {
    const text = renderPieces(setup, [trial]);
    expect(text).toContain('march (32 bars, 120 steps)');
    expect(text).toContain('| march | every run perfect | over 60 / over 60 (75% not learned) |');
    expect(text).toContain('| march | the game: joins and whole by the line | 6 / 20 | 6 / 20 | 6 / 20 | yes |');
    expect(text).toContain('| march | every run by the line | 5 / 20 | 5 / 20 | 5 / 20 | too few won it |');
    expect(text).toContain('| march | every run perfect | 94% / 93% | 94% / 93% | 94% / 93% |');
  });

  it('ft_1_71.AC8 names the steps that hold learners by all three theories, the longest first', () => {
    const rows = renderPieces(setup, [trial]).split('\n').filter((line) => line.includes('join, bars'));
    expect(rows).toEqual(['| march | every run perfect | join, bars 1 to 16 | 210 (50%) | 210 (50%) | 210 (50%) |', '| march | every run perfect | join, bars 1 to 8 | 40 (50%) | 40 (50%) | 40 (50%) |']);
    expect(renderPieces(setup, [{ ...trial, gates: { ...trial.gates, perfect: gate(row()) } }])).toContain('No step holds learners by all three theories.');
  });

  it('ft_1_71.AC12 names the habits, the music of their days, and who gave up as never', () => {
    const text = renderPieces({ ...setup, habit: 'quitter,stepsADay=300', habits: { leavesAfter: 10, givesUpAfter: 3, stepsADay: 300 } }, [trial]);
    expect(text).toContain('300 steps of music a day');
    expect(text).toContain('with the habits quitter,stepsADay=300');
    expect(text).toContain('never / never (75% not learned)');
  });

  it('ft_1_71.AC9 says which stage the days are of and which numbers were set otherwise', () => {
    const text = renderPieces({ ...setup, set: ['spreadMsKnown=30'] }, [trial], 'pulse');
    expect(text).toContain('through Learn\'s Pulse stage');
    expect(text).toContain('seed 1, with spreadMsKnown=30.');
    expect(text).toContain('over 60 / over 60 (75% not won)');
    expect(text).toContain('Before it they won the notes by the line on every run, or went on without after 60 days; the days');
    expect(renderPieces(setup, [trial])).toContain('seed 1. The line');
  });

  it('ft_1_71.AC9 holds Notes and Pulse in turn beside all of Notes first', () => {
    const order = (more: Partial<OrderTrialRow> = {}): OrderTrialRow => ({ days: 9, slowDays: 60, gaveUp: 0.125, notesDays: 6, runs: 211.4, nextDay: 0.91, weekLater: 0.8, ...more });
    const text = renderOrders(setup, [{ piece: 'march', orders: { turns: all(order()), 'notes-first': all(order({ days: 12, notesDays: 60 })) } }]);
    expect(text).toContain('| march | in turn, as the game has it | 9 / over 60 (13% not won) |');
    expect(text).toContain('| march | all of Notes first | 12 / over 60 (13% not won) |');
    expect(text).toContain('| march | in turn, as the game has it | 6; 211 |');
    expect(text).toContain('| march | all of Notes first | over 60; 211 |');
    expect(text).toContain('| march | in turn, as the game has it | 91% / 80% |');
  });

  it('ft_1_71.AC9 shows the Tempo stage\'s days, its climb and why bars failed', () => {
    const tempo: TempoTrialRow = { days: 12, slowDays: 60, gaveUp: 0.125, unready: 0.25, start: 71.6, end: 98.2, missed: { wrong: 0.04, uneven: 0.12, stop: 0, rush: 0.01, slow: 0 } };
    const text = renderTempo(setup, [{ piece: 'march', rows: all(tempo) }]);
    expect(text).toContain('| march | 12 / over 60 (13% not won) |');
    expect(text).toContain('Before it they won Pulse by the line on every run, or went on without after 60 days (25% on march); the days');
    expect(text).toContain('| march | 72 to 98 | 72 to 98 | 72 to 98 |');
    expect(text).toContain('| march | uneven | 12% | 12% | 12% |');
  });
});
