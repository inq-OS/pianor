import { describe, expect, it } from 'vitest';
import docks from '../../../content/scenes/docks.json';
import hut from '../../../content/scenes/docks-hut.json';
import knoll from '../../../content/scenes/knoll.json';
import inside from '../../../content/scenes/docks-hut-inside.json';
import type { Curriculum } from '../curriculum/curriculum';
import { sceneDataSchema } from '../scene/scene';
import { setCast } from './cast';
import { daysBetween } from './presenceRules';
import { atShelter, shelterIn, STORM_RULES, stormEvening, wandererSpot } from './stormEvening';

const plain: Curriculum = { base: 85, pieces: [], calendar: [] };
const ballads = ['air', 'lament', 'song'], open = [{ id: 'knoll' }, { id: 'docks' }];
const year = daysBetween('1998-01-01', '1998-12-31'), stormy = { phase: 'dusk', wind: 3, weather: 'clear' } as const;
const on = (day: string, moment: Parameters<typeof stormEvening>[1] = stormy, curriculum = plain, scenes = open) => stormEvening(day, moment, ballads, { curriculum, open: scenes });

describe('a stormy evening with one who plays alone (ft_1_82 rule 23)', () => {
  it('ft_1_82.AC30 comes on every stormy evening, on some windy ones, and never by day or in less wind', () => {
    const windy = year.filter((day) => on(day, { phase: 'night', wind: 2, weather: 'clear' }) !== null).length / year.length;
    expect(windy).toBeGreaterThan(STORM_RULES.chance[2] - 0.1);
    expect(windy).toBeLessThan(STORM_RULES.chance[2] + 0.1);
    for (const day of year) {
      expect(on(day)).toEqual(on(day, { phase: 'night', wind: 3, weather: 'clear' }));
      expect(on(day)).not.toBeNull();
      expect(on(day, { phase: 'day', wind: 3, weather: 'clear' })).toBeNull();
      expect(on(day, { phase: 'dusk', wind: 1, weather: 'clear' })).toBeNull();
    }
  });

  it('ft_1_82.AC30 comes on most rainy evenings too, however little it blows', () => {
    const wet = year.filter((day) => on(day, { phase: 'dusk', wind: 0, weather: 'rain' }) !== null).length / year.length;
    expect(wet).toBeGreaterThan(STORM_RULES.wet - 0.1);
    expect(wet).toBeLessThan(STORM_RULES.wet + 0.1);
    for (const day of year) {
      expect(on(day, { phase: 'night', wind: 3, weather: 'rain' })).not.toBeNull();
      expect(on(day, { phase: 'day', wind: 1, weather: 'rain' })).toBeNull();
    }
  });

  it('ft_1_82.AC30 the ballad is the day\'s, each of them on some day', () => {
    expect(new Set(year.map((day) => on(day)!.tune))).toEqual(new Set(ballads));
  });

  it('ft_1_82.AC30 there is none with the player kept away, the shelter closed, or no other scene for everybody else', () => {
    expect(on(year[0]!, stormy, setCast(plain, 'traveller', { on: false }))).toBeNull();
    expect(on(year[0]!, stormy, plain, [{ id: 'knoll' }, { id: 'plaza' }])).toBeNull();
    expect(on(year[0]!, stormy, plain, [{ id: 'docks' }])).toBeNull();
    expect(stormEvening(year[0]!, stormy, [], { curriculum: plain, open })).toBeNull();
  });

  it('ft_1_82.AC33 by the fire the one who plays sits on a log, and only on such an evening there', () => {
    const scene = sceneDataSchema.parse(knoll), seat = (lone?: { who: string; scene: string }) => wandererSpot(scene, 'knoll', 'traveller', lone)?.seat;
    expect(shelterIn(scene)?.seat).toBe('log');
    expect(seat({ who: 'traveller', scene: 'knoll' })).toBe('log');
    expect([seat(), seat({ who: 'traveller', scene: 'docks' })]).toEqual([undefined, undefined]);
  });

  it('ft_1_82.AC30 one place holds the player in every view of the shelter, and nowhere else', () => {
    for (const json of [docks, hut, inside]) expect(shelterIn(sceneDataSchema.parse(json))?.seat).toBe('ledge');
    const cast = { lone: { ...on(year[0]!)!, guest: true }, wanderers: { traveller: { scene: 'docks' } } };
    expect(atShelter(cast, { own: 'docks-hut', characters: 'docks' }).wanderers).toEqual({ traveller: { scene: 'docks-hut' } });
    expect(atShelter(cast, { own: 'knoll', characters: 'knoll' })).toBe(cast);
  });
});
