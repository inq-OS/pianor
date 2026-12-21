// Covers ft_1_35.AC6: what the Tempo layer has painted on a piece, for the prize column and the book.
import { describe, expect, it } from 'vitest';
import { chartWith } from '../../../tests/helpers/charts';
import { startTempoProgress, type TempoProgress } from './progress';
import { tempoRewards } from './prizes';
import { AUTOTRAIN_RULES } from './rules';

/** Four bars of quarter notes at 120 BPM. */
const piece = chartWith(Array.from({ length: 16 }, (_, i) => ({ tick: i * 480, dur: 480, midi: 60 })));
const progress = (over: Partial<TempoProgress>): TempoProgress => ({ ...startTempoProgress(4, 70), ...over });

describe('tempoRewards', () => {
  it('ft_1_35.AC6 is the metronome mark at the target, faint until won, and each bar the share of the target it holds', () => {
    const r = tempoRewards(piece, progress({ held: [100, 90, 80, 0] }), AUTOTRAIN_RULES);
    expect(r.mark).toEqual({ bpm: 120, medal: null, won: false });
    expect(r.bars.map((b) => b.share)).toEqual([1, 0.9, 0.8, 0]);
    // the share of the target in the medal's bands: gold at the target, silver from 90%, bronze from 80%, below none
    expect(r.bars.map((b) => b.medal)).toEqual(['gold', 'silver', 'bronze', null]);
  });

  it('ft_1_35.AC6 measures a bar against the teacher\'s lower target, and never past it', () => {
    const r = tempoRewards(piece, progress({ held: [80, 75, 60, 90], target: 80 }), AUTOTRAIN_RULES);
    expect(r.mark.bpm).toBe(96);
    expect(r.bars.map((b) => b.share)).toEqual([1, 0.9375, 0.75, 1]);
    expect(r.bars.map((b) => b.medal)).toEqual(['gold', 'silver', null, 'gold']);
  });

  it('ft_1_35.AC6 once won, the mark is the tempo it was won at, in the medal of its best counted final pass', () => {
    const won = tempoRewards(piece, progress({ held: [90, 90, 90, 90], target: 90, wonAt: 90, medal: 'silver' }), AUTOTRAIN_RULES);
    expect(won.mark).toEqual({ bpm: 108, medal: 'silver', won: true });
    // a target won below bronze wins the mark with no medal: painted in plain ink, never faint
    const low = tempoRewards(piece, progress({ target: 70, wonAt: 70 }), AUTOTRAIN_RULES);
    expect(low.mark).toEqual({ bpm: 84, medal: null, won: true });
  });

  it('shows the mark at the written tempo and every bar faint before the layer was opened', () => {
    const r = tempoRewards(piece, undefined, AUTOTRAIN_RULES);
    expect(r.mark).toEqual({ bpm: 120, medal: null, won: false });
    expect(r.bars).toHaveLength(4);
    expect(r.bars.every((b) => b.share === 0 && b.medal === null)).toBe(true);
  });
});
