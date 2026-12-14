// Covers ft_1_64.AC9: the teacher's switch for Pulse's help click.
import { describe, expect, it } from 'vitest';
import { DEFAULT_LEARN_SETTINGS } from '../../core/learn/progress';
import { helpOn, learnHelpChanged, setLearnHelp } from './learnHelpForm';

describe('the teacher\'s Learn help page', () => {
  it('ft_1_64.AC9 has the help click on unless the teacher turns it off, and an on leaves it out of the save', () => {
    expect(helpOn(DEFAULT_LEARN_SETTINGS, 'pulseClick')).toBe(true);
    const off = setLearnHelp(DEFAULT_LEARN_SETTINGS, 'pulseClick', false);
    expect(off.pulseHelp).toBe(false);
    expect(helpOn(off, 'pulseClick')).toBe(false);
    expect(learnHelpChanged(DEFAULT_LEARN_SETTINGS, off)).toBe(true);
    const on = setLearnHelp(off, 'pulseClick', true);
    expect('pulseHelp' in on).toBe(false);
    expect(learnHelpChanged(DEFAULT_LEARN_SETTINGS, on)).toBe(false);
    // the player's other learning settings stay as they were
    expect(setLearnHelp({ ...DEFAULT_LEARN_SETTINGS, stepBars: 2 }, 'pulseClick', false).stepBars).toBe(2);
  });
});
