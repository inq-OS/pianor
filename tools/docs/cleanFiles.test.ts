import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { cleanFilesAt } from './cleanFiles';
import { lintOldWords, OLD_WORDS } from './oldWords';
import { lintPrivacy } from './privacy';
import { makeRepo } from './testRepo';

const fresh = () => join(mkdtempSync(join(tmpdir(), 'clean-files-')), 'store.json');

describe('files the docs check already found clean', () => {
  it('reads an unchanged clean file once, and a changed one again', () => {
    const at = fresh();
    const read: string[] = [];
    const run = (text: string, rules = ['rule 1']) => {
      const store = cleanFilesAt(at, rules);
      const found = store.once('old', 'a.md', text, () => (read.push(text), text.includes('bad') ? ['finding'] : []));
      store.save();
      return found;
    };
    run('one');
    run('one');
    expect(read).toEqual(['one']);
    expect(run('one bad')).toEqual(['finding']);
    expect(run('one bad')).toEqual(['finding']);
    run('one');
    expect(read).toEqual(['one', 'one bad', 'one bad', 'one']);
  });

  it('forgets everything when a rule or the word list changed, or the store is cut short', () => {
    const at = fresh();
    let reads = 0;
    const run = (rules: string[]) => {
      const store = cleanFilesAt(at, rules);
      store.once('old', 'a.md', 'text', () => (reads++, []));
      store.save();
    };
    run(['rule 1']);
    run(['rule 2']);
    writeFileSync(at, '{"salt":');
    run(['rule 2']);
    expect(reads).toBe(3);
  });

  it('never hides a finding of the privacy or the old word rules, first or second run', () => {
    const at = fresh();
    const repo = makeRepo({ 'docs/a.md': 'It was done on 2000-01-12.\n', 'docs/b.md': `The ${OLD_WORDS[0]} waits.\n`, 'docs/c.md': 'Clean.\n' });
    const run = () => {
      const store = cleanFilesAt(at, []);
      const files = [...lintPrivacy(repo, [], store), ...lintOldWords(repo, store)].map((i) => i.file);
      store.save();
      return files;
    };
    expect(run()).toEqual(['docs/a.md', 'docs/b.md']);
    expect(run()).toEqual(['docs/a.md', 'docs/b.md']);
  });
});
