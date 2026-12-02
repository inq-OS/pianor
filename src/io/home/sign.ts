import { hmac } from '@noble/hashes/hmac.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js';

/**
 * Signed calls of the home port (SEC-07 in `docs/home-network-security.md`): the pairing key never travels. The phone
 * signs each call with HMAC-SHA256 under the SHA-256 of its key (the hash the home file keeps), over the method, the
 * path, its time, a fresh nonce and the SHA-256 of the body; the laptop signs its answer over the status, that nonce and
 * the body. `@noble/hashes` (MIT, audited) because a page on plain HTTP has no `crypto.subtle`; the Node server
 * (`tools/home/server.ts`) uses this module too, and `pianor.ps1` the same in .NET.
 */

/** A call more than this far from the server's clock is refused. */
export const SIGN_WINDOW_MS = 60_000;
export const TIME_HEADER = 'X-Pianor-Time';
export const NONCE_HEADER = 'X-Pianor-Nonce';
export const SIG_HEADER = 'X-Pianor-Sig';
export const ANSWER_SIG_HEADER = 'X-Pianor-Answer-Sig';
/** The same signature over an empty body: lets the laptop check the key before it takes a large body (a photo, SEC-14). */
export const PRE_SIG_HEADER = 'X-Pianor-Pre';

const hex = (bytes: Uint8Array) => bytesToHex(bytes);
const bodyHash = (body: string | Uint8Array) => hex(sha256(typeof body === 'string' ? utf8ToBytes(body) : body));

/** The MAC key: SHA-256 of the pairing key's text. */
export function macKey(key: string): Uint8Array {
  return sha256(utf8ToBytes(key));
}

export function requestBase(method: string, path: string, time: number, nonce: string, body: string | Uint8Array): string {
  return ['pianor-call-1', method.toUpperCase(), path, String(time), nonce, bodyHash(body)].join('\n');
}

export function answerBase(status: number, nonce: string, body: string | Uint8Array): string {
  return ['pianor-answer-1', String(status), nonce, bodyHash(body)].join('\n');
}

export function sign(key: Uint8Array, base: string): string {
  return hex(hmac(sha256, key, utf8ToBytes(base)));
}

export function isNonce(text: unknown): text is string {
  return typeof text === 'string' && /^[0-9a-f]{32}$/u.test(text);
}

/** 128 random bits (`crypto.getRandomValues` works on plain HTTP, unlike `crypto.subtle`). */
export function newNonce(): string {
  return hex(crypto.getRandomValues(new Uint8Array(16)));
}
