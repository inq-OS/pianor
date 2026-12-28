import { describe, expect, it } from 'vitest';
import type { Selection } from './affected';
import { listLine, listedKey, movedFiles, notPlayed, partOf, patches, readList, readSeen, remember, stillPassed, type Listed, type Seen } from './part';

const t = (area: string, title: string, file = 'tests/e2e/a.spec.ts'): Listed => ({ area, file, path: ['a group', title] });
const now = new Date('2000-01-02T12:00:00Z');
const at = (hoursAgo: number): string => new Date(now.getTime() - hoursAgo * 3_600_000).toISOString();
const seen = (...l: [Listed, string, number][]): Seen => ({ schemaVersion: 1, passed: Object.fromEntries(l.map(([x, commit, ago]) => [listedKey(x), { commit, at: at(ago) }])) });
const touch = (...areas: string[]): Selection => ({ all: false, areas, reasons: [] });

describe('one part of the browser tests', () => {
  it('reads Playwright\'s list with every describe in a test\'s path', () => {
    const json = { suites: [{ title: 'a.spec.ts', file: 'a.spec.ts', specs: [{ title: 'alone', tests: [{ projectName: 'menu' }] }],
      suites: [{ title: 'outer', file: 'a.spec.ts', suites: [{ title: 'inner', file: 'a.spec.ts', specs: [{ title: 'deep', tests: [{ projectName: 'menu' }] }] }] }] }] };
    expect(readList(json)).toEqual([{ area: 'menu', file: 'tests/e2e/a.spec.ts', path: ['alone'] }, { area: 'menu', file: 'tests/e2e/a.spec.ts', path: ['outer', 'inner', 'deep'] }]);
    const untitled = { suites: [{ title: 'a.spec.ts', file: 'a.spec.ts', suites: [{ title: '', file: 'a.spec.ts', specs: [{ title: 'inside', tests: [{ projectName: 'menu' }] }] }] }] };
    expect(readList(untitled)[0]!.path).toEqual(['inside']);
  });

  it('gives every test to exactly one of the ten parts, evenly, the same in every run', () => {
    const count = Array.from({ length: 10 }, () => 0);
    for (let i = 0; i < 1200; i++) count[partOf(listedKey(t('menu', `ft_0_${i % 90}.AC${i} does a thing`)), 10) - 1]!++;
    expect(count.reduce((a, b) => a + b)).toBe(1200);
    expect(Math.min(...count)).toBeGreaterThan(85);
    expect(Math.max(...count)).toBeLessThan(155);
    expect(partOf('menu › a › b', 10)).toBe(partOf('menu › a › b', 10));
  });

  it('names every test that was to play and never ended', () => {
    const [a, b] = [t('menu', 'one'), t('menu', 'two')];
    expect(notPlayed([a, b], [{ area: 'menu', file: a.file, title: 'a group › one' }])).toEqual([listedKey(b)]);
  });

  it('writes a title Playwright would cut as the path above it, so more runs and never less', () => {
    expect(listLine(t('menu', 'plain'))).toBe('[menu] › a.spec.ts › a group › plain');
    expect(listLine(t('menu', 'from › to'))).toBe('[menu] › a.spec.ts › a group');
    expect(listLine(t('menu', ' padded'))).toBe('[menu] › a.spec.ts › a group');
  });
});

describe('a test that passed is not played again', () => {
  const [a, b] = [t('menu', 'one'), t('practice', 'two')];

  it('only while nothing the change did since is in its area', () => {
    const s = seen([a, 'c1', 1], [b, 'c1', 1]);
    expect([...stillPassed([a, b], s, () => touch('practice'), now)]).toEqual([listedKey(a)]);
    expect(stillPassed([a, b], s, () => touch(), now).size).toBe(2);
    expect(stillPassed([a, b], s, () => ({ all: true, areas: [], reasons: [] }), now).size).toBe(0);
  });

  it('is played when it is new, a smoke test, passed a day ago, or its commit cannot be compared', () => {
    const smoke = t('menu', 'starts @smoke');
    const s = seen([a, 'c1', 25], [smoke, 'c1', 1], [b, 'gone', 1]);
    expect(stillPassed([a, b, smoke, t('menu', 'new')], s, (c) => (c === 'gone' ? null : touch()), now).size).toBe(0);
  });

  it('is asked against the commit it passed on, not the last one', () => {
    const s = seen([a, 'c1', 2], [b, 'c2', 1]);
    expect([...stillPassed([a, b], s, (c) => (c === 'c1' ? touch('menu') : touch()), now)]).toEqual([listedKey(b)]);
  });

  it('is forgotten when it fails or passes only on its second try, and keeps its commit when it did not play', () => {
    const s = seen([a, 'c1', 2], [b, 'c1', 2]);
    const rec = (x: Listed, status: 'passed' | 'failed' | 'flaky' | 'skipped') => ({ area: x.area, file: x.file, title: x.path.join(' › '), status });
    expect(Object.keys(remember(s, [rec(a, 'failed')], 'c2', now).passed)).toEqual([listedKey(b)]);
    expect(Object.keys(remember(s, [rec(a, 'flaky')], 'c2', now).passed)).toEqual([listedKey(b)]);
    expect(remember(s, [rec(a, 'failed'), rec(a, 'passed')], 'c2', now).passed[listedKey(a)]!.commit).toBe('c2');
    expect(remember(s, [rec(a, 'skipped')], 'c2', now).passed[listedKey(a)]!.commit).toBe('c1');
  });

  it('an unreadable memory plays everything', () => {
    for (const text of [null, '', '{', '{"schemaVersion":2,"passed":{}}', '{"schemaVersion":1,"passed":null}']) expect(readSeen(text).passed).toEqual({});
  });
});

describe('what the pull request itself changed between two commits', () => {
  const diff = (file: string, body: string, blob = 'a1..b1', at = 1): string => `diff --git a/${file} b/${file}\nindex ${blob} 100644\n--- a/${file}\n+++ b/${file}\n@@ -${at},2 +${at},2 @@ function x\n${body}\n`;

  it('main moving under the same change is no change', () => {
    expect(movedFiles(patches(diff('src/a.ts', '-old\n+new')), patches(diff('src/a.ts', '-old\n+new', 'a2..b2', 90)))).toEqual([]);
  });

  it('an edit, a new file and a dropped one are', () => {
    const before = patches(diff('src/a.ts', '-old\n+new') + diff('src/gone.ts', '+x')), after = patches(diff('src/a.ts', '-old\n+newer', 'a1..b2') + diff('docs/new file.md', '+y'));
    expect(movedFiles(before, after)).toEqual(['docs/new file.md', 'src/a.ts', 'src/gone.ts']);
  });

  it('the same line moved to a place that looks alike is', () => {
    expect(movedFiles(patches(diff('src/a.ts', ' }\n+new', 'a1..b1', 5)), patches(diff('src/a.ts', ' }\n+new', 'a1..b2', 50)))).toEqual(['src/a.ts']);
  });

  it('a binary file counts by its content', () => {
    const png = (blob: string): ReturnType<typeof patches> => patches(`diff --git a/x.png b/x.png\nindex ${blob} 100644\nBinary files a/x.png and b/x.png differ\n`);
    expect(movedFiles(png('a1..b1'), png('a1..b1'))).toEqual([]);
    expect(movedFiles(png('a1..b1'), png('a2..b1'))).toEqual([]);
    expect(movedFiles(png('a1..b1'), png('a2..b2'))).toEqual(['x.png']);
  });
});
