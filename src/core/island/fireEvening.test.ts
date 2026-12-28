import { describe, expect, it } from 'vitest';
import knollJson from '../../../content/scenes/knoll.json';
import { sceneDataSchema } from '../scene/scene';
import { FIRE_RULES, fireEvening, jollyTunes, placesByFire, type FireBook } from './fireEvening';
import { daysBetween } from './presenceRules';

const book: FireBook = {
  musicians: new Map([
    ['fisherman', { jobs: ['tune', 'second'], tune: 'haul' }], ['accordionist', { jobs: ['tune', 'chords'], tune: 'waltz' }], ['scholar', { jobs: ['second', 'tune'], tune: 'ode' }],
    ['fiddler', { jobs: ['tune', 'second'], tune: 'branle' }], ['birdwatcher', { jobs: ['tune', 'second'], tune: 'air' }],
  ]),
  tunes: [{ id: 'haul', kind: 'sea' }, { id: 'waltz', kind: 'dance' }, { id: 'branle', kind: 'dance' }, { id: 'air', kind: 'quiet' }, { id: 'ode', kind: 'feast' }],
};
const all = [...book.musicians.keys()], calm = { phase: 'dusk', wind: 0, weather: 'clear' } as const;
const year = daysBetween('1998-01-01', '1998-12-31'), evenings = year.map((day) => fireEvening(day, calm, book, all));
const jolly = year.filter((_, i) => evenings[i] !== null);

describe('an evening of music by the fire (ft_1_82 rule 22)', () => {
  it('ft_1_82.AC28 comes on some calm evenings, not all, and never by day or in more wind', () => {
    expect(jolly.length / year.length).toBeGreaterThan(FIRE_RULES.chance - 0.1);
    expect(jolly.length / year.length).toBeLessThan(FIRE_RULES.chance + 0.1);
    for (const day of jolly) {
      for (const phase of ['dawn', 'day'] as const) expect(fireEvening(day, { phase, wind: 0, weather: 'clear' }, book, all)).toBeNull();
      expect(fireEvening(day, { phase: 'dusk', wind: 2, weather: 'clear' }, book, all)).toBeNull();
      expect(fireEvening(day, { ...calm, weather: 'rain' }, book, all)).toBeNull();
      // the same people and tune from dusk into the night
      expect(fireEvening(day, { phase: 'night', wind: 1, weather: 'clear' }, book, all)).toEqual(fireEvening(day, calm, book, all));
    }
  });

  it('ft_1_82.AC28 the tune comes first and brings the one it belongs to, and somebody for the chords', () => {
    expect(jollyTunes(book)).toEqual(['haul', 'waltz', 'branle']);
    const seen = new Set<string>(), tunes = new Set<string>();
    for (const evening of evenings) {
      if (!evening) continue;
      expect(evening.who).toHaveLength(FIRE_RULES.players);
      expect(evening.who.map((id) => book.musicians.get(id)!.tune)).toContain(evening.tune);
      expect(evening.who).toContain('accordionist');
      tunes.add(evening.tune);
      for (const id of evening.who) seen.add(id);
    }
    expect(tunes).toEqual(new Set(['haul', 'waltz', 'branle']));
    expect(seen).toEqual(new Set(all));
  });

  it('ft_1_82.AC28 only those who could be met today come, and with too few there is none', () => {
    const day = jolly[0]!;
    expect(new Set(fireEvening(day, calm, book, ['scholar', 'birdwatcher', 'fiddler'])?.who)).toEqual(new Set(['scholar', 'birdwatcher', 'fiddler']));
    expect(fireEvening(day, calm, book, ['fisherman', 'scholar'])).toBeNull();
    expect(fireEvening(day, calm, { ...book, tunes: [{ id: 'air', kind: 'quiet' }] }, all)).toBeNull();
  });

  it('ft_1_82.AC28 they have their places round the fire, the fisherman on a log, where he roasts his herring', () => {
    const knoll = sceneDataSchema.parse(knollJson), at = placesByFire({ who: ['fiddler', 'scholar', 'fisherman'] }, knoll);
    expect([at.get('fisherman')?.seat, at.get('fiddler')?.seat, at.get('scholar')?.id]).toEqual(['log', 'log', FIRE_RULES.stands]);
    expect(new Set(at.values()).size).toBe(3);
    expect(placesByFire({ who: ['fiddler'] }, { ...knoll, id: 'plaza' }).size).toBe(0);
  });
});
