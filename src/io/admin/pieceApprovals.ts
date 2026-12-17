import type { KeyValueStore } from '../../core/progression';
import { APPROVALS_KEY, EMPTY_APPROVALS, decisionOf, parseApprovals, serializeApprovals, withDecision, type ApprovalsRecord, type PieceDecision } from '../../core/piece/approvals';

/** The device's decisions on draft pieces (ft_0_11 rule 5). Scenes get only this, never the stored record. */
export interface PieceApprovals {
  /** The decision made here on this piece, or null. */
  decision: (id: string) => PieceDecision | null;
  /** The ids approved here. */
  approved: () => ReadonlySet<string>;
  /** Keeps a decision, then asks Pianor's own server (when it runs) to write the piece's status into its meta file. */
  decide: (id: string, decision: PieceDecision) => Promise<void>;
}

/** Asks the server to write a piece's status (`POST /__pianor/approve`); a page with no such server (the release zip) keeps the device's record only. */
export type StatusWrite = (id: string, status: 'approved' | 'draft') => Promise<void>;

export const serverStatusWrite: StatusWrite = async (id, status) => {
  try {
    await fetch('/__pianor/approve', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id, status }) });
  } catch {
    // no server to ask: the device's record is the approval
  }
};

/** Reads the record once; a read that fails approves nothing. */
export async function createPieceApprovals(store: KeyValueStore, write: StatusWrite = serverStatusWrite): Promise<PieceApprovals> {
  let record: ApprovalsRecord = await store.get(APPROVALS_KEY).then(parseApprovals).catch(() => EMPTY_APPROVALS);
  return {
    decision: (id) => decisionOf(record, id),
    approved: () => new Set(record.approved),
    decide: async (id, decision) => {
      record = withDecision(record, id, decision);
      await store.set(APPROVALS_KEY, serializeApprovals(record));
      await write(id, decision === 'approved' ? 'approved' : 'draft');
    },
  };
}
