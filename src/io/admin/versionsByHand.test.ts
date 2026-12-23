import { describe, expect, it } from 'vitest';
import { NO_VERSIONS_BY_HAND, withJoined } from '../../core/piece/versionsByHand';
import { MemoryStore } from '../storage/MemoryStore';
import { createVersionsRecord } from './versionsByHand';

describe('the versions joined by hand on the device\'s store', () => {
  it('ft_1_80.AC10 a kept record is there at the next start, and one that cannot be saved changes nothing', async () => {
    const store = new MemoryStore();
    const record = await createVersionsRecord(store);
    const joined = withJoined(NO_VERSIONS_BY_HAND, ['a', 'b']);
    await record.keep(joined);
    expect((await createVersionsRecord(store)).now()).toEqual(joined);
    const broken = await createVersionsRecord({ get: () => Promise.reject(new Error('x')), set: () => Promise.reject(new Error('x')), remove: () => Promise.resolve(), keys: () => Promise.resolve([]) });
    await expect(broken.keep(joined)).rejects.toThrow();
    expect(broken.now()).toEqual(NO_VERSIONS_BY_HAND);
  });
});
