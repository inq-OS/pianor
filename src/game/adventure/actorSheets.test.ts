import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { actorDefSchema, type ActorDef } from '../../core/scene/actor';
import { figureFrames, templateActorNumbers } from '../ui/pixel/actors/figure';
import { unknownFeatures } from '../ui/pixel/actors/features';
import { actorFrames, actorPose, castAhead, castSize } from './actorSheets';
import { placeActor } from '../../core/scene/actorRuntime';
import { PUUVAIM_SPRITE } from '../ui/pixel/keri/puuvaim';
import { sceneDataSchema, SEATS } from '../../core/scene/scene';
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
    expect(actorFrames(villager, 'idle', 'night')![0]).toBe(night[0]);
    const rgba = (f: (typeof day)[number]) => ('rgba' in f ? Array.from(f.rgba) : []);
    expect(rgba(night[0]!)).not.toEqual(rgba(day[0]!));
  });

  it('casts a template larger than life size at that size, by halves, never as an enlarged bitmap, its feet with it', () => {
    const villager = templates.find((a) => a.id === 'villager')!, kiur = actors.find((a) => a.id === 'kiur')!;
    expect([0.4, 1, 1.2, 1.5, 1.7, 2].map((scale) => castSize(villager, scale))).toEqual([1, 1, 1.5, 1.5, 2, 2]);
    expect(castSize(kiur, 2)).toBe(1);
    const { size, anchor } = templateActorNumbers(villager.template!.features, 2), pose = actorPose(villager, 'idle', 'day', 0, 2)!;
    expect([pose.art.width, pose.art.height, pose.anchor]).toEqual([size.w, size.h, anchor]);
    expect(size.h).toBeGreaterThan(1.5 * villager.size.h);
  });

  it('ft_1_24.AC11 the fisherman by the fire roasts a herring, his rod laid away', () => {
    const fisherman = templates.find((a) => a.id === 'fisherman')!, features = fisherman.template!.features;
    const { rgba } = figureFrames({ ...features, held: 'fish' }, 'idle', { hour: 'day', seat: 'log' })[0]!;
    expect(features.held).toBe('rod');
    expect(actorPose(fisherman, 'idle', 'day', 0, 1, 'side', 'log')!.art).toMatchObject({ rgba });
  });

  it('ft_1_82.AC33 seated on a log or a ledge the traveler plays the guitar, the lantern put down', () => {
    const traveler = templates.find((a) => a.id === 'traveller')!, features = traveler.template!.features;
    expect(features.held).toBe('lantern');
    for (const seat of ['log', 'ledge'] as const) {
      const { rgba } = figureFrames({ ...features, held: 'guitar', heldColour: 'tan' }, 'idle', { hour: 'day', seat })[0]!;
      expect(actorPose(traveler, 'idle', 'day', 0, 1, 'side', seat)!.art).toMatchObject({ rgba });
    }
  });

  it('ft_1_24.AC10 a walk is seen from the side, from the front and from behind, each frame its own, and is cast ahead frame by frame', () => {
    const villager = templates.find((a) => a.id === 'villager')!, puuvaim = actors.find((a) => a.id === 'puuvaim')!;
    const rgba = (seen: 'side' | 'toward' | 'away') => { const { art } = actorPose(villager, 'walk', 'dawn', 1, 1, seen)!; return 'rgba' in art ? art.rgba : null; };
    expect(rgba('side')).not.toEqual(rgba('toward'));
    expect(rgba('away')).not.toEqual(rgba('toward'));
    const sits = actorPose(villager, 'idle', 'dawn', 0, 1, 'side', 'log')!.art;
    expect(sits).not.toEqual(actorPose(villager, 'idle', 'dawn', 0)!.art);
    let cast = 0;
    while (castAhead(villager, 'dusk', 1)) cast += 1;
    // and the listening and playing frames, so nobody stands still for one who turns to another (ft_1_24.AC12)
    expect(cast).toBe(3 * villager.states.walk!.frames + villager.states.listen!.frames + villager.states.play!.frames);
    expect(castAhead(puuvaim, 'dusk', 2)).toBe(false);
  });

  it('seats a template on a place with a seat, near or far: a lower frame whose anchor is the seat, its legs under a ledge', () => {
    const villager = templates.find((a) => a.id === 'villager')!;
    for (const cast of [1, 1.5, 2]) for (const seat of SEATS) {
      const sits = actorPose(villager, 'talk', 'day', 0, cast, 'side', seat)!, stands = actorPose(villager, 'talk', 'day', 0, cast)!;
      expect(sits.anchor.y, `${seat} ${cast}`).toBeLessThan(stands.anchor.y);
      if (seat === 'ledge') expect(sits.art.height - sits.anchor.y).toBeGreaterThan(15 * cast);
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
    const place = sceneDataSchema.parse(knollScene).places.find((p) => p.id === 'in-the-tree')!;
    const at = placeActor(puuvaim, { ...place, facing: 'right' });
    expect({ x: at.x, y: at.y }).toEqual({ x: PUUVAIM_SPRITE.x, y: PUUVAIM_SPRITE.y });
  });
});
