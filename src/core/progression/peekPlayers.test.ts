import { describe, expect, it } from 'vitest';
import { peekPlayers, type KeyValueStore } from './repository';

function storeOf(entries: Record<string, string>): KeyValueStore & { writes: number } {
  const store = {
    writes: 0,
    get: (key: string) => Promise.resolve(entries[key] ?? null),
    set: () => { store.writes++; return Promise.resolve(); },
    remove: () => { store.writes++; return Promise.resolve(); },
    keys: (prefix: string) => Promise.resolve(Object.keys(entries).filter((k) => k.startsWith(prefix))),
  };
  return store as unknown as KeyValueStore & { writes: number };
}

describe('peeking at the players (ft_1_62)', () => {
  it('reads each player\'s id and name, never writes, and leaves out what it cannot read', async () => {
    const store = storeOf({
      'pianor/v1/player/p2/profile': JSON.stringify({ id: 'p2', name: 'Vint' }),
      'pianor/v1/player/p2/world': '{}',
      'pianor/v1/player/p1/profile': JSON.stringify({ id: 'p1', name: 'Tuvi' }),
      'pianor/v1/player/p3/profile': '{',
      'pianor/v1/profile/p4': JSON.stringify({ name: 'Kiur' }),
    });
    expect(await peekPlayers(store)).toEqual([{ id: 'p4', name: 'Kiur' }, { id: 'p1', name: 'Tuvi' }, { id: 'p2', name: 'Vint' }]);
    expect(store.writes).toBe(0);
  });
});
