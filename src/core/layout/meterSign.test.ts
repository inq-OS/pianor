// Covers ft_1_64.AC5.
import { describe, expect, it } from 'vitest';
import { meterOutline, meterSign, type MeterSign } from './meterSign';

/** Whether (x, y) lies inside `outline` (even-odd). */
const inside = (outline: { x: number; y: number }[], x: number, y: number) => outline.reduce((is, a, i) => {
  const b = outline[(i + 1) % outline.length]!;
  return (a.y > y) !== (b.y > y) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x ? !is : is;
}, false);

const METERS = [[2, 4], [2, 2], [3, 4], [4, 4], [5, 4], [3, 8], [5, 8], [6, 8], [7, 8], [9, 8], [12, 8], [3, 2]] as const;

describe('the sign of a time signature', () => {
  it('ft_1_64.AC5 is the C, a full circle for a bar of three and cut through for two halves', () => {
    const looks = Object.fromEntries(METERS.map(([num, den]) => [`${num}/${den}`, `${meterSign(num, den).shape}${meterSign(num, den).cut ? ' cut' : ''}`]));
    expect(looks).toMatchObject({ '4/4': 'half', '2/4': 'half', '2/2': 'half cut', '6/8': 'half', '3/4': 'circle', '3/8': 'circle', '9/8': 'circle', '3/2': 'circle cut' });
  });

  it('ft_1_64.AC5 has a gem for each beat the click counts, the ones that start a group larger', () => {
    const strong = (sign: MeterSign) => sign.gems.flatMap((gem, i) => (gem.strong ? [i] : []));
    expect(METERS.map(([num, den]) => meterSign(num, den).gems.length)).toEqual([2, 2, 3, 4, 5, 3, 5, 2, 7, 3, 4, 3]);
    expect(strong(meterSign(4, 4))).toEqual([0]);
    expect(strong(meterSign(5, 4))).toEqual([0, 3]);
    expect(strong(meterSign(7, 8))).toEqual([0, 2, 4]);
    const { gems } = meterSign(4, 4);
    expect(gems[0]!.r).toBeGreaterThan(gems[1]!.r);
  });

  it('ft_1_64.AC5 keeps every gem on the body and off the next one, in every time', () => {
    for (const [num, den] of METERS) {
      const { shape, gems } = meterSign(num, den);
      const body = meterOutline(shape);
      gems.forEach((gem, i) => {
        for (let a = 0; a < 360; a += 30) {
          const x = gem.x + gem.r * Math.cos((a * Math.PI) / 180), y = gem.y + gem.r * Math.sin((a * Math.PI) / 180);
          expect(body.some((outline) => inside(outline, x, y)), `${num}/${den} gem ${i}`).toBe(true);
        }
        for (const other of gems.slice(i + 1)) expect(Math.hypot(gem.x - other.x, gem.y - other.y), `${num}/${den} gem ${i}`).toBeGreaterThan(gem.r + other.r + 0.03);
      });
    }
  });
});
