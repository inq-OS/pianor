import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * SEC-13 (docs/home-network-security.md): parent and teacher words reach the phone pages only as text. No file of the
 * pages may build markup from a string, so a word typed on one phone can never run as script on another.
 */
const DIR = join(import.meta.dirname, '.');
const MARKUP = /\b(innerHTML|outerHTML|insertAdjacentHTML|document\.write|createContextualFragment|DOMParser)\b/u;

describe('the phone pages set words only as text (SEC-13)', () => {
  it('no source of the pages builds markup from a string', () => {
    const sources = readdirSync(DIR).filter((f) => /\.(ts|html)$/u.test(f) && !f.endsWith('.test.ts'));
    expect(sources.length).toBeGreaterThan(0);
    for (const file of sources) expect(`${file}: ${MARKUP.exec(readFileSync(join(DIR, file), 'utf8'))?.[0] ?? 'clean'}`).toBe(`${file}: clean`);
  });

  it('the page runs no inline script, so the CSP of the home port holds', () => {
    const html = readFileSync(join(DIR, 'index.html'), 'utf8');
    expect(html).not.toMatch(/<script(?![^>]*\bsrc=)[^>]*>/u);
    expect(html).not.toMatch(/\son[a-z]+=/u);
  });
});
