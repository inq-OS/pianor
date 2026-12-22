import { describe, expect, it } from 'vitest';
import type { GateTrial, HeldStep, PieceTrial, PieceTrialRow } from '../../src/core/autoplay';
import { renderPieces } from './pieceTrialPage';

const row = (more: Partial<PieceTrialRow> = {}): PieceTrialRow => ({ days: 9, slowDays: 20, gaveUp: 0, runs: 300, nextDay: 0.94, weekLater: 0.93, ...more });
const all = <T>(v: T) => ({ fading: v, 'two-store': v, 'known-or-not': v });
const held = (firstBar: number, lastBar: number, runs: number, holds: HeldStep['holds'] = 'yes'): HeldStep => ({ step: lastBar, kind: 'join', firstBar, lastBar, share: all(0.5), runs: all(runs), holds });
const gate = (rows: PieceTrialRow, at: readonly HeldStep[] = []): GateTrial => ({ rows: all(rows), held: at });
const trial: PieceTrial = {
  piece: 'march', bars: 32, steps: 120, costsForNothing: { whole: 'split', long: 'yes', every: null },
  gates: { perfect: gate(row({ days: 60, slowDays: 60, gaveUp: 0.75 }), [held(0, 7, 40), held(0, 15, 210), held(16, 23, 35, 'split')]), whole: gate(row()), long: gate(row({ days: 6 })), every: gate(row({ days: 5 })) },
};
const setup = { learners: 8, seed: 1, days: 60, firstSight: 0.8 };

describe('the page of learners taken through pieces (ft_1_71)', () => {
  it('ft_1_71.AC8 holds the gates beside each other, a crowd that gave up as more days than were tried', () => {
    const text = renderPieces(setup, [trial]);
    expect(text).toContain('march (32 bars, 120 steps)');
    expect(text).toContain('| march | as built | over 60 / over 60 (75% not learned) |');
    expect(text).toContain('| march | joins and whole by the line | 6 / 20 | 6 / 20 | 6 / 20 | yes |');
    expect(text).toContain('| march | every run by the line | 5 / 20 | 5 / 20 | 5 / 20 | too few learned it |');
    expect(text).toContain('| march | as built | 94% / 93% | 94% / 93% | 94% / 93% |');
  });

  it('ft_1_71.AC8 names the steps that hold learners by all three theories, the longest first', () => {
    const rows = renderPieces(setup, [trial]).split('\n').filter((line) => line.includes('join, bars'));
    expect(rows).toEqual(['| march | as built | join, bars 1 to 16 | 210 (50%) | 210 (50%) | 210 (50%) |', '| march | as built | join, bars 1 to 8 | 40 (50%) | 40 (50%) | 40 (50%) |']);
    expect(renderPieces(setup, [{ ...trial, gates: { ...trial.gates, perfect: gate(row()) } }])).toContain('No step holds learners by all three theories.');
  });
});
