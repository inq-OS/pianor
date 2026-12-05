// Covers core_17 rule 9, ft_1_43.AC4.
import { describe, expect, it } from 'vitest';
import type { KeyValueStore } from '../progression/repository';
import { STUDIO_KEY } from '../save/documents';
import { emptyStudio, newLesson } from './studio';
import { readStudio, writeStudio } from './studioStore';

/** A store in a map, as the save store holds keys. */
class MapStore implements KeyValueStore {
  private readonly map = new Map<string, string>();
  get(key: string) { return Promise.resolve(this.map.get(key) ?? null); }
  set(key: string, value: string) { this.map.set(key, value); return Promise.resolve(); }
  remove(key: string) { this.map.delete(key); return Promise.resolve(); }
  keys(prefix: string) { return Promise.resolve([...this.map.keys()].filter((k) => k.startsWith(prefix))); }
}

describe('the studio in the save store', () => {
  it('an install with no studio reads as the empty studio, and a kept studio reads back as it was', async () => {
    const store = new MapStore();
    expect(await readStudio(store)).toEqual({ ok: true, studio: emptyStudio() });
    const studio = newLesson(emptyStudio(), 'C1');
    await writeStudio(store, studio);
    expect(await readStudio(store)).toEqual({ ok: true, studio });
  });

  it('a damaged studio is reported and left as it is, never replaced by an empty one', async () => {
    const store = new MapStore();
    await store.set(STUDIO_KEY, '{ not json');
    const read = await readStudio(store);
    expect(read.ok).toBe(false);
    expect(await store.get(STUDIO_KEY)).toBe('{ not json');
  });
});
