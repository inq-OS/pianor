import { afterEach, describe, expect, it } from 'vitest';
import { askedInSceneOn, askedInSceneToday, forgetKiurDays, remindedOn, roomVisit, toldOfOn } from './kiurDay';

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

describe('Kiur\'s visit in a scene, per player and day (ft_1_46 rule 1)', () => {
  it('ft_1_46.AC4 is remembered for the day and the player, and a reminder keeps it', () => {
    forgetKiurDays();
    expect(askedInSceneToday('p', '1998-11-17')).toBe(false);
    askedInSceneOn('p', '1998-11-17');
    remindedOn('p', '1998-11-17');
    expect(askedInSceneToday('p', '1998-11-17')).toBe(true);
    expect(askedInSceneToday('q', '1998-11-17')).toBe(false);
    expect(askedInSceneToday('p', '1998-11-18')).toBe(false);
  });
});
