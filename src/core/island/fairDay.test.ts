import { describe, expect, it } from 'vitest';
import type { Curriculum } from '../curriculum/curriculum';
import { setCast } from './cast';
import { FAIR_RULES, fairGoers } from './fairDay';
import { DEFAULT_PRESENCE_RULES } from './presenceRules';
import type { WorldState } from './worldState';

const plain: Curriculum = { base: 85, pieces: [], calendar: [] };
const SATURDAY = '1998-11-21', SUNDAY = '1998-11-22';
const won = (joined: Record<string, string>): Pick<WorldState, 'band'> => ({ band: { musicians: Object.fromEntries(Object.entries(joined).map(([id, joinedOn]) => [id, { joinedOn }])) } });
const band = won({ fisherman: '1998-11-10', accordionist: '1998-11-12' });
const goers = (over: Partial<Parameters<typeof fairGoers>[0]> = {}) => fairGoers({ world: band, curriculum: plain, day: SATURDAY, ...over }, DEFAULT_PRESENCE_RULES);

describe('the day the whole band plays on the plaza (ft_1_82 rule 19)', () => {
  it('ft_1_82.AC23 is once a week, for two musicians won or more, where the plaza is open', () => {
    expect(goers()).toEqual(['fisherman', 'accordionist']);
    expect(goers({ day: SUNDAY })).toEqual([]);
    expect(goers({ world: won({ fisherman: '1998-11-10' }) })).toEqual([]);
    expect(goers({ world: {} })).toEqual([]);
    expect(goers({ openScenes: [{ id: 'knoll' }] })).toEqual([]);
    expect(goers({ openScenes: [{ id: 'knoll' }, { id: FAIR_RULES.scene }] })).toHaveLength(2);
  });

  it('ft_1_82.AC23 one who never leaves another scene does not come', () => {
    const rooted = [{ id: 'accordionist', scenes: ['knoll'] }, { id: 'fisherman' }];
    expect(goers({ characters: rooted })).toEqual([]);
    expect(goers({ world: won({ fisherman: '1998-11-10', accordionist: '1998-11-12', scholar: '1998-11-13' }), characters: rooted })).toEqual(['fisherman', 'scholar']);
  });

  it('ft_1_82.AC23 one still being won, or won only today, is not among them', () => {
    const world: Pick<WorldState, 'band'> = { band: { musicians: { ...band.band!.musicians, scholar: { rounds: 2 }, other: { joinedOn: SATURDAY } } } };
    expect(goers({ world })).toEqual(['fisherman', 'accordionist']);
  });

  it('ft_1_82.AC23 the teacher keeps one away as on any other day', () => {
    const three = won({ fisherman: '1998-11-10', accordionist: '1998-11-12', scholar: '1998-11-13' });
    // his hours over before the others' begin, he is somewhere else that day
    const hours = (id: string, from: number, to: number, under = plain) => setCast(under, id, { hours: { 6: [[from, to]] } });
    const late = hours('accordionist', 12, 18, hours('scholar', 10, 14));
    expect(goers({ world: three, curriculum: hours('fisherman', 6, 9, late) })).toEqual(['accordionist', 'scholar']);
    expect(goers({ world: three, curriculum: hours('fisherman', 6, 11, late) })).toHaveLength(3);
    expect(goers({ curriculum: hours('fisherman', 6, 9, late) })).toEqual([]);
    for (const away of [{ on: false }, { weekdays: [1, 2] }, { chance: 0 }]) {
      expect(goers({ world: three, curriculum: setCast(plain, 'fisherman', away) })).toEqual(['accordionist', 'scholar']);
    }
  });
});
