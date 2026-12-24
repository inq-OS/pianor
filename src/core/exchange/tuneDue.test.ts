import { describe, expect, it } from 'vitest';
import { tuneDue, tuneDueOn, type TaughtTune } from './tuneDue';

const TARGET = 0.9;
const tune = (plays: TaughtTune['plays'] = [], piece = 'song'): TaughtTune => ({ piece, taughtOn: '1998-11-01', plays });
const daysAfter = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / 86_400_000;

describe('a character asks for its tune again (ft_1_22.AC17)', () => {
  it('ft_1_22.AC17 never on the day it was taught, and within a week when it is not played', () => {
    expect(tuneDue([tune()], '1998-11-01', TARGET)).toBeNull();
    expect(tuneDue([tune()], '1998-11-08', TARGET)).toBe('song');
  });

  it('ft_1_22.AC17 each clean play makes the wait longer, one with many slips makes it shorter', () => {
    const plays: { day: string; share: number }[] = [], waits = [daysAfter('1998-11-01', tuneDueOn(tune(), TARGET))];
    for (let i = 0; i < 3; i++) {
      const day = tuneDueOn(tune(plays), TARGET);
      plays.push({ day, share: 1 });
      waits.push(daysAfter(day, tuneDueOn(tune(plays), TARGET)));
    }
    expect(waits.every((w, i) => i === 0 || w > waits[i - 1]!)).toBe(true);
    const day = tuneDueOn(tune(plays), TARGET);
    const wait = (share: number) => daysAfter(day, tuneDueOn(tune([...plays, { day, share }]), TARGET));
    expect(wait(0.5)).toBeLessThan(waits.at(-1)!);
    expect(wait(0.5)).toBeLessThan(wait(0.95));
    expect(wait(0.95)).toBeLessThan(wait(1));
  });

  it('ft_1_22.AC17 played lately it is not asked for, however many slips the play had', () => {
    const plays = [{ day: '1998-11-05', share: 0.4 }];
    expect(tuneDue([tune(plays)], '1998-11-07', TARGET)).toBeNull();
    expect(tuneDue([tune(plays)], '1998-11-08', TARGET)).toBe('song');
    // played with slips each time it is asked for, it still leaves days between
    for (let i = 0; i < 5; i++) plays.push({ day: tuneDueOn(tune(plays), TARGET), share: 0.85 });
    expect(plays.slice(1).every(({ day }, i) => daysAfter(plays[i]!.day, day) >= 3)).toBe(true);
  });

  it('ft_1_22.AC17 a play on the day it was taught is still the learning, and a play before it is not of it', () => {
    expect(tuneDueOn(tune([{ day: '1998-10-20', share: 1 }, { day: '1998-11-01', share: 1 }]), TARGET)).toBe(tuneDueOn(tune(), TARGET));
  });

  it('ft_1_22.AC17 of several tunes the one that has waited longest is asked for', () => {
    const fresh = { ...tune([], 'fresh'), taughtOn: '1998-11-03' };
    expect(tuneDue([fresh, tune([], 'old')], '1998-12-01', TARGET)).toBe('old');
    expect(tuneDue([], '1998-12-01', TARGET)).toBeNull();
  });
});
