import { describe, expect, it } from 'vitest';
import { shiftDay } from '../plans/give';
import type { CharacterId } from '../contracts';
import { COMPANY_RULES, companyOn, fromPlays, levelWith, withPlayed, type PlayedWith } from './company';
import type { WorldState } from './worldState';

const DAY = '1998-11-18';
const empty: WorldState = { flags: [], items: [], met: {}, teacherVisits: [] };
const all = ['fisherman', 'oak', 'scholar', 'birdwatcher', 'fiddler'];
const met = (...ids: string[]): WorldState => ({ ...empty, met: Object.fromEntries(ids.map((id) => [id, { firstDay: DAY, lastDay: DAY, taught: [], tugs: { won: 0, lost: 0, bestLevel: 0 as const } }])) });
const at = (levels: Record<string, number>): PlayedWith => Object.fromEntries(Object.entries(levels).map(([id, level]) => [id, { points: level - 1, on: '1998-11-01', of: 10, right: 10, worth: 1 }]));
const on = (played: PlayedWith, world: WorldState, day = DAY) => companyOn(day, played, all, world);
/** The world with everybody met spoken with on `day`. */
const spoken = (world: WorldState, day: string): WorldState => ({ ...world, met: Object.fromEntries(Object.entries(world.met).map(([id, record]) => [id, { ...record, lastDay: day }])) });
/** On how many of 600 days `id` is among the first `most`, everybody spoken with a week before. */
const share = (id: string, played: PlayedWith, world: WorldState) => Array.from({ length: 600 }, (_, i) => on(played, spoken(world, shiftDay(DAY, i - 7)), shiftDay(DAY, i))).filter(({ order, most }) => order.slice(0, most).includes(id)).length / 600;

describe('which characters are out, by the playing with them (ft_1_25)', () => {
  it('ft_1_25.AC12 a day with a character raises its level by how many notes were right at the first try, and not before a few notes', () => {
    const points = (of: number, right: number) => withPlayed({}, 'oak', DAY, { of, right }).oak?.points;
    expect([points(10, 10), points(10, 9), points(10, 8), points(20, 15), points(10, 7), points(10, 0)]).toEqual([1, 1, 0.5, 0.5, 0.25, 0.25]);
    expect(points(COMPANY_RULES.notes - 1, 3)).toBe(0);
    expect(withPlayed({}, 'oak', DAY, { of: 0, right: 0 })).toEqual({});
  });

  it('ft_1_25.AC12 a day raises a level once at most, a worse round takes nothing away and better ones make up for it', () => {
    const good = withPlayed({}, 'oak', DAY, { of: 10, right: 10 });
    expect(withPlayed(good, 'oak', DAY, { of: 40, right: 0 }).oak).toEqual({ points: 1, on: DAY, of: 50, right: 10, worth: 1 });
    expect(withPlayed(good, 'oak', DAY, { of: 40, right: 40 }).oak!.points).toBe(1);
    expect(withPlayed(withPlayed({}, 'oak', DAY, { of: 10, right: 5 }), 'oak', DAY, { of: 40, right: 40 }).oak!.points).toBe(1);
  });

  it('ft_1_25.AC12 four days played well make level 5, each character its own', () => {
    const played = [0, 1, 2, 3].reduce<PlayedWith>((all, i) => withPlayed(all, 'oak', shiftDay(DAY, i), { of: 10, right: 10 }), {});
    expect([levelWith(played, 'oak'), levelWith(played, 'fisherman')]).toEqual([5, 1]);
  });

  it('ft_1_25.AC12 a save from before the levels were kept reads them from the plays it holds, in their order', () => {
    const plays = [{ at: '1998-11-18T10:00:00Z', by: 'oak', of: 10, right: 0 }, { at: '1998-11-18T09:00:00Z', by: 'oak', of: 10, right: 10 }, { at: '1998-11-17T09:00:00Z', by: 'oak', of: 10, right: 8 }];
    expect(fromPlays(plays, (iso) => iso.slice(0, 10))).toEqual({ oak: { points: 1.5, on: DAY, of: 20, right: 10, worth: 1 } });
  });

  it('ft_1_25.AC13 two are out at first, the first two of the island, and three once two have the level to stand together', () => {
    expect(on({}, empty)).toEqual({ order: ['fisherman', 'oak'], most: 2, together: new Set() });
    expect(on(at({ oak: 5 }), met('oak', 'fisherman'))).toMatchObject({ most: 2, together: new Set(['oak']) });
    expect(on(at({ oak: 5, fisherman: 6 }), met('oak', 'fisherman'))).toMatchObject({ most: 3, together: new Set(['oak', 'fisherman']) });
    expect(on(at(Object.fromEntries(all.map((id) => [id, 30]))), met(...all)).most).toBe(3);
  });

  it('ft_1_25.AC14 each who has that level brings a new one, who comes before those known; whoever was met stays known', () => {
    expect(new Set(on(at({ oak: 4, fisherman: 4 }), met('oak', 'fisherman')).order)).toEqual(new Set(['oak', 'fisherman']));
    expect(on(at({ oak: 5, fisherman: 4 }), met('oak', 'fisherman')).order).toHaveLength(3);
    expect(on(at({ oak: 5, fisherman: 4 }), met('oak', 'fisherman')).order[0]).toBe('scholar');
    expect(new Set(on({}, met(...all)).order)).toEqual(new Set(all));
    expect(companyOn(DAY, {}, [], empty).order).toEqual([]);
  });

  it('ft_1_25.AC14 the ones of a low level come more often, and those of a high one still come', () => {
    const played = at({ fisherman: 7, oak: 7, scholar: 2, birdwatcher: 2, fiddler: 2 }), world = met(...all);
    expect(share('scholar', played, world)).toBeGreaterThan(0.85);
    expect(share('oak', played, world)).toBeGreaterThan(0.01);
    expect(share('oak', played, world)).toBeLessThan(0.15);
    // of one level, all alike
    for (const id of all) expect(Math.abs(share(id, {}, world) - 2 / 5)).toBeLessThan(0.12);
  });

  it('ft_1_25.AC14 the same ones stay for three days, those seen in them too whatever level they gain', () => {
    const start = Array.from({ length: 3 }, (_, i) => shiftDay(DAY, 3 + i)).find((day) => (Date.parse(day) / 86_400_000) % COMPANY_RULES.stayDays === 0)!;
    const orders = [0, 1, 2].map((i) => on({}, met(...all), shiftDay(start, i)).order);
    expect(orders[1]).toEqual(orders[0]);
    expect(orders[2]).toEqual(orders[0]);
    const [a, b] = orders[0]!, world = met(...all), seen = { ...world, met: { ...world.met, [a!]: { ...world.met[a!]!, lastDay: start }, [b!]: { ...world.met[b!]!, lastDay: start } } };
    expect(new Set(on(at({ [a!]: 4, [b!]: 4 }), seen, shiftDay(start, 1)).order.slice(0, 2))).toEqual(new Set([a, b]));
    expect(new Set(Array.from({ length: 12 }, (_, i) => on({}, met(...all), shiftDay(start, 3 * i)).order[0])).size).toBeGreaterThan(2);
  });

  /** The most days in a row `id` is not among those out over a year in which the student speaks with whoever is, but for `passedBy`; `never` finds no place. */
  const longestAway = (id: CharacterId, played: PlayedWith, start: WorldState, passedBy?: CharacterId, never?: CharacterId): number => {
    let world = start, away = 0, longest = 0;
    for (let i = 0; i < 365; i++) {
      const day = shiftDay(DAY, i), { order, most } = on(played, world, day), out = order.filter((who) => who !== never).slice(0, most);
      world = { ...world, met: { ...world.met, ...Object.fromEntries(out.filter((who) => who !== passedBy).map((who) => [who, { ...world.met[who]!, lastDay: day }])) } };
      away = out.includes(id) ? 0 : away + 1;
      longest = Math.max(longest, away);
    }
    return longest;
  };

  it('ft_1_25.AC14 one of a level far above the others is still out within some weeks', () => {
    for (const id of ['fisherman', 'oak']) {
      const played = at({ fisherman: 30, oak: 30 });
      expect(longestAway(id, played, met(...all))).toBeLessThan(30);
      // one the student never speaks with, or never finds, does not keep the turn
      expect(longestAway(id, played, met(...all), 'scholar')).toBeLessThan(60);
      expect(longestAway(id, played, met(...all), undefined, 'scholar')).toBeLessThan(60);
    }
  });

  it('ft_1_25.AC15 those with something left open leave a place for the others, however long they wait', () => {
    const known = met(...all), open: WorldState = { ...known, carried: [{ piece: 'a', from: 'oak', to: 'fiddler', askedOn: DAY }], band: { musicians: {}, evenings: { fisherman: { on: DAY } } } };
    for (const id of ['oak', 'scholar', 'birdwatcher']) expect(longestAway(id, {}, open)).toBeLessThan(45);
    const { fiddler, fisherman } = known.met;
    expect(on({}, { ...open, met: { fiddler: fiddler!, fisherman: fisherman! } }).order).toHaveLength(2);
    expect(on(at({ fiddler: 5 }), { ...open, met: { fiddler: fiddler!, fisherman: fisherman! } }).order[1]).toBe('oak');
  });

  it('ft_1_25.AC15 one the student left something open with comes first', () => {
    const known = met(...all), first = (world: WorldState) => on(at({ fiddler: 9 }), world).order[0];
    expect(first(known)).not.toBe('fiddler');
    expect(first({ ...known, helped: { fiddler: { rounds: 1, on: shiftDay(DAY, -1) } } })).toBe('fiddler');
    expect(first({ ...known, helped: { fiddler: { rounds: 1, on: shiftDay(DAY, -9) } } })).not.toBe('fiddler');
    expect(first({ ...known, carried: [{ piece: 'a', from: 'oak', to: 'fiddler', askedOn: DAY }] })).toBe('fiddler');
    const evening = (on: string, playedOn?: string): WorldState => ({ ...known, band: { musicians: {}, evenings: { fiddler: { on, ...(playedOn ? { playedOn } : {}) } } } });
    expect([DAY, shiftDay(DAY, 1)].map((day) => first(evening(day)) === 'fiddler')).toEqual([true, false]);
    expect(first(evening(DAY, DAY))).not.toBe('fiddler');
  });
});
