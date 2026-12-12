import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TARGET_INTERLINE, cleanSheet, decodePngGray, findStaves, inkOnly } from './clean';

/**
 * Regression guard on real scans (ft_Y_04.AC36, AC38): the scan cleaner on four pages of old print, not on drawn pages.
 * The pages are public domain (IMSLP, composers dead before 1930): Beyer Op. 101 (Edition Peters, Ruthardt) and Czerny
 * Op. 599 (Schirmer, Buonamici), 150 dpi, cut from the importer test set. Twice a cleaner change bent the lines of level
 * scans and only the bar count of the machine reader on these pages showed it; this holds it in CI without Audiveris.
 * The staff counts are what the pages print (a hand's staff and the other's, five or six systems to a page).
 */
const DIR = join(__dirname, '../../tests/fixtures/import/scans');

const PAGES: { file: string; staves: number }[] = [
  { file: 'S03-beyer-op101-p24.png', staves: 10 },
  { file: 'S05-beyer-op101-p29.png', staves: 12 },
  { file: 'S06-czerny599-schirmer-p7.png', staves: 12 },
  { file: 'S07-czerny599-schirmer-p11.png', staves: 12 },
];

/** How far the points of a traced line wander from their best straight line, in pixels. */
function worstBend(points: readonly { x: number; y: number }[]): number {
  const mx = points.reduce((s, p) => s + p.x, 0) / points.length;
  const my = points.reduce((s, p) => s + p.y, 0) / points.length;
  const sxx = points.reduce((s, p) => s + (p.x - mx) ** 2, 0);
  const a = sxx === 0 ? 0 : points.reduce((s, p) => s + (p.x - mx) * (p.y - my), 0) / sxx;
  return Math.max(...points.map((p) => Math.abs(p.y - (my + a * (p.x - mx)))));
}

describe('the scan cleaner on real scans (ft_Y_04.AC36, AC38)', () => {
  for (const page of PAGES) {
    it(`ft_Y_04.AC36 ${page.file}: a level print is only scaled, every staff kept, its lines straight`, () => {
      const result = cleanSheet(decodePngGray(readFileSync(join(DIR, page.file))));
      expect(result.straightened, result.note).toBe(true);
      expect(result.note, 'a level scan must not be straightened').toContain('already level');
      expect(result.staves).toHaveLength(page.staves);
      for (const s of result.staves) expect(Math.abs(s.interline - TARGET_INTERLINE)).toBeLessThan(1.5);
      const again = findStaves(inkOnly(result.image));
      expect(again).toHaveLength(page.staves);
      // a real trace now and then runs on past a staff's end into a bracket or text (a few lines of twenty); the lines that
      // belong to the staves stay straight: half of them within a quarter of a staff space of their line, the middle one too
      const bends = again.flatMap((t) => [t.top, t.bottom]).filter((l) => l.length >= 5).map(worstBend);
      expect(bends.filter((b) => b < TARGET_INTERLINE / 4).length / bends.length).toBeGreaterThanOrEqual(0.5);
      expect(bends.sort((a, b) => a - b)[Math.floor(bends.length / 2)]).toBeLessThan(TARGET_INTERLINE / 4);
    }, 240_000); // a full page is about 5 s alone and ten times that on a busy CI machine
  }
});
