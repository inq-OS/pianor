// Covers ft_1_62.AC5, ft_1_62.AC7.
import { describe, expect, it } from 'vitest';
import { PAPER } from '../../sharp/pieceMapShapes';
import { contrast, lchOf } from './lab';
import { ART_DETAIL } from '../../../../core/layout/frame';
import { offTable, paperOnTable, tableOf } from '../../../../core/layout/table';
import { roomMapPaper, TUCKED, tuckedLayout } from '../../../../core/layout/pieceMap';
import { compassOf, CURL, MAP_PAPER_PALETTE, MEDAL_PAINT, mapPaperBox, mapPaperPalette, paintMapPaper } from './mapPaper';
import { PARCHMENT_RUNS } from './parchment';

const lightness = (hex: number): number => lchOf(hex).l;

const flat = roomMapPaper({ w: 320, h: 180 });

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
    const table = tableOf(flat), drawn = mapPaperBox(flat);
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
    // it stands up well over the paper's top edge (the maintainer's sketch), in the room over it
    const over = paperOnTable(flat).y - drawn.y;
    expect(over).toBeGreaterThan(8);
    const above = [...Array(Math.round(over * ART_DETAIL)).keys()].filter((y) => row(y).length > 0).length;
    expect(above).toBeGreaterThan(8 * ART_DETAIL);
  });

  it('narrows toward its far edge and runs off at its foot', () => {
    const edge = (paperOnTable(flat).y - mapPaperBox(flat).y) * ART_DETAIL;
    const top = row(edge + Math.floor((height - edge) * 0.15)), foot = row(height - 1);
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
    expect(MAP_PAPER_PALETTE).toHaveLength(PARCHMENT_RUNS.skin.length + PARCHMENT_RUNS.desk.length + 4 + 9);
  });

  it('paints a won stage\'s prize in its medal and the stage worked on in ink only', () => {
    const at = { x: 60, y: 140, prize: 'clef', totem: false } as const;
    const medal = (stages: Parameters<typeof paintMapPaper>[1]) => paintMapPaper(flat, stages).picture.pixels.filter((p) => MEDAL_PAINT.gold.includes(MAP_PAPER_PALETTE[p]!)).length;
    expect(medal([{ ...at, look: 'won', medal: 'gold' }])).toBeGreaterThan(60);
    expect(medal([{ ...at, look: 'outline' }])).toBe(0);
  });

  it('keeps the medals apart in lightness, not in hue alone: silver, gold, bronze, each step at least L* 12', () => {
    const [silver, gold, bronze] = (['silver', 'gold', 'bronze'] as const).map((m) => lightness(MEDAL_PAINT[m][1]));
    expect(silver! - gold!).toBeGreaterThanOrEqual(12);
    expect(gold! - bronze!).toBeGreaterThanOrEqual(12);
  });

  it('takes the room\'s light toward night, and the map\'s ink still reads on its darkest writing tone', () => {
    const night = mapPaperPalette('night');
    expect(mapPaperPalette('day')).toBe(MAP_PAPER_PALETTE);
    const body = PARCHMENT_RUNS.skin[Math.floor(PARCHMENT_RUNS.skin.length * 0.76)]!;
    expect(night[body]!).not.toBe(MAP_PAPER_PALETTE[body]!);
    expect(contrast(night[body]!, PAPER.ink)).toBeGreaterThanOrEqual(4.5);
  });
});

describe('the tucked map\'s paper: the big sheet swung down about its curled corner (ft_1_62 rule 5)', () => {
  const screen = { w: 320, h: 180 };
  const tucked = tuckedLayout(screen, 2, 1);
  const lie = { table: tucked.table, tucked: { curl: TUCKED.curl } };
  const stages = tucked.stages.map((s) => ({ ...s, look: 'circle' as const, prize: 'disc' as const, totem: false }));
  const paper = paintMapPaper(tucked.flat, stages, [], lie);
  const drawn = mapPaperBox(tucked.flat, lie);
  /** The topmost painted pixel of a picture laid at `box`, on the screen (cells). */
  const tip = (pixels: ArrayLike<number>, width: number, box: { x: number; y: number }) => {
    for (let i = 0; i < pixels.length; i++) if (pixels[i] !== 0) return { x: box.x + (i % width) / ART_DETAIL, y: box.y + Math.floor(i / width) / ART_DETAIL };
    return { x: NaN, y: NaN };
  };

  it('ft_1_62.AC5 curls up at the same corner as the big map: the two curled tips lie a few cells apart', () => {
    const big = paintMapPaper(flat);
    const a = tip(paper.picture.pixels, paper.picture.width, drawn), b = tip(big.picture.pixels, big.picture.width, mapPaperBox(flat));
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(8);
  });

  it('ft_1_62.AC5 lies in the room\'s shade toward the screen\'s lower left corner', () => {
    const { width, height, pixels } = paper.picture;
    const light = (x0: number, y0: number) => {
      const ls: number[] = [];
      for (let y = y0; y < y0 + 10; y++) for (let x = x0; x < x0 + 10; x++) {
        const p = pixels[(y - drawn.y * ART_DETAIL) * width + (x - drawn.x * ART_DETAIL)];
        if (p) ls.push(lightness(MAP_PAPER_PALETTE[p]!));
      }
      return ls.reduce((s, l) => s + l, 0) / ls.length;
    };
    const foot = height + drawn.y * ART_DETAIL - 10;
    expect(light(0, foot)).toBeLessThan(light(40 * ART_DETAIL, 122 * ART_DETAIL) - 12);
  });

  it('ft_1_62.AC5 is drawn on more lightly than the big map: less of it is inked', () => {
    const inks = new Set([1, 2, 3].map((k) => PARCHMENT_RUNS.skin.length + PARCHMENT_RUNS.desk.length + k));
    const share = (pixels: ArrayLike<number>) => {
      const painted = Array.from(pixels).filter((p) => p !== 0);
      return painted.filter((p) => inks.has(p)).length / painted.length;
    };
    expect(share(paper.picture.pixels)).toBeLessThan(share(paintMapPaper(flat).picture.pixels) * 0.8);
  });
});

describe('the big map\'s compass rose (ft_1_62 rule 6)', () => {
  it('stands under the legend and its vines, inside the sheet', () => {
    const box = { x: 600, y: 26, w: 120, h: 108 };
    const { cx, cy, r } = compassOf(760, 220, box);
    expect(cx).toBe(660);
    expect(cy - r).toBeGreaterThan(box.y + box.h);
    expect(cy + r).toBeLessThanOrEqual(220);
    expect(r).toBeGreaterThan(10);
  });

  it('ft_1_62.AC13 stands in the legend\'s corner on a map without one, clear of the title in the middle', () => {
    const { cx, cy, r } = compassOf(760, 220, null);
    expect(cx - r).toBeGreaterThan(760 * 0.75);
    expect(cx + r).toBeLessThan(760 - 30);
    expect(cy - r).toBeGreaterThan(20);
    expect(cy + r).toBeLessThan(220 / 2);
  });
});

