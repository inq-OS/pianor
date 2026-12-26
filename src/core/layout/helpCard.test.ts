// Covers ft_1_97.AC3 (where the note beside a shown thing stands).
import { describe, expect, it } from 'vitest';
import { HELP_LAYOUT, helpNote } from './helpCard';
import { overlap, rectBottom, rectRight, type Rect } from './rect';

const SCREEN = { w: 320, h: 180 };
const BOX = { w: 150, h: 44 };
const whole = (r: Rect) => r.x >= 0 && r.y >= 0 && rectRight(r) <= SCREEN.w && rectBottom(r) <= SCREEN.h;

describe('the help beside a thing on the screen', () => {
  it('ft_1_97.AC3 a small thing anywhere is lit, and neither the note nor its arrow covers it', () => {
    for (let x = 0; x <= 300; x += 20) for (let y = 0; y <= 160; y += 16) {
      const plan = helpNote(SCREEN, { x, y, w: 20, h: 16 }, BOX);
      expect(whole(plan.box) && whole(plan.light), `${x},${y}`).toBe(true);
      expect(overlap(plan.box, plan.light), `${x},${y}`).toBe(false);
      expect(plan.arrow && whole(plan.arrow) && !overlap(plan.arrow, plan.light) && !overlap(plan.arrow, plan.box), `${x},${y}`).toBe(true);
    }
  });

  it('ft_1_97.AC3 a tall thing gets its note at its side', () => {
    const plan = helpNote(SCREEN, { x: 20, y: 10, w: 60, h: 160 }, BOX);
    expect(plan.arrow?.points).toBe('left');
    expect(plan.box.x).toBeGreaterThan(rectRight(plan.light));
  });

  it('ft_1_97.AC3 a thing that fills the screen has the note at the foot, over it, with no arrow', () => {
    const plan = helpNote(SCREEN, { x: 0, y: 0, w: 320, h: 180 }, BOX);
    expect(plan.arrow).toBeNull();
    expect(rectBottom(plan.box)).toBe(SCREEN.h - HELP_LAYOUT.margin);
    expect(whole(plan.box)).toBe(true);
  });
});
