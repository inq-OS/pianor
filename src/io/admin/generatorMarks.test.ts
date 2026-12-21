import { describe, expect, it } from 'vitest';
import { MemoryStore } from '../storage/MemoryStore';
import { BENCH_MARKS_KEY, EMPTY_BENCH_MARKS, withMark, type MarkLine } from '../../core/templates/bench';
import { GENERATOR_MARKS_API, createGeneratorMarks } from './generatorMarks';

describe("the generator workbench's marks on the device (ft_1_69 rule 6)", () => {
  it('ft_1_69.AC3 keeps the marks in the store and posts each line to the server; a server that is not there answers false', async () => {
    const store = new MemoryStore();
    const sent: { url: string; body: string }[] = [];
    const send = ((url: string, init: { body: string }) => {
      sent.push({ url, body: init.body });
      return Promise.resolve({ ok: true });
    }) as unknown as typeof fetch;
    const access = createGeneratorMarks(store, send);
    expect(await access.read()).toEqual(EMPTY_BENCH_MARKS);
    const record = withMark(EMPTY_BENCH_MARKS, 'made-a#00000000', { mark: 'fine', note: '' });
    expect(await access.save(record)).toBe(true);
    expect(await store.get(BENCH_MARKS_KEY)).not.toBeNull();
    expect(await access.read()).toEqual(record);
    const line = { pairId: 'made-a', mark: 'fine' } as unknown as MarkLine;
    expect(await access.post(line)).toBe(true);
    expect(sent).toEqual([{ url: GENERATOR_MARKS_API, body: JSON.stringify(line) }]);
    const offline = createGeneratorMarks(store, (() => Promise.reject(new Error('no server'))) as unknown as typeof fetch);
    expect(await offline.post(line)).toBe(false);
    const broken = createGeneratorMarks({ get: () => Promise.reject(new Error('x')), set: () => Promise.reject(new Error('x')), remove: () => Promise.resolve(), keys: () => Promise.resolve([]) });
    expect(await broken.read()).toEqual(EMPTY_BENCH_MARKS);
    expect(await broken.save(record)).toBe(false);
  });
});
