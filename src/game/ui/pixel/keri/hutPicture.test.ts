import { describe, expect, it } from 'vitest';
import fisherman from '../../../../../content/actors/fisherman.json';
import seaScene from '../../../../../content/scenes/docks-hut.json';
import { figureFrames } from '../actors/figure.ts';
import { LIVE } from '../paint/live.ts';
import { seen } from '../paint/stage.ts';
import { hutStill } from './hutLayers.ts';
import { packHutOutside, unpackHutOutside } from './hutPack.ts';
import { HUT_H, HUT_W, hutView, paintHut } from './hutPicture.ts';
import { SHARED } from './hutScene.ts';
import { OUTCROP_SEAT } from './hutTimber.ts';

const picture = paintHut('night'), frame = picture.frames[0]!, sky = new Set(SHARED.fine.sky);

describe('the hut from the sea, in the parts the game lays over each other', () => {
  it('leaves no hole in the picture, and lifts out only what stands before the sky', () => {
    expect(frame.pixels).toHaveLength(HUT_W * HUT_H);
    expect(frame.pixels.includes(0)).toBe(false);
    const { fore } = picture, before = fore.frames[0]!;
    let lifted = 0, bare = 0;
    before.pixels.forEach((c, i) => {
      const under = frame.pixels[(fore.y + Math.floor(i / before.width)) * HUT_W + fore.x + (i % before.width)]!;
      if (c) { lifted++; if (c !== under) throw new Error('the lifted layer differs from the picture'); } else if (sky.has(under)) bare++;
    });
    // the roof stands before the clouds; the sky round it is bare
    expect(lifted).toBeGreaterThan(5000);
    expect(bare).toBeGreaterThan(5000);
  });

  it('lays the clouds behind the hut: the still picture keeps every pixel of what stands before the sky', () => {
    const still = hutStill(picture), changed = [...still.pixels.keys()].filter((i) => still.pixels[i] !== frame.pixels[i]);
    expect(changed.length).toBeGreaterThan(1000);
    // a cloud covers only the sky, its stars and its moon
    const lights = new Set([...sky, SHARED.run.star, ...SHARED.run.moon].flat());
    expect(changed.every((i) => lights.has(frame.pixels[i]!))).toBe(true);
  });

  it('shows the head and shoulders of the one on the outcrop through the hut, his seat behind the stone', () => {
    const [x, y, z] = OUTCROP_SEAT, place = seaScene.places.find((p) => p.id === 'in-the-hut')!, at = seen(hutView(), OUTCROP_SEAT), cap = seen(hutView(), [x, y + 0.85, z]);
    expect(Math.hypot(place.x - at[0], place.y - at[1])).toBeLessThan(1);
    expect(Math.abs(place.scale / (((at[1] - cap[1]) / 0.85) * (1.65 / 82)) - 1)).toBeLessThan(0.1);
    expect(place.beyond).toBe(true);
    // the layer that covers him is open at his head and closed at his seat
    const { fore } = picture, before = fore.frames[0]!, open = (row: number): number => {
      let n = 0;
      for (let col = place.x - 9; col <= place.x + 9; col++) if (!before.pixels[(row - fore.y) * before.width + col - fore.x]) n++;
      return n / 19;
    };
    expect(fore.x + before.width).toBeLessThanOrEqual(HUT_W);
    expect(open(Math.round(cap[1]) + 8)).toBeGreaterThan(0.6);
    expect(open(place.y)).toBe(0);
    // and it reaches past his boots and his line, or they would show on the stone
    const him = figureFrames(fisherman.template.features, 'idle', { seat: 'ledge' })[0]!;
    expect(fore.y + before.height).toBeGreaterThanOrEqual(place.y + (him.h - him.anchor.y) * place.scale);
  });

  it('moves the open water at the left, never the rock, the walk or the sky', () => {
    const { layers } = picture.water, up = layers.frames[LIVE.up]!;
    let moving = 0;
    up.pixels.forEach((c, i) => {
      if (!c) return;
      moving++;
      const at = (layers.y + Math.floor(i / up.width)) * HUT_W + layers.x + (i % up.width);
      if (!SHARED.fine.sea.includes(frame.pixels[at]!)) throw new Error(`a stroke lies on what is no water at ${at % HUT_W}, ${Math.floor(at / HUT_W)}`);
    });
    expect(moving).toBeGreaterThan(1000);
  });

  it('comes back from the build as it was painted, with what its fire lights', () => {
    const back = unpackHutOutside(JSON.parse(JSON.stringify(packHutOutside(picture))) as ReturnType<typeof packHutOutside>);
    expect(back.frames[0]!.pixels).toEqual(frame.pixels);
    expect(back.fire).toEqual(picture.fire);
    expect(back.fire.places.at.length).toBeGreaterThan(1000);
    expect(back.clouds).toEqual(picture.clouds);
  });
});
