import { describe, expect, it } from 'vitest';
import docksJson from '../../../content/scenes/docks.json';
import hutJson from '../../../content/scenes/docks-hut.json';
import insideJson from '../../../content/scenes/docks-hut-inside.json';
import knollJson from '../../../content/scenes/knoll.json';
import fishermanJson from '../../../content/characters/fisherman.json';
import puuvaimJson from '../../../content/characters/puuvaim.json';
import { characterDefSchema } from '../character/character';
import { sceneDataSchema } from '../scene/scene';
import { walkedPlaces } from '../scene/ground';
import type { CastToday } from './castToday';
import { castHereNow, castStates, changed, scenePeople, withChanges, type ScenePerson } from './sceneCast';
import { DEFAULT_WANDERER_RULES } from './wanderer';

const characters = [characterDefSchema.parse(fishermanJson), characterDefSchema.parse(puuvaimJson)];
const knoll = sceneDataSchema.parse(knollJson), docks = sceneDataSchema.parse(docksJson);
const atKnoll = { own: 'knoll', characters: 'knoll' }, atDocks = { own: 'docks', characters: 'docks' };
const people = scenePeople(knoll, atKnoll, characters, DEFAULT_WANDERER_RULES.wanderers);
const day: CastToday = { characters: { puuvaim: 'knoll', fisherman: 'docks' }, picked: { puuvaim: 'knoll', fisherman: 'docks' }, wanderers: { sailor: { scene: 'plaza', piece: 'a' } }, helper: null };

describe('a power user changes the cast of a scene (ft_Y_20.AC9)', () => {
  it('ft_Y_20.AC9 one brought here stands here and nowhere else, one sent away stands nowhere, and the day itself is untouched', () => {
    const before = structuredClone(day);
    const cast = withChanges(day, atKnoll, people, new Map([['fisherman', true], ['puuvaim', false], ['sailor', true]]));
    expect(cast.characters).toEqual({ fisherman: 'knoll' });
    expect(cast.picked).toEqual({ fisherman: 'knoll' });
    expect(cast.wanderers).toEqual({ sailor: { scene: 'knoll', piece: 'a' } });
    expect([...castHereNow(cast, atKnoll, people)].sort()).toEqual(['fisherman', 'sailor']);
    expect(day).toEqual(before);
    expect(withChanges(day, atKnoll, people, new Map())).toBe(day);
  });

  it('ft_Y_20.AC9 a wanderer who does not come today is brought with nothing to ask; one in another scene is not sent away from here', () => {
    expect(withChanges({ ...day, wanderers: {} }, atKnoll, people, new Map([['sailor', true]])).wanderers).toEqual({ sailor: { scene: 'knoll' } });
    expect(withChanges(day, atKnoll, people, new Map([['sailor', false], ['fisherman', false]]))).toEqual(day);
  });

  it('ft_Y_20.AC9 one who never comes to a scene has no place in it, and a taken place with no other as near is full', () => {
    const there = scenePeople(docks, atDocks, characters, DEFAULT_WANDERER_RULES.wanderers);
    expect(Object.fromEntries(castStates(docks, there, new Set(['fisherman'])))).toEqual({ fisherman: 'here', puuvaim: 'never', sailor: 'free' });
    const second: ScenePerson = { ...there.find((p) => p.id === 'fisherman')!, id: 'second' };
    expect(castStates(docks, [...there, second], new Set(['fisherman'])).get('second')).toBe('full');
    // the traveler's place is one of several as near, so a second visitor finds another
    const visitor: ScenePerson = { ...there.find((p) => p.id === 'sailor')!, id: 'visitor' };
    expect(castStates(docks, [...there, visitor], new Set(['sailor'])).get('visitor')).toBe('free');
  });

  it('ft_1_82.AC30 on a stormy evening the one who plays alone has the shelter in every view of it, and no other has room there', () => {
    const lone = { tune: 'air', who: 'traveller', scene: 'docks', guest: true };
    for (const json of [docksJson, hutJson, insideJson]) {
      const scene = sceneDataSchema.parse(json), there = scenePeople(scene, { own: scene.id, characters: 'docks' }, [...characters, { ...characters[0]!, id: 'traveller', scenes: ['knoll'] }], DEFAULT_WANDERER_RULES.wanderers, lone);
      expect(there.find((p) => p.id === 'traveller')!.place?.seat).toBe('ledge');
      expect(castStates(scene, there, new Set(['traveller'])).get('fisherman')).toBe('full');
      // sent away, the traveler can be brought back
      expect(castStates(scene, there, new Set()).get('traveller')).toBe('free');
    }
  });

  it('ft_Y_20.AC9 a scene with a ground takes as many as it has places to walk to', () => {
    const walked = walkedPlaces(knoll);
    const many: ScenePerson[] = Array.from({ length: walked.length + 1 }, (_, i) => ({ id: `p${i}`, wanderer: false, place: walked[0] }));
    const last = many.at(-1)!.id, but = (n: number) => new Set(many.slice(0, n).map((p) => p.id));
    expect(castStates(knoll, many, but(walked.length - 1)).get(last)).toBe('free');
    expect(castStates(knoll, many, but(walked.length)).get(last)).toBe('full');
  });

  it('ft_Y_20.AC9 a change taken back leaves nothing changed', () => {
    const byDay = new Set(['puuvaim']);
    const away = changed(new Map(), byDay, 'puuvaim', false);
    expect([...away]).toEqual([['puuvaim', false]]);
    expect(changed(away, byDay, 'puuvaim', true).size).toBe(0);
  });
});
