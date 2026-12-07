/**
 * The home state file of errands from home (ft_Y_17): one JSON file in Pianor's own folder that both local servers keep
 * (`tools/home/`, `tools/release/windows/pianor.ps1`). The servers own `rev` (raised on every write, so a stale write is
 * refused), the helper switch and the hash of the pairing key; the game and the parent's page own `errands` and change it
 * only through the rules in `errands.ts`. Pure.
 */
import { z } from 'zod';
import { formatIssues } from '../issues.ts';
import { upgradeToCurrent } from '../upgrade.ts';
import { emptyBook, errandBookSchema } from './errands.ts';

/** Version of the file; a change needs a step in `stepFrom` below and a fixture in `tests/fixtures/home/`. */
export const HOME_FILE_VERSION = 1;

/** At most this many phones paired at once (SEC-09). AX-3 provisional: enough for two parents with a phone and a tablet each, twice. */
export const MAX_PHONES = 8;

const hashSchema = z.string().regex(/^[0-9a-f]{64}$/u, 'a key hash is 64 lowercase hex digits');

/** One paired phone (SEC-09, SEC-11): its key's SHA-256, the power user who paired it (profile id and name), and when. */
export const phoneKeySchema = z.strictObject({
  hash: hashSchema,
  owner: z.string().max(64),
  name: z.string().max(40),
  added: z.int().min(0),
});
export type PhoneKey = z.infer<typeof phoneKeySchema>;

export const homeFileSchema = z.strictObject({
  schemaVersion: z.literal(HOME_FILE_VERSION),
  /** Raised by the server on every write of `errands`; a write that names an older one is refused. */
  rev: z.int().min(0),
  /** Whether the home port is open (the teacher's switch). */
  helper: z.strictObject({ on: z.boolean() }),
  /** SHA-256 hex of the key of a phone paired before phones had owners; it stays until unpaired. */
  keyHash: z.exactOptional(z.string().regex(/^[0-9a-f]{64}$/u, 'keyHash is 64 lowercase hex digits')),
  /** Each phone paired since, with its owner (SEC-09); none in a file written before (d069.3). */
  keys: z.exactOptional(z.array(phoneKeySchema).max(MAX_PHONES)),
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

/** A paired phone as the errand manager lists it: an id (the first 16 hex digits of its key's hash) and its owner. */
export interface PairedPhone { readonly id: string; readonly owner: string; readonly name: string; readonly added: number }

const idOf = (hash: string) => hash.slice(0, 16);

/** Every paired phone's key hash: the one paired before owners, then the others. */
export function phoneHashes(file: Pick<HomeFile, 'keyHash' | 'keys'>): string[] {
  return [...(file.keyHash ? [file.keyHash] : []), ...(file.keys ?? []).map((k) => k.hash)];
}

/** The paired phones as the errand manager lists them; the one paired before owners has none. */
export function pairedPhones(file: Pick<HomeFile, 'keyHash' | 'keys'>): PairedPhone[] {
  return [
    ...(file.keyHash ? [{ id: idOf(file.keyHash), owner: '', name: '', added: 0 }] : []),
    ...(file.keys ?? []).map((k) => ({ id: idOf(k.hash), owner: k.owner, name: k.name, added: k.added })),
  ];
}

/** The file with one more phone, paired for its owner; null when `MAX_PHONES` are paired already. Nobody else is unpaired. */
export function withPhone(file: HomeFile, phone: PhoneKey): HomeFile | null {
  if (phoneHashes(file).length >= MAX_PHONES) return null;
  const parsed = phoneKeySchema.safeParse(phone);
  if (!parsed.success) return null;
  return { ...file, keys: [...(file.keys ?? []), parsed.data] };
}

/** The file without the phone of this id; null when no phone has it. The other phones and the coin record stay. */
export function withoutPhone(file: HomeFile, id: string): HomeFile | null {
  if (!pairedPhones(file).some((p) => p.id === id)) return null;
  const next: HomeFile = { ...file, keys: (file.keys ?? []).filter((k) => idOf(k.hash) !== id) };
  if (file.keyHash && idOf(file.keyHash) === id) delete next.keyHash;
  return next;
}

/**
 * Every phone unpaired (a phone lost, a fresh start): the coin record goes too, as its phones are gone (SEC-12), and so does
 * the check handed to the desk (ft_Y_17.AC27): a phone paired anew hands it again.
 */
export function withoutPhones(file: HomeFile): HomeFile {
  const errands = { ...file.errands };
  delete errands.ledger;
  delete errands.desk;
  const next: HomeFile = { ...file, errands };
  delete next.keyHash;
  delete next.keys;
  return next;
}
