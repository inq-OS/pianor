import { describe, expect, it } from 'vitest';
import type { Pt, Stroke } from './glyphs';
import { ART_DETAIL } from '../../../core/layout/frame';
import { MAIN_MENU } from '../../../core/layout/mainMenu';
import { gameTitleStrokes, paintGameTitle, renderGameTitle, TITLE_BAR } from './title';

/** Points along each stroke's polyline, a tenth of a unit apart, with the rod's half width there. */
function along(strokes: readonly Stroke[]): { p: Pt; r: number }[] {
  const out: { p: Pt; r: number }[] = [];
  for (const st of strokes)
    for (let i = 0; i < st.pts.length - 1; i++) {
      const [a, b] = [st.pts[i]!, st.pts[i + 1]!];
      const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 10));
      for (let k = 0; k <= n; k++)
        out.push({ p: [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n], r: (TITLE_BAR.width * (st.weight ?? 1)) / 2 });
    }
  return out;
}

describe("the game's name, drawn (d321)", () => {
  it("draws the game's name in forged bar with its clef, the underline clear of the letters", () => {
    const zoom = 3;
    const pic = renderGameTitle(120, zoom);
    // wider than tall, and the clef's tail reaches well under the line
    expect(pic.width).toBeGreaterThan(pic.height * 2);
    expect(pic.height - pic.origin.y).toBeGreaterThan(120 * 0.3);
    // painted as pixel art: every pixel of the fine grid is one colour, and the brass comes in a few flat bands
    const colours = new Set<number>();
    for (let y = 0; y < pic.height; y++)
      for (let x = 0; x < pic.width; x++) {
        const o = (y * pic.width + x) * 4,
          c = (y - (y % zoom)) * pic.width + (x - (x % zoom));
        for (let k = 0; k < 4; k++) expect(pic.rgba[o + k]).toBe(pic.rgba[c * 4 + k]);
        if (pic.rgba[o + 3] === 255) colours.add((pic.rgba[o]! << 16) | (pic.rgba[o + 1]! << 8) | pic.rgba[o + 2]!);
      }
    expect(colours.size).toBeGreaterThanOrEqual(4);
    expect(colours.size).toBeLessThanOrEqual(6);
    // the underline keeps at least half a rod's width clear of every letter
    const { strokes, underline } = gameTitleStrokes();
    const rods = along(strokes);
    let gap = Infinity;
    for (const u of along(underline)) for (const l of rods) gap = Math.min(gap, Math.hypot(u.p[0] - l.p[0], u.p[1] - l.p[1]) - u.r - l.r);
    expect(gap).toBeGreaterThan(TITLE_BAR.width / 2);
  });

  it('fits the box the main menu keeps for it in the sky, and fills it (ft_1_07)', () => {
    const { w, h, capital } = MAIN_MENU.title, { picture } = paintGameTitle(capital);
    for (const [size, room] of [[picture.width, w * ART_DETAIL], [picture.height, h * ART_DETAIL]] as const) {
      expect(size).toBeLessThanOrEqual(room);
      expect(size).toBeGreaterThan(room * 0.95);
    }
  });
});
