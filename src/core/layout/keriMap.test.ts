import { describe, expect, it } from 'vitest';
import keriJson from '../../../content/world/keri.json';
import { wholePlaces } from '../world/openScenes';
import { loadWorld } from '../world/world';
import { ART_CANVAS, ART_DETAIL } from './frame';
import { keriMapView, MAP_BEAM, MAP_HOUSE, MAP_LAMP, MAP_MAIN, MAP_NAME_AT, MAP_PLACES, MAP_ROOM, MAP_WAYS } from './keriMap';
import { overlap, rectBottom, rectRight, type Rect } from './rect';

const inside = (r: Rect, area: Rect): boolean => r.x >= area.x && r.y >= area.y && rectRight(r) <= rectRight(area) && rectBottom(r) <= rectBottom(area);
const SCREEN: Rect = { x: 0, y: 0, ...MAP_MAIN };
const places = Object.entries({ ...MAP_PLACES, house: MAP_HOUSE });

describe('the map of Keri: its places and ways (ft_1_18.AC2)', () => {
  it('ft_1_18.AC2 the part every screen shows is the target screen, whole', () => {
    expect(MAP_MAIN).toEqual({ w: ART_CANVAS.width, h: ART_CANVAS.height });
    expect(keriMapView({ w: MAP_MAIN.w / ART_DETAIL, h: MAP_MAIN.h / ART_DETAIL })).toEqual({ crop: SCREEN, at: { x: 0, y: 0 } });
  });

  it('ft_1_18.AC2 every screen keeps the picture\'s foot, with the house\'s roof, at its own foot and the middle in its middle; a larger one shows more sea and sky', () => {
    const whole: Rect = { x: -MAP_ROOM.side, y: -MAP_ROOM.up, w: MAP_MAIN.w + 2 * MAP_ROOM.side, h: MAP_MAIN.h + MAP_ROOM.up };
    for (const screen of [{ w: 320, h: 163 }, { w: 342, h: 180 }, { w: 384, h: 193 }, { w: 400, h: 202 }, { w: 480, h: 250 }]) {
      const { crop, at } = keriMapView(screen);
      expect(inside(crop, whole)).toBe(true);
      expect(rectBottom(crop)).toBe(MAP_MAIN.h);
      expect(at.y + crop.h).toBe(screen.h * ART_DETAIL);
      expect(Math.abs(crop.x * 2 + crop.w - MAP_MAIN.w)).toBeLessThanOrEqual(1);
      expect(Math.abs(at.x * 2 + crop.w - screen.w * ART_DETAIL)).toBeLessThanOrEqual(1);
    }
    expect(keriMapView({ w: 480, h: 250 }).crop).toEqual(whole);
  });

  it('ft_1_19.AC2 every whole scene of the world has its place on the map, and none other; a part of a place has none', () => {
    const scenes = loadWorld(keriJson).scenes ?? [];
    expect(Object.keys(MAP_PLACES).sort()).toEqual(wholePlaces(scenes).map((s) => s.id).sort());
  });

  it('ft_1_18.AC4 ft_1_19.AC2 the places to press lie on every screen and clear of each other, their names too', () => {
    for (const [id, { box, tag }] of places) {
      expect(inside(box, SCREEN), id).toBe(true);
      expect(tag.x, id).toBeGreaterThan(30);
      expect(tag.x, id).toBeLessThan(MAP_MAIN.w - 60);
      expect(tag.y, id).toBeGreaterThan(40);
      expect(tag.y, id).toBeLessThan(MAP_MAIN.h);
    }
    places.forEach(([a, { box }], i) => places.slice(i + 1).forEach(([b, other]) => expect(overlap(box, other.box), `${a} ${b}`).toBe(false)));
  });

  it('ft_1_18.AC2 the ways hang together: each that leaves another starts on it, and every place stops at one', () => {
    const near = (p: { x: number; y: number }, n: number): boolean => MAP_WAYS.some((way, i) => i !== n && way.some((q) => Math.hypot(p.x - q.x, p.y - q.y) < 0.5));
    MAP_WAYS.forEach((way, n) => { if (n > 0) expect(near(way[0]!, n), `way ${n}`).toBe(true); });
    for (const [id, { stop }] of places) expect(Math.min(...MAP_WAYS.flat().map((q) => Math.hypot(stop.x - q.x, stop.y - q.y))), id).toBeLessThan(20);
  });

  it('ft_1_18.AC2 the beam turns round the lamp, and the name stands in the upper left corner', () => {
    expect(MAP_LAMP.x * 2).toBe(MAP_BEAM.x * 2 + MAP_BEAM.w);
    expect(MAP_LAMP.y * 2).toBe(MAP_BEAM.y * 2 + MAP_BEAM.h);
    expect(inside(MAP_BEAM, SCREEN)).toBe(true);
    expect(MAP_NAME_AT.x).toBeLessThan(MAP_MAIN.w / 4);
    expect(MAP_NAME_AT.y).toBeLessThan(MAP_MAIN.h / 2);
  });
});
