import { createHash, createHmac, hkdfSync } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { checkLedger, ledgerKey, signLedger } from './ledgerSeal';
import { macKey } from './sign';

const KEY = '0123456789abcdef0123456789abcdef';
const entries = [{ kind: 'granted' as const, player: 'p1', ref: 'l1', coins: 3 }];

describe('the signature of the phones\' coin record (SEC-12)', () => {
  it('is HMAC-SHA256 under a key derived from the pairing key itself, which the laptop never holds', () => {
    const key = ledgerKey(KEY);
    expect(Buffer.from(key).toString('hex')).toBe(Buffer.from(hkdfSync('sha256', Buffer.from(KEY, 'hex'), 'pianor-home', 'ledger-1', 32)).toString('hex'));
    // the laptop holds the key's SHA-256 (the key of the signed calls): a record signed with that is not a phone's
    expect(Buffer.from(macKey(KEY)).toString('hex')).toBe(createHash('sha256').update(KEY).digest('hex'));
    const ledger = signLedger(key, 1, entries);
    expect(ledger.mac).toBe(createHmac('sha256', key).update(JSON.stringify([1, [['granted', 'p1', 'l1', 3, 0]]])).digest('hex'));
    expect(checkLedger(key, signLedger(macKey(KEY), 1, entries), 0)).toEqual({ ok: false, why: 'changed' });
  });

  it('a record changed, put back older or removed after this phone saw one is changed; none at all is none', () => {
    const key = ledgerKey(KEY);
    const ledger = signLedger(key, 3, entries);
    expect(checkLedger(key, ledger, 3)).toEqual({ ok: true, seq: 3, entries });
    expect(checkLedger(key, { ...ledger, entries: [{ ...entries[0]!, coins: 30 }] }, 0)).toEqual({ ok: false, why: 'changed' });
    expect(checkLedger(key, ledger, 4)).toEqual({ ok: false, why: 'changed' });
    expect(checkLedger(key, undefined, 4)).toEqual({ ok: false, why: 'changed' });
    expect(checkLedger(key, undefined, 0)).toEqual({ ok: false, why: 'none' });
  });
});
