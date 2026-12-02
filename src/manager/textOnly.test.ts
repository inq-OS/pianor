import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * SEC-13 (docs/home-network-security.md) on the manager's page: a sheet photo's title is typed on the phone (ft_Y_18
 * step 2) and shown in the queue, so no file of this page may build markup from a string either.
 */
const DIR = import.meta.dirname;
const MARKUP = /\b(innerHTML|outerHTML|insertAdjacentHTML|document\.write|createContextualFragment|DOMParser)\b/u;

describe('the manager\'s page sets words only as text (SEC-13)', () => {
  it('no source of the page builds markup from a string, so a title typed on the phone never runs as script', () => {
    const sources = readdirSync(DIR).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'));
    expect(sources.length).toBeGreaterThan(0);
    for (const file of sources) expect(`${file}: ${MARKUP.exec(readFileSync(join(DIR, file), 'utf8'))?.[0] ?? 'clean'}`).toBe(`${file}: clean`);
  });
});
