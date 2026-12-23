import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { actorDefSchema, type ActorDef } from '../../core/scene/actor';
import { templateActorNumbers } from '../ui/pixel/actors/figure';
import { unknownFeatures } from '../ui/pixel/actors/features';
import { actorAt, actorFrames } from './actorSheets';
import { placeActor } from '../../core/scene/actorRuntime';
import { PUUVAIM_SPRITE } from '../ui/pixel/keri/puuvaim';
import { SEATS } from '../../core/scene/scene';
import knollScene from '../../../content/scenes/knoll.json';

const dir = new URL('../../../content/actors/', import.meta.url);
const actors: ActorDef[] = readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => actorDefSchema.parse(JSON.parse(readFileSync(new URL(f, dir), 'utf8'))));
const templates = actors.filter((a) => a.template !== undefined);

describe('the actors drawn in the scenes (ft_1_24.AC3)', () => {
  it('has a template character in the content', () => {
    expect(templates.map((a) => a.id)).toContain('villager');
  });

  it.each(templates.map((a) => [a.id, a] as const))('template %s names only known features and carries the numbers its figure has', (_id, actor) => {
    const features = actor.template!.features;
    expect(unknownFeatures(features)).toEqual([]);
    const numbers = templateActorNumbers(features);
    expect({ size: actor.size, anchor: actor.anchor, states: actor.states }).toEqual(numbers);
  });

  it('casts a template from its features, one frame per state frame, the size its file says', () => {
    const villager = templates.find((a) => a.id === 'villager')!;
    for (const state of ['idle', 'talk'] as const) {
      const frames = actorFrames(villager, state, 'day')!;
      expect(frames).toHaveLength(villager.states[state]!.frames);
      for (const frame of frames) expect([frame.width, frame.height]).toEqual([villager.size.w, villager.size.h]);
    }
  });

  it('lights a template by the hour and casts each hour once', () => {
    const villager = templates.find((a) => a.id === 'villager')!;
    const day = actorFrames(villager, 'idle', 'day')!, night = actorFrames(villager, 'idle', 'night')!;
    expect(actorFrames(villager, 'idle', 'night')).toBe(night);
    const rgba = (f: (typeof day)[number]) => ('rgba' in f ? Array.from(f.rgba) : []);
    expect(rgba(night[0]!)).not.toEqual(rgba(day[0]!));
  });

  it('casts a template at the size of a place larger than life size, never a scaled bitmap, its feet still on the place', () => {
    const villager = templates.find((a) => a.id === 'villager')!, place = { id: 'near', x: 300, y: 200, facing: 'right', scale: 1.7 } as const;
    const near = actorAt(villager, place), frame = actorFrames(near.actor, 'idle', 'day', near.cast)![0]!;
    expect([frame.width, frame.height]).toEqual([near.actor.size.w, near.actor.size.h]);
    expect(near.actor.size.h).toBeGreaterThan(1.5 * villager.size.h);
    const at = placeActor(near.actor, near.place);
    expect(at.scale).toBe(1);
    expect([at.x + near.actor.anchor.x, at.y + near.actor.anchor.y]).toEqual([300, 200]);
  });

  it('leaves an actor on a place of life size or farther off, and one with no template, to be scaled by its place', () => {
    const villager = templates.find((a) => a.id === 'villager')!, kiur = actors.find((a) => a.id === 'kiur')!;
    const far = { id: 'far', x: 1, y: 1, facing: 'left', scale: 0.4 } as const, near = { ...far, scale: 2 };
    expect(actorAt(villager, far)).toEqual({ actor: villager, place: far, cast: {} });
    expect(actorAt(kiur, near)).toEqual({ actor: kiur, place: near, cast: {} });
  });

  it('seats a template on a place with a seat, near or far, the seat itself on the place', () => {
    const villager = templates.find((a) => a.id === 'villager')!;
    for (const scale of [0.4, 1, 1.8]) for (const seat of SEATS) {
      const sits = actorAt(villager, { id: 'here', x: 300, y: 200, facing: 'left', scale, seat }), frame = actorFrames(sits.actor, 'talk', 'day', sits.cast)![0]!;
      expect([frame.width, frame.height]).toEqual([sits.actor.size.w, sits.actor.size.h]);
      expect(actorFrames(sits.actor, 'talk', 'day', { scale: sits.cast.scale! })).not.toBe(actorFrames(sits.actor, 'talk', 'day', sits.cast));
      const at = placeActor(sits.actor, sits.place);
      expect(at.scale).toBe(Math.min(1, scale));
      expect(at.y + sits.actor.anchor.y * at.scale).toBeCloseTo(200);
      expect(sits.actor.anchor.y).toBeLessThan(villager.anchor.y * Math.max(1, scale));
    }
  });

  it('draws a sheet actor from its sheet and an actor with no art as nothing (its box)', () => {
    const kiur = actors.find((a) => a.id === 'kiur')!, placeholder = actors.find((a) => a.id === 'placeholder')!;
    expect(actorFrames(kiur, 'talk', 'day')).toHaveLength(2);
    expect(actorFrames(placeholder, 'idle', 'day')).toBeNull();
  });

  it('draws Puuvaim from the knoll\'s own strokes, lit by the hour, one frame per state frame, over his face in the tree', () => {
    const puuvaim = actors.find((a) => a.id === 'puuvaim')!;
    for (const state of ['idle', 'talk', 'listen', 'play'] as const) {
      const frames = actorFrames(puuvaim, state, 'dusk')!;
      expect(frames, state).toHaveLength(puuvaim.states[state]!.frames);
      for (const frame of frames) expect([frame.width, frame.height]).toEqual([puuvaim.size.w, puuvaim.size.h]);
    }
    // standing on the knoll's place in the tree, the frame lies exactly over the face the picture paints
    const place = knollScene.places.find((p) => p.id === 'in-the-tree')!;
    const at = placeActor(puuvaim, { ...place, facing: 'right' });
    expect({ x: at.x, y: at.y }).toEqual({ x: PUUVAIM_SPRITE.x, y: PUUVAIM_SPRITE.y });
  });
});
