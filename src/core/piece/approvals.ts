/**
 * Draft pieces approved in the game (ft_0_11 rule 5): a superuser's ✓ Approve or ✗ Not yet on a draft's card under the
 * book's Drafts bookmark. The record is the device's own, outside every profile (like the power-user marks), so every
 * player on this computer has an approved piece at once and an exported player never carries one. Where the game is
 * served by Pianor's own server (`npm run dev`, `npm run start:local`) the piece's meta file is written too. Pure.
 */

/** Version of the stored decisions; a change needs a migration step here. */
export const APPROVALS_SCHEMA_VERSION = 1;

/** The key the decisions are stored under. Not under `pianor/`, so profile saves and their export never touch it. */
export const APPROVALS_KEY = 'pianor-admin/piece-approvals';

export type PieceDecision = 'approved' | 'notYet';

export interface ApprovalsRecord {
  readonly schemaVersion: typeof APPROVALS_SCHEMA_VERSION;
  /** Ids of the draft pieces approved here, in the order they were approved. */
  readonly approved: readonly string[];
  /** Ids of the draft pieces heard and left as drafts. */
  readonly notYet: readonly string[];
}

export const EMPTY_APPROVALS: ApprovalsRecord = { schemaVersion: APPROVALS_SCHEMA_VERSION, approved: [], notYet: [] };

/** The decision on this piece, or null when none was made here. */
export function decisionOf(record: ApprovalsRecord, id: string): PieceDecision | null {
  return record.approved.includes(id) ? 'approved' : record.notYet.includes(id) ? 'notYet' : null;
}

/** The record with this piece's decision; a piece is in one list at most. */
export function withDecision(record: ApprovalsRecord, id: string, decision: PieceDecision): ApprovalsRecord {
  const approved = record.approved.filter((x) => x !== id);
  const notYet = record.notYet.filter((x) => x !== id);
  (decision === 'approved' ? approved : notYet).push(id);
  return { schemaVersion: APPROVALS_SCHEMA_VERSION, approved, notYet };
}

export function serializeApprovals(record: ApprovalsRecord): string {
  return JSON.stringify({ schemaVersion: record.schemaVersion, approved: record.approved, notYet: record.notYet });
}

const ids = (v: unknown): v is string[] => Array.isArray(v) && v.every((id) => typeof id === 'string' && id !== '');

/** Reads the stored decisions. A missing, broken or unknown-version record approves nothing. */
export function parseApprovals(text: string | null): ApprovalsRecord {
  if (text === null) return EMPTY_APPROVALS;
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return EMPTY_APPROVALS;
  }
  if (typeof value !== 'object' || value === null) return EMPTY_APPROVALS;
  const { schemaVersion, approved, notYet } = value as Record<string, unknown>;
  if (schemaVersion !== APPROVALS_SCHEMA_VERSION || !ids(approved) || !ids(notYet)) return EMPTY_APPROVALS;
  return { schemaVersion: APPROVALS_SCHEMA_VERSION, approved: [...new Set(approved)], notYet: [...new Set(notYet)] };
}
