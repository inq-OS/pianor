import { describe, expect, it } from 'vitest';
import { TARGET_INTERLINE, blank, cleanSheet, findStaves, inkOnly, mapPoint, solveHomography, type Gray, type Point } from './clean';

/**
 * Regression guard for the scan cleaner (ft_Y_04.AC15, AC36, AC38): synthetic pages of our own staves, drawn level, turned,
 * indented, several numbers to a page, bowed, small and on dim uneven paper. For each the test knows the
 * answer: whether the cleaner only scales it or straightens it, how many staves it keeps, and that every staff line comes
 * out straight and level enough for Audiveris. Twice a cleaner change bent the lines of level scans and nobody saw it
 * until the bar count on the real scans fell (4% of bars read instead of 43%); this catches that in CI, without Audiveris.
 */

/** A page in its own flat coordinates: systems of two staves, each number starting with an indented system. */
interface Page {
  readonly width: number;
  readonly height: number;
  /** Staff space in pixels. */
  readonly space: number;
  /** For each system: its top, and whether it is the first of a number (indented). */
  readonly systems: readonly { top: number; indent: boolean }[];
}

/** How the flat page is seen: turned, at a slant, bowed, on what paper. */
interface View {
  readonly degrees?: number;
  /** Keystone: the page's top edge this share narrower than its bottom, seen in perspective (a photo taken from below). */
  readonly keystone?: number;
  /** The middle of every line pushed down this many pixels (a page bowed in a book's spine). */
  readonly bow?: number;
  /** Paper from white at the left to this grey at the right, with a soft noise. */
  readonly paper?: number;
}

const MARGIN = 40;

function page(space: number, numbers: readonly number[], width = 620): Page {
  const systems: { top: number; indent: boolean }[] = [];
  let top = MARGIN + 2 * space;
  for (const count of numbers) {
    for (let i = 0; i < count; i++) {
      systems.push({ top, indent: i === 0 });
      top += 14 * space;
    }
    top += 2 * space; // a little more room before the next number's title
  }
  return { width, height: Math.round(top + MARGIN), space, systems };
}

/** How dark the flat page is at (x, y), 0 paper to 1 ink: staff lines, bar lines, note heads, soft at their edges. */
function inkAt(p: Page, x: number, y: number): number {
  const soft = (d: number, half: number) => Math.max(0, Math.min(1, half + 0.5 - d));
  let ink = 0;
  for (const [n, s] of p.systems.entries()) {
    const left = MARGIN + (s.indent ? 6 * p.space : 0);
    const right = p.width - MARGIN;
    if (x < left - 1 || x > right + 1) continue;
    const staffTops = [s.top, s.top + 7 * p.space];
    for (const t of staffTops) {
      for (let l = 0; l < 5; l++) ink = Math.max(ink, soft(Math.abs(y - (t + l * p.space)), 0.8));
      // a few note heads, in and between the lines
      for (let k = 0; k < 8; k++) {
        const hx = left + 4 * p.space + k * ((right - left - 6 * p.space) / 8);
        const hy = t + ((k + n) % 9) * (p.space / 2);
        ink = Math.max(ink, soft(Math.hypot((x - hx) / 1.3, y - hy), p.space / 2 - 0.5));
      }
    }
    const bottom = s.top + 11 * p.space;
    if (y >= s.top && y <= bottom) for (const bx of [left, (left + right) / 2, right]) ink = Math.max(ink, soft(Math.abs(x - bx), 0.75));
  }
  return ink;
}

/** The page as a picture seen through `view`: each pixel looks back into the flat page. */
function render(p: Page, view: View = {}, seed = 1): Gray {
  const turn = ((view.degrees ?? 0) * Math.PI) / 180;
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  const cx = p.width / 2;
  const cy = p.height / 2;
  const key = view.keystone ?? 0;
  // the picture's corners of the page: the top edge drawn in by key/2 at each side and the page's top half squeezed
  const seen: Point[] = [{ x: (p.width * key) / 2, y: p.height * key }, { x: p.width * (1 - key / 2), y: p.height * key }, { x: p.width, y: p.height }, { x: 0, y: p.height }];
  const flat: Point[] = [{ x: 0, y: 0 }, { x: p.width, y: 0 }, { x: p.width, y: p.height }, { x: 0, y: p.height }];
  const back = key ? solveHomography(seen, flat) : undefined;
  const img = blank(p.width, p.height);
  let noise = seed;
  for (let y = 0; y < p.height; y++) {
    for (let x = 0; x < p.width; x++) {
      // a pixel seen in perspective covers more of the page than one: four looks back, averaged, so no thin line slips between them
      const looks = back ? [-0.25, 0.25].flatMap((dx) => [-0.25, 0.25].map((dy) => [x + dx, y + dy] as const)) : [[x, y] as const];
      let ink = 0;
      for (const [sx, sy] of looks) {
        // undo the turn about the middle
        let fx = cx + (sx - cx) * cos + (sy - cy) * sin;
        let fy = cy - (sx - cx) * sin + (sy - cy) * cos;
        // undo the perspective: rows near the top are seen narrower and closer together
        if (back) ({ x: fx, y: fy } = mapPoint(back, { x: fx, y: fy }));
        // undo the bow: the middle of a line is seen lower
        if (view.bow) fy -= view.bow * Math.sin((Math.PI * fx) / p.width);
        ink += inkAt(p, fx, fy) / looks.length;
      }
      noise = (noise * 1103515245 + 12345) % 2147483648;
      const paper = view.paper === undefined ? 255 : 255 - (255 - view.paper) * (x / p.width) + ((noise % 13) - 6);
      img.data[y * p.width + x] = Math.round(Math.max(0, Math.min(255, paper * (1 - ink) + 20 * ink)));
    }
  }
  return img;
}

/** A line fitted through points: slope, offset, and the largest distance of a point from it. */
function lineFit(points: readonly Point[]): { degrees: number; worst: number } {
  const n = points.length;
  const mx = points.reduce((s, p) => s + p.x, 0) / n;
  const my = points.reduce((s, p) => s + p.y, 0) / n;
  const sxx = points.reduce((s, p) => s + (p.x - mx) ** 2, 0);
  const a = sxx === 0 ? 0 : points.reduce((s, p) => s + (p.x - mx) * (p.y - my), 0) / sxx;
  const worst = Math.max(...points.map((p) => Math.abs(p.y - (my + a * (p.x - mx)))));
  return { degrees: (Math.atan(Math.abs(a)) * 180) / Math.PI, worst };
}

/** What the cleaner did to a page, and how its staff lines look afterwards. */
function cleaned(img: Gray) {
  const result = cleanSheet(img);
  const out = findStaves(inkOnly(result.image));
  const lines = out.flatMap((t) => [t.top, t.bottom]).filter((l) => l.length >= 5).map(lineFit);
  return {
    result,
    scaledOnly: result.note.includes('already level'),
    staves: result.staves.length,
    worstTurn: Math.max(...lines.map((l) => l.degrees)),
    worstBend: Math.max(...lines.map((l) => l.worst)),
    found: out.length,
  };
}

describe('the scan cleaner on synthetic pages (ft_Y_04.AC38)', () => {
  // Each case: the page, how it is seen, whether it is only scaled, and how level its lines must come out.
  const cases: { name: string; img: () => Gray; scaledOnly: boolean; staves: number; maxTurn: number }[] = [
    { name: 'a level scan', img: () => render(page(9, [4])), scaledOnly: true, staves: 8, maxTurn: 0.2 },
    { name: 'a scan turned half a degree', img: () => render(page(9, [4]), { degrees: 0.5 }), scaledOnly: true, staves: 8, maxTurn: 0.8 },
    { name: 'a scan turned the other way', img: () => render(page(9, [4]), { degrees: -0.6 }), scaledOnly: true, staves: 8, maxTurn: 0.9 },
    { name: 'a scan turned two degrees', img: () => render(page(9, [4]), { degrees: 2 }), scaledOnly: false, staves: 8, maxTurn: 0.4 },
    { name: 'several numbers, each with an indented first system', img: () => render(page(9, [2, 2])), scaledOnly: true, staves: 8, maxTurn: 0.2 },
    { name: 'several numbers turned half a degree', img: () => render(page(9, [1, 2, 1]), { degrees: 0.4 }), scaledOnly: true, staves: 8, maxTurn: 0.7 },
    { name: 'a small scan (a staff space of 7 pixels)', img: () => render(page(7, [4], 480)), scaledOnly: true, staves: 8, maxTurn: 0.3 },
    { name: 'a level scan on dim uneven paper', img: () => render(page(9, [4]), { paper: 150 }), scaledOnly: true, staves: 8, maxTurn: 0.2 },
  ];

  for (const c of cases) {
    it(`ft_Y_04.AC38 ${c.name}: ${c.scaledOnly ? 'only scaled' : 'straightened'}, every staff kept, its lines straight and level`, () => {
      const got = cleaned(c.img());
      expect(got.result.straightened, got.result.note).toBe(true);
      expect(got.scaledOnly, got.result.note).toBe(c.scaledOnly);
      expect(got.staves).toBe(c.staves);
      expect(got.found).toBe(c.staves);
      // a staff space of 24 pixels, as Audiveris reads best
      for (const s of got.result.staves) expect(Math.abs(s.interline - TARGET_INTERLINE)).toBeLessThan(1.5);
      // never a line bent by the cleaning: no point a quarter of a staff space off its line
      expect(got.worstBend).toBeLessThan(TARGET_INTERLINE / 4);
      expect(got.worstTurn).toBeLessThan(c.maxTurn);
    });
  }

  it('ft_Y_04.AC38 a page bowed in a book (two staff spaces) is straightened, never only scaled', () => {
    const got = cleaned(render(page(9, [4]), { bow: 18 }));
    expect(got.scaledOnly, got.result.note).toBe(false);
  });
});
