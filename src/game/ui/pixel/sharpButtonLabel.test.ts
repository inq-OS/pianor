import { afterEach, describe, expect, it } from 'vitest';
import { DAY_FILTERS, KIND_FILTERS, MEASURES } from '../../../core/learn/stats';
import { learnStatsLayout } from '../../../core/layout/learnStatsLayout';
import { PLATE_MIN_SCALE } from '../../../core/text/clip';
import { language, setLanguage } from '../../../core/text/language';
import { t } from '../../../core/text/strings';
import { sharpButtonLabel, sharpMeasure } from './font';

const was = language();
afterEach(() => setLanguage(was));

describe('a sharp label on its button plate (d338)', () => {
  it('stays whole on a plate it fits, and shrinks onto one line, never wrapping out of a plate one row high', () => {
    expect(sharpButtonLabel('Tempo', { width: 49, height: 12 })).toEqual({ text: 'Tempo', scale: 1, room: 41 });
    const fit = sharpButtonLabel('Proovid: kõik', { width: 78, height: 12 });
    expect(fit.text).toBe('Proovid: kõik');
    expect(sharpMeasure(fit.text) * fit.scale).toBeLessThanOrEqual(fit.room);
  });

  // the learning stats' measures and filters, in both languages, on the 320 x 180 screen
  for (const lang of ['en', 'et'] as const) {
    it(`every learning stats button label fits its plate whole in ${lang}, at most shrunk to ${PLATE_MIN_SCALE}`, () => {
      setLanguage(lang);
      const layout = learnStatsLayout(320, 180, MEASURES.length);
      const labels = [
        ...MEASURES.map((m, i) => ({ text: t(`learnStats.measure.${m}`), rect: layout.measures[i]! })),
        ...KIND_FILTERS.map((k) => ({ text: t(`learnStats.kind.${k}`), rect: layout.kind })),
        ...DAY_FILTERS.map((d) => ({ text: t(`learnStats.days.${d}`), rect: layout.days })),
      ];
      for (const { text, rect } of labels) {
        const fit = sharpButtonLabel(text, { width: rect.w, height: rect.h });
        expect(fit.text, text).toBe(text);
        expect(sharpMeasure(text) * fit.scale, text).toBeLessThanOrEqual(fit.room);
      }
    });
  }
});
