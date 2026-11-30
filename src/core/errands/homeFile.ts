/**
 * The home state file of errands from home (ft_Y_17): one JSON file in Pianor's own folder that both local servers keep
 * (`tools/home/`, `tools/release/windows/pianor.ps1`). The servers own `rev` (raised on every write, so a stale write is
 * refused), the helper switch and the hash of the pairing key; the game and the parent's page own `errands` and change it
 * only through the rules in `errands.ts`. Pure.
 */
import { z } from 'zod';
import { passwordMatches, type AdminRecord } from '../admin/adminRecord';
import { DEFAULT_TEACHER_PASSWORD } from '../admin/teacherRecord';
import { formatIssues } from '../issues';
import { upgradeToCurrent } from '../upgrade';
import { emptyBook, errandBookSchema } from './errands';

/** Version of the file; a change needs a step in `stepFrom` below and a fixture in `tests/fixtures/home/`. */
export const HOME_FILE_VERSION = 1;

export const homeFileSchema = z.strictObject({
  schemaVersion: z.literal(HOME_FILE_VERSION),
  /** Raised by the server on every write of `errands`; a write that names an older one is refused. */
  rev: z.int().min(0),
  /** Whether the home port is open (the teacher's switch). */
  helper: z.strictObject({ on: z.boolean() }),
  /** SHA-256 hex of the paired key; none until the first pairing code. A new code replaces it, unpairing every phone. */
  keyHash: z.exactOptional(z.string().regex(/^[0-9a-f]{64}$/u, 'keyHash is 64 lowercase hex digits')),
  errands: errandBookSchema,
});
export type HomeFile = z.infer<typeof homeFileSchema>;

export function emptyHomeFile(): HomeFile {
  return { schemaVersion: HOME_FILE_VERSION, rev: 0, helper: { on: false }, errands: emptyBook() };
}

/** One step per older version; none yet, as version 1 is the first. */
const STEPS: ReadonlyMap<number, (doc: Record<string, unknown>) => Record<string, unknown>> = new Map();
const stepFrom = (version: number) => STEPS.get(version);

class HomeFileError extends Error {}

export type HomeFileRead = { readonly ok: true; readonly file: HomeFile } | { readonly ok: false; readonly error: string };

/** Reads a parsed JSON value: migrated to the current version, then checked. */
export function parseHomeFile(raw: unknown): HomeFileRead {
  let doc: Record<string, unknown>;
  try {
    doc = upgradeToCurrent(raw, stepFrom, HOME_FILE_VERSION, {
      noVersion: 'the home file has no schemaVersion',
      newer: (v, current) => `the home file is version ${v}, newer than this Pianor (${current})`,
      noStep: (v) => `no migration from home file version ${v}`,
    }, (message) => new HomeFileError(message));
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  const parsed = homeFileSchema.safeParse(doc);
  return parsed.success ? { ok: true, file: parsed.data } : { ok: false, error: formatIssues(parsed.error).join('; ') };
}

export function serializeHomeFile(file: HomeFile): string {
  return JSON.stringify(file);
}

/** The helper opens a port on the home network, so it needs a teacher password other than the public default (Security). */
export async function helperMayTurnOn(record: AdminRecord, digest: (text: string) => Promise<string>): Promise<boolean> {
  return !(await passwordMatches(record, DEFAULT_TEACHER_PASSWORD, digest));
}
