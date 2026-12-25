import { describe, expect, it } from 'vitest';
import { BROWSERS, serverUrl, SERVERS } from '../../tests/e2e/servers.ts';

describe('the servers of the browser tests (tests/e2e/servers.ts)', () => {
  it('each browser side by side plays from a server of its own, so two tests never write one home book', () => {
    const urls = Array.from({ length: BROWSERS }, (_, place) => serverUrl('http://localhost:5180', place));
    expect(urls[0]).toBe('http://localhost:5180');
    expect(new Set(urls).size).toBe(BROWSERS);
  });

  it('more browsers than servers (`--workers`) share them: no test asks a port nobody serves', () => {
    expect(serverUrl('http://localhost:5180', SERVERS)).toBe('http://localhost:5180');
  });
});
