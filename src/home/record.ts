import type { ErrandBook, Ledger } from '../core/errands/errands';
import { ledgerAdds } from '../core/errands/ledger';
import { bytesToHex, hexToBytes } from '@noble/hashes/utils.js';
import { checkLedger, ledgerKey } from '../io/home/ledgerSeal';

/**
 * The parents' coin check on a phone (SEC-12, ft_Y_17.AC20): the key the phones sign their coin record with, as hex. Every
 * parent has a phone of their own with a key of its own (SEC-09), and the laptop knows each key's hash, so the record cannot
 * be signed with anything the laptop could work out: the phones share one signing key, handed phone to phone by a code the
 * other phone scans (`#r=` in the page's address), never through the laptop. It is the one derived from the first phone's
 * pairing key (`ledgerKey`), so a record kept before phones had owners still holds, and the pairing key itself never travels.
 */

/** Where the phone keeps the secret once it is sure of it. */
export const RECORD_STORE = 'pianor-home-record';

/**
 * How this phone stands with the coin check: `kept` (sure of the secret), `own` (no record yet: its own key would start one),
 * or `missing` (a record signed with a secret this phone does not have: the other parent's phone shares it).
 */
export type RecordStand =
  | { readonly kind: 'kept'; readonly signer: string; readonly keep: boolean }
  | { readonly kind: 'own'; readonly signer: string }
  | { readonly kind: 'missing' };

/**
 * The stand from the phone's own key, the secret it keeps (or none) and the book's record. A phone that keeps none but whose
 * own key signed the record (the first phone, or one that started the record) is sure of it from then on (`keep`).
 */
export function recordStand(own: string, kept: string | null, ledger: Ledger | undefined): RecordStand {
  if (kept && /^[0-9a-f]{64}$/u.test(kept)) return { kind: 'kept', signer: kept, keep: false };
  if (!own) return { kind: 'missing' };
  const mine = bytesToHex(ledgerKey(own));
  if (!ledger) return { kind: 'own', signer: mine };
  return checkLedger(hexToBytes(mine), ledger, 0).ok ? { kind: 'kept', signer: mine, keep: true } : { kind: 'missing' };
}

/**
 * How the power user's desk on the laptop stands with the coin check (ft_Y_17.AC27): it signs with the check a phone handed
 * it in the book (`desk`) while the record holds under it, or would start the record with it while there is none (as the
 * phone that handed it would: Unpair all drops both); a check the record no longer holds, or none handed, changes no coins.
 */
export function deskStand(desk: string | undefined, ledger: Ledger | undefined): RecordStand {
  if (!desk || !/^[0-9a-f]{64}$/u.test(desk)) return { kind: 'missing' };
  if (!ledger) return { kind: 'own', signer: desk };
  return checkLedger(hexToBytes(desk), ledger, 0).ok ? { kind: 'kept', signer: desk, keep: false } : { kind: 'missing' };
}

/** The signing key of a stand's secret. */
export function recordKeyOf(signer: string): Uint8Array {
  return hexToBytes(signer);
}

/** Whether a change touches the coins the record holds: a phone without the secret may not make it. */
export function touchesCoins(before: ErrandBook, after: ErrandBook): boolean {
  return ledgerAdds(before, after).length > 0 || after.coinCents !== before.coinCents || after.ledger !== before.ledger;
}

/** The secret handed over in the address (`#r=`), if any. */
export function recordFromHash(hash: string): string | null {
  return /(?:^#|&)r=([0-9a-f]{64})(?:&|$)/u.exec(hash)?.[1] ?? null;
}

/** The address the other parent's phone scans: this page, its language, and the secret after `#` (never sent in a request). */
export function shareAddress(origin: string, path: string, lang: 'et' | 'en', signer: string): string {
  return `${origin}${path}?lang=${lang}#r=${signer}`;
}
