import { describe, expect, it } from 'vitest';
import { runParts } from './parts';

const says = (code: string) => ['-e', code, '--'];

describe('a long job in parts', () => {
  it('gives each part to a process of its own and brings every result back under its name', async () => {
    const done = await runParts(says('console.log(JSON.stringify({ part: process.argv.at(-1) }))'), ['a', 'b', 'c'], 2);
    expect([...done].sort()).toEqual([['a', { part: 'a' }], ['b', { part: 'b' }], ['c', { part: 'c' }]]);
  });

  it('fails when a part fails, naming it', async () => {
    await expect(runParts(says('process.exit(3)'), ['drill'], 1)).rejects.toThrow('drill stopped with code 3');
  });
});
