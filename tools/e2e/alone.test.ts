import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { takeTurn } from './alone.ts';

describe('a browser test that needs the machine to itself (tools/e2e/alone.ts)', () => {
  let dir = '';
  beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'pianor-turns-')); });
  afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

  /** Whether the turn is given within a moment. */
  const given = (turn: Promise<unknown>) => Promise.race([turn.then(() => true), new Promise<boolean>((done) => setTimeout(() => done(false), 80))]);
  const others = (...alive: number[]) => ({ pid: 1, alive: (pid: number) => pid === 1 || alive.includes(pid), everyMs: 5 });

  it('tests side by side do not wait for each other', async () => {
    await takeTurn(dir, false, others(2));
    expect(await given(takeTurn(dir, false, { ...others(1), pid: 2, alive: () => true }))).toBe(true);
  });

  it('one alone waits until the others have ended, and no new one starts meanwhile', async () => {
    const end = await takeTurn(dir, false, { ...others(), pid: 1, alive: () => true });
    const alone = takeTurn(dir, true, { pid: 2, alive: () => true, everyMs: 5 });
    expect(await given(alone)).toBe(false);
    const third = takeTurn(dir, false, { pid: 3, alive: () => true, everyMs: 5 });
    end();
    expect(await given(alone)).toBe(true);
    expect(await given(third)).toBe(false);
    (await alone)();
    expect(await given(third)).toBe(true);
  });

  it('two that need the machine alone go one after the other', async () => {
    const first = await takeTurn(dir, true, { pid: 1, alive: () => true, everyMs: 5 });
    const second = takeTurn(dir, true, { pid: 2, alive: () => true, everyMs: 5 });
    expect(await given(second)).toBe(false);
    first();
    expect(await given(second)).toBe(true);
  });

  it('a browser that was killed in its turn holds nobody up', async () => {
    writeFileSync(join(dir, 'plays-7'), '');
    writeFileSync(join(dir, 'alone'), '8');
    expect(await given(takeTurn(dir, true, others()))).toBe(true);
    expect(readdirSync(dir)).toEqual(['alone']);
  });

  it('what the same browser left from a test before holds it not up either', async () => {
    writeFileSync(join(dir, 'plays-1'), '');
    writeFileSync(join(dir, 'alone'), '1');
    expect(await given(takeTurn(dir, true, others()))).toBe(true);
  });

  it('a wait without end ends with an error that names what stands in the way', async () => {
    await takeTurn(dir, false, { pid: 2, alive: () => true });
    await expect(takeTurn(dir, true, { pid: 1, alive: () => true, everyMs: 5, atMostMs: 30 })).rejects.toThrow('plays-2');
  });
});
