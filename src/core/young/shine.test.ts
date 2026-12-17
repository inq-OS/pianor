// Covers ft_1_61.AC11 (a young player is answered in sounds and colours: a shine and a shimmer for a note right at first try).
import { describe, expect, it } from 'vitest';
import { CLEAN_TUNE, SHIMMER, shinesOnStaff, glowOf, sweepPhase, SWEEP_STEP_MS, shimmerDue, SHIMMER_GAP_MS, SHINE_MS, shinePhase, youngFeedbackOf } from './shine';
import { YOUNG_DEFAULTS } from './youngPlayer';

describe('sounds and colours for the young player (ft_1_61 rule 11)', () => {
  it('ft_1_61.AC11 a young player starts with the shine and the shimmer and no marks; each is the teacher\'s to switch', () => {
    expect(youngFeedbackOf(YOUNG_DEFAULTS)).toEqual({ shine: true, shimmer: true, marks: false });
    expect(youngFeedbackOf(undefined)).toEqual({ shine: true, shimmer: true, marks: false });
    expect(youngFeedbackOf({ lightAfterS: 5, shine: false, shimmer: false, marks: true })).toEqual({ shine: false, shimmer: false, marks: true });
  });

  it('ft_1_61.AC11 the shimmer is the game\'s own sparkle, a clean tune a step up that comes to rest (ft_1_42)', () => {
    expect(SHIMMER).toBe('prize');
    expect(CLEAN_TUNE).toBe('cashInPaid');
  });

  it('ft_1_61.AC11 a shine bursts once and leaves a glint; before it shone there is none', () => {
    expect(shinePhase(null)).toBeNull();
    expect(shinePhase(-5)).toBeNull();
    expect(shinePhase(0)).toBe(0);
    expect(shinePhase(SHINE_MS / 2)).toBeCloseTo(0.5);
    expect(shinePhase(SHINE_MS * 3)).toBe(1);
  });

  it('ft_1_61.AC11 a note right at first try shines, right after a wrong key only lights, a note missed fades', () => {
    expect(glowOf('correct')).toBe('shone');
    expect(glowOf('retried')).toBe('lit');
    expect(glowOf('wrong')).toBe('faded');
    expect(glowOf('pending')).toBeNull();
  });

  it('ft_1_61.AC11 a chord\'s notes judged together sound one shimmer', () => {
    expect(shimmerDue(null, 0)).toBe(true);
    expect(shimmerDue(1000, 1000 + SHIMMER_GAP_MS - 1)).toBe(false);
    expect(shimmerDue(1000, 1000 + SHIMMER_GAP_MS)).toBe(true);
  });

  it('ft_1_61.AC11 a clean tune shines once more, dot after dot', () => {
    expect(sweepPhase(0, 0)).toBe(0);
    expect(sweepPhase(0, 1)).toBeNull();
    expect(sweepPhase(SWEEP_STEP_MS, 1)).toBe(0);
    expect(sweepPhase(SWEEP_STEP_MS * 3 + SHINE_MS, 3)).toBe(1);
  });

  it('ft_1_61.AC11 a note of the staff shines when right and no wrong key came first', () => {
    expect(shinesOnStaff('correct', 1, [false, false])).toBe(true);
    expect(shinesOnStaff('correct', 1, undefined)).toBe(true);
    expect(shinesOnStaff('correct', 1, [false, true])).toBe(false);
    expect(shinesOnStaff('wrong', 1, [false, false])).toBe(false);
  });
});
