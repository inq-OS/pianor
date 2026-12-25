import { describe, expect, it } from 'vitest';
import { MemoryStore } from '../storage/MemoryStore';
import { DISK_COPY_FAILED_KEY, diskCopyWatch } from './diskCopyWatch';

function sign() {
  const calls: [string, boolean][] = [];
  return { calls, sign: { record: (what: string, saved: boolean) => void calls.push([what, saved]) } };
}

describe('disk copy watch', () => {
  it('stays silent where no disk copy was ever kept, and cries once one was and the next fails', async () => {
    const quiet = sign();
    const watch = diskCopyWatch(new MemoryStore(), quiet.sign);
    await watch('disk:playlog', false);
    expect(quiet.calls).toEqual([]);
    await watch('disk:playlog', true);
    await watch('disk:playlog', false);
    expect(quiet.calls).toEqual([['disk:playlog', true], ['disk:playlog', false]]);
  });

  it('remembers across restarts that a copy was once kept', async () => {
    const store = new MemoryStore();
    await diskCopyWatch(store, sign().sign)('disk:config', true);
    const later = sign();
    await diskCopyWatch(store, later.sign)('disk:playlog', false);
    expect(later.calls).toEqual([['disk:playlog', false]]);
  });

  it('ft_1_63.AC14 keeps since when the copies fail for the System config page, until every kind is written again', async () => {
    const store = new MemoryStore();
    let hour = 1;
    const watch = diskCopyWatch(store, sign().sign, () => `2000-01-01T0${hour++}:00:00.000Z`);
    await watch('disk:playlog', false);
    expect(await store.get(DISK_COPY_FAILED_KEY)).toBeNull();
    await watch('disk:playlog', true);
    await watch('disk:playlog', false);
    await watch('disk:config', false);
    await watch('disk:config', true);
    expect(await store.get(DISK_COPY_FAILED_KEY)).toBe('2000-01-01T01:00:00.000Z');
    await watch('disk:playlog', true);
    expect(await store.get(DISK_COPY_FAILED_KEY)).toBeNull();
  });
});
