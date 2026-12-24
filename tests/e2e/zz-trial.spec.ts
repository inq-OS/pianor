import { expect, test } from './fixtures';

test('trial: the first one fails', () => { expect(1).toBe(2); });
test('trial: one takes three minutes', async () => { test.setTimeout(240_000); await new Promise((r) => { setTimeout(r, 180_000); }); });
test('trial: the last one fails too', () => { expect('a').toBe('b'); });
