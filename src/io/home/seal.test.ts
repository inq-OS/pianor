import { createDecipheriv, createHash, hkdfSync } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { macKey } from './sign';
import { encKey, open, seal } from './seal';

describe('sealed bodies of the home port (SEC-08)', () => {
  const key = '0123456789abcdef0123456789abcdef';

  it('the sealing key is HKDF-SHA256 of the MAC key, the same as Node\'s own', () => {
    const node = Buffer.from(hkdfSync('sha256', macKey(key), Buffer.from('pianor-home'), Buffer.from('seal-1'), 32));
    expect(Buffer.from(encKey(macKey(key))).toString('hex')).toBe(node.toString('hex'));
  });

  it('seals as base64 of a random IV and AES-256-CBC, which Node opens alike, and opens what it sealed', () => {
    const k = encKey(macKey(key));
    const text = '{"rev":1,"words":"pühapäev"}';
    const sealed = seal(k, text);
    expect(sealed).toMatch(/^[A-Za-z0-9+/]+=*$/u);
    expect(sealed).not.toContain('rev');
    const bytes = Buffer.from(sealed, 'base64');
    const d = createDecipheriv('aes-256-cbc', Buffer.from(k), bytes.subarray(0, 16));
    expect(Buffer.concat([d.update(bytes.subarray(16)), d.final()]).toString('utf8')).toBe(text);
    expect(open(k, sealed)).toBe(text);
    expect(seal(k, text)).not.toBe(sealed);
  });

  it('what is not a sealed body opens to nothing', () => {
    const k = encKey(macKey(key));
    expect(open(k, '{"rev":1}')).toBeNull();
    expect(open(k, 'AAAA')).toBeNull();
    expect(open(encKey(macKey('f'.repeat(32))), seal(k, 'x'.repeat(40)))).toBeNull();
    expect(createHash('sha256').update('').digest('hex')).toHaveLength(64);
  });
});
