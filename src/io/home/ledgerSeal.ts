import { hkdf } from '@noble/hashes/hkdf.js';
import { hmac } from '@noble/hashes/hmac.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, hexToBytes, utf8ToBytes } from '@noble/hashes/utils.js';
import type { Ledger, LedgerEntry } from '../../core/errands/errands';
import type { LedgerCheck } from '../../core/errands/ledger';

/**
 * The signature of the phones' coin record (SEC-12 in docs/home-network-security.md): HMAC-SHA256 under a key derived from
 * the pairing key itself (HKDF-SHA256, salt `pianor-home`, info `ledger-1`). The laptop keeps only the SHA-256 of the
 * pairing key (the key of SEC-07 and SEC-08), never the key, so it can check calls but cannot sign a record.
 */

export function ledgerKey(pairingKey: string): Uint8Array {
  return hkdf(sha256, hexToBytes(pairingKey), utf8ToBytes('pianor-home'), utf8ToBytes('ledger-1'), 32);
}

/** The signed text: the entries as arrays, so the order of an object's fields never changes it. */
function signedText(seq: number, entries: readonly LedgerEntry[]): string {
  return JSON.stringify([seq, entries.map((e) => [e.kind, e.player, e.ref, e.coins, e.cents ?? 0])]);
}

export function signLedger(key: Uint8Array, seq: number, entries: readonly LedgerEntry[]): Ledger {
  return { seq, entries: [...entries], mac: bytesToHex(hmac(sha256, key, utf8ToBytes(signedText(seq, entries)))) };
}

/**
 * The record of a book as this phone sees it: none yet, signed by a phone and not older than the last one this phone saw
 * (`seenSeq`, 0 for a phone that keeps nothing), or changed (a signature that does not hold, an older record put back, or
 * the record gone after this phone saw one).
 */
export function checkLedger(key: Uint8Array, ledger: Ledger | undefined, seenSeq: number): LedgerCheck {
  if (!ledger) return { ok: false, why: seenSeq > 0 ? 'changed' : 'none' };
  if (ledger.seq < seenSeq || signLedger(key, ledger.seq, ledger.entries).mac !== ledger.mac) return { ok: false, why: 'changed' };
  return { ok: true, seq: ledger.seq, entries: ledger.entries };
}
