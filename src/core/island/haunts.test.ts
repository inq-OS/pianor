import { describe, expect, it } from 'vitest';
import wanderersJson from '../../../content/world/wanderers.json';
import keri from '../../../content/world/keri.json';
import { characterDefSchema } from '../character/character';
import type { Curriculum } from '../curriculum/curriculum';
import { Random } from '../random';
import { sceneDataSchema } from '../scene/scene';
import { castSceneOf, meetingPlaces } from '../world/openScenes';
import { loadWorld } from '../world/world';
import { characterPlace, drawScene, mayStandIn, wandererPlace, type Haunt, type Likes } from './haunts';
import { DEFAULT_PRESENCE_RULES, daysBetween, presence } from './presenceRules';
import { parseWandererRules, sendWanderer, wanderersToday } from './wanderer';

const load = (files: Record<string, unknown>) => Object.values(files);
const characters = load(import.meta.glob<unknown>('../../../content/characters/*.json', { eager: true, import: 'default' })).map((raw) => characterDefSchema.parse(raw));
const scenes = load(import.meta.glob<unknown>('../../../content/scenes/*.json', { eager: true, import: 'default' })).map((raw) => sceneDataSchema.parse(raw));
const wanderers = parseWandererRules(wanderersJson);
const everyScene = loadWorld(keri).scenes ?? [];
const all = meetingPlaces(everyScene);
const open = all.filter((s) => s.closed !== true);
const ids = (haunts: readonly Haunt[]) => haunts.map((s) => s.id).sort();
const plain: Curriculum = { base: 85, pieces: [], calendar: [] };
const days = daysBetween('1997-01-01', '1999-12-31');

/** The share of the days `id` is met on that it spends in each scene. */
function shares(where: (day: string) => string | undefined): Record<string, number> {
  const count: Record<string, number> = {};
  const met = days.map(where).filter((s) => s !== undefined);
  for (const s of met) count[s] = (count[s] ?? 0) + 1 / met.length;
  return count;
}
const fisherman = characters.find((c) => c.id === 'fisherman')!;
const fishermanOn = (day: string, scenesOpen: readonly Haunt[]) => {
  const { where } = presence({ day, practiceMinutes: 60, practiceMinutesToday: 0, characters: [fisherman], openScenes: scenesOpen, world: { flags: [], items: [], met: {}, teacherVisits: [] }, curriculum: plain, statuses: [], }, DEFAULT_PRESENCE_RULES).characters['fisherman']!;
  return where.at === 'scene' ? where.scene : undefined;
};

describe('where a character is drawn to (ft_1_25.AC7)', () => {
  it('ft_1_25.AC7 a place is drawn by the kind liked best in it, a kind not named weighs 1, and none open gives none', () => {
    const places: Haunt[] = [{ id: 'a', kinds: ['nature'] }, { id: 'b', kinds: ['village', 'water'] }];
    const drawn = (likes?: Likes) => shares((day) => drawScene(Random.derive('test', day), { likes }, places));
    expect(drawn()['a']).toBeCloseTo(0.5, 1);
    expect(drawn({ water: 3 })['b']).toBeCloseTo(0.75, 1);
    expect(drawScene(new Random(1), {}, [])).toBeUndefined();
    expect(drawScene(new Random(1), { scenes: ['c'] }, places)).toBeUndefined();
  });

  it('ft_1_25.AC7 whoever may stand in a scene together is seen: nobody stands before another', () => {
    /** A person at scale 1, in art pixels. */
    const person = { wide: 30, tall: 90 }, scaleOf = (p: { scale?: number | undefined }) => p.scale ?? 1;
    for (const scene of scenes) {
      const here = characters.flatMap((c) => { const place = c.places?.[scene.id] === undefined ? undefined : characterPlace(c, scene); return place ? [{ id: c.id, place }] : []; });
      here.forEach((a, i) => {
        for (const b of here.slice(i + 1)) {
          const [front, back] = a.place.y >= b.place.y ? [a.place, b.place] : [b.place, a.place];
          if (front === back || front.y - person.tall * scaleOf(front) >= back.y) continue;
          expect(Math.abs(front.x - back.x), `${a.id} and ${b.id} in ${scene.id}`).toBeGreaterThan(person.wide * (scaleOf(front) + scaleOf(back)) * 0.6);
        }
      });
    }
  });

  it('ft_1_25.AC7 many scenes in one part of the island draw no more than one would, and a new scene is found by its own data alone', () => {
    const inland = open.filter((s) => s.id !== 'docks');
    const docks: Haunt[] = ['jetty', 'slip', 'hut'].map((id) => ({ id, area: 'docks', kinds: ['water'] }));
    const share = shares((day) => drawScene(Random.derive('test', day), fisherman, [...inland, ...docks]));
    const one = shares((day) => drawScene(Random.derive('test', day), fisherman, [...inland, docks[0]!]));
    for (const { id } of docks) expect(share[id]!).toBeGreaterThan(0.1);
    expect(docks.reduce((sum, { id }) => sum + share[id]!, 0)).toBeCloseTo(one['jetty']!, 1);
  });

  it('ft_1_25.AC7 the fisherman moves among the open scenes, most often by the water, then in nature, least in the village, and in the rest with the docks shut', () => {
    const now = shares((day) => fishermanOn(day, open));
    expect(Object.keys(now).sort()).toEqual(ids(open));
    expect(now['docks']!).toBeGreaterThan(Math.max(now['knoll']!, now['crossroads']!));
    expect(Math.min(now['knoll']!, now['crossroads']!)).toBeGreaterThan(2 * now['plaza']!);
    const shut = shares((day) => fishermanOn(day, open.filter((s) => s.id !== 'docks')));
    expect(Math.min(shut['knoll']!, shut['crossroads']!)).toBeGreaterThan(2 * shut['plaza']!);
    expect(shut['plaza']!).toBeGreaterThan(0.05);
  });

  it('ft_1_25.AC7 a closed scene takes none of his days: he is met on as many as with every scene open', () => {
    const met = (scenesOpen: readonly Haunt[]) => days.filter((day) => fishermanOn(day, scenesOpen) !== undefined);
    expect(met(open.slice(1))).toEqual(met(all));
    expect(fishermanOn(days[0]!, [])).toBeUndefined();
  });

  it('ft_1_25.AC7 the traveler is met most often in the village', () => {
    const share = shares((day) => wanderersToday(sendWanderer(plain, 'sailor', day), day, open, wanderers)['sailor']);
    expect(share['plaza']!).toBeGreaterThan(0.5);
    expect(Object.keys(share).sort()).toEqual(ids(open));
  });
});

describe('where a wanderer stands', () => {
  it('is never a place seen through the picture', () => {
    const far = { id: 'a', x: 1, y: 1, facing: 'left', beyond: true } as const, near = { id: 'b', x: 1, y: 1, facing: 'left', scale: 0.5 } as const;
    expect(wandererPlace({ places: [far, near] })).toBe(near);
    expect(wandererPlace({ places: [far] })).toBeUndefined();
  });
});

describe('the characters as content (ft_1_25.AC7)', () => {
  it('ft_1_25.AC7 every scene says what kind of place it is, and every place a character has in one is there', () => {
    for (const s of all) expect(s.kinds, s.id).toBeDefined();
    for (const c of characters) {
      for (const [s, place] of Object.entries(c.places ?? {})) {
        expect(mayStandIn(c, s), `${c.id} in ${s}`).toBe(true);
        expect(scenes.find((scene) => scene.id === s)?.places.map((p) => p.id), `${c.id} in ${s}`).toContain(place);
      }
    }
  });

  it('ft_1_25.AC7 one whose place is outside a part of a place is not seen inside it, and one with no place of its own there still is', () => {
    const hut = scenes.find(({ id }) => id === 'docks-hut-inside')!, docks = scenes.find(({ id }) => id === 'docks')!, outside = { places: { docks: 'jetty' } };
    expect(characterPlace(outside, hut, 'docks')).toBeUndefined();
    expect(characterPlace(outside, docks, 'docks')?.id).toBe('jetty');
    expect(characterPlace({}, hut, 'docks')?.id).toBe('by-the-opening');
  });

  it('ft_1_25.AC7 no two who may share a scene on a day stand on one place, the wanderer included', () => {
    // where nobody can stand, nobody shares a place
    for (const scene of scenes.filter((s) => s.places.length > 0)) {
      // a part of a place (the docks' hut) holds the place's characters, and no wanderer
      const cast = castSceneOf(everyScene, scene.id);
      const taken = characters.filter((c) => mayStandIn(c, cast)).map((c) => characterPlace(c, scene, cast)?.id).filter((id) => id !== undefined);
      if (cast === scene.id && wanderers.wanderers.some((w) => mayStandIn(w, cast))) taken.push(wandererPlace(scene)!.id);
      expect(new Set(taken).size, `${scene.id}: ${taken.join(', ')}`).toBe(taken.length);
    }
  });
});
