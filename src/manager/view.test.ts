import { describe, expect, it } from 'vitest';
import { fixAnswerOf, fixAskOf, nextFixBar } from './fix';
import { MANAGER_HOURS, managerOpen, markManagerOpen } from './gate';
import { keyName, sortRows, whyKey, type ManagerRow } from './view';

function memory() {
  const map = new Map<string, string>();
  return { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v) };
}

const row = (id: string, readiness?: number): ManagerRow => ({
  id, name: `${id}.jpg`, title: id, kind: 'image', state: readiness === undefined ? 'waiting' : 'read',
  ...(readiness === undefined ? {} : { read: { bars: 4, beats: 4, fifths: 0, mode: 'major', hands: 'both', problemBars: [], readiness, stavesUneven: false } }),
});

describe('the manager\'s page (ft_Y_19)', () => {
  it('ft_Y_19.AC1 opens only in a tab the game marked, and not for ever', () => {
    const storage = memory();
    expect(managerOpen(storage, 1000)).toBe(false);
    markManagerOpen(storage, 1000);
    expect(managerOpen(storage, 2000)).toBe(true);
    expect(managerOpen(storage, 1000 + MANAGER_HOURS * 3600 * 1000)).toBe(false);
    storage.setItem('pianor.manager.open', 'soon');
    expect(managerOpen(storage, 2000)).toBe(false);
    // a mark that reaches far beyond what the game sets is not the game's
    storage.setItem('pianor.manager.open', String(Number.MAX_SAFE_INTEGER));
    expect(managerOpen(storage, 2000)).toBe(false);
  });

  it('ft_Y_19.AC2 a row not read says why in the page\'s language, one from before the kind was kept too', () => {
    expect(whyKey({ code: 'several' })).toBe('manager.why.several');
    expect(whyKey({ code: 'untaken' })).toBe('manager.why.untaken');
    expect(whyKey({})).toBe('manager.why.unread');
  });

  it('ft_Y_19.AC3 the rows sort by readiness, the rows not read yet last', () => {
    const rows = [row('a', 0.5), row('b'), row('c', 1), row('d', 0.75)];
    expect(sortRows(rows, 'added').map((r) => r.id)).toEqual(['a', 'b', 'c', 'd']);
    expect(sortRows(rows, 'ready').map((r) => r.id)).toEqual(['c', 'd', 'a', 'b']);
  });

  it('names the key in each language', () => {
    expect(keyName(2, 'major', 'en')).toBe('D major');
    expect(keyName(-2, 'major', 'en')).toBe('B♭ major');
    expect(keyName(2, 'minor', 'en')).toBe('B minor');
    expect(keyName(2, 'minor', 'et')).toBe('h-moll');
    expect(keyName(-2, 'major', 'et')).toBe('B-duur');
    expect(keyName(-3, 'major', 'et')).toBe('Es-duur');
    expect(keyName(3, 'minor', 'et')).toBe('fis-moll');
    expect(keyName(0, 'major', 'et')).toBe('C-duur');
  });
});

describe('Fix from the manager\'s page (ft_Y_19)', () => {
  it('ft_Y_19.AC4 the game takes only a row id; the next bar to fix goes round', () => {
    expect(fixAskOf({ kind: 'pianor-fix', row: 'q-3', what: 'fix' })).toEqual({ kind: 'pianor-fix', row: 'q-3', what: 'fix' });
    expect(fixAskOf({ kind: 'pianor-fix', row: 'q-3', what: 'give' })).toMatchObject({ what: 'give' });
    for (const bad of [null, 'q-3', { kind: 'pianor-fix', row: '../x', what: 'fix' }, { kind: 'other', row: 'q-3', what: 'fix' }, { kind: 'pianor-fix', row: 3, what: 'fix' }, { kind: 'pianor-fix', row: 'q-3' }, { kind: 'pianor-fix', row: 'q-3', what: 'burn' }]) expect(fixAskOf(bad)).toBeNull();
    expect(fixAnswerOf({ kind: 'pianor-fixing', row: 'q-3', state: 'busy' })).toMatchObject({ state: 'busy' });
    expect(fixAnswerOf({ kind: 'pianor-fixing', row: 'q-3', state: 'done' })).toBeNull();
    expect(fixAnswerOf({ kind: 'pianor-fixing', row: 'q-3' })).toBeNull();
    expect(nextFixBar([2, 5, 9], 0)).toBe(2);
    expect(nextFixBar([2, 5, 9], 5)).toBe(9);
    expect(nextFixBar([2, 5, 9], 9)).toBe(2);
    expect(nextFixBar([], 3)).toBeNull();
  });
});
