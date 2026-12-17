import { describe, expect, it } from 'vitest';
import { exitArrowAt } from './exitArrow';

const AREA = { x: 100, y: 50, w: 60, h: 40 };
const SIZE = { w: 10, h: 8 };

describe('where an exit\'s arrow stands in its area (ft_1_24 exits)', () => {
  it('ft_1_24.AC9 stands against the side of the area it points to, centred across it, a margin in', () => {
    expect(exitArrowAt(AREA, 'right', SIZE, 2)).toEqual({ x: 148, y: 66 });
    expect(exitArrowAt(AREA, 'left', SIZE, 2)).toEqual({ x: 102, y: 66 });
    expect(exitArrowAt(AREA, 'down', SIZE, 2)).toEqual({ x: 125, y: 80 });
    expect(exitArrowAt(AREA, 'up', SIZE, 2)).toEqual({ x: 125, y: 52 });
  });

  it('ft_1_24.AC9 a slanting arrow stands in the corner it points to', () => {
    expect(exitArrowAt(AREA, 'down-right', SIZE, 2)).toEqual({ x: 148, y: 80 });
    expect(exitArrowAt(AREA, 'up-left', SIZE, 2)).toEqual({ x: 102, y: 52 });
    expect(exitArrowAt(AREA, 'down-left', SIZE, 2)).toEqual({ x: 102, y: 80 });
    expect(exitArrowAt(AREA, 'up-right', SIZE, 2)).toEqual({ x: 148, y: 52 });
  });

  it('ft_1_24.AC9 an area smaller than the arrow and its margins keeps the arrow centred on it', () => {
    expect(exitArrowAt({ x: 0, y: 0, w: 8, h: 8 }, 'right', { w: 10, h: 10 }, 2)).toEqual({ x: -1, y: -1 });
  });
});
