/**
 * Fix from the manager's page (ft_Y_19.AC4, AC5), on the game's side: the read row's piece becomes an own piece (once: a
 * second Fix opens the same piece again), the row records where it went, and the piece maker opens on it at its first bar
 * to fix. The calls are the manager's (`tools/import/managerApi.ts`), on the laptop itself.
 */
import type { ImportOutcome } from '../editor/OwnPieces';

export const MANAGER_ROWS = '/__pianor/manager/rows';

interface Row {
  id: string;
  state: string;
  read?: { problemBars: number[] };
  out?: { kind: 'own'; id: string };
}

export interface FixPieces {
  has(id: string): boolean;
  importFile(text: string): Promise<ImportOutcome>;
}

export type Fixed = { ok: true; id: string; bars: number[] } | { ok: false };

export async function fixRow(rowId: string, pieces: FixPieces, fetcher: typeof fetch = fetch): Promise<Fixed> {
  try {
    const listed = (await (await fetcher(MANAGER_ROWS)).json()) as { rows?: Row[] };
    const row = listed.rows?.find((r) => r.id === rowId);
    if (!row?.read || row.state !== 'read') return { ok: false };
    const bars = row.read.problemBars.filter((b) => Number.isInteger(b) && b >= 1);
    // a piece opened before (and not deleted since) opens again, with what was fixed in it
    if (row.out && pieces.has(row.out.id)) return { ok: true, id: row.out.id, bars };
    const res = await fetcher(`${MANAGER_ROWS}/${rowId}/piece`);
    if (!res.ok) return { ok: false };
    const imported = await pieces.importFile(await res.text());
    if (!imported.ok) return { ok: false };
    await fetcher(`${MANAGER_ROWS}/${rowId}/out?own=${encodeURIComponent(imported.id)}`, { method: 'POST' });
    return { ok: true, id: imported.id, bars };
  } catch {
    return { ok: false };
  }
}
