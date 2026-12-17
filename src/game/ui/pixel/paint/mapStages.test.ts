// Covers ft_1_62.AC7.
import { describe, expect, it } from 'vitest';
import { hillTop, inkStages, STAGE_INK, type StagePlace } from './mapStages';

const INKS = { sepia: 1, light: 2, red: 3 } as const;

/** Ink `stages` on a blank sheet and return what was inked where. */
function inked(stages: readonly StagePlace[]): Map<string, number> {
  const out = new Map<string, number>();
  inkStages({ ink: (x, y, place) => out.set(`${Math.round(x)},${Math.round(y)}`, place), darken: () => {} }, INKS, stages);
  return out;
}
const within = (marks: Map<string, number>, x0: number, x1: number, y0: number, y1: number) =>
  [...marks.keys()].filter((k) => { const [x, y] = k.split(',').map(Number); return x! >= x0 && x! <= x1 && y! >= y0 && y! <= y1; }).length;

describe('the stages inked on the room\'s one map (ft_1_62, look A)', () => {
  it('draws each stage as a hill with a landmark on it, joined by a dashed trail', () => {
    const marks = inked([{ x: 60, y: 60, totem: false }, { x: 200, y: 60, totem: false }]);
    const top = 60 + STAGE_INK.foot - STAGE_INK.rise;
    // a landmark stands over each hill top
    expect(within(marks, 40, 80, top - 60, top - 2)).toBeGreaterThan(30);
    expect(within(marks, 180, 220, top - 60, top - 2)).toBeGreaterThan(30);
    // the trail runs between them in dashes: inked, with gaps
    const between = [...Array(60).keys()].map((i) => [...marks.keys()].some((k) => k.startsWith(`${100 + i},`)));
    expect(between.filter(Boolean).length).toBeGreaterThan(20);
    expect(between.some((b) => !b)).toBe(true);
  });

  it('leaves the landmark off the stage where the player\'s totem stands, and keeps its hill', () => {
    const marks = inked([{ x: 60, y: 60, totem: true }]);
    const foot = 60 + STAGE_INK.foot, top = foot - STAGE_INK.rise;
    expect(within(marks, 50, 70, top - 60, top - 3)).toBe(0);
    expect(within(marks, 60 - STAGE_INK.hill, 60 + STAGE_INK.hill, top - 1, foot + 1)).toBeGreaterThan(40);
  });

  it('sketches a stage still ahead: a dotted hill with a bare stake, no landmark, and a dotted trail to it', () => {
    const built = inked([{ x: 60, y: 60, totem: false }, { x: 200, y: 60, totem: false }]);
    const sketched = inked([{ x: 60, y: 60, totem: false }, { x: 200, y: 60, totem: false, ahead: true }]);
    const top = 60 + STAGE_INK.foot - STAGE_INK.rise;
    expect(within(sketched, 180, 220, top - 60, top + STAGE_INK.rise)).toBeLessThan(within(built, 180, 220, top - 60, top + STAGE_INK.rise) / 2);
    expect(within(sketched, 195, 205, top - 30, top - 2)).toBeGreaterThan(0);
    expect(within(sketched, 100, 160, 0, 120)).toBeLessThan(within(built, 100, 160, 0, 120));
  });

  it('stands the totem on the hill top, by the middle of the stage\'s mark', () => {
    const at = hillTop({ x: 10, y: 20, w: 24, h: 24 });
    expect(at.x).toBe(22);
    expect(Math.abs(at.y - 32)).toBeLessThan(3);
  });
});
