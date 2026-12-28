// Covers ft_1_58.AC5 (d365).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { versionGroups } from '../../src/core/piece/versions';
import { checkPieceFolder } from './folder';
import { loadLevelsFile } from './levels';

const DIR = join(__dirname, '../../content/pieces');
interface Meta { id: string; title: string; level: number; tags?: string[]; chords?: string; composer?: string; styles?: string[]; source: string; license: string }
const jazz = readdirSync(DIR, { withFileTypes: true }).filter((d) => d.isDirectory())
  .map((d) => JSON.parse(readFileSync(join(DIR, d.name, 'piece.meta.json'), 'utf-8')) as Meta)
  .filter((m) => m.styles?.includes('jazz'));

/** Why a tune may not be in a public repository in `year`: free only when the US and the EU both let it go (d365). */
function notFree(source: string, year: number): string[] {
  const published = /published (\d{4})/.exec(source);
  const deaths = [...source.matchAll(/\(([^()]*?)(\d{4})-(\d{4})\)/g)].map((m) => Number(m[3]));
  return [
    ...(published && year - Number(published[1]) > 95 ? [] : ['US: not published over 95 years ago, or no year named']),
    ...(deaths.length > 0 && deaths.every((d) => year - d > 70) ? [] : ['EU: a writer not dead over 70 years, or none named']),
  ];
}

describe('the rights of the jazz pieces', () => {
  it('ft_1_58.AC5 a tune is refused while one writer, the lyricist too, or its publication still holds it', () => {
    expect(notFree('A. Composer (1880-1945), words by B. Poet (1890-1950); published 1920.', 2026)).toEqual([]);
    expect(notFree('A. Composer (1880-1937), words by B. Poet (1896-1983); published 1930.', 2026)).toHaveLength(1);
    expect(notFree('A. Composer (1880-1945); published 1931.', 2026)).toHaveLength(1);
    expect(notFree('A. Composer (1880-1956); published 1924.', 2026)).toHaveLength(1);
    expect(notFree('found on a website', 2026)).toHaveLength(2);
  });

  it('ft_1_58.AC5 every committed jazz piece is our own, or public domain with its writers and year named', () => {
    expect(jazz.length).toBeGreaterThan(0);
    for (const m of jazz) {
      if (m.license === 'CC0-1.0' && m.composer === undefined) continue;
      expect(m.license, m.id).toBe('public-domain');
      expect(notFree(m.source, new Date().getFullYear()), m.id).toEqual([]);
    }
  });

  it('ft_1_58.AC11 each standard is one song of two versions, the beginner\'s and the full one', () => {
    const groups = versionGroups(jazz.map((m) => ({ id: m.id, title: m.title, composer: m.composer, points: m.level })));
    for (const m of jazz.filter((p) => p.composer !== undefined)) {
      const full = m.id.replace(/-beginner$/, '');
      expect(groups.get(m.id), m.id).toEqual([`${full}-beginner`, full]);
      expect(jazz.find((p) => p.id === `${full}-beginner`)!.level, m.id).toBeLessThan(jazz.find((p) => p.id === full)!.level);
    }
  });

  // each study's idiom as keys going by in its right hand (the ones on the left hand as keys of the left), in half steps
  const IDIOMS: Record<string, { hand: 'rh' | 'lh'; moves: number[] }> = {
    'rain-on-the-roof': { hand: 'lh', moves: [7, 5, -12, 7, 4, -11, 7, 3, -10, 7, 2] },
    'round-the-corner': { hand: 'rh', moves: [-2, 1] },
    'attic-waltz': { hand: 'rh', moves: [4, 3, 2] },
    'six-lanterns': { hand: 'rh', moves: [3, 4, 2] },
    'loose-shutter': { hand: 'rh', moves: [3, 3, 3] },
    'sparks': { hand: 'rh', moves: [5, 3, 4] },
    'corner-cafe': { hand: 'rh', moves: [3, 4, 2] },
  };

  it('ft_1_58.AC12 each manouche study is our own, keeps its chords, and holds its idiom', () => {
    const studies = jazz.filter((m) => m.tags?.includes('manouche'));
    expect(studies.map((m) => m.id)).toEqual(expect.arrayContaining([...Object.keys(IDIOMS), 'night-tram']));
    for (const m of studies.filter((s) => s.composer === undefined)) {
      expect(m.license, m.id).toBe('CC0-1.0');
      expect(m.chords?.split('|').length, m.id).toBeGreaterThanOrEqual(16);
      const idiom = IDIOMS[m.id];
      if (!idiom) continue;
      const keys = checkPieceFolder(DIR, m.id, loadLevelsFile(join(__dirname, '../../content/curriculum/levels.json')).levels).compiled!.chart!.notes
        .filter((n) => n.track === idiom.hand).sort((a, b) => a.tick - b.tick).map((n) => n.midi);
      const moves = keys.slice(1).map((k, i) => k - keys[i]!);
      expect(moves.some((_, i) => idiom.moves.every((d, j) => moves[i + j] === d)), m.id).toBe(true);
    }
  });
});
