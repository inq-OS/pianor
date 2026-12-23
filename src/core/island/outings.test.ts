import { describe, expect, it } from 'vitest';
import { PLAIN_OUTING, type Outing } from './habits';
import { Outings } from './outings';

const at = (minutes: number): Outing => ({ ...PLAIN_OUTING, minutes });

describe('the outing under way (ft_1_25.AC8)', () => {
  it('ft_1_25.AC8 is settled by the first read and holds until the student is back in the room, for the player and the day', () => {
    const outings = new Outings();
    expect(outings.read()('a', '1998-06-10', () => at(1))).toEqual(at(1));
    expect(outings.read()('a', '1998-06-10', () => at(2))).toEqual(at(1));
    expect(outings.read()('b', '1998-06-10', () => at(3))).toEqual(at(3));
    outings.start();
    expect(outings.read()('b', '1998-06-10', () => at(4))).toEqual(at(4));
    expect(outings.read()('b', '1998-06-11', () => at(5))).toEqual(at(5));
  });

  it('ft_1_25.AC8 a read that began before the student came into the room does not settle the new outing', () => {
    const outings = new Outings(), late = outings.read();
    outings.start();
    expect(late('a', '1998-06-10', () => at(1))).toEqual(at(1));
    expect(outings.read()('a', '1998-06-10', () => at(2))).toEqual(at(2));
    expect(late('a', '1998-06-10', () => at(1))).toEqual(at(2));
  });
});
