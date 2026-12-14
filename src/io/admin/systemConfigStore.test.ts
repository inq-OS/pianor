import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_HOLD_RULES } from '../../core/judge/timing';
import { applyTunables } from '../../core/system/tunables';
import { SYSTEM_CONFIG_KEY } from '../../core/system/systemConfig';
import { MemoryStore } from '../storage/MemoryStore';
import { CONFIG_BACKUP_API, createSystemConfigStore, KEPT_BACKUPS, postConfigBackup } from './systemConfigStore';

afterEach(() => {
  applyTunables({});
});

describe('the System config store (ft_1_62)', () => {
  it('ft_1_62.AC1 keeps the record on this computer and writes its values in when a page starts', async () => {
    const memory = new MemoryStore();
    const store = createSystemConfigStore(memory);
    expect(await store.read()).toEqual({ values: {}, touch: {} });
    await store.write({ values: { 'tempo.hold.slackMs': 120 }, touch: { p1: { 'ez-220': { soft: 20, loud: 72 } } } });
    expect(await memory.get(SYSTEM_CONFIG_KEY)).toContain('"schemaVersion":1');
    const config = await store.read();
    applyTunables(config.values);
    expect(DEFAULT_HOLD_RULES.slackMs).toBe(120);
    expect(config.touch['p1']).toEqual({ 'ez-220': { soft: 20, loud: 72 } });
  });

  it('ft_1_62.AC9 keeps each record it replaces as a backup, newest first, the newest 20 only', async () => {
    let clock = 1000;
    const store = createSystemConfigStore(new MemoryStore(), () => clock);
    await store.write({ values: { 'input.midi.lateMs': 1 }, touch: {} });
    expect(await store.backups()).toEqual([]);
    await store.write({ values: { 'input.midi.lateMs': 1 }, touch: {} });
    expect(await store.backups()).toEqual([]);
    for (let n = 2; n <= KEPT_BACKUPS + 5; n++) {
      clock += 10;
      await store.write({ values: { 'input.midi.lateMs': n }, touch: {} });
    }
    const backups = await store.backups();
    expect(backups).toHaveLength(KEPT_BACKUPS);
    expect(backups[0]!.config.values['input.midi.lateMs']).toBe(KEPT_BACKUPS + 4);
    expect(backups.at(-1)!.config.values['input.midi.lateMs']).toBe(5);
    expect(backups[0]!.replacedAt).toBe(clock);
  });

  it('ft_1_62.AC9 sends each saved record to the game\'s own server, and forgets a failed post', async () => {
    const send = vi.fn(() => Promise.reject(new Error('no server')));
    postConfigBackup('{"x":1}', send as unknown as typeof fetch);
    expect(send).toHaveBeenCalledWith(CONFIG_BACKUP_API, { method: 'POST', body: '{"x":1}' });
    await Promise.resolve();
  });

  it('reads a store that fails as nothing changed', async () => {
    const broken = { get: () => Promise.reject(new Error('x')), set: () => Promise.resolve(), remove: () => Promise.resolve(), keys: () => Promise.reject(new Error('x')) };
    const store = createSystemConfigStore(broken as never);
    expect(await store.read()).toEqual({ values: {}, touch: {} });
    expect(await store.backups()).toEqual([]);
  });
});
