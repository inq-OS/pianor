// Covers ft_1_97.AC3 (where the note beside a shown thing stands).
import { describe, expect, it } from 'vitest';
import { HELP_LAYOUT, helpNote, helpPanel, shadesRound } from './helpCard';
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

  it('ft_1_97.AC3 a note too big for any side covers as little of its thing as it can', () => {
    const spot = { x: 100, y: 60, w: 60, h: 40 };
    const { box, arrow, light } = helpNote(SCREEN, spot, { w: 200, h: 90 });
    expect(arrow).toBeNull();
    expect(whole(box)).toBe(true);
    const seen = light.h - (Math.min(rectBottom(box), rectBottom(light)) - Math.max(box.y, light.y));
    expect(seen).toBeGreaterThan(light.h / 2);
  });

  it('ft_1_97.AC3 with room on several sides the note stands where it hides the fewest other things', () => {
    const spot = { x: 150, y: 80, w: 20, h: 16 }, under = { x: 100, y: 100, w: 120, h: 60 };
    expect(helpNote(SCREEN, spot, BOX).arrow?.points).toBe('up');
    expect(helpNote(SCREEN, spot, BOX, [under]).arrow?.points).toBe('down');
  });
});

describe('the whole screen with everything lit that can be asked about', () => {
  const lights: Rect[] = [{ x: 10, y: 10, w: 40, h: 20 }, { x: 30, y: 20, w: 60, h: 30 }, { x: 200, y: 20, w: 30, h: 100 }, { x: 300, y: 170, w: 20, h: 10 }];
  const covers = (list: readonly Rect[], x: number, y: number) => list.filter((r) => x >= r.x && x < rectRight(r) && y >= r.y && y < rectBottom(r)).length;

  it('ft_1_97.AC3 the dark parts cover every cell once but the lit ones', () => {
    const shades = shadesRound(SCREEN, lights);
    for (let x = 0; x < SCREEN.w; x += 3) for (let y = 0; y < SCREEN.h; y += 3) expect(covers(shades, x + 0.5, y + 0.5), `${x},${y}`).toBe(covers(lights, x + 0.5, y + 0.5) > 0 ? 0 : 1);
  });

  it('ft_1_97.AC3 nothing lit is one dark screen', () => {
    expect(shadesRound(SCREEN, [])).toEqual([{ x: 0, y: 0, ...SCREEN }]);
  });

  it('ft_1_97.AC3 the title stands inside the screen, clear of the things while there is room for it', () => {
    const at = helpPanel(SCREEN, lights, { w: 150, h: 50 }).box;
    expect(whole(at)).toBe(true);
    for (const light of lights) expect(overlap(at, light)).toBe(false);
  });

  it('ft_1_97.AC3 on a full screen it hides as little as it can', () => {
    const full = [{ x: 0, y: 0, w: 320, h: 60 }, { x: 0, y: 100, w: 160, h: 80 }];
    const at = helpPanel(SCREEN, full, { w: 120, h: 60 }).box;
    expect(at.x).toBeGreaterThanOrEqual(160);
    expect(at.y).toBeGreaterThanOrEqual(60);
  });
});
