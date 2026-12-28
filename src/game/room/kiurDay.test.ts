import { afterEach, describe, expect, it, vi } from 'vitest';
import { askedOn, askedToday, forgetKiurDays, remindedOn, roomVisit, toldOfOn } from './kiurDay';

afterEach(() => forgetKiurDays());

describe("what Kiur remembers of today (ft_1_27.AC3)", () => {
  it('ft_1_27.AC3 the first visit after the game opened is the opening; later ones count up, per player and day', () => {
    expect(roomVisit('a', '1998-11-20')).toEqual({ occasion: 'open', visit: 0, remindedToday: false, toldHere: {} });
    expect(roomVisit('a', '1998-11-20')).toEqual({ occasion: 'room', visit: 1, remindedToday: false, toldHere: {} });
    expect(roomVisit('b', '1998-11-20')).toEqual({ occasion: 'open', visit: 0, remindedToday: false, toldHere: {} });
    remindedOn('a', '1998-11-20');
    expect(roomVisit('a', '1998-11-20')).toEqual({ occasion: 'room', visit: 2, remindedToday: true, toldHere: {} });
    // a new day: nothing reminded yet, the visits count from 0
    expect(roomVisit('a', '1998-11-21')).toEqual({ occasion: 'room', visit: 0, remindedToday: false, toldHere: {} });
  });
});

describe('whom Kiur told of today (ft_1_25.AC8)', () => {
  it('ft_1_25.AC8 is kept with the last place for each character, for the day and the player', () => {
    toldOfOn('a', '1998-11-20', { id: 'fisherman', scene: 'knoll' });
    toldOfOn('a', '1998-11-20', { id: 'puuvaim', scene: 'knoll' });
    toldOfOn('a', '1998-11-20', { id: 'fisherman', scene: 'plaza' });
    expect(roomVisit('a', '1998-11-20').toldHere).toEqual({ fisherman: 'plaza', puuvaim: 'knoll' });
    expect(roomVisit('b', '1998-11-20').toldHere).toEqual({});
    expect(roomVisit('a', '1998-11-21').toldHere).toEqual({});
  });
});

describe('Kiur coming with due cards, per player, place and day (ft_1_46 rule 1)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('ft_1_46.AC1 ft_1_46.AC4 is remembered for the day, the place and the player', () => {
    expect(askedToday('p', 'scene', '1998-11-17')).toBe(false);
    askedOn('p', 'scene', '1998-11-17');
    expect(askedToday('p', 'scene', '1998-11-17')).toBe(true);
    expect(askedToday('p', 'room', '1998-11-17')).toBe(false);
    expect(askedToday('q', 'scene', '1998-11-17')).toBe(false);
    expect(askedToday('p', 'scene', '1998-11-18')).toBe(false);
  });

  it('ft_1_46.AC1 is still known when the game is started again the same day, and gone the next', () => {
    const kept = new Map<string, string>();
    vi.stubGlobal('window', { localStorage: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) } });
    askedOn('p', 'room', '1998-11-17');
    forgetKiurDays();
    expect(askedToday('p', 'room', '1998-11-17')).toBe(true);
    expect(askedToday('p', 'room', '1998-11-18')).toBe(false);
  });
});
