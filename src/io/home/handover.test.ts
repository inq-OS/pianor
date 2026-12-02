import { describe, expect, it } from 'vitest';
import { isLoopback } from './handover';

describe('the parent\'s page on the laptop itself (SEC-11)', () => {
  it('knows the laptop by its loopback names, and a phone\'s address is not one', () => {
    for (const host of ['localhost', '127.0.0.1', '127.1.2.3', '[::1]']) expect(isLoopback(host)).toBe(true);
    for (const host of ['192.168.1.20', '10.0.0.5', 'laptop.local', '127.0.0.1.example']) expect(isLoopback(host)).toBe(false);
  });
});
