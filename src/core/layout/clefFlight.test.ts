import { describe, expect, it } from 'vitest';
import { clefDrop, goOnPlace, prizeStage, SIGN_ARRIVAL } from './clefFlight';
import { PRIZE } from './learnPrizes';
import { PULSE_PRIZE } from './pulsePrizes';

describe('the learned clef on its way to the book', () => {
  // the four prizes' boxes on the column, as wide and tall as they are drawn, in staff spaces
  const PRIZES = { clef: [1.82, 4.9], signature: [4.1, 4.1], mark: [4, 2.9], barline: [2.2, 4.8] } as const;
  // the sheet at 1920x1080, at 1280x720, with a pane open under it, and alone on the screen
  const SHEETS = [{ x: 0, y: 127, w: 1920, h: 838 }, { x: 0, y: 85, w: 1280, h: 560 }, { x: 0, y: 127, w: 1920, h: 520 }, { x: 0, y: 0, w: 1920, h: 1080 }];

  it('ft_1_32.AC22 every stage\'s prize grows into the middle of the sheet, never over the bar above it nor over the sign to go on, from a small staff and a large one', () => {
    for (const sheet of SHEETS) for (const [w, h] of Object.values(PRIZES)) for (const S of [14, 24, 38]) {
      const from = { x: sheet.w - 5 * S, y: sheet.y + 1.2 * S, w: w * S, h: h * S };
      const { scale, box } = prizeStage(from, sheet);
      const cue = goOnPlace(sheet, box);
      expect(scale).toBeGreaterThan(1);
      expect(box.x + box.w / 2).toBeCloseTo(sheet.x + sheet.w / 2);
      expect(box.y).toBeGreaterThan(sheet.y);
      expect(box.y + box.h).toBeLessThan(cue.y - cue.h / 2);
      expect(cue.y + cue.h / 2).toBeLessThan(sheet.y + sheet.h);
    }
  });

  it('ft_1_32.AC22 the prize stands aside where the middle would hide a bar marked wrong, wholly on the sheet, its sign under it', () => {
    const sheet = SHEETS[0]!;
    const from = { x: 1700, y: 180, w: 70, h: 186 };
    const centre = (marked: { x: number; y: number; w: number; h: number }[]) => {
      const { box } = prizeStage(from, sheet, marked);
      expect(box.x).toBeGreaterThan(sheet.x);
      expect(box.x + box.w).toBeLessThan(sheet.w);
      expect(goOnPlace(sheet, box).x).toBeCloseTo(box.x + box.w / 2);
      return (box.x + box.w / 2) / sheet.w;
    };
    expect(centre([])).toBeCloseTo(0.5);
    expect(centre([{ x: 900, y: 200, w: 700, h: 300 }])).toBeCloseTo(0.25);
    expect(centre([{ x: 100, y: 200, w: 950, h: 300 }])).toBeCloseTo(0.75);
    // a marked bar out of sight moves nothing, and with every bar marked it stays in the middle
    expect(centre([{ x: 900, y: 2000, w: 700, h: 300 }])).toBeCloseTo(0.5);
    expect(centre([{ x: 0, y: 200, w: 1920, h: 300 }])).toBeCloseTo(0.5);
  });

  it('ft_1_32.AC22 the grown prize is as large from a small staff as from a large one, and never shrinks', () => {
    const sheet = SHEETS[0]!;
    const grown = (S: number) => prizeStage({ x: 0, y: 200, w: 1.82 * S, h: 4.9 * S }, sheet).box.h;
    expect(grown(14)).toBeCloseTo(grown(38));
    expect(prizeStage({ x: 0, y: 0, w: 50, h: 100 }, { x: 0, y: 0, w: 300, h: 100 }).scale).toBe(1);
  });

  it('ft_1_32.AC22 starts in the book where the practice screen left it, and lands on the sign at the height of the sign', () => {
    const { start, end } = clefDrop({ x: 400, y: 48, w: 56, h: 96 }, { x: 1200, y: 200, w: 28, h: 48 });
    expect(start).toEqual({ x: 428, y: 96, scale: 1 });
    expect(end).toEqual({ x: 1214, y: 224, scale: 0.5 });
  });
});

describe('the signs of two layers side by side', () => {
  it('ft_1_64.AC16 the sign of the step that gave way stands clear of the arriving clef', () => {
    const reach = ((PULSE_PRIZE.meter + PRIZE.clefBox.w * PRIZE.clefScale) / 2) * SIGN_ARRIVAL.grow;
    expect(SIGN_ARRIVAL.besideSpaces).toBeGreaterThan(reach);
  });
});
