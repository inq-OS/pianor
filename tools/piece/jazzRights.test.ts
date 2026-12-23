// Covers ft_1_58.AC5 (d365).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { versionGroups } from '../../src/core/piece/versions';

const DIR = join(__dirname, '../../content/pieces');
interface Meta { id: string; title: string; level: number; composer?: string; styles?: string[]; source: string; license: string }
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
});
