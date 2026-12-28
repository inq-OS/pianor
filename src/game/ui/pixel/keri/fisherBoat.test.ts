import { describe, expect, it } from 'vitest';
import { FISHER_WATERLINE, fisherBoatArt } from './fisherBoat';

describe("the fisherman's boat on the map (ft_1_18.AC2)", () => {
  it('ft_1_18.AC2 has moving foam round it afloat and lies still, with no foam, on the shore', () => {
    const [one, two] = fisherBoatArt('day', false), shore = fisherBoatArt('day', true);
    expect(one!.rgba).not.toEqual(two!.rgba);
    expect(shore).toHaveLength(1);
    const hull = (rgba: ArrayLike<number>): number[] => Array.from(rgba).slice(0, one!.width * (FISHER_WATERLINE + 1) * 4);
    expect(hull(one!.rgba)).toEqual(hull(shore[0]!.rgba));
  });
});
