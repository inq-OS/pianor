// Covers core_11.AC9: whatever is asked of a player's save at the same moment, the disk ends as the memory, and nothing that counted as saved is lost.
import { describe, expect, it } from 'vitest';
import progressionJson from '../../content/curriculum/progression.json';
import { ProfileRepository, parseProgressionConfig, type BarPlay, type KeyValueStore } from '../../src/core/progression';
import { ProfileService } from '../../src/game/profile/ProfileService';
import { MemoryStore } from '../../src/io/storage/MemoryStore';
import { webPlayerLock, type LockRequester } from '../../src/io/storage/playerLock';

const config = parseProgressionConfig(progressionJson);

/** A seeded source of chance. */
const chance = (seed: number) => () => (seed = (seed * 48271) % 2147483647) / 2147483647;

/** A store whose calls take a while, each its own: what was asked together overlaps. `refuse` throws for a write that shall fail, `unread` for a read. */
function slowStore(next: () => number, inner: KeyValueStore, refuse: () => boolean, unread: () => boolean): KeyValueStore {
  const wait = async () => { for (let n = Math.floor(next() * 12); n > 0; n--) await Promise.resolve(); };
  const slow = async <T>(work: () => Promise<T>): Promise<T> => { await wait(); const value = await work(); await wait(); return value; };
  const write = (work: () => Promise<void>) => slow(() => (refuse() ? Promise.reject(new Error('full')) : work()));
  const read = <T>(work: () => Promise<T>) => slow(() => (unread() ? Promise.reject(new Error('unread')) : work()));
  return { get: (k) => read(() => inner.get(k)), keys: (p) => read(() => inner.keys(p)), set: (k, v) => write(() => inner.set(k, v)), remove: (k) => write(() => inner.remove(k)) };
}

/** The browser's locks between windows: one holder a name. */
function browserLocks(): LockRequester {
  const owners = new Set<string>();
  return {
    async request(name, _options, callback) {
      if (owners.has(name)) return callback(null);
      owners.add(name);
      try { await callback({ name }); } finally { owners.delete(name); }
    },
  };
}

/** Two players, Ann (open) and Ben, in a service over a store whose calls take a while. */
async function setup(seed = 1, { locked = true, refuse = () => false, unread = () => false }: { locked?: boolean; refuse?: () => boolean; unread?: () => boolean } = {}) {
  const inner = new MemoryStore();
  let n = 0;
  const calm = new ProfileRepository(inner, config, { idFactory: () => `id-${++n}` });
  const maker = await ProfileService.create({ repository: calm, config, catalogue: () => [], askFirstPlayer: true });
  await maker.createPlayer('Ben');
  await maker.createPlayer('Ann');
  const locks = browserLocks();
  const open = (store: KeyValueStore = slowStore(chance(seed), inner, refuse, unread)) =>
    ProfileService.create({ repository: new ProfileRepository(store, config, { idFactory: () => `id-${++n}` }), config, catalogue: () => [], ...(locked ? { lock: webPlayerLock(locks) } : {}) });
  const service = await open();
  const [ann, ben] = ['Ann', 'Ben'].map((name) => service.profiles.find((p) => p.name === name)!.id) as [string, string];
  /** A player as the next start finds them. */
  const onDisk = async (id: string) => {
    const loaded = await new ProfileRepository(inner, config).load(id);
    return loaded.ok ? loaded.profile : null;
  };
  return { service, ann, ben, onDisk, inner, open };
}

/** Lets `n` turns of waiting work go by. */
const pass = async (n: number) => { while (n-- > 0) await Promise.resolve(); };

let bars = 0;
const bar = (): BarPlay => ({ at: new Date(Date.UTC(1998, 9, 5) + ++bars * 3000).toISOString(), pieceId: 'a', bar: bars % 8, notes: 4, firstTry: 4, timing: null, mode: 'wait', tempoPercent: 100, section: null, misses: [] });

describe('a player\'s save has one owner (core_11.AC9)', () => {
  it('core_11.AC9 opening the player who is open already, while they play, keeps what they played', async () => {
    for (let seed = 1; seed < 60; seed++) {
      const { service, ann, onDisk } = await setup(seed);
      const saved: Promise<unknown>[] = [service.addEarPoints(5), service.switchTo(ann)];
      await pass(seed * 4); // the player goes on while the save is being read
      saved.push(service.addEarPoints(2), service.recordBarPlays([bar()]));
      expect(await Promise.all(saved), `seed ${seed}`).toEqual([true, 'ok', true, true]);
      expect([service.profile.earPoints, service.profile.practice.bars.length], `seed ${seed}`).toEqual([7, 1]);
      expect(await onDisk(ann), `seed ${seed}`).toEqual(service.profile);
    }
  });

  it('core_11.AC9 a change made while another player is being opened is saved for the player it was made on', async () => {
    for (let seed = 1; seed < 30; seed++) {
      const { service, ann, ben, onDisk } = await setup(seed);
      const opened = service.switchTo(ben);
      await pass(seed);
      expect(await Promise.all([opened, service.addEarPoints(5), service.recordBarPlays([bar()])]), `seed ${seed}`).toEqual(['ok', true, true]);
      const left = await onDisk(ann);
      expect([left?.earPoints, left?.practice.bars.length, service.profile.name], `seed ${seed}`).toEqual([5, 1, 'Ben']);
      expect(await onDisk(ben)).toEqual(service.profile);
    }
  });

  it('core_11.AC9 a setting given to a player who is just being opened reaches the player in memory too', async () => {
    for (const locked of [true, false]) {
      for (let seed = 1; seed < 30; seed++) {
        const { service, ben, onDisk } = await setup(seed, { locked });
        expect(await Promise.all([service.setKeyLightsOf(ben, true), service.switchTo(ben)]), `seed ${seed}`).toEqual([true, 'ok']);
        await service.addEarPoints(1);
        expect((await onDisk(ben))?.settings.keyLights.enabled, `seed ${seed}`).toBe(true);
      }
    }
  });

  it('core_11.AC9 a player deleted while one of their settings is changed stays deleted', async () => {
    for (let seed = 1; seed < 30; seed++) {
      const { service, ben, inner } = await setup(seed);
      await Promise.all([service.setKeyLightsOf(ben, true), service.deletePlayer(ben), service.addDrillItems(['note:60'], ben)]);
      expect(await inner.keys(`pianor/v1/player/${ben}/`), `seed ${seed}`).toEqual([]);
    }
  });

  it('core_11.AC9 an import that replaces the open player stands, whatever was being saved', async () => {
    for (let seed = 1; seed < 30; seed++) {
      const { service, ann, onDisk } = await setup(seed);
      const backup = await service.exportActive();
      const imported = service.importPlayer(backup, 'replace');
      await pass(seed * 4);
      await Promise.all([imported, service.addEarPoints(1), service.addDrillItems(['note:60'])]);
      expect(await onDisk(ann), `seed ${seed}`).toEqual(service.profile);
    }
  });

  it('core_11.AC9 two saves of the world during a late claim land in the order they were made', async () => {
    const world = (flag: string) => ({ flags: [flag], items: [], met: {}, teacherVisits: [] });
    for (let seed = 1; seed < 30; seed++) {
      const { service, ann, ben, open } = await setup(seed);
      const late = await open();
      await service.switchTo(ben);
      expect(await Promise.all([late.saveWorld(ann, world('first')), late.saveWorld(ann, world('second'))]), `seed ${seed}`).toEqual([true, true]);
      expect((await late.worldOf(ann))?.flags, `seed ${seed}`).toEqual(['second']);
    }
  });

  it('core_11.AC9 a window that gets its player late does not write the world it read before over the newer one', async () => {
    const world = (...flags: string[]) => ({ flags, items: [], met: {}, teacherVisits: [] });
    for (const alsoPlayed of [false, true]) {
      const { service, ann, ben, open } = await setup();
      const late = await open();
      await late.worldOf(ann);
      expect(await service.saveWorld(ann, world('intro.started', 'met.fox'))).toBe(true);
      if (alsoPlayed) await service.addEarPoints(3);
      await service.switchTo(ben);
      expect([await late.saveWorld(ann, world('intro.started')), await late.saveWorld(ann, world('intro.started'))]).toEqual([false, false]);
      const now = await late.worldOf(ann);
      expect(now?.flags).toEqual(['intro.started', 'met.fox']);
      expect(await late.saveWorld(ann, { ...now!, flags: [...now!.flags, 'met.owl'] })).toBe(true);
      expect((await late.worldOf(ann))?.flags).toEqual(['intro.started', 'met.fox', 'met.owl']);
    }
  });

  it('a window does not write the curriculum it read before over the one another window gave since, until it reads it again', async () => {
    const { service, ann, open } = await setup();
    const studio = await open();
    const old = (await service.curriculumOf(ann))!;
    const read = (await studio.curriculumOf(ann))!;
    expect(await studio.saveCurriculum(ann, { ...read, assignments: [{ plan: 'lesson-book', players: [ann] }] })).toBe(true);
    expect(await service.saveCurriculum(ann, { ...old, base: 70 })).toBe(false);
    const now = (await service.curriculumOf(ann))!;
    expect(now.assignments).toHaveLength(1);
    expect(await service.saveCurriculum(ann, { ...now, base: 70 })).toBe(true);
    expect(await service.saveCurriculum(ann, { ...now, base: 75 })).toBe(true);
  });

  it('core_11.AC9 a page closed at any write leaves both players whole, with all that was answered as saved', async () => {
    let writes = Infinity;
    let points = 0;
    for (let cut = 0; cut < 60; cut++) {
      let left = Infinity;
      const { service, ann, ben, onDisk, open } = await setup(cut + 1, { refuse: () => left-- <= 0 });
      left = cut;
      const saved = { points: 0, bars: 0, lights: false, met: false };
      const running = [
        service.addEarPoints(1).then((ok) => { if (ok) saved.points++; }),
        service.recordBarPlays([bar(), bar()]).then((ok) => { if (ok) saved.bars += 2; }),
        service.setKeyLightsOf(ben, true).then((ok) => { saved.lights = ok; }),
        service.saveWorld(ann, { flags: ['met.fox'], items: [], met: {}, teacherVisits: [] }).then((ok) => { saved.met = ok; }),
        service.switchTo(ben).catch(() => undefined),
        service.addEarPoints(1).then((ok) => { if (ok) saved.points++; }),
        service.recordBarPlays([bar()]).then((ok) => { if (ok) saved.bars++; }),
      ];
      await Promise.all(running);
      if (left > 0 && writes === Infinity) writes = cut;
      points = saved.points;
      const [first, second] = [await onDisk(ann), await onDisk(ben)];
      expect(first?.earPoints, `cut at write ${cut}`).toBeGreaterThanOrEqual(saved.points);
      expect(first?.practice.bars.length, `cut at write ${cut}`).toBeGreaterThanOrEqual(saved.bars);
      if (saved.lights) expect(second?.settings.keyLights.enabled, `cut at write ${cut}`).toBe(true);
      expect(second, `cut at write ${cut}`).not.toBeNull();
      left = Infinity;
      const next = await open();
      expect(next.profiles).toHaveLength(2);
      expect(next.damaged).toEqual([]);
      if (saved.met) expect((await next.worldOf(ann))?.flags, `cut at write ${cut}`).toEqual(['met.fox']);
    }
    expect([writes < 60, points]).toEqual([true, 2]); // the last rounds were not cut at all
  });

  it('core_11.AC9 a world read before the player was left, or before they were opened late, is not written over a newer one', async () => {
    const world = (...flags: string[]) => ({ flags, items: [], met: {}, teacherVisits: [] });
    const { service, ann, ben, open } = await setup();
    const other = await open();
    await service.worldOf(ann);
    await other.worldOf(ann);
    await service.switchTo(ben);
    expect(await other.switchTo(ann)).toBe('ok');
    expect(await other.saveWorld(ann, world('newer'))).toBe(true);
    await other.createPlayer('Cat'); // lets Ann go
    expect(await service.saveWorld(ann, world('older'))).toBe(false);
    expect(await service.switchTo(ann)).toBe('ok');
    expect(await service.saveWorld(ann, world('older'))).toBe(false);
    expect((await service.worldOf(ann))?.flags).toEqual(['newer']);
    expect(await service.saveWorld(ann, world('newer', 'more'))).toBe(true);
    expect(await service.saveWorld(ann, world('newer', 'more', 'still'))).toBe(true);
  });

  it('core_11.AC9 opening the open player takes in what another window saved, with no lock or by an import', async () => {
    const plain = await setup(1, { locked: false });
    const second = await plain.open();
    await second.addEarPoints(7);
    expect(await plain.service.switchTo(plain.ann)).toBe('ok');
    await plain.service.addEarPoints(1);
    expect((await plain.onDisk(plain.ann))?.earPoints).toBe(8);

    const { service, ann, onDisk, open } = await setup();
    const importer = await open();
    await service.addEarPoints(99);
    const backup = (await service.exportActive()).replace('"earPoints": 99', '"earPoints": 500');
    await importer.importPlayer(backup, 'replace');
    expect(await service.switchTo(ann)).toBe('ok');
    await service.addEarPoints(1);
    expect((await onDisk(ann))?.earPoints).toBe(501);
  });

  it('core_11.AC9 a full store does not stop opening a player, the open one or another', async () => {
    let full = false;
    const { service, ann, ben } = await setup(1, { refuse: () => full });
    full = true;
    expect([await service.switchTo(ann), await service.switchTo(ben), service.profile.id]).toEqual(['ok', 'ok', ben]);
  });

  it('core_11.AC9 a read that fails anywhere while a player is opened leaves the window with a player no other window can take', async () => {
    for (let nth = 1; nth < 40; nth++) {
      let left = Infinity;
      const { service, ben, onDisk, open } = await setup(1, { unread: () => --left === 0 });
      const other = await open();
      await other.createPlayer('Cat');
      left = nth;
      await service.switchTo(ben).catch(() => undefined);
      left = Infinity;
      const opened = await other.switchTo(ben);
      expect(opened, `read ${nth}`).toBe(service.profile.id === ben ? 'busy' : 'ok');
      await other.addEarPoints(5);
      expect(await service.addEarPoints(1), `read ${nth}`).toBe(true);
      expect((await onDisk(ben))?.earPoints, `read ${nth}`).toBe(opened === 'ok' ? 5 : 1);
    }
  });

  it('core_11.AC9 a player deleted while another window is opening them stays deleted, and that window keeps its own', async () => {
    const answers: string[] = [];
    for (let nth = 1; nth < 12; nth++) {
      const { service, ann, ben, inner, open } = await setup();
      // the other window's nth read of the store waits until the player is deleted
      let left = Infinity;
      const deleted: boolean[] = [];
      const get = async (key: string) => {
        if (--left === 0) deleted.push(await service.deletePlayer(ann));
        return inner.get(key);
      };
      const other = await open({ get, keys: (p) => inner.keys(p), set: (k, v) => inner.set(k, v), remove: (k) => inner.remove(k) });
      await other.createPlayer('Cat');
      await service.switchTo(ben);
      left = nth;
      const opened = await other.switchTo(ann);
      if (deleted.length === 0) break;
      answers.push(opened);
      expect(deleted, `read ${nth}`).toEqual([opened !== 'ok']);
      expect(await other.addEarPoints(1), `read ${nth}`).toBe(true);
      expect((await inner.keys(`pianor/v1/player/${ann}/`)).length > 0, `read ${nth}`).toBe(opened === 'ok');
    }
    expect(new Set(answers)).toEqual(new Set(['unreadable', 'ok']));
  });

  it('core_11.AC9 a world whose read fails halfway is not handed out: it could be written over a newer one', async () => {
    for (let nth = 1; nth < 4; nth++) {
      let left = Infinity;
      const { service, ann, ben, open } = await setup(1, { unread: () => --left === 0 });
      const late = await open();
      left = nth;
      const read = await late.worldOf(ann);
      left = Infinity;
      await service.saveWorld(ann, { flags: ['newer'], items: [], met: {}, teacherVisits: [] });
      await service.switchTo(ben);
      if (read) expect(await late.saveWorld(ann, read), `read ${nth}`).toBe(false);
      expect((await late.worldOf(ann))?.flags, `read ${nth}`).toEqual(['newer']);
    }
  });

  it('core_11.AC9 a player open in another window is not deleted', async () => {
    const { service, ann, onDisk, open } = await setup();
    const other = await open();
    await other.createPlayer('Cat');
    expect(await other.deletePlayer(ann)).toBe(false);
    expect(await service.addEarPoints(1)).toBe(true);
    expect((await onDisk(ann))?.earPoints).toBe(1);
  });

  it('core_11.AC9 two windows, one leaving a player while the other changes them: both changes that count as saved are on the disk', async () => {
    for (let seed = 1; seed < 200; seed++) {
      const { service, ann, ben, onDisk, open } = await setup(seed);
      const other = await open();
      await other.createPlayer('Cat');
      const left = service.switchTo(ben);
      await pass(seed % 50);
      const points = service.addEarPoints(3);
      let lit = false;
      for (let n = 0; n < 60 && !lit; n++) lit = await other.setKeyLightsOf(ann, true);
      expect([await left, await points, lit], `seed ${seed}`).toEqual(['ok', true, true]);
      const saved = await onDisk(ann);
      expect([saved?.earPoints, saved?.settings.keyLights.enabled], `seed ${seed}`).toEqual([3, true]);
    }
  });

  it('core_11.AC9 random orders of two windows with the lock: every answer that says saved is on the disk', async () => {
    for (let seed = 1; seed <= 150; seed++) {
      const next = chance(seed * 104729);
      let failing = false;
      const { service, ann, ben, onDisk, open } = await setup(seed, { unread: () => failing && next() < 0.03 });
      const windows = [service, await open()];
      const ids = [ann, ben];
      const least = new Map(ids.map((id) => [id, { points: 0, bars: 0, items: [] as string[] }]));
      const running: Promise<unknown>[] = [];
      const steps: string[] = [];
      failing = seed % 2 === 0;
      for (let step = 0; step < 18; step++) {
        const w = Math.floor(next() * 2);
        const window = windows[w]!;
        const id = window.profile.id;
        const other = ids[Math.floor(next() * 2)]!;
        const kind = Math.floor(next() * 6);
        steps.push(`${w}:${kind}${other}`);
        if (kind === 0) running.push(window.addEarPoints(1).then((ok) => { if (ok) least.get(id)!.points++; }));
        else if (kind === 1) running.push(window.recordBarPlays([bar()]).then((ok) => { if (ok) least.get(id)!.bars++; }));
        else if (kind === 2) running.push(window.switchTo(other).catch(() => undefined));
        else if (kind === 3) running.push(window.setKeyLightsOf(other, next() < 0.5));
        else if (kind === 4) running.push(window.renamePlayer(other, `N${step}`).catch(() => undefined));
        else running.push(window.addDrillItems([`note:${40 + step}`], other).then((ok) => { if (ok) least.get(other)!.items.push(`note:${40 + step}`); }));
        await pass(Math.floor(next() * 120));
      }
      await Promise.all(running);
      failing = false;
      const why = `seed ${seed}: ${steps.join(' ')}`;
      const fresh = await open();
      for (const id of ids) {
        const saved = (await onDisk(id))!;
        const want = least.get(id)!;
        expect(saved.earPoints ?? 0, why).toBeGreaterThanOrEqual(want.points);
        expect(saved.practice.bars.length, why).toBeGreaterThanOrEqual(want.bars);
        const { record } = await fresh.knowledgeOf(id);
        for (const item of want.items) expect(JSON.stringify(record ?? null), why).toContain(`"${item}"`);
      }
    }
  });

  it('core_11.AC9 random orders: every answer that says saved is on the disk, for the open player and the others', async () => {
    for (let seed = 1; seed <= 150; seed++) {
      const next = chance(seed * 7919);
      let failing = false;
      const { service, ann, ben, onDisk } = await setup(seed, { locked: seed % 2 === 0, refuse: () => failing && next() < 0.2 });
      const ids = [ann, ben];
      /** What each player must have at the end at least, and at most (a change whose save failed may still go along with a later one). */
      const least = new Map(ids.map((id) => [id, { points: 0, bars: 0 }]));
      const most = new Map(ids.map((id) => [id, { points: 0, bars: 0 }]));
      const running: Promise<unknown>[] = [];
      const steps: string[] = [];
      failing = seed % 3 === 0;
      for (let step = 0; step < 14; step++) {
        const id = service.profile.id;
        const kind = Math.floor(next() * 5);
        const other = ids[Math.floor(next() * 2)]!;
        steps.push(`${kind}${other}`);
        const count = (what: 'points' | 'bars', saved: Promise<boolean>) => {
          most.get(id)![what]++;
          running.push(saved.then((ok) => { if (ok) least.get(id)![what]++; }));
        };
        if (kind === 0) count('points', service.addEarPoints(1));
        else if (kind === 1) count('bars', service.recordBarPlays([bar()]));
        else if (kind === 2) running.push(service.switchTo(other).catch(() => undefined));
        else if (kind === 3) running.push(service.setKeyLightsOf(other, next() < 0.5));
        else running.push(service.renamePlayer(other, `N${step}`).catch(() => undefined));
        for (let n = Math.floor(next() * 40); n > 0; n--) await Promise.resolve();
      }
      await Promise.all(running);
      failing = false;
      const why = `seed ${seed}: ${steps.join(' ')}`;
      for (const id of ids) {
        const saved = (await onDisk(id))!;
        expect(saved.earPoints ?? 0, why).toBeGreaterThanOrEqual(least.get(id)!.points);
        expect(saved.earPoints ?? 0, why).toBeLessThanOrEqual(most.get(id)!.points);
        expect(saved.practice.bars.length, why).toBeGreaterThanOrEqual(least.get(id)!.bars);
        expect(saved.practice.bars.length, why).toBeLessThanOrEqual(most.get(id)!.bars);
      }
      if (seed % 3 !== 0) expect(await onDisk(service.profile.id), why).toEqual(service.profile);
    }
  });
});
