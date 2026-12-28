import { describe, expect, it } from 'vitest';
import type { CharacterId, SceneId } from '../contracts';
import type { StandingPlace } from '../scene/scene';
import type { Moment } from './habits';
import { jamPlaces, jamsOn, placesOfJam, type JamInput } from './jams';

const DAY = '1998-11-20', CALM: Moment = { move: 0, phase: 'dusk', wind: 0, weather: 'clear' };
const ALL = ['traveller', 'puuvaim', 'accordionist', 'fisherman', 'scholar', 'birdwatcher', 'fiddler', 'technician', 'border-guard'];
const levels = (level: number, ids: readonly CharacterId[] = ALL) => new Map(ids.map((id) => [id, level]));
const jams = (over: Partial<JamInput> = {}) => jamsOn({
  day: DAY, moment: CALM, level: 20, friends: levels(12), from: 5, rhythm: ['traveller', 'puuvaim', 'accordionist'],
  scenes: ['knoll', 'crossroads', 'docks', 'plaza'], others: [], mayPlay: (id: CharacterId, scene: SceneId) => id !== 'puuvaim' || scene === 'knoll', ...over,
});
/** Many walks out: days and moves. */
const walks = Array.from({ length: 60 }, (_, i) => ({ day: `1998-1${i % 3}-${String(1 + (i % 28)).padStart(2, '0')}`, moment: { ...CALM, move: i % 5 } }));

describe('where friends meet to play (ft_1_82 rule 27)', () => {
  it('ft_1_82.AC39 there is none for a beginner, or with one friend, or with nobody who keeps the rhythm', () => {
    expect(jams({ friends: new Map() })).toEqual([]);
    expect(jams({ friends: levels(12, ['traveller']) })).toEqual([]);
    expect(jams({ friends: levels(12, ['fiddler', 'scholar']) })).toEqual([]);
  });

  it('ft_1_82.AC39 two friends of the first level that lets them stand together meet, at any hour and in any weather', () => {
    for (const phase of ['dawn', 'day', 'dusk', 'night'] as const) for (const weather of ['clear', 'rain'] as const) for (const wind of [0, 3] as const) {
      const [jam, ...more] = jams({ friends: levels(5, ['traveller', 'fiddler']), level: 1, moment: { move: 0, phase, wind, weather } });
      expect(jam?.who).toEqual(['traveller', 'fiddler']);
      expect(more).toEqual([]);
    }
  });

  it('ft_1_82.AC39 the higher the player the more places at once, the higher the friends the more play at each', () => {
    expect([1, 7, 8, 12, 16, 20].map(jamPlaces)).toEqual([1, 1, 2, 3, 4, 4]);
    for (const walk of walks) {
      for (const level of [1, 8, 20]) expect(jams({ ...walk, level }).length).toBeLessThanOrEqual(jamPlaces(level));
      expect(Math.max(...jams({ ...walk, friends: levels(5) }).map(({ who }) => who.length))).toBe(2);
    }
    expect(Math.max(...walks.flatMap((walk) => jams(walk).map(({ who }) => who.length)))).toBe(5);
    expect(Math.max(...walks.map((walk) => jams(walk).length))).toBe(3);
  });

  it('ft_1_82.AC39 everybody is at one place at most, where it may be, and each place has one who keeps the rhythm first', () => {
    for (const walk of walks) {
      const all = jams(walk), who = all.flatMap((jam) => jam.who);
      expect(new Set(who).size).toBe(who.length);
      expect(new Set(all.map(({ scene }) => scene)).size).toBe(all.length);
      for (const jam of all) {
        expect(['traveller', 'puuvaim', 'accordionist']).toContain(jam.who[0]);
        expect(jam.who.includes('puuvaim') && jam.scene !== 'knoll').toBe(false);
      }
    }
  });

  it('ft_1_82.AC39 nobody is bound to a place, and what is played comes from who is there', () => {
    const heard = new Map<string, Set<string>>(), fisher = new Set<string>();
    for (const walk of walks) for (const { scene, style, who } of jams(walk)) {
      heard.set(scene, (heard.get(scene) ?? new Set()).add(style));
      if (who.includes('fisherman')) fisher.add(scene);
    }
    expect(fisher.size).toBe(4);
    for (const styles of heard.values()) expect(styles.size).toBeGreaterThan(2);
    const blues = walks.filter((walk) => jams({ ...walk, moment: { ...walk.moment, phase: 'night' }, friends: levels(8, ['traveller', 'fisherman', 'technician']) })[0]?.style === 'blues');
    expect(blues.length).toBeGreaterThan(walks.length / 2);
  });

  it('ft_1_82.AC39 is the same for the same walk out, and leaves a place to one who stands by themselves', () => {
    expect(jams()).toEqual(jams());
    const all = ['knoll', 'crossroads', 'docks', 'plaza'];
    for (const walk of walks) {
      // one who never leaves the knoll, and one who goes anywhere
      const taken = jams({ ...walk, others: [['knoll'], all] }).map(({ scene }) => scene);
      expect(taken).not.toContain('knoll');
      expect(taken.length).toBeLessThanOrEqual(2);
      // where there is no place to leave they still meet
      expect(jams({ ...walk, scenes: ['knoll'], others: [['knoll']] })).toHaveLength(1);
    }
  });

  it('ft_1_82.AC39 each has a place of its own near enough to hear, its usual one where it is free', () => {
    const place = (id: string, more: Partial<StandingPlace> = {}): StandingPlace => ({ id, x: 1, y: 1, facing: 'left', ...more });
    const docks = { id: 'docks', places: [place('far', { scale: 0.4 }), place('shingle'), place('pier'), place('jetty'), place('hut', { seat: 'ledge' })] };
    const places = placesOfJam({ who: ['traveller', 'fisherman', 'border-guard'] }, docks, (id) => (id === 'border-guard' ? 'jetty' : undefined));
    expect([...places].map(([id, { id: at }]) => [id, at]).sort()).toEqual([['border-guard', 'jetty'], ['fisherman', 'pier'], ['traveller', 'shingle']]);
  });
});
