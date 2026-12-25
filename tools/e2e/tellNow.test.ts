import { describe, expect, it, vi } from 'vitest';
import { firstWords, isOf, withMore, type RunPlace } from './tellNow';
import { teller, type Ask } from './teller';
import type { TestRecord } from './runLog';

const at: RunPlace = { run: '77', attempt: 1, part: '3/10', url: 'https://github.com/o/r/actions/runs/77' };
const test = (title: string, error = 'Error: expected 2'): TestRecord => ({ area: 'menu', file: 'tests/e2e/menu.spec.ts', line: 7, title, status: 'failed', durationMs: 1, error });

describe('what a pull request is told when a browser test fails', () => {
  it('names the test, its place, its part and its error, and is known again as this part of this try of this run', () => {
    const words = firstWords(at, test('opens the book'));
    for (const part of ['`tests/e2e/menu.spec.ts:7`', '`opens the book`', 'part 3/10', '`Error: expected 2`', at.url]) expect(words).toContain(part);
    expect(isOf(words, at)).toBe(true);
    expect(isOf(words, { ...at, attempt: 2 })).toBe(false);
    expect(isOf(words, { ...at, run: '7' })).toBe(false);
    expect(isOf(words, { ...at, part: '3/1' })).toBe(false);
  });

  it('writes titles and errors as code, so that nothing in them is a mention, a link or the end of the code', () => {
    const words = firstWords(at, test('a `quoted` @smoke\ntitle', '`x`\n@someone'));
    expect(words).toContain('`a quoted @smoke title`');
    expect(words).toContain('`x @someone`');
  });

  it('adds later failures in the order they come, each once, above the closing line', () => {
    let words = firstWords(at, test('one'));
    words = withMore(words, test('two'));
    words = withMore(words, test('three'));
    expect(withMore(words, test('two'))).toBe(words);
    const places = ['`one`', '`two`', '`three`', '_Written by'].map((s) => words.indexOf(s));
    expect(places).toEqual([...places].sort((a, b) => a - b));
    expect(places[0]).toBeGreaterThan(0);
  });
});

describe('telling it on GitHub', () => {
  const github = () => {
    const comments: { id: number; body: string }[] = [{ id: 1, body: 'a person\'s words' }];
    const ask = vi.fn<Ask>((method, path, body) => {
      if (method === 'GET') return Promise.resolve(comments.map((c) => ({ ...c })));
      if (method === 'POST') comments.push({ id: comments.length + 1, body: body!.body });
      else comments.find((c) => path.endsWith(`/${c.id}`))!.body = body!.body;
      return Promise.resolve({});
    });
    return { comments, ask };
  };

  it('writes one comment a part and adds to it, loses nothing when parts tell at the same moment, and leaves other comments alone', async () => {
    const { comments, ask } = github();
    const one = teller({ ask, pull: '5', at, skip: () => false }), two = teller({ ask, pull: '5', at: { ...at, part: '4/10' }, skip: () => false });
    one.tell(test('one'));
    one.tell(test('two'));
    two.tell(test('three'));
    two.tell(test('four'));
    await Promise.all([one.done(), two.done()]);
    expect(comments).toHaveLength(3);
    expect(comments[0]!.body).toBe('a person\'s words');
    const all = comments.map((c) => c.body).join('\n');
    for (const title of ['`one`', '`two`', '`three`', '`four`']) expect(all).toContain(title);
  });

  it('says nothing of a test that is red on main', async () => {
    const { comments, ask } = github();
    const t = teller({ ask, pull: '5', at, skip: () => true });
    t.tell(test('one'));
    await t.done();
    expect(comments).toHaveLength(1);
  });

  it('a GitHub that does not answer never fails the run', async () => {
    const said = vi.fn();
    const t = teller({ ask: () => Promise.reject(new Error('502')), pull: '5', at, skip: () => { throw new Error('no git'); }, say: said });
    t.tell(test('one'));
    await expect(t.done()).resolves.toBeUndefined();
    expect(said).toHaveBeenCalled();
  });

  it('a GitHub that hangs holds the end of the run for half a minute, not longer', async () => {
    vi.useFakeTimers();
    try {
      const t = teller({ ask: () => new Promise(() => {}), pull: '5', at, skip: () => false, say: () => {} });
      t.tell(test('one'));
      let ended = false;
      const end = t.done().then(() => { ended = true; });
      await vi.advanceTimersByTimeAsync(29_000);
      expect(ended).toBe(false);
      await vi.advanceTimersByTimeAsync(2_000);
      await end;
      expect(ended).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });
});
