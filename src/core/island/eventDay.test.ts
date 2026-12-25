import { describe, expect, it } from 'vitest';
import { eventOn } from './eventDay';
import { DEFAULT_PRESENCE_RULES } from './presenceRules';
import type { WorldState } from './worldState';

const SATURDAY = '1998-11-21', SUNDAY = '1998-11-22';
const won = (...ids: string[]): WorldState['band'] => ({ musicians: Object.fromEntries(ids.map((id) => [id, { joinedOn: '1998-11-10' }])) });
const on = (day: string, band: WorldState['band']) => eventOn({ world: band ? { band } : {}, curriculum: { base: 85, pieces: [], calendar: [] }, day }, DEFAULT_PRESENCE_RULES);

describe('the days with an event on the island (ft_1_14.AC13)', () => {
  it('ft_1_14.AC13 a Saturday is one only when the band plays on the plaza', () => {
    expect(on(SATURDAY, won('fisherman', 'accordionist'))).toBe(true);
    expect(on(SUNDAY, won('fisherman', 'accordionist'))).toBe(false);
    expect(on(SATURDAY, won('fisherman'))).toBe(false);
    expect(on(SATURDAY, undefined)).toBe(false);
  });

  it('ft_1_14.AC13 so is the day agreed for an evening with the band, before and after it is played, and a later day it is played on', () => {
    const agreed = (evening: { on: string; playedOn?: string }) => ({ ...won('fisherman')!, evenings: { fisherman: evening } });
    expect(on('1998-11-24', agreed({ on: '1998-11-24' }))).toBe(true);
    expect(on('1998-11-24', agreed({ on: '1998-11-24', playedOn: '1998-11-24' }))).toBe(true);
    expect(on('1998-11-25', agreed({ on: '1998-11-24' }))).toBe(false);
    expect(on('1998-11-25', agreed({ on: '1998-11-24', playedOn: '1998-11-25' }))).toBe(true);
  });
});
