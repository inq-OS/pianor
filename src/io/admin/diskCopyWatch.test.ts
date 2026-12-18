import { describe, expect, it } from 'vitest';
import { MemoryStore } from '../storage/MemoryStore';
import { diskCopyWatch } from './diskCopyWatch';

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
});
