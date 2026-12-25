import { describe, expect, it } from 'vitest';
import tunesJson from '../../../content/styles/tunes.json';
import type { Curriculum } from '../curriculum/curriculum';
import { FAIR_RULES } from './fairDay';
import { jollyDay } from './fireEvening';
import { setCast } from './cast';
import { daysBetween } from './presenceRules';
import { STYLE_EVENINGS, styleEvening } from './styleEvening';
import { weekdayOf } from './teacher';

const plain: Curriculum = { base: 85, pieces: [], calendar: [] };
const tunes = STYLE_EVENINGS.map(({ tune }) => tune), open = [{ id: 'knoll' }, { id: 'docks' }, { id: 'plaza' }];
const year = daysBetween('1998-01-01', '1998-12-31'), calm = { phase: 'dusk', wind: 0, weather: 'clear' } as const;
const on = (day: string, moment: Parameters<typeof styleEvening>[1] = calm, { curriculum = plain, scenes = open, comes = true } = {}) =>
  styleEvening(day, moment, tunes, { curriculum, open: scenes, mayJoin: () => comes });

describe('an evening in a style from far away (ft_1_82 rule 24)', () => {
  it('ft_1_82.AC33 every tune of an evening is one of the island\'s', () => {
    expect(tunesJson.tunes.map(({ id }) => id)).toEqual(expect.arrayContaining(tunes));
  });

  it('ft_1_82.AC33 comes on about a third of the calm evenings, each tune on some, and never on a day for the fire', () => {
    const days = year.filter((day) => on(day) !== null);
    expect(days.length / year.length).toBeGreaterThan(0.25);
    expect(days.length / year.length).toBeLessThan(0.45);
    expect(new Set(days.map((day) => on(day)!.tune))).toEqual(new Set(tunes));
    expect(days.some(jollyDay)).toBe(false);
  });

  it('ft_1_82.AC33 there is none by day, in wind or in rain', () => {
    for (const day of year) {
      expect(on(day, { ...calm, phase: 'night' })).toEqual(on(day));
      for (const other of [{ phase: 'day' }, { wind: 2 }, { weather: 'rain' }] as const) expect(on(day, { ...calm, ...other })).toBeNull();
    }
  });

  it('ft_1_82.AC33 the waltz leaves the plaza to the fair on its day; without its partner the traveler is alone with the rumba, unless kept away', () => {
    const waltz = year.filter((day) => on(day)?.partner !== undefined), rumba = year.find((day) => on(day)?.tune === 'traveler-rumba')!;
    expect(waltz.map(weekdayOf)).not.toContain(FAIR_RULES.weekday);
    expect(on(waltz[0]!, calm, { comes: false })?.tune).toBe('traveler-rumba');
    expect(on(rumba, calm, { curriculum: setCast(plain, 'traveller', { on: false }) })).toBeNull();
    expect(on(rumba, calm, { scenes: [{ id: 'knoll' }] })).toBeNull();
  });
});
