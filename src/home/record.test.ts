import { describe, expect, it } from 'vitest';
import { COIN_PRESETS, emptyBook, setCoinCents } from '../core/errands/errands';
import { bytesToHex } from '@noble/hashes/utils.js';
import { ledgerKey, signLedger } from '../io/home/ledgerSeal';
import { deskStand, recordFromHash, recordStand, shareAddress, touchesCoins } from './record';

const FIRST = '0123456789abcdef0123456789abcdef';
const SECOND = 'fedcba9876543210fedcba9876543210';
/** The signing key the phones share: the one derived from the first phone's key, never that key itself. */
const SHARED = bytesToHex(ledgerKey(FIRST));
const entries = [{ kind: 'granted' as const, player: 'p1', ref: 'l1', coins: 3 }];

describe('the parents\' coin check shared phone to phone (SEC-12, ft_Y_17.AC20)', () => {
  it('ft_Y_17.AC20 a phone that keeps the signer uses it; the first phone is sure of its own key once the record holds under it', () => {
    const record = signLedger(ledgerKey(FIRST), 2, entries);
    expect(recordStand(SECOND, SHARED, record)).toEqual({ kind: 'kept', signer: SHARED, keep: false });
    expect(recordStand(FIRST, null, record)).toEqual({ kind: 'kept', signer: SHARED, keep: true });
    // the pairing key itself is never the secret shared
    expect(SHARED).not.toContain(FIRST);
  });

  it('ft_Y_17.AC20 a second parent\'s phone without the signer is missing it while a record exists, and would start one with its own key while none does', () => {
    const record = signLedger(ledgerKey(FIRST), 2, entries);
    expect(recordStand(SECOND, null, record)).toEqual({ kind: 'missing' });
    expect(recordStand(SECOND, null, undefined)).toEqual({ kind: 'own', signer: bytesToHex(ledgerKey(SECOND)) });
    expect(recordStand('', null, undefined)).toEqual({ kind: 'missing' });
  });

  it('ft_Y_17.AC20 a change that touches the coins is told apart from one that does not', () => {
    const book = emptyBook();
    const step = setCoinCents(book, COIN_PRESETS.find((c) => c !== book.coinCents)!);
    expect(step.ok).toBe(true);
    if (step.ok) expect(touchesCoins(book, step.book)).toBe(true);
    expect(touchesCoins(book, { ...book, players: [{ id: 'p1', name: 'A' }] })).toBe(false);
  });

  it('ft_Y_17.AC20 the signer travels after # in the address the other phone scans, never in its request', () => {
    const address = shareAddress('http://192.168.1.5:4174', '/', 'et', SHARED);
    expect(address).toBe(`http://192.168.1.5:4174/?lang=et#r=${SHARED}`);
    expect(recordFromHash(new URL(address).hash)).toBe(SHARED);
    expect(recordFromHash('#k=' + SECOND)).toBeNull();
    expect(recordFromHash('#r=' + FIRST)).toBeNull();
    expect(recordFromHash('#r=xyz')).toBeNull();
  });
});

describe('the coin check on the desk (ft_Y_17.AC27)', () => {
  it('ft_Y_17.AC27 the desk signs with the check a phone handed it while the record holds under it, or starts the record with it', () => {
    const record = signLedger(ledgerKey(FIRST), 2, entries);
    expect(deskStand(SHARED, record)).toEqual({ kind: 'kept', signer: SHARED, keep: false });
    // none handed, or a check no longer the record's (all phones unpaired, a new record begun): the desk changes no coins
    expect(deskStand(undefined, record)).toEqual({ kind: 'missing' });
    expect(deskStand(bytesToHex(ledgerKey(SECOND)), record)).toEqual({ kind: 'missing' });
    // with no record yet it would start one with the check handed, as the phone that handed it would
    expect(deskStand(SHARED, undefined)).toEqual({ kind: 'own', signer: SHARED });
  });
});
