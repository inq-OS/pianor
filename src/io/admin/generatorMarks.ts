import type { KeyValueStore } from '../../core/progression';
import { BENCH_MARKS_KEY, parseBenchMarks, serializeBenchMarks, type BenchMarks, type MadeDraft, type MarkLine } from '../../core/templates/bench';

/** Where the game's own server (dev server, `start:local`) appends each workbench mark (ft_1_69 rule 6, `tools/vite-logs.ts`). */
export const GENERATOR_MARKS_API = '/__pianor/generator-marks';

/** Where the game's own server writes a made pair as a draft piece in `private/pieces/` (ft_1_69 rule 7, `tools/piece/madeDraftApi.ts`). */
export const MADE_DRAFT_API = '/__pianor/made-draft';

/** The generator workbench's marks on this device (ft_1_69): kept in the browser, and each one sent to the game's own server. */
export interface GeneratorMarksAccess {
  /** The stored marks; a read that fails, or a damaged record, is none. */
  read: () => Promise<BenchMarks>;
  /** Keeps `record`; false when the store refused it. */
  save: (record: BenchMarks) => Promise<boolean>;
  /** Sends one mark's line to the server's `logs/generator-marks/`; false where there is no such server (the release zip). */
  post: (line: MarkLine) => Promise<boolean>;
  /** Writes a made pair as a draft piece: `added`, `there` (written before), or `failed` (no such server, or it refused). */
  addDraft: (draft: MadeDraft) => Promise<'added' | 'there' | 'failed'>;
}

export function createGeneratorMarks(store: KeyValueStore, send: typeof fetch = (...args) => fetch(...args)): GeneratorMarksAccess {
  return {
    read: () => store.get(BENCH_MARKS_KEY).catch(() => null).then(parseBenchMarks),
    save: (record) => store.set(BENCH_MARKS_KEY, serializeBenchMarks(record)).then(() => true).catch(() => false),
    post: (line) => send(GENERATOR_MARKS_API, { method: 'POST', body: JSON.stringify(line) }).then((r) => r.ok).catch(() => false),
    addDraft: (draft) => send(MADE_DRAFT_API, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(draft) })
      .then(async (r) => {
        if (!r.ok) return 'failed' as const;
        const answer = (await r.json()) as { ok?: boolean; added?: boolean };
        return answer.ok !== true ? 'failed' as const : answer.added ? 'added' as const : 'there' as const;
      })
      .catch(() => 'failed' as const),
  };
}
