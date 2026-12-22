import { describe, expect, it } from 'vitest';
import { analyzeLayout, heatColour, MIN_HEAT, pageOfBar } from './analyzeLayout';
import { rectBottom } from './rect';

describe('analyzeLayout', () => {
  it('core_10.AC8: a long piece opens on the page that holds the chosen section, the first when no line does', () => {
    const systems = [{ page: 0, firstBar: 0, barCount: 4 }, { page: 1, firstBar: 4, barCount: 3 }, { page: 2, firstBar: 7, barCount: 4 }];
    expect([0, 3, 4, 6, 7, 10, 99].map((bar) => pageOfBar(systems, bar))).toEqual([0, 0, 1, 1, 2, 2, 0]);
  });

  it('core_10.AC8: the staff, the graph and three cards fit the screen without overlap', () => {
    const l = analyzeLayout(320, 180);
    expect(l.cards).toHaveLength(3);
    expect(rectBottom(l.staff)).toBeLessThan(l.plot.y);
    expect(rectBottom(l.plot)).toBeLessThanOrEqual(180);
    expect(rectBottom(l.cards[2]!)).toBeLessThanOrEqual(180);
    expect(l.cards[0]!.x).toBeGreaterThan(l.plot.x + l.plot.w);
  });
});

describe('heatColour', () => {
  it('core_10.AC8: cool and unplayed bars have no tint, hotter bars are redder', () => {
    expect(heatColour(null)).toBeNull();
    expect(heatColour(MIN_HEAT - 0.01)).toBeNull();
    const mild = heatColour(0.2)!;
    const hot = heatColour(1)!;
    expect((hot >> 8) & 0xff).toBeLessThan((mild >> 8) & 0xff);
    expect(heatColour(5)).toBe(hot);
  });
});
