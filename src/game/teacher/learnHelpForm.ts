import { learnPulseHelp, tidyCardOn, type LearnSettings } from '../../core/learn/progress';
import { MAX_ALLOWED_SLIPS } from '../../core/learn/performance';
import { PULSE_RULES } from '../../core/learn/pulse';
import { TIDY_RULES } from '../../core/progression/worksets';
import { t } from '../../core/text/strings';

/**
 * The teacher's Learn help page for one player (ft_1_64 rule 10): the aids of Learn's layers, each on or off for the player.
 * Every press changes the draft the page shows; Save keeps it (d286). Pure; `TeacherLearnHelpScene` draws it. An aid on is
 * left out of the save (absent reads as on, d069.3). Later layers add their lines here.
 */

export const LEARN_HELP_LINES = ['pulseClick', 'tidyCard'] as const;
export type LearnHelpLine = (typeof LEARN_HELP_LINES)[number];

/** Whether the aid of `line` is on in `settings`. */
export function helpOn(settings: LearnSettings, line: LearnHelpLine): boolean {
  switch (line) {
    case 'pulseClick':
      return learnPulseHelp(settings);
    case 'tidyCard':
      return tidyCardOn(settings);
  }
}

/** The aid of `line` on or off; on leaves it out of the save. */
export function setLearnHelp(settings: LearnSettings, line: LearnHelpLine, on: boolean): LearnSettings {
  switch (line) {
    case 'pulseClick': {
      const next: LearnSettings = { ...settings };
      delete next.pulseHelp;
      return on ? next : { ...next, pulseHelp: false };
    }
    case 'tidyCard': {
      const next: LearnSettings = { ...settings };
      delete next.tidyCard;
      return on ? next : { ...next, tidyCard: false };
    }
  }
}

/**
 * The teacher's allowed slips for the player's Performance runs (ft_1_67 rule 5): the student's own choice (null), or 0 to
 * `MAX_ALLOWED_SLIPS`, which then holds over it and greys the student's control.
 */
export const TEACHER_SLIPS: readonly (number | null)[] = [null, ...Array.from({ length: MAX_ALLOWED_SLIPS + 1 }, (_, n) => n)];

/** The teacher's allowed slips in `settings`; null leaves them to the student. */
export function teacherSlipsOf(settings: LearnSettings): number | null {
  return settings.teacherSlips ?? null;
}

/** The teacher's allowed slips set, or left to the student (null: left out of the save). */
export function setTeacherSlips(settings: LearnSettings, slips: number | null): LearnSettings {
  const next: LearnSettings = { ...settings };
  delete next.teacherSlips;
  return slips === null ? next : { ...next, teacherSlips: slips };
}

/** Whether the draft's aids differ from the saved ones. */
export const learnHelpChanged = (saved: LearnSettings, draft: LearnSettings): boolean =>
  LEARN_HELP_LINES.some((line) => helpOn(saved, line) !== helpOn(draft, line)) || teacherSlipsOf(saved) !== teacherSlipsOf(draft);

/** What the aid of `line` does, under its line: its numbers read from the rules at call time (System config can change them). */
export function learnHelpNote(line: LearnHelpLine): string {
  switch (line) {
    case 'pulseClick':
      return t('teacher.learnHelp.note.pulseClick', { n: PULSE_RULES.helpAfter });
    case 'tidyCard':
      return t('teacher.learnHelp.note.tidyCard', { n: TIDY_RULES.overPieces });
  }
}
