import { afterEach, describe, expect, it } from 'vitest';
import { registerLayout } from '../../core/layout/register';
import { fitScale, noteLines, SMALLEST_BUTTON_SCALE, SMALLEST_SCALE } from '../../core/text/fitText';
import { language, setLanguage, type Language } from '../../core/text/language';
import { sharpLineWidth } from '../../core/text/sharpText';
import { t, type StringKey } from '../../core/text/strings';
import { CAP_HEIGHT, measure } from '../ui/pixel/font';
import { LEGEND_ROWS, HOME_NOTE_ROWS } from './pageFit';
import { DELAY_STEPS, STEP_BUTTON, TIME_STEPS, WEEK_ORDER, stepLabel } from './testsForm';

/** The main area a screen is laid out on at the tested size (d110). */
const PAGE = registerLayout(320, 157);
const GAP = 6;
const EPS = 1e-6;
const width = (text: string) => sharpLineWidth(text, CAP_HEIGHT, measure);
const daysIn = () => WEEK_ORDER.map((d) => t(`weekday.${d}` as StringKey)).join(' ');

const was = language();
afterEach(() => setLanguage(was));
const inBoth = (check: (lang: Language) => void) => {
  for (const lang of ['en', 'et'] as const) {
    setLanguage(lang);
    check(lang);
  }
};

/** A value beside its name on a ruled line: it must fit its room at some size no smaller than the least, so it is never cut. */
const fitsBeside = (name: string, value: string) => width(value) * fitScale(width(value), PAGE.left.w - width(name) - GAP) <= PAGE.left.w - width(name) - GAP + EPS;

describe('the teacher pages\' sharp words fit their plates in English and Estonian (d338)', () => {
  it('the tests page\'s four step buttons each keep their word on one line in their box, and all four fit the right page', () => {
    inBoth((lang) => {
      for (const by of [...TIME_STEPS, ...DELAY_STEPS]) {
        const label = stepLabel(by);
        const scale = fitScale(width(label), STEP_BUTTON.w - 4, SMALLEST_BUTTON_SCALE);
        expect(width(label) * scale, `${lang} ${label}`).toBeLessThanOrEqual(STEP_BUTTON.w - 4 + EPS);
      }
      expect(4 * STEP_BUTTON.w + 3 * STEP_BUTTON.gap).toBeLessThanOrEqual(PAGE.right.w);
    });
  });

  it('the tests page\'s test-in line leaves its name its room: the value takes only what the name leaves', () => {
    inBoth((lang) => {
      for (const value of [t('teacher.tests.hm', { h: 0, m: 0 }), t('teacher.tests.hm', { h: 1, m: 0 }), t('teacher.tests.hm', { h: 9, m: 55 })]) {
        expect(fitsBeside(t('teacher.tests.in'), value), `${lang} ${value}`).toBe(true);
      }
      // up to five test days fit beside the name; more are cut with a mark (the buttons on the right page show them all)
      const five = WEEK_ORDER.slice(0, 5).map((d) => t(`weekday.${d}` as StringKey)).join(' ');
      expect(fitsBeside(t('teacher.tests.days'), five), `${lang} five days`).toBe(true);
      expect(width(five) * SMALLEST_SCALE, `${lang} five days at the least size`).toBeLessThanOrEqual(PAGE.left.w - width(t('teacher.tests.days')) - GAP);
      expect(fitsBeside(t('teacher.tests.time'), '23:59'), `${lang} time`).toBe(true);
    });
  });

  it('the cast page\'s lines fit beside their names, the seven days too, shown shrunk and never cut', () => {
    inBoth((lang) => {
      const values: Record<string, string> = {
        days: daysIn(), on: t('teacher.cast.yes'), often: t('teacher.cast.percent', { n: 100 }), piece: t('teacher.cast.own'),
        needy: t('teacher.cast.needs', { n: 5, shares: '60 80 95' }),
      };
      for (const [line, value] of Object.entries(values)) {
        expect(fitsBeside(t(`teacher.cast.line.${line}` as StringKey), value), `${lang} ${line}`).toBe(true);
      }
      // the days are wider than their room at full size: they shrink, but never under the least
      const room = PAGE.left.w - width(t('teacher.cast.line.days' as StringKey)) - GAP;
      const days = daysIn();
      expect(width(days) * fitScale(width(days), room)).toBeLessThanOrEqual(room + EPS);
      expect(fitScale(width(days), room)).toBeGreaterThanOrEqual(SMALLEST_SCALE);
    });
  });

  it('the errand manager\'s two notes stay within the lines left under its buttons, so its sheets button stays on the page', () => {
    inBoth((lang) => {
      for (const log of [t('teacherHome.log', { refused: 0, paired: 0 }), t('teacherHome.log', { refused: 99, paired: 99 })]) {
        const rows = noteLines(t('teacherHome.plainHttp'), PAGE.left.w, width).lines.length + noteLines(log, PAGE.left.w, width).lines.length;
        expect(rows, `${lang} ${log}`).toBeLessThanOrEqual(HOME_NOTE_ROWS);
      }
    });
  });

  it('the skills page\'s legend stays within its lines, clear of the head over the values', () => {
    inBoth((lang) => {
      expect(noteLines(t('teacher.skills.estimated'), PAGE.right.w, width).lines.length, lang).toBeLessThanOrEqual(LEGEND_ROWS);
    });
  });
});
