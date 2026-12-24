import { describe, expect, it, vi } from 'vitest';
import { firstWords, isOf, withMore, type RunPlace } from './tellNow';
import { teller, type Ask } from './teller';
import type { TestRecord } from './runLog';

const at: RunPlace = { run: '77', attempt: 1, url: 'https://github.com/o/r/actions/runs/77' };
const test = (title: string, error = 'Error: expected 2'): TestRecord => ({ area: 'menu', file: 'tests/e2e/menu.spec.ts', line: 7, title, status: 'failed', durationMs: 1, error });

describe('what a pull request is told when a browser test fails', () => {
  it('names the test, its place, its part and its error, and is known again as this try of this run', () => {
    const words = firstWords(at, test('opens the book'), '3/10');
    for (const part of ['`tests/e2e/menu.spec.ts:7`', '`opens the book`', 'part 3/10', '`Error: expected 2`', at.url]) expect(words).toContain(part);
    expect(isOf(words, at)).toBe(true);
    expect(isOf(words, { ...at, attempt: 2 })).toBe(false);
    expect(isOf(words, { ...at, run: '7' })).toBe(false);
  });

  it('writes titles and errors as code, so that nothing in them is a mention, a link or the end of the code', () => {
    const words = firstWords(at, test('a `quoted` @smoke\ntitle', '`x`\n@someone'), '1/10');
    expect(words).toContain('`a quoted @smoke title`');
    expect(words).toContain('`x @someone`');
  });

  it('adds later failures in the order they come, each once, above the closing line', () => {
    let words = firstWords(at, test('one'), '1/10');
    words = withMore(words, test('two'), '2/10');
    words = withMore(words, test('three'), '3/10');
    expect(withMore(words, test('two'), '2/10')).toBe(words);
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

  it('writes one comment a run and adds to it, also from another part, and leaves other comments alone', async () => {
    const { comments, ask } = github();
    const one = teller({ ask, pull: '5', at, part: '1/10', skip: () => false }), two = teller({ ask, pull: '5', at, part: '2/10', skip: () => false });
    one.tell(test('one'));
    one.tell(test('two'));
    await one.done();
    two.tell(test('three'));
    await two.done();
    expect(comments).toHaveLength(2);
    expect(comments[0]!.body).toBe('a person\'s words');
    for (const title of ['`one`', '`two`', '`three`']) expect(comments[1]!.body).toContain(title);
  });

  it('says nothing of a test that is red on main', async () => {
    const { comments, ask } = github();
    const t = teller({ ask, pull: '5', at, part: '1/10', skip: () => true });
    t.tell(test('one'));
    await t.done();
    expect(comments).toHaveLength(1);
  });

  it('a GitHub that does not answer never fails the run', async () => {
    const said = vi.fn();
    const t = teller({ ask: () => Promise.reject(new Error('502')), pull: '5', at, part: '1/10', skip: () => { throw new Error('no git'); }, say: said });
    t.tell(test('one'));
    await expect(t.done()).resolves.toBeUndefined();
    expect(said).toHaveBeenCalled();
  });
});
