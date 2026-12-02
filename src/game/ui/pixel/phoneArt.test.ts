// Covers ft_1_34.AC3.
import { describe, expect, it } from 'vitest';
import { ART_DETAIL } from '../../../core/layout/frame';
import { roomPlan, ROOM, TEA_TABLE } from '../../../core/layout/room';
import { phoneRinging } from './phoneArt';

describe('the telephone\'s picture (ft_1_34)', () => {
  it('ft_1_34.AC3 stands on the round table, and its two ringing looks are alike in size and differ', () => {
    expect(ROOM.phone.y0).toBe(TEA_TABLE.top);
    expect(Math.hypot(ROOM.phone.x - TEA_TABLE.x, ROOM.phone.z - TEA_TABLE.z)).toBeLessThan(0.2);
    const place = roomPlan().phone;
    const [near, far] = phoneRinging();
    expect([far.width, far.height]).toEqual([near.width, near.height]);
    expect(near.width).toBeLessThanOrEqual(place.w * ART_DETAIL + 8);
    expect(near.pixels).not.toEqual(far.pixels);
  });
});
