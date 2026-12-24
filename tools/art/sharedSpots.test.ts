import { describe, expect, it } from 'vitest';
import keri from '../../content/world/keri.json';
import { characterDefSchema } from '../../src/core/character/character';
import { characterPlace, mayStandIn } from '../../src/core/island/haunts';
import { sceneDataSchema, type SceneData } from '../../src/core/scene/scene';
import { castSceneOf } from '../../src/core/world/openScenes';
import { loadWorld } from '../../src/core/world/world';
import { CAMERAS, SPOTS, spotFaults, type Spot } from './sharedSpots';

/**
 * A spot seen in more than one view of a place is one record in metres, and every view agrees with it (d382). A place has
 * more than one view when the world model has scenes `within` it (the docks: from the shore, from the sea, inside the hut).
 */
const scenes = new Map(Object.values(import.meta.glob<unknown>('../../content/scenes/*.json', { eager: true, import: 'default' })).map((raw) => sceneDataSchema.parse(raw)).map((s) => [s.id, s]));
const characters = Object.values(import.meta.glob<unknown>('../../content/characters/*.json', { eager: true, import: 'default' })).map((raw) => characterDefSchema.parse(raw));
const world = loadWorld(keri).scenes ?? [];
const viewsOf = (place: string): string[] => [...scenes.keys()].filter((id) => castSceneOf(world, id) === place).sort();
const seenTwice = [...new Set([...scenes.keys()].map((id) => castSceneOf(world, id)))].filter((place) => viewsOf(place).length > 1);

describe('the spots of a place with more than one view (d382)', () => {
  it('stand where every view sees them, at their size, facing their way and in their pose', () => {
    expect(SPOTS.flatMap((spot) => Object.keys(spot.views).flatMap((id) => spotFaults(spot, scenes.get(id)!)))).toEqual([]);
  });

  it('are told in every view of their place, shown or hidden, and every view has a camera', () => {
    expect(seenTwice).toContain('docks');
    for (const place of seenTwice) for (const id of viewsOf(place)) expect(CAMERAS[id], `${id} has a camera in sharedSpots.ts`).toBeDefined();
    for (const spot of SPOTS) expect(Object.keys(spot.views).sort(), spot.id).toEqual(viewsOf(spot.within));
  });

  it('hold everybody met in a part of a place: a place there belongs to a spot', () => {
    for (const { id } of world.filter((s) => s.within !== undefined)) {
      for (const p of scenes.get(id)?.places ?? []) expect(SPOTS.some((s) => shownAt(s, id) === p.id), `${id}: ${p.id} is a spot of sharedSpots.ts`).toBe(true);
    }
  });

  it('keep each character on one spot in every view, and out of a view that hides it', () => {
    for (const place of seenTwice) for (const who of characters.filter((c) => mayStandIn(c, place))) {
      const main = characterPlace(who, scenes.get(place)!)?.id, spot = SPOTS.find((s) => s.within === place && shownAt(s, place) === main);
      expect(spot, `${who.id} at ${place} is on a shared spot`).toBeDefined();
      for (const id of viewsOf(place)) expect(characterPlace(who, scenes.get(id)!)?.id, `${who.id} in ${id}`).toBe(shownAt(spot!, id));
    }
  });
});

/** The place that shows `spot` in view `id`, undefined where it is hidden. */
function shownAt(spot: Spot, id: string): string | undefined {
  const view = spot.views[id];
  return view === undefined || view === 'hidden' ? undefined : view.place;
}

describe('a view that disagrees with a spot', () => {
  const ledge = SPOTS.find((s) => s.id === 'hut-outcrop')!, inside = scenes.get('docks-hut-inside')!, shore = scenes.get('docks')!;
  const put = (scene: SceneData, change: Partial<SceneData['places'][number]>): SceneData => ({ ...scene, places: scene.places.map((p) => (p.id === 'by-the-opening' || p.id === 'in-the-hut' ? { ...p, ...change } : p)) });

  it('is told the numbers to put, when somebody sits 12 pixels off from the shore', () => {
    expect(spotFaults(ledge, put(shore, { x: 379 }))).toEqual([expect.stringMatching(/^docks: hut-outcrop is 11\.8 px off .* put x 391, y 114/)]);
  });

  it('fails on half the size, the other way round, another pose and a place that is not there', () => {
    expect(spotFaults(ledge, put(inside, { scale: 0.75 })).join()).toContain('size');
    expect(spotFaults(ledge, put(inside, { facing: 'right' })).join()).toContain('facing left');
    expect(spotFaults(ledge, put(inside, { seat: 'log' })).join()).toContain('ledge');
    expect(spotFaults(ledge, { ...inside, places: [] }).join()).toContain('no place');
  });

  it('may move it on purpose by a written correction, up to half a person', () => {
    const moved = (x: number): Spot => ({ ...ledge, views: { ...ledge.views, docks: { place: 'in-the-hut', moved: { x, y: 0, why: 'clear of the post' } } } });
    expect(spotFaults(moved(-12), put(shore, { x: 379 }))).toEqual([]);
    expect(spotFaults(moved(-20), put(shore, { x: 371 })).join()).toContain('half');
  });
});
