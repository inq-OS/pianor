import { describe, expect, it } from 'vitest';
import tunesJson from '../../../content/styles/tunes.json';
import type { Curriculum } from '../curriculum/curriculum';
import { FAIR_RULES } from './fairDay';
import { jollyDay } from './fireEvening';
import { setCast } from './cast';
import { daysBetween } from './presenceRules';
import { rainyEvening, STYLE_EVENINGS, STYLE_RULES, styleEvening } from './styleEvening';
import { weekdayOf } from './teacher';

const plain: Curriculum = { base: 85, pieces: [], calendar: [] };
const tunes = STYLE_EVENINGS.map(({ tune }) => tune), open = [{ id: 'knoll' }, { id: 'docks' }, { id: 'plaza' }];
const year = daysBetween('1998-01-01', '1998-12-31'), calm = { phase: 'dusk', wind: 0, weather: 'clear' } as const;
const on = (day: string, moment: Parameters<typeof styleEvening>[1] = calm, { curriculum = plain, scenes = open, comes = true } = {}) =>
  styleEvening(day, moment, tunes, { curriculum, open: scenes, mayJoin: () => comes });

describe('an evening in a style from far away (ft_1_82 rule 24)', () => {
  it('ft_1_82.AC33 every tune of an evening is one of the island\'s', () => {
    expect(tunesJson.tunes.map(({ id }) => id)).toEqual(expect.arrayContaining([...tunes, STYLE_RULES.rainy.tune]));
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
    const waltz = year.filter((day) => on(day)?.partner === 'accordionist'), rumba = year.find((day) => on(day)?.tune === 'traveler-rumba')!;
    expect(waltz.map(weekdayOf)).not.toContain(FAIR_RULES.weekday);
    expect(on(waltz[0]!, calm, { comes: false })?.tune).toBe('traveler-rumba');
    expect(on(rumba, calm, { curriculum: setCast(plain, 'traveller', { on: false }) })).toBeNull();
    const fire = year.find((day) => on(day)?.tune === 'knoll-labajalg')!;
    expect(on(fire)).toMatchObject({ who: 'traveller', partner: 'fisherman', scene: 'knoll' });
    expect(on(rumba, calm, { scenes: [{ id: 'knoll' }] })).toBeNull();
  });

  it('ft_1_82.AC35 on some rainy evenings the one alone begins with the bossa, never in a storm or on a dry one', () => {
    const ballad: { tune: string } = { tune: 'air' }, styles = [STYLE_RULES.rainy.tune];
    const first = (day: string, now: Parameters<typeof rainyEvening>[2], from: readonly string[] = styles) => rainyEvening(day, ballad, now, from).tune;
    const bossa = year.filter((day) => first(day, { wind: 1, weather: 'rain' }) === STYLE_RULES.rainy.tune);
    expect(bossa.length / year.length).toBeGreaterThan(STYLE_RULES.rainy.chance - 0.1);
    expect(bossa.length / year.length).toBeLessThan(STYLE_RULES.rainy.chance + 0.1);
    expect([first(bossa[0]!, { wind: 3, weather: 'rain' }), first(bossa[0]!, { wind: 2, weather: 'clear' }), first(bossa[0]!, { wind: 1, weather: 'rain' }, [])]).toEqual(['air', 'air', 'air']);
  });
});
