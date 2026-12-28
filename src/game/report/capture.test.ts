import { describe, expect, it } from 'vitest';
import type { PixelButton } from '../ui/pixel/PixelObjects';
import { namesDrawn, thingsDrawn } from './capture';

const at = (x: number, y: number) => ({ getWorldTransformMatrix: () => ({ transformPoint: (px: number, py: number) => ({ x: x + px, y: y + py }) }) });

describe('what a bug report takes from the screen', () => {
  it('ft_1_16.AC2 finds every text with a player\'s name, also inside a group, and the shield it is painted on', () => {
    const scene = { children: { list: [
      { text: 'Little Steps', width: 50, height: 10, ...at(0, 0) },
      { list: [{ text: 'TUVI 3', width: 40, height: 10, originX: 0.5, originY: 0, ...at(100, 20) }] },
      { name: 'shieldName', width: 30, height: 8, ...at(7, 9) },
    ] } };
    expect(namesDrawn([scene], ['Tuvi'])).toEqual([{ x: 80, y: 20, w: 40, h: 10 }, { x: 7, y: 9, w: 30, h: 8 }]);
  });

  it('ft_1_16.AC7 takes the buttons that are wholly on the screen, as shares of it, by the key of their text', () => {
    const button = (labelText: string, left: number, right: number) => ({ labelText, screenRect: () => ({ left, top: 0, right, bottom: 50 }) }) as unknown as PixelButton;
    const things = thingsDrawn([button('Back', 0, 100), button('TUVI', 100, 200), button('Back', 950, 1050)], { width: 1000, height: 500 });
    expect(things.map((t) => t.box)).toEqual([{ x: 0, y: 0, w: 0.1, h: 0.1 }, { x: 0.1, y: 0, w: 0.1, h: 0.1 }]);
    expect(things[1]!.name).toBe('button');
  });
});
