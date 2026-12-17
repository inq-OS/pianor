// Covers ft_1_62.AC5, ft_1_62.AC7.
import { describe, expect, it } from 'vitest';
import { PAPER } from '../../sharp/pieceMapShapes';
import { contrast } from './lab';
import { MAP_PAPER_PALETTE, mapPaperPalette, paintMapPaper } from './mapPaper';
import { PARCHMENT_RUNS } from './parchment';

const drawn = { x: 37, y: 112, w: 246, h: 68 };

describe('the room\'s one map\'s paper, laid flat as on a table (ft_1_62)', () => {
  const paper = paintMapPaper(drawn);
  const { width, height, pixels } = paper.picture;
  const row = (y: number) => [...pixels.subarray(y * width, (y + 1) * width)].map((p, x) => (p === 0 ? -1 : x)).filter((x) => x >= 0);

  it('is torn skin only: the room shows round it, no desk is painted, and the shadow lies under every pixel of it', () => {
    const desk = new Set(PARCHMENT_RUNS.desk);
    expect(pixels.some((p) => desk.has(p))).toBe(false);
    pixels.forEach((p, i) => expect(paper.shadow.pixels[i]).toBe(p === 0 ? 0 : 1));
  });

  it('narrows toward its far edge and runs off at its foot', () => {
    const top = row(Math.floor(height * 0.15)), foot = row(height - 1);
    const span = (r: number[]) => r[r.length - 1]! - r[0]!;
    expect(span(top)).toBeLessThan(span(foot) * 0.9);
    expect(span(foot)).toBeGreaterThan(width * 0.9);
  });

  it('takes the room\'s light toward night, and the map\'s ink still reads on its darkest writing tone', () => {
    const night = mapPaperPalette('night');
    expect(mapPaperPalette('day')).toBe(MAP_PAPER_PALETTE);
    const body = PARCHMENT_RUNS.skin[Math.floor(PARCHMENT_RUNS.skin.length * 0.76)]!;
    expect(night[body]!).not.toBe(MAP_PAPER_PALETTE[body]!);
    expect(contrast(night[body]!, PAPER.ink)).toBeGreaterThanOrEqual(4.5);
  });
});
