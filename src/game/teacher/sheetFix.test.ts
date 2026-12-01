import { describe, expect, it } from 'vitest';
import { fixRow, MANAGER_ROWS, type FixPieces } from './sheetFix';

function laptop(rows: unknown[]) {
  const calls: string[] = [];
  const fetcher = (async (url: string, init?: RequestInit) => {
    calls.push(`${init?.method ?? 'GET'} ${url}`);
    if (url === MANAGER_ROWS) return new Response(JSON.stringify({ rows }));
    if (url.endsWith('/piece')) return new Response('{"piece":1}');
    return new Response('{"ok":true}');
  }) as typeof fetch;
  return { fetcher, calls };
}

function pieces(have: string[] = []): FixPieces & { imported: string[] } {
  const imported: string[] = [];
  return {
    imported,
    has: (id) => have.includes(id),
    importFile: async (text) => {
      imported.push(text);
      return { ok: true, id: 'own-polka', title: 'Polka', saved: true };
    },
  };
}

const read = { id: 'q-2', state: 'read', read: { problemBars: [3, 7] } };

describe('Fix on the game\'s side (ft_Y_19)', () => {
  it('ft_Y_19.AC4 ft_Y_19.AC5 the read piece becomes an own piece, the row says where it went, and its bars to fix come along', async () => {
    const { fetcher, calls } = laptop([read]);
    const own = pieces();
    expect(await fixRow('q-2', own, fetcher)).toEqual({ ok: true, id: 'own-polka', bars: [3, 7] });
    expect(own.imported).toEqual(['{"piece":1}']);
    expect(calls).toContain(`POST ${MANAGER_ROWS}/q-2/out?own=own-polka`);
  });

  it('a second Fix opens the same piece again; a row not read, or a laptop that does not answer, opens nothing', async () => {
    const again = laptop([{ ...read, out: { kind: 'own', id: 'own-polka' } }]);
    const own = pieces(['own-polka']);
    expect(await fixRow('q-2', own, again.fetcher)).toEqual({ ok: true, id: 'own-polka', bars: [3, 7] });
    expect(own.imported).toEqual([]);
    expect(await fixRow('q-2', pieces(), laptop([{ id: 'q-2', state: 'waiting' }]).fetcher)).toEqual({ ok: false });
    expect(await fixRow('q-9', pieces(), laptop([read]).fetcher)).toEqual({ ok: false });
    expect(await fixRow('q-2', pieces(), (() => Promise.reject(new Error('offline'))))).toEqual({ ok: false });
  });
});
