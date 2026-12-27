import { describe, expect, it } from 'vitest';
import { MemoryStore } from '../storage/MemoryStore';
import { CAST_DEFAULTS_KEY, EMPTY_CAST_DEFAULTS } from '../../core/admin/castDefaults';
import { createCastDefaults } from './castDefaults';

describe("the cast's defaults on the device's store (ft_1_50)", () => {
  it('saves and reads them; a store that fails reads none and refuses the save', async () => {
    const store = new MemoryStore();
    const access = createCastDefaults(store);
    expect(await access.read()).toEqual(EMPTY_CAST_DEFAULTS);
    const record = { schemaVersion: 1 as const, cast: { characters: { fisherman: { chance: 0.2 } } } };
    expect(access.latest()).toEqual(EMPTY_CAST_DEFAULTS);
    expect(await access.save(record)).toBe(true);
    expect(access.latest()).toEqual(record);
    expect(await store.get(CAST_DEFAULTS_KEY)).not.toBeNull();
    expect(await access.read()).toEqual(record);
    const broken = createCastDefaults({ get: () => Promise.reject(new Error('x')), set: () => Promise.reject(new Error('x')), remove: () => Promise.resolve(), keys: () => Promise.resolve([]) });
    expect(await broken.read()).toEqual(EMPTY_CAST_DEFAULTS);
    expect(await broken.save(record)).toBe(false);
  });
});
