// Covers ft_1_62.AC5, ft_1_62.AC7.
import { describe, expect, it } from 'vitest';
import { PAPER } from '../../sharp/pieceMapShapes';
import { contrast } from './lab';
import { ART_DETAIL } from '../../../../core/layout/frame';
import { offTable, paperOnTable, tableOf } from '../../../../core/layout/table';
import { CURL, MAP_PAPER_PALETTE, mapPaperPalette, paintMapPaper } from './mapPaper';
import { PARCHMENT_RUNS } from './parchment';

const flat = { x: 37, y: 83, w: 246, h: 97 };

describe('the room\'s one map\'s paper, laid flat as on a table (ft_1_62)', () => {
  const paper = paintMapPaper(flat);
  const { width, height, pixels } = paper.picture;
  const row = (y: number) => [...pixels.subarray(y * width, (y + 1) * width)].map((p, x) => (p === 0 ? -1 : x)).filter((x) => x >= 0);

  it('is torn skin only: the room shows round it, no desk is painted, and the shadow lies under every pixel of it', () => {
    const desk = new Set(PARCHMENT_RUNS.desk);
    expect(pixels.some((p) => desk.has(p))).toBe(false);
    pixels.forEach((p, i) => expect(paper.shadow.pixels[i]).toBe(p === 0 ? 0 : 1));
  });

  it('curls its far left corner up off the table: paper is seen there, raised over where the flat corner would lie', () => {
    const table = tableOf(flat), drawn = paperOnTable(flat);
    const line = Math.round(Math.min(flat.w, flat.h) * ART_DETAIL * CURL.reach);
    let raised = 0;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width / 3; x++) {
        if (pixels[y * width + x] === 0) continue;
        const at = offTable(table, drawn.x + (x + 0.5) / ART_DETAIL, drawn.y + (y + 0.5) / ART_DETAIL);
        if ((at.x - flat.x) * ART_DETAIL + (at.y - flat.y) * ART_DETAIL < line) raised++;
      }
    }
    expect(raised).toBeGreaterThan(200);
  });

  it('narrows toward its far edge and runs off at its foot', () => {
    const top = row(Math.floor(height * 0.15)), foot = row(height - 1);
    const span = (r: number[]) => r[r.length - 1]! - r[0]!;
    expect(span(top)).toBeLessThan(span(foot) * 0.9);
    expect(span(foot)).toBeGreaterThan(width * 0.75);
  });

  it('is drawn on as a map: the chart\'s inks and the skin\'s darker tones show on it, and most of it stays plain paper', () => {
    const inks = new Set([PARCHMENT_RUNS.skin.length + PARCHMENT_RUNS.desk.length + 1, PARCHMENT_RUNS.skin.length + PARCHMENT_RUNS.desk.length + 2, PARCHMENT_RUNS.skin.length + PARCHMENT_RUNS.desk.length + 3]);
    const painted = pixels.filter((p) => p !== 0);
    const inked = painted.filter((p) => inks.has(p)).length;
    expect(inked).toBeGreaterThan(200);
    expect(inked / painted.length).toBeLessThan(0.25);
    expect(MAP_PAPER_PALETTE).toHaveLength(PARCHMENT_RUNS.skin.length + PARCHMENT_RUNS.desk.length + 4);
  });

  it('takes the room\'s light toward night, and the map\'s ink still reads on its darkest writing tone', () => {
    const night = mapPaperPalette('night');
    expect(mapPaperPalette('day')).toBe(MAP_PAPER_PALETTE);
    const body = PARCHMENT_RUNS.skin[Math.floor(PARCHMENT_RUNS.skin.length * 0.76)]!;
    expect(night[body]!).not.toBe(MAP_PAPER_PALETTE[body]!);
    expect(contrast(night[body]!, PAPER.ink)).toBeGreaterThanOrEqual(4.5);
  });
});
