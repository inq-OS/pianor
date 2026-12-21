import type { KeyValueStore } from '../../core/progression';
import { BENCH_MARKS_KEY, parseBenchMarks, serializeBenchMarks, type BenchMarks, type MarkLine } from '../../core/templates/bench';

/** Where the game's own server (dev server, `start:local`) appends each workbench mark (ft_1_69 rule 6, `tools/vite-logs.ts`). */
export const GENERATOR_MARKS_API = '/__pianor/generator-marks';

/** The generator workbench's marks on this device (ft_1_69): kept in the browser, and each one sent to the game's own server. */
export interface GeneratorMarksAccess {
  /** The stored marks; a read that fails, or a damaged record, is none. */
  read: () => Promise<BenchMarks>;
  /** Keeps `record`; false when the store refused it. */
  save: (record: BenchMarks) => Promise<boolean>;
  /** Sends one mark's line to the server's `logs/generator-marks/`; false where there is no such server (the release zip). */
  post: (line: MarkLine) => Promise<boolean>;
}

export function createGeneratorMarks(store: KeyValueStore, send: typeof fetch = (...args) => fetch(...args)): GeneratorMarksAccess {
  return {
    read: () => store.get(BENCH_MARKS_KEY).catch(() => null).then(parseBenchMarks),
    save: (record) => store.set(BENCH_MARKS_KEY, serializeBenchMarks(record)).then(() => true).catch(() => false),
    post: (line) => send(GENERATOR_MARKS_API, { method: 'POST', body: JSON.stringify(line) }).then((r) => r.ok).catch(() => false),
  };
}
