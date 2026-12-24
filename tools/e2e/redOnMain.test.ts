import { describe, expect, it } from 'vitest';
import { readState, testKey, type MainState } from './redOnMain.ts';

const state = (titles: string[]): MainState => ({
  schemaVersion: 1, checked: 'abc', checkedAt: '2000-01-02T10:00:00Z', red: titles.map((title) => ({ area: 'menu', file: 'tests/e2e/talk.spec.ts', title, error: '', kind: 'always' })),
});

describe('the list of what is red on main', () => {
  it('tells apart tests of one title in two files', () => {
    expect(testKey({ area: 'menu', file: 'tests/e2e/talk.spec.ts', title: 'a' })).not.toBe(testKey({ area: 'menu', file: 'tests/e2e/tug.spec.ts', title: 'a' }));
  });

  it('reads the list it wrote, and nothing from another version or a broken file', () => {
    expect(readState(JSON.stringify(state(['a'])))?.red).toHaveLength(1);
    for (const bad of [null, '', '{', 'null', '{"schemaVersion":2,"red":[],"checked":"a","checkedAt":"b"}', '{"schemaVersion":1}']) expect(readState(bad)).toBeNull();
  });
});
