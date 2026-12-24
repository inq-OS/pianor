import { describe, expect, it } from 'vitest';
import type { Bitmap } from '../bitmap.ts';
import { seen, type V3 } from '../paint/stage.ts';
import { BOULDER, docksProject } from '../../../../core/layout/docks.ts';
import insideScene from '../../../../../content/scenes/docks-hut-inside.json';
import seaScene from '../../../../../content/scenes/docks-hut.json';
import fisherman from '../../../../../content/actors/fisherman.json';
import docksScene from '../../../../../content/scenes/docks.json';
import { figureFrames } from '../actors/figure.ts';
import { INSIDE_H, INSIDE_W, insideView, paintHutInside } from './hutInside.ts';
import { HUT_W, hutView, paintHut } from './hutPicture.ts';
import { inOutcrop, OUTCROP, OUTCROP_SEAT } from './hutTimber.ts';
import { layerSigns, LAYERS, runeDepth, runeStrokes, SPIRAL } from './hutRunes.ts';
import { hutStill } from './hutLayers.ts';
import { hutRuns } from './hutScene.ts';

const inside = (shown?: ReadonlySet<number>): Bitmap => hutStill(paintHutInside('day', shown)), picture = inside();
const none: ReadonlySet<number> = new Set(), all: ReadonlySet<number> = new Set(Array.from({ length: SPIRAL + 1 }, (_, i) => i));
const changed = (a: Bitmap, b: Bitmap): number[] => [...a.pixels.keys()].filter((i) => a.pixels[i] !== b.pixels[i]);
const count = (run: readonly number[], x0: number, x1: number, y0: number, y1: number): number => {
  const own = new Set(run);
  let n = 0;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (own.has(picture.pixels[y * INSIDE_W + x]!)) n++;
  return n / ((x1 - x0) * (y1 - y0));
};

describe('the hut from inside', () => {
  it('keeps every sign inside its own layer, so the three layers can be told apart', () => {
    for (const s of runeStrokes(all)) {
      const r = s.map(([x, z]) => Math.hypot(x, z)), low = Math.min(...r), high = Math.max(...r);
      expect(low < 0.2 || LAYERS.some((l) => low > l.r - 0.03 && high < l.r + l.high + 0.06)).toBe(true);
    }
  });

  it('finds the cuts: none away on a sign or a ring, far off on bare stone', () => {
    const depth = runeDepth(all), [x, z] = runeStrokes(all)[0]![0]!;
    expect(depth(x, z)).toBeLessThan(0.001);
    expect(depth(0.63, 0)).toBeLessThan(0.02);
    expect(depth(2, 0)).toBeGreaterThan(0.4);
  });

  it('shows only the rings at first, no sign and no spiral', () => {
    const depth = runeDepth(none), [x, z] = runeStrokes(all)[0]![1]!;
    expect(runeStrokes(none)).toHaveLength(0);
    expect(depth(x, z)).toBeGreaterThan(0.03);
    expect(depth(0.63, 0)).toBeLessThan(0.02);
  });

  it('brings a sign out alone, changing nothing but its own place on the floor', () => {
    const one = new Set([layerSigns(1)[3]!]), door = changed(picture, inside(one));
    expect(door.length).toBeGreaterThan(10);
    expect(door.length).toBeLessThan(900);
  });

  it('counts every sign once over the three layers', () => {
    const ids = [0, 1, 2].flatMap((l) => layerSigns(l));
    expect(ids).toEqual(Array.from({ length: SPIRAL }, (_, i) => i));
  });

  it('gives the middle of the picture to the engraved floor and shows sky at the far right, where the lighthouse stands', () => {
    const runs = hutRuns();
    expect(picture.pixels).toHaveLength(INSIDE_W * INSIDE_H);
    expect(count(runs['crag']!, 200, 440, 200, 340)).toBeGreaterThan(0.95);
    expect(count(runs['crag']!, 552, 580, 56, 86)).toBeGreaterThan(0.4);
    expect(count(runs['sky']!, 500, 550, 30, 70)).toBeGreaterThan(0.9);
  });
});

describe('the outcrop the fisherman sits on', () => {
  const [x, y, z] = OUTCROP_SEAT, turn = (OUTCROP.faces * Math.PI) / 180, to = (out: number, down: number): V3 => [x + out * Math.cos(turn), y - down, z + out * Math.sin(turn)];
  const shore = ([a, b, c]: V3) => docksProject(BOULDER.x + a, b, BOULDER.z + c), tall = 1.65 / 82; // his height in metres and at size 1

  it('is one seat in metres: his places inside and from the shore are where each view sees it, at the size it has there', () => {
    const inside = insideScene.places.find((p) => p.id === 'by-the-opening')!, far = docksScene.places.find((p) => p.id === 'in-the-hut')!;
    const near = seen(insideView(), OUTCROP_SEAT), up = seen(insideView(), [x, y + 1, z]), off = shore(OUTCROP_SEAT);
    expect(Math.hypot(inside.x - near[0], inside.y - near[1])).toBeLessThan(2);
    expect(Math.hypot(far.x - off.x, far.y - off.y)).toBeLessThan(1);
    expect(Math.abs(inside.scale / ((near[1] - up[1]) * tall) - 1)).toBeLessThan(0.1);
    expect(Math.abs(far.scale! / ((off.y - shore([x, y + 1, z]).y) * tall) - 1)).toBeLessThan(0.1);
  });

  it('shows his head and shoulders from the sea through the hut, his seat behind the stone', () => {
    const place = seaScene.places.find((p) => p.id === 'in-the-hut')!, at = seen(hutView(), OUTCROP_SEAT), cap = seen(hutView(), [x, y + 0.85, z]);
    expect(Math.hypot(place.x - at[0], place.y - at[1])).toBeLessThan(1);
    expect(Math.abs(place.scale / (((at[1] - cap[1]) / 0.85) * tall) - 1)).toBeLessThan(0.1);
    expect(place.beyond).toBe(true);
    // the layer that covers him is open at his head and closed at his seat
    const { fore } = paintHut('day'), before = fore.frames[0]!, open = (row: number): number => {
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

  it('carries him, and has open air where his shins and boots hang, which no rim hides from inside', () => {
    expect(inOutcrop(x, y - 0.1, z)).toBe(true);
    for (const down of [0.1, 0.25, 0.45]) expect(inOutcrop(...to(0.42, down))).toBe(false);
    const [bx, by] = seen(insideView(), to(0.42, 0.45)), stone = new Set(hutRuns().crag);
    expect(stone.has(picture.pixels[Math.round(by) * INSIDE_W + Math.round(bx) - 6]!)).toBe(false);
  });
});
