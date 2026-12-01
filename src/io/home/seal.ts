import { cbc } from '@noble/ciphers/aes.js';
import { hkdf } from '@noble/hashes/hkdf.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { utf8ToBytes } from '@noble/hashes/utils.js';

/**
 * Sealed bodies of the home port (SEC-08 in `docs/home-network-security.md`): every body between the phone and the laptop
 * is AES-256-CBC under a key derived from the pairing key (HKDF-SHA256, salt `pianor-home`, info `seal-1`), sent as base64
 * of a random 16-byte IV and the ciphertext. The call's signature (SEC-07, `sign.ts`) is over these sealed bytes, so it is
 * encrypt-then-MAC. CBC with a separate MAC because Windows PowerShell 5.1 (`pianor.ps1`) has no AES-GCM or ChaCha20.
 * `@noble/ciphers` (MIT, audited): a page on plain HTTP has no `crypto.subtle`.
 */

/** The sealing key, from the MAC key (the SHA-256 of the pairing key). */
export function encKey(mac: Uint8Array): Uint8Array {
  return hkdf(sha256, mac, utf8ToBytes('pianor-home'), utf8ToBytes('seal-1'), 32);
}

function toBase64(bytes: Uint8Array): string {
  let text = '';
  for (const b of bytes) text += String.fromCharCode(b);
  return btoa(text);
}

function fromBase64(text: string): Uint8Array | null {
  // padded, as .NET's FromBase64String in pianor.ps1 requires, so both servers refuse the same text
  if (text.length % 4 !== 0 || !/^[A-Za-z0-9+/]+=*$/u.test(text)) return null;
  try {
    return Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
}

export function seal(key: Uint8Array, text: string, iv: Uint8Array = crypto.getRandomValues(new Uint8Array(16))): string {
  const ct = cbc(key, iv).encrypt(utf8ToBytes(text));
  const out = new Uint8Array(16 + ct.length);
  out.set(iv);
  out.set(ct, 16);
  return toBase64(out);
}

/** The text of a sealed body, or null when it is not one under this key. */
export function open(key: Uint8Array, sealed: string): string | null {
  const bytes = fromBase64(sealed.trim());
  if (!bytes || bytes.length < 32 || bytes.length % 16 !== 0) return null;
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(cbc(key, bytes.subarray(0, 16)).decrypt(bytes.subarray(16)));
  } catch {
    return null;
  }
}
