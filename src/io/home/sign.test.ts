import { createHash, createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { answerBase, isNonce, macKey, newNonce, requestBase, sign } from './sign';

describe('signed calls of the home port (SEC-07)', () => {
  it('the MAC key is the SHA-256 of the pairing key: the hash the home file keeps', () => {
    const key = '0123456789abcdef0123456789abcdef';
    expect(Buffer.from(macKey(key)).toString('hex')).toBe(createHash('sha256').update(key, 'utf8').digest('hex'));
  });

  it('signs with HMAC-SHA256, the same as Node\'s own', () => {
    const k = macKey('f'.repeat(32));
    const base = requestBase('put', '/api/book', 946684800000, 'a'.repeat(32), '{"rev":0}');
    expect(sign(k, base)).toBe(createHmac('sha256', Buffer.from(k)).update(base, 'utf8').digest('hex'));
  });

  it('a request names its kind, method, path, time, nonce and the SHA-256 of its body; an answer its status, the nonce and its body', () => {
    const empty = createHash('sha256').update('').digest('hex');
    expect(requestBase('get', '/api/book', 5, 'n', '')).toBe(`pianor-call-1\nGET\n/api/book\n5\nn\n${empty}`);
    expect(answerBase(200, 'n', '')).toBe(`pianor-answer-1\n200\nn\n${empty}`);
  });

  it('a nonce is 128 random bits in hex, new each time', () => {
    const a = newNonce();
    expect(isNonce(a)).toBe(true);
    expect(newNonce()).not.toBe(a);
    expect(isNonce('A'.repeat(32))).toBe(false);
  });
});
