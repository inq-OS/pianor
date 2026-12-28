import { describe, expect, it } from 'vitest';
import { ART_DETAIL } from './frame';
import { roomPlan } from './room';
import { windowButton } from './roomWindow';

describe('windowButton', () => {
  it('ft_1_66.AC14 lies inside the picture, is large enough for a finger and covers nothing else that is pressed', () => {
    const plan = roomPlan(), { x, y, w, h } = windowButton();
    expect(x).toBeGreaterThanOrEqual(0);
    expect(y).toBeGreaterThanOrEqual(0);
    expect(Math.min(w, h)).toBeGreaterThanOrEqual(24);
    const shield = { x: plan.shield.x / ART_DETAIL, y: plan.shield.y / ART_DETAIL, w: plan.shield.w / ART_DETAIL, h: plan.shield.h / ART_DETAIL };
    for (const other of [...Object.values(plan.objects), shield, plan.desk, plan.phone])
      expect(x < other.x + other.w && other.x < x + w && y < other.y + other.h && other.y < y + h).toBe(false);
  });
});
