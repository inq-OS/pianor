// Covers core_11.AC8: a finished bar is saved alone, beside the log, and no order of events loses it.
import { describe, expect, it, vi } from 'vitest';
import progressionJson from '../../content/curriculum/progression.json';
import { ProfileRepository, appendBarPlays, parseProgressionConfig, type BarPlay, type ProfileData } from '../../src/core/progression';
import { ProfileService } from '../../src/game/profile/ProfileService';
import { MemoryStore } from '../../src/io/storage/MemoryStore';

const config = parseProgressionConfig(progressionJson);
const dayOf = (iso: string) => iso.slice(0, 10);
const START = Date.UTC(1998, 10, 17, 10);
const setup = (store = new MemoryStore()) => ({ store, repository: new ProfileRepository(store, config, { dayOf, idFactory: () => 'mia', onDropped: () => undefined }) });
const bar = (n: number, more: Partial<BarPlay> = {}): BarPlay => ({
  at: new Date(START + n * 3000).toISOString(), pieceId: 'a', bar: n % 8, notes: 4, firstTry: 4, timing: null, mode: 'wait', tempoPercent: 100, section: null, misses: [], ...more,
});
/** A seeded source of chance. */
const chance = (seed: number) => () => (seed = (seed * 48271) % 2147483647) / 2147483647;

/** Saves `plays` as bars finished one after another, as the game does. */
async function playBars(repository: ProfileRepository, profile: ProfileData, plays: readonly BarPlay[]): Promise<ProfileData> {
  for (const play of plays) {
    const before = profile.practice;
    profile = { ...profile, practice: appendBarPlays(before, [play], dayOf) };
    await repository.savePlays(profile, before, [play]);
  }
  return profile;
}
const reopened = async (store: MemoryStore) => {
  const loaded = await setup(store).repository.load('mia');
  if (!loaded.ok) throw new Error(loaded.reason);
  return loaded.profile;
};
const parts = (store: MemoryStore) => store.keys('pianor/v1/player/mia/practiceLogPart/');

describe('core_11.AC8 the practice log in parts', () => {
  it('core_11.AC8 a finished bar writes neither the log nor the profile, and little however long the log is', async () => {
    const { store, repository } = setup();
    const mia = { ...(await repository.createProfile('Mia')), practice: { bars: Array.from({ length: 5000 }, (_, i) => bar(i, { pieceId: `p${i % 20}` })) } };
    await repository.save(mia);
    const written: { key: string; size: number }[] = [];
    const set = store.set.bind(store);
    store.set = (key, value) => {
      written.push({ key, size: value.length });
      return set(key, value);
    };
    const played = await playBars(repository, mia, Array.from({ length: 200 }, (_, i) => bar(5000 + i)));
    expect(written.every(({ key }) => key.includes('/practiceLogPart/'))).toBe(true);
    expect(Math.max(...written.map(({ size }) => size))).toBeLessThan(25_000);
    expect(await parts(store)).toHaveLength(4); // 64 bars each
    expect((await reopened(store)).practice).toEqual(played.practice);
  });

  it('core_11.AC8 the log read from its parts is the log that was played, past the cap of a piece and over many days', async () => {
    const next = chance(7);
    const { store, repository } = setup();
    let mia = await repository.createProfile('Mia');
    let at = START;
    for (let round = 0; round < 6; round++) {
      const plays = Array.from({ length: 350 }, (_, i) => {
        at += next() < 0.02 ? 40_000_000 : 1000 + Math.floor(next() * 4000);
        return bar(i, { at: new Date(at).toISOString(), pieceId: next() < 0.9 ? 'a' : 'b', firstTry: Math.floor(next() * 5), section: next() < 0.1 ? { first: 0, last: 7 } : null });
      });
      mia = await playBars(repository, mia, plays);
      expect((await reopened(store)).practice, `round ${round}`).toEqual(mia.practice);
      if (round % 2 === 1) await repository.foldLog(mia);
      expect((await reopened(store)).practice, `round ${round}, written whole`).toEqual(mia.practice);
    }
    expect(mia.practice.droppedMs).toBeDefined();
  });

  it('core_11.AC8 the log is written whole again when the player is opened with many bars beside it, and never while playing', async () => {
    const { store, repository } = setup();
    let mia = await playBars(repository, await repository.createProfile('Mia'), Array.from({ length: 500 }, (_, i) => bar(i)));
    await repository.foldLog(mia);
    expect((await parts(store)).length).toBeGreaterThan(0); // not many enough yet
    mia = await playBars(repository, mia, Array.from({ length: 20 }, (_, i) => bar(500 + i)));
    await repository.setActiveId('mia');
    const service = await ProfileService.create({ repository: setup(store).repository, config, catalogue: () => [] });
    await vi.waitFor(async () => expect(await parts(store)).toEqual([]));
    expect(service.profile.practice).toEqual(mia.practice);
    expect((await reopened(store)).practice).toEqual(mia.practice);
    await service.recordBarPlays([bar(520)]);
    expect(await parts(store)).toHaveLength(1);
    expect((await reopened(store)).practice.bars).toHaveLength(521);
  });

  it('core_11.AC8 cut short at any write or remove, no bar is lost and none is there twice', async () => {
    for (let cutAt = 1; cutAt < 60; cutAt++) {
      const inner = new MemoryStore();
      await playBars(setup(inner).repository, await setup(inner).repository.createProfile('Mia'), Array.from({ length: 510 }, (_, i) => bar(i)));
      let calls = 0;
      // from this call on the machine is off
      const step = <T>(work: () => Promise<T>) => (++calls >= cutAt ? Promise.reject(new Error('off')) : work());
      const cut = { get: (k: string) => inner.get(k), keys: (k: string) => inner.keys(k), set: (k: string, v: string) => step(() => inner.set(k, v)), remove: (k: string) => step(() => inner.remove(k)) };
      const repository = new ProfileRepository(cut, config, { dayOf });
      const loaded = await repository.load('mia');
      if (!loaded.ok) throw new Error(loaded.reason);
      let mia = loaded.profile;
      let safe = mia.practice.bars.length;
      try {
        for (let i = 0; i < 8; i++) {
          mia = await playBars(repository, mia, [bar(510 + i)]);
          safe = mia.practice.bars.length;
          await repository.foldLog(mia);
        }
      } catch {
        // off
      }
      const bars = (await reopened(inner)).practice.bars;
      expect(bars, `cut at ${cutAt}`).toEqual(mia.practice.bars.slice(0, bars.length));
      expect(bars.length, `cut at ${cutAt}`).toBeGreaterThanOrEqual(safe);
    }
  });

  it('core_11.AC8 a write that fails is made good by the next bar', async () => {
    const { store, repository } = setup();
    let mia = await playBars(repository, await repository.createProfile('Mia'), [bar(0), bar(1)]);
    const set = store.set.bind(store);
    store.set = () => Promise.reject(new Error('full'));
    const before = mia.practice;
    mia = { ...mia, practice: appendBarPlays(before, [bar(2)], dayOf) };
    await expect(repository.savePlays(mia, before, [bar(2)])).rejects.toThrow('full');
    store.set = set;
    mia = await playBars(repository, mia, [bar(3)]);
    expect((await reopened(store)).practice).toEqual(mia.practice);
  });

  it('core_11.AC8 bars go on after another window deleted the player, replaced the log or wrote it whole', async () => {
    for (const what of ['delete', 'replace'] as const) {
      const { store, repository } = setup();
      const mia = await playBars(repository, await repository.createProfile('Mia'), [bar(0), bar(1)]);
      const other = setup(store).repository;
      if (what === 'delete') await other.deleteProfile('mia');
      else await other.save({ ...mia, practice: { bars: [bar(7)] } });
      if (what === 'delete') expect(await store.keys('pianor/v1/player/')).toEqual([]);
      const on = await playBars(repository, mia, [bar(2)]);
      expect((await reopened(store)).practice, what).toEqual(on.practice);
    }
  });

  it('core_11.AC8 a player opened between another window\'s two writes does not take the old log for the new one', async () => {
    const { store, repository } = setup();
    const mia = await playBars(repository, await repository.createProfile('Mia'), [bar(0), bar(1)]);
    const other = setup(store).repository;
    let seen: ProfileData | null = null;
    const set = store.set.bind(store);
    store.set = async (key, value) => {
      await set(key, value);
      if (key.endsWith('/practiceLogStamp') && seen === null) seen = await other.load('mia').then((r) => (r.ok ? r.profile : null));
    };
    await setup(store).repository.save({ ...mia, practice: { bars: [bar(7)] } });
    store.set = set;
    if (seen === null) throw new Error('the player was not opened');
    // the last save wins as a whole: that window's own log goes with its profile
    await other.save(seen);
    expect((await reopened(store)).practice).toEqual((seen as ProfileData).practice);
  });

  it('core_11.AC8 a change of the profile whose save failed is saved with the next bar, and only then', async () => {
    const { store, repository } = setup();
    let mia = await playBars(repository, await repository.createProfile('Mia'), [bar(0)]);
    mia = { ...mia, name: 'Maja' };
    const set = store.set.bind(store);
    store.set = (key, value) => (key.endsWith('/profile') ? Promise.reject(new Error('full')) : set(key, value));
    await expect(repository.save(mia)).rejects.toThrow('full');
    const written: string[] = [];
    store.set = (key, value) => {
      written.push(key.split('/')[4]!);
      return set(key, value);
    };
    mia = await playBars(repository, mia, [bar(1), bar(2)]);
    expect(written).toEqual(['practiceLogPart', 'profile', 'practiceLogPart']);
    expect((await reopened(store)).name).toBe('Maja');
    expect((await reopened(store)).practice).toEqual(mia.practice);
  });

  it('core_11.AC8 parts beside a log an older build wrote are copied aside before they are removed', async () => {
    const store = new MemoryStore();
    const dropped = vi.fn();
    const repository = new ProfileRepository(store, config, { dayOf, idFactory: () => 'mia', onDropped: dropped });
    const mia = await playBars(repository, await repository.createProfile('Mia'), Array.from({ length: 100 }, (_, i) => bar(i)));
    const kept = await Promise.all((await parts(store)).map((key) => store.get(key)));
    expect(kept).toHaveLength(2);
    // the older build sees no parts: its log has none of these bars, and no stamp in its text
    await store.set('pianor/v1/player/mia/practiceLog', JSON.stringify({ schemaVersion: 1, bars: [bar(200)] }));
    await store.set('pianor/v1/player/mia/practiceLogStamp', 'older');
    const again = new ProfileRepository(store, config, { dayOf, onDropped: dropped });
    const loaded = await again.load('mia');
    if (!loaded.ok) throw new Error(loaded.reason);
    expect(loaded.profile.practice.bars).toEqual([bar(200)]);
    expect(dropped).toHaveBeenCalledTimes(1);
    const on = await playBars(again, loaded.profile, [bar(201)]);
    expect(await parts(store)).toEqual([]);
    const copies = await Promise.all((await store.keys('pianor/v1/corrupt/mia-practiceLog')).map((key) => store.get(key)));
    expect(copies.sort()).toEqual(kept.sort());
    expect((await reopened(store)).practice).toEqual(on.practice);
    expect(mia.practice.bars).toHaveLength(100);
  });

  it('core_11.AC8 two windows on one player without a lock: a window whose part the other wrote over writes the log whole', async () => {
    const { store, repository } = setup();
    const start = await playBars(repository, await repository.createProfile('Mia'), [bar(0)]);
    const other = setup(store).repository;
    const seen = await other.load('mia');
    if (!seen.ok) throw new Error(seen.reason);
    let mine = await playBars(repository, start, Array.from({ length: 99 }, (_, i) => bar(1 + i)));
    await playBars(other, seen.profile, [bar(300)]);
    mine = await playBars(repository, mine, Array.from({ length: 10 }, (_, i) => bar(400 + i)));
    expect((await reopened(store)).practice).toEqual(mine.practice);
  });

  it('core_11.AC8 a damaged part is copied aside and costs only itself; the next bar writes the log whole', async () => {
    const { store, repository } = setup();
    await playBars(repository, await repository.createProfile('Mia'), Array.from({ length: 100 }, (_, i) => bar(i)));
    const [first] = (await parts(store)).sort();
    await store.set(first!, '{ nope');
    const again = setup(store).repository;
    const loaded = await again.load('mia');
    if (!loaded.ok) throw new Error(loaded.reason);
    expect(loaded.profile.practice.bars).toHaveLength(36);
    expect(await store.keys('pianor/v1/corrupt/')).toHaveLength(1);
    const on = await playBars(again, loaded.profile, [bar(100)]);
    expect(await parts(store)).toEqual([]);
    expect((await reopened(store)).practice).toEqual(on.practice);
  });

  it('core_11.AC8 an export holds the bars of the parts, and a bar that cannot be read back is left out alone', async () => {
    const { store, repository } = setup();
    const mia = await playBars(repository, await repository.createProfile('Mia'), [bar(0), bar(1, { notes: 0.5 }), bar(2)]);
    expect((await reopened(store)).practice.bars.map((b) => b.bar)).toEqual([0, 2]);
    const file = JSON.parse(await repository.exportProfile(mia.id)) as { documents: { practiceLog: { bars: unknown[] } } };
    expect(file.documents.practiceLog.bars).toHaveLength(2);
    expect(Object.keys(file.documents.practiceLog)).toEqual(['schemaVersion', 'bars']);
  });
});
