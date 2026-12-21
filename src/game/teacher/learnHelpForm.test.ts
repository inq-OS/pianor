// Covers ft_1_64.AC9, ft_1_65.AC10: the teacher's switches for Pulse's help click and the book's tidy card.
import { afterEach, describe, expect, it } from 'vitest';
import { PULSE_RULES } from '../../core/learn/pulse';
import { setLanguage } from '../../core/text/language';
import { DEFAULT_LEARN_SETTINGS } from '../../core/learn/progress';
import { helpOn, learnHelpChanged, learnHelpNote, setLearnHelp, setTeacherCounts, TEACHER_COUNTS, teacherCountsOf } from './learnHelpForm';

const HELP_AFTER = PULSE_RULES.helpAfter;
afterEach(() => { PULSE_RULES.helpAfter = HELP_AFTER; setLanguage('en'); });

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

  it('ft_1_64.AC9 says under the help click how many uneven runs bring it, as the rules have it now, in both languages', () => {
    PULSE_RULES.helpAfter = 5;
    expect(learnHelpNote('pulseClick')).toContain('After 5 uneven runs');
    PULSE_RULES.helpAfter = 1;
    expect(learnHelpNote('pulseClick')).toContain('After 1 uneven run of');
    setLanguage('et');
    PULSE_RULES.helpAfter = 4;
    expect(learnHelpNote('pulseClick')).toContain('Pärast 4 ebaühtlast katset');
  });

  it('ft_1_65.AC10 has the tidy card on unless the teacher turns it off for the player, the other aid kept', () => {
    expect(helpOn(DEFAULT_LEARN_SETTINGS, 'tidyCard')).toBe(true);
    const off = setLearnHelp(setLearnHelp(DEFAULT_LEARN_SETTINGS, 'pulseClick', false), 'tidyCard', false);
    expect(off).toEqual({ ...DEFAULT_LEARN_SETTINGS, pulseHelp: false, tidyCard: false });
    expect(setLearnHelp(off, 'tidyCard', true)).toEqual({ ...DEFAULT_LEARN_SETTINGS, pulseHelp: false });
    expect(learnHelpNote('tidyCard')).toContain('Over 20 pieces');
  });

  it('ft_1_67.AC4 sets the player\'s lowest counting medal over the student\'s, or leaves it to the student, and says it changed', () => {
    expect(TEACHER_COUNTS).toEqual([null, 'gold', 'silver', 'bronze']);
    expect(teacherCountsOf(DEFAULT_LEARN_SETTINGS)).toBeNull();
    const set = setTeacherCounts({ ...DEFAULT_LEARN_SETTINGS, performanceCounts: 'bronze' }, 'gold');
    expect([teacherCountsOf(set), set.performanceCounts]).toEqual(['gold', 'bronze']);
    expect(learnHelpChanged(DEFAULT_LEARN_SETTINGS, set)).toBe(true);
    const back = setTeacherCounts(set, null);
    expect('teacherCounts' in back).toBe(false);
  });
});
