import { beforeAll, describe, expect, it } from 'vitest';
import { MAP_HOUSE, MAP_LAMP, MAP_MAIN, MAP_PLACES, MAP_ROOM, MAP_WAYS, type Point } from '../../../../core/layout/keriMap';
import { boatOnMap, FISHER_BERTHS, PIER_HEAD } from '../../../../core/layout/mapBoat';
import type { Rect } from '../../../../core/layout/rect';
import { add, seen } from '../paint/stage';
import { layMapFire } from './mapFire';
import { packMap, unpackMap } from './mapPack';
import { bent, landHeight, MAP_VIEW, SPOT } from './mapTopGround';
import { F } from './mapTopInks';
import { onMapTop, paintMapTop, type MapTopPicture } from './mapTopPicture';
import { PAN_FIRE, TALL } from './mapTopThings';

const W = MAP_MAIN.w + 2 * MAP_ROOM.side, H = MAP_MAIN.h + MAP_ROOM.up;
const holds = (r: Rect, p: Point): boolean => p.x >= r.x && p.y >= r.y && p.x <= r.x + r.w && p.y <= r.y + r.h;

describe('the painted map of Keri (ft_1_18.AC2)', () => {
  const maps = {} as Record<'day' | 'night', MapTopPicture>;
  beforeAll(() => { maps.day = paintMapTop('day'); }, 120_000);
  beforeAll(() => { maps.night = paintMapTop('night'); }, 120_000);
  const water: ReadonlySet<number> = new Set([...F.water, ...F.shoal]);
  /** The share of water among the pixels round a place. */
  const wet = ({ x, y }: Point, wide: number, high: number): number => {
    let n = 0, all = 0;
    for (let dy = -high; dy <= 0; dy++) for (let dx = -wide; dx <= wide; dx++) {
      all++;
      if (water.has(maps.day.frames[0]!.pixels[(Math.round(y) + dy + MAP_ROOM.up) * W + Math.round(x) + dx + MAP_ROOM.side]!)) n++;
    }
    return n / all;
  };
  const spot = (name: keyof typeof SPOT): Point => { const [x, y] = onMapTop(SPOT[name][0], SPOT[name][1]); return { x, y }; };

  it('ft_1_18.AC2 the picture fills its size, every pixel painted, and only the sea differs between its two states', () => {
    const [first, second] = maps.day.frames;
    let changed = 0;
    for (const f of maps.day.frames) {
      expect([f.width, f.height]).toEqual([W, H]);
      expect(f.pixels.every((c) => c > 0 && c < maps.day.palette.length)).toBe(true);
    }
    first!.pixels.forEach((c, i) => { if (c !== second!.pixels[i]) { changed++; if (!water.has(c) || !water.has(second!.pixels[i]!)) throw new Error(`pixel ${i} changes and is no sea`); } });
    expect(changed).toBeGreaterThan(1000);
    expect(changed).toBeLessThan(W * H * 0.2);
  });

  it('ft_1_18.AC4 ft_1_19.AC2 the places are pressed where they are painted', () => {
    const on = { docks: 'docks', crossroads: 'signpost', knoll: 'fire', plaza: 'plaza' } as const;
    for (const [id, at] of Object.entries(on)) expect(holds(MAP_PLACES[id]!.box, spot(at)), `${id} ${JSON.stringify(spot(at))}`).toBe(true);
    // the house's roof is the picture's foot
    expect(wet({ x: MAP_HOUSE.box.x + MAP_HOUSE.box.w / 2, y: 358 }, 20, 20)).toBe(0);
    const [lx, , far] = seen(MAP_VIEW, bent([SPOT.light[0], landHeight(...SPOT.light), SPOT.light[1]]));
    expect(Math.abs(lx - MAP_LAMP.x)).toBeLessThan(3);
    expect(far).toBeGreaterThan(0);
  });

  it('ft_1_18.AC2 the lighthouse stands fat and pale with a slim red iron tower on it, taller than any house', () => {
    // how many pixels of a run stand in the row at height `up` of the lighthouse (in its own metres)
    const across = (run: readonly number[], up: number): number => {
      const [x, y] = seen(MAP_VIEW, add(bent([SPOT.light[0], landHeight(...SPOT.light), SPOT.light[1]]), [0, up * TALL, 0]));
      const row = (Math.round(y) + MAP_ROOM.up) * W + Math.round(x) + MAP_ROOM.side;
      return maps.day.frames[0]!.pixels.slice(row - 24, row + 25).filter((c) => run.includes(c)).length;
    };
    for (const up of [6, 9, 12]) { expect(across(F.lime, up), `${up}`).toBeGreaterThan(16); expect(across(F.red, up), `${up}`).toBe(0); }
    for (const up of [20, 23, 26]) expect(across(F.red, up), `${up}`).toBeGreaterThan(4);
    expect(across(F.lime, 9)).toBeGreaterThan(across(F.red, 23) * 2);
  });

  it('ft_1_18.AC2 the map is much darker at night than by day', () => {
    const bright = ({ frames, palette }: MapTopPicture): number => frames[0]!.pixels.reduce((sum, c) => sum + (palette[c]! >> 16) + ((palette[c]! >> 8) & 0xff) + (palette[c]! & 0xff), 0);
    expect(bright(maps.day)).toBeGreaterThan(bright(maps.night) * 1.5);
  });

  it('ft_1_24.AC5 the ways lead over land and the stone pier, never through the water', () => {
    for (const way of MAP_WAYS) for (let i = 1; i < way.length; i++) for (let t = 0; t <= 1; t += 0.25) {
      const a = way[i - 1]!, b = way[i]!, at = { x: a.x + (b.x - a.x) * t, y: Math.min(359, a.y + (b.y - a.y) * t) };
      expect(wet(at, 1, 1), JSON.stringify(at)).toBeLessThan(0.5);
    }
  });

  it('ft_1_27.AC2 the teacher\'s boat sails on open water to the pier\'s head beside the statue', () => {
    for (let k = 0; k <= 10; k++) expect(wet(boatOnMap(k / 10), 14, 3), `${k}`).toBeGreaterThan(0.95);
    const [sx, sy] = seen(MAP_VIEW, [SPOT.statue[0], 0, SPOT.statue[1]]);
    expect(Math.hypot(PIER_HEAD.x - sx, PIER_HEAD.y - sy)).toBeLessThan(20);
    expect(wet(PIER_HEAD, 2, 2)).toBeLessThan(0.3);
  });

  it('ft_1_18.AC2 the fisherman\'s boat floats on the water or stands on the shore, as its berth says', () => {
    for (const b of FISHER_BERTHS) {
      if (b.ashore) expect(wet(b, 6, 4), JSON.stringify(b)).toBeLessThan(0.1);
      else expect(wet(b, 10, 7), JSON.stringify(b)).toBeGreaterThan(0.95);
    }
  });

  it('ft_1_18.AC2 open fires burn on the knoll and in the statue\'s pan in the dark, and nowhere by day', () => {
    expect(maps.day.fires).toEqual([]);
    expect(maps.night.fires).toHaveLength(2);
    const [knoll, pan] = maps.night.fires, [px, py] = seen(MAP_VIEW, PAN_FIRE);
    expect(holds(knoll!, { x: spot('fire').x, y: spot('fire').y - 3 })).toBe(true);
    expect(holds(pan!, { x: px, y: py })).toBe(true);
    for (const fire of maps.night.fires) {
      const looks = [0, 700].map((t) => { const out = new Uint8Array(fire.w * fire.h); layMapFire(fire, t, { way: 1, strength: 1 }, 0, out); return out; });
      for (const look of looks) expect(look.filter((c) => fire.tones.includes(c)).length).toBeGreaterThan(20);
      expect(looks[0]).not.toEqual(looks[1]);
    }
  });

  it('ft_1_18.AC2 the packed map unpacks to the same picture', () => {
    expect(unpackMap(JSON.parse(JSON.stringify(packMap(maps.night))) as ReturnType<typeof packMap>)).toEqual(maps.night);
  });
});
