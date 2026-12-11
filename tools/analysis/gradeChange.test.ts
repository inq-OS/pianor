import { describe, expect, it } from 'vitest';
import { gradeChange, type SweepSummary } from './gradeChange';

const summary = (accuracy: number, xp: number): SweepSummary => ({
  runs: 20, findings: 0,
  grades: [{ mode: 'wait', grade: 1, accuracy: 0.6, completed: 1, xp: 4 }, { mode: 'wait', grade: 5, accuracy, completed: 1, xp }],
});

describe('the change report (ft_1_57 testing tool 7)', () => {
  it('ft_1_57.AC19 says no notable change when the grades fare as on the base', () => {
    const text = gradeChange(summary(1, 10), summary(1, 10));
    expect(text).toContain('No notable change');
    expect(text).not.toContain('⚠');
  });

  it('ft_1_57.AC19 marks a grade whose accuracy or XP moved, base then branch', () => {
    const text = gradeChange(summary(1, 10), summary(0.98, 10.1));
    expect(text).toContain('| wait | 5 | 100.0% → 98.0% ⚠ | 100.0% | 10.0 → 10.1 |');
    expect(text).toContain('1 notable changes');
    expect(gradeChange(summary(1, 10), summary(1, 11))).toContain('10.0 → 11.0 ⚠');
  });

  it('ft_1_57.AC19 shows the branch alone when the base gave nothing', () => {
    const text = gradeChange(null, summary(1, 10));
    expect(text).toContain('the branch alone');
    expect(text).toContain('| wait | 5 | 100.0% | 100.0% | 10.0 |');
  });
});
