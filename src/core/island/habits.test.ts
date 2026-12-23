import { describe, expect, it } from 'vitest';
import wanderersJson from '../../../content/world/wanderers.json';
import keri from '../../../content/world/keri.json';
import { characterDefSchema } from '../character/character';
import { SKY_PHASES } from '../sky/skyPhase';
import { wholePlaces } from '../world/openScenes';
import { loadWorld } from '../world/world';
import { habitHolds, onOuting, PLAIN_OUTING, tunesAwaited, type Deeds, type Habit, type Moment, type Outing } from './habits';
import { mayStandIn, sceneAt, type Haunt } from './haunts';
import { daysBetween, presence, DEFAULT_PRESENCE_RULES } from './presenceRules';
import { parseWandererRules, sendWanderer, wanderersToday } from './wanderer';
import type { WorldState } from './worldState';

const characters = Object.values(import.meta.glob<unknown>('../../../content/characters/*.json', { eager: true, import: 'default' })).map((raw) => characterDefSchema.parse(raw));
const wanderers = parseWandererRules(wanderersJson);
const all = wholePlaces(loadWorld(keri).scenes ?? []);
const open = all.filter((s) => s.closed !== true);
const fisherman = characters.find((c) => c.id === 'fisherman')!;
const outing = (moment: Partial<Moment>, rest: Partial<Outing> = {}): Outing => ({ ...PLAIN_OUTING, ...rest, moment: { ...PLAIN_OUTING.moment, ...moment } });
const helped = { met: {}, helped: { fisherman: { rounds: 0, wellOn: '1998-11-01' } } };

/** The share of 1000 days `who` is drawn to each open scene. */
function shares(who: Parameters<typeof onOuting>[0], at: Outing, scenes: readonly Haunt[] = open): Record<string, number> {
  const count: Record<string, number> = {};
  for (let n = 0; n < 1000; n++) {
    const scene = sceneAt('test', onOuting(who, at), n, at.moment, scenes)!;
    count[scene] = (count[scene] ?? 0) + 1 / 1000;
  }
  return count;
}

describe('a habit (ft_1_25.AC8, AC9)', () => {
  const deeds: Deeds = { minutes: 20, learned: 2, taught: false, well: false };
  const holds = (habit: Omit<Habit, 'likes'>, moment: Partial<Moment> = {}, done: Partial<Deeds> = {}) => habitHolds({ ...habit, likes: {} }, { ...PLAIN_OUTING.moment, ...moment }, { ...deeds, ...done });

  it('ft_1_25.AC8 holds in its hours and winds only', () => {
    expect(holds({ when: { phases: ['dusk', 'night'] } })).toBe(false);
    expect(holds({ when: { phases: ['dusk', 'night'] } }, { phase: 'night' })).toBe(true);
    expect(holds({ when: { phases: ['night'], winds: [3] } }, { phase: 'night' })).toBe(false);
    expect(holds({ when: { winds: [3] } }, { wind: 3 })).toBe(true);
  });

  it('ft_1_25.AC9 opens once the student has played all it asks, and stays open', () => {
    for (const [after, short, enough] of [
      [{ minutes: 30 }, { minutes: 29 }, { minutes: 30 }], [{ learned: 3 }, { learned: 2 }, { learned: 7 }], [{ taught: true }, {}, { taught: true }],
      [{ well: true, learned: 3 }, { well: true }, { well: true, learned: 3 }],
    ] as [NonNullable<Habit['after']>, Partial<Deeds>, Partial<Deeds>][]) {
      expect(holds({ after }, {}, short), JSON.stringify(after)).toBe(false);
      expect(holds({ after }, {}, enough), JSON.stringify(after)).toBe(true);
    }
  });

  it('ft_1_25.AC8 changes only the kinds it names, the later habit the stronger; one drawn by nothing still comes somewhere', () => {
    const who = { id: 'x', likes: { water: 6, nature: 3 }, habits: [{ likes: { village: 4, water: 1 } }, { when: { winds: [3] as [3] }, likes: { water: 0 } }] };
    expect(onOuting(who, outing({})).likes).toEqual({ water: 1, nature: 3, village: 4 });
    expect(onOuting(who, outing({ wind: 3 })).likes).toEqual({ water: 0, nature: 3, village: 4 });
    expect(sceneAt('test', { id: 'x', likes: { water: 0 } }, 1, { move: 0 }, [{ id: 'sea', kinds: ['water'] }])).toBe('sea');
  });
});

describe('what a character waits for (ft_1_25.AC10)', () => {
  it('ft_1_25.AC10 is the pieces left to the nearest habit that asks for them, and nothing once it has opened', () => {
    const who = { habits: [{ after: { learned: 9 }, likes: {} }, { after: { learned: 5 }, likes: {} }, { after: { well: true as const }, likes: {} }, { after: { well: true as const, learned: 2 }, likes: {} }] };
    expect([0, 4, 5, 8, 9].map((learned) => tunesAwaited(who, learned))).toEqual([5, 1, 4, 1, null]);
    expect(tunesAwaited({}, 0)).toBeNull();
  });
});

describe('the characters\' habits (ft_1_25.AC8, AC9)', () => {
  it('ft_1_25.AC8 the fisherman sits by the fire at dusk, and in a storm is in the village and never by the water', () => {
    expect(shares(fisherman, outing({ phase: 'dusk' }))['knoll']!).toBeGreaterThan(0.5);
    for (const phase of SKY_PHASES) {
      const storm = shares(fisherman, outing({ phase, wind: 3 }), all);
      expect(storm['docks'], phase).toBeUndefined();
      expect(storm['plaza']!, phase).toBeGreaterThan(0.5);
    }
  });

  it('ft_1_25.AC9 the fisherman comes to the village more once he was made well or five pieces are learned, the traveler out into nature once three pieces are learned', () => {
    expect(shares(fisherman, outing({}, { world: helped }))['plaza']!).toBeGreaterThan(2 * shares(fisherman, outing({}))['plaza']!);
    expect(shares(fisherman, outing({}, { learned: 5 }))['plaza']!).toBeGreaterThan(3 * shares(fisherman, outing({}, { learned: 4 }))['plaza']!);
    const traveller = wanderers.wanderers.find((w) => w.id === 'traveller')!;
    expect(shares(traveller, outing({}, { learned: 3 }))['plaza']!).toBeLessThan(shares(traveller, outing({}, { learned: 2 }))['plaza']! - 0.1);
  });

  it('ft_1_25.AC8 a habit only pulls: at every hour, in every wind and with nothing played yet, each open scene it may go to can still be drawn, but for one it keeps away from', () => {
    for (const who of [...characters, ...wanderers.wanderers]) for (const phase of SKY_PHASES) for (const wind of [0, 1, 2, 3] as const) {
      const at = outing({ phase, wind }), { likes } = onOuting(who, at);
      const shut = open.filter((s) => mayStandIn(who, s.id) && Math.max(...(s.kinds ?? []).map((k) => likes[k] ?? 1)) > 0);
      expect(Object.keys(shares(who, at)).sort(), `${who.id} ${phase} ${wind}`).toEqual(shut.map((s) => s.id).sort());
    }
  });
});

describe('moving on in a day (ft_1_25.AC8)', () => {
  const world: WorldState = { flags: [], items: [], met: {}, teacherVisits: [] }, curriculum = { base: 85, pieces: [], calendar: [] };
  const days = daysBetween('1998-01-01', '1998-12-31');
  const where = (day: string, move: number) => {
    const at = outing({ move });
    const { characters: now } = presence({ day, practiceMinutes: 60, practiceMinutesToday: move * 10, characters, openScenes: open, outing: at, world, curriculum, statuses: [], cleanPlaysSinceLostTug: {} }, DEFAULT_PRESENCE_RULES);
    const scenes = Object.fromEntries(Object.entries(now).map(([id, c]) => [id, c.where.at === 'scene' ? c.where.scene : null]));
    return { ...scenes, ...wanderersToday(sendWanderer(curriculum, 'traveller', day), day, open, wanderers, undefined, at) } as Record<string, string | null>;
  };

  it('ft_1_25.AC8 a move takes the characters to other scenes on many days, the same for the same day and move, and the oak spirit stays', () => {
    let moved = 0;
    for (const day of days) {
      const first = where(day, 0), second = where(day, 1);
      expect(where(day, 1)).toEqual(second);
      expect(Object.keys(second).filter((id) => second[id] === null)).toEqual(Object.keys(first).filter((id) => first[id] === null));
      expect(second['puuvaim']).toBe(first['puuvaim']);
      if (Object.keys(first).some((id) => first[id] !== second[id])) moved++;
    }
    expect(moved / days.length).toBeGreaterThan(0.5);
  });
});
