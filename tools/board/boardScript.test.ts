import { describe, expect, it } from 'vitest';
import { KEEPER } from './boardScript';

type Fields = Record<string, string>;
interface Keeper { data: { answers: Record<string, Fields>; lines: Record<string, Fields> }; put(name: string, id: string, fields: Fields): void; open(db: object): void }

/** A keeper over a stand-in for the page's database, whose reads and failures the test decides. */
function setUp(stored: Record<string, Fields> = {}) {
  const listeners = new Map<string, (snap: object) => void>(), retries: (() => void)[] = [], writes: string[] = [];
  const now = { state: 'none', fail: false };
  const snapshot = (name: string, from: Record<string, Fields>, fromCache = false) => listeners.get(name)!({
    metadata: { fromCache },
    docs: Object.keys(from).filter((p) => p.startsWith(`${name}/`)).map((p) => ({ id: p.split('/')[1]!, data: () => Object.freeze({ ...from[p] }) })),
  });
  const db = {
    doc: (path: string) => ({
      set: async (data: Fields) => {
        await Promise.resolve();
        if (now.fail) throw new Error('refused');
        stored[path] = { ...data };
        writes.push(path);
        snapshot(path.split('/')[0]!, stored);
      },
    }),
    collection: (name: string) => ({ onSnapshot: (f: (snap: object) => void) => void listeners.set(name, f) }),
  };
  const make = new Function('show', 'state', 'again', `${KEEPER} return keeper(show, state, again);`) as (show: () => void, state: (s: string) => void, again: (f: () => void) => void) => Keeper;
  const keeper = make(() => undefined, (s) => { now.state = s; }, (f) => { retries.push(f); });
  const settle = () => new Promise((done) => setTimeout(done, 0));
  return { keeper, db, stored, now, writes, retries, settle, snapshot, read: () => { snapshot('answers', stored); snapshot('lines', stored); } };
}

describe('the board keeps the answers given on it', () => {
  it('an answer given before the stored ones are read is added to them, and nothing is written with no answer', async () => {
    const t = setUp({ 'answers/setup': { q1: '83' }, 'answers/click': { q0: 'right' } });
    t.keeper.put('answers', 'setup', { q0: 'yes' });
    t.keeper.open(t.db);
    await t.settle();
    expect(t.writes).toEqual([]);
    t.read();
    await t.settle();
    expect(t.stored).toEqual({ 'answers/setup': { q1: '83', q0: 'yes' }, 'answers/click': { q0: 'right' } });
    expect(t.writes).toEqual(['answers/setup']);
    expect(t.now.state).toBe('saved');
  });

  it('an answer whose write failed stands, is not called saved, and is written on the next try', async () => {
    const t = setUp({ 'answers/setup': { q0: 'no' } });
    t.keeper.open(t.db);
    t.read();
    t.now.fail = true;
    t.keeper.put('answers', 'setup', { q0: 'yes' });
    await t.settle();
    expect(t.now.state).toBe('failed');
    t.read();
    expect(t.keeper.data.answers['setup']).toEqual({ q0: 'yes' });
    t.now.fail = false;
    t.retries.shift()!();
    await t.settle();
    expect(t.stored['answers/setup']).toEqual({ q0: 'yes' });
    expect(t.now.state).toBe('saved');
  });

  it('a later write that works takes the failed one with it', async () => {
    const t = setUp();
    t.keeper.open(t.db);
    t.read();
    t.now.fail = true;
    t.keeper.put('answers', 'setup', { q0: 'yes' });
    await t.settle();
    t.now.fail = false;
    t.keeper.put('lines', 'a', { et: 'Tere' });
    await t.settle();
    expect(t.stored).toEqual({ 'answers/setup': { q0: 'yes' }, 'lines/a': { et: 'Tere' } });
    expect(t.now.state).toBe('saved');
  });

  it('a stale cached read never goes back over what is stored', async () => {
    const t = setUp({ 'answers/setup': { q0: 'new', q1: '83' } });
    t.keeper.open(t.db);
    t.snapshot('answers', { 'answers/setup': { q0: 'old' } }, true);
    t.keeper.put('answers', 'setup', { note: 'loud' });
    await t.settle();
    expect(t.writes).toEqual([]);
    t.read();
    await t.settle();
    expect(t.stored['answers/setup']).toEqual({ q0: 'new', q1: '83', note: 'loud' });
  });

  it('two quick answers on one step are both kept, the last one of each question', async () => {
    const t = setUp();
    t.keeper.open(t.db);
    t.read();
    t.keeper.put('answers', 'setup', { q0: 'yes' });
    t.keeper.put('answers', 'setup', { q0: 'no', q1: '83' });
    await t.settle();
    expect(t.stored['answers/setup']).toEqual({ q0: 'no', q1: '83' });
    expect(t.now.state).toBe('saved');
  });
});
