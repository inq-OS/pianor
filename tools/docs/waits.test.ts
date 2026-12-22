import { describe, expect, it } from 'vitest';
import type { Criterion } from './criteria';
import { itemsIn } from './todo';
import { lintIdle, lintWaits, waitsOf } from './waits';

const file = (id: string) => `docs/features/${id}-a.md`;
const tags = (id: string, md: string) => itemsIn(file(id), md);
const criterion = (id: string, coveredBy: string[] = [], human = false): Criterion => ({ id, feature: id.split('.')[0]!, text: '', human, file: '', line: 1, coveredBy });
const messages = (items: ReturnType<typeof tags>, criteria: Criterion[] = []) => lintWaits(items, criteria).map((i) => i.message);

describe('what a work tag waits on', () => {
  it('reads a criterion, its own by its short name, the words of another tag, and a person', () => {
    const [wait] = waitsOf(tags('ft_1_21', '- TODO(R2): x; waits on ft_1_07.AC11, AC30 and [ft_1_32](a.md) "a song in levels". Then y.')[0]!);
    expect(wait).toMatchObject({ criteria: ['ft_1_07.AC11', 'ft_1_21.AC30'], tags: [{ id: 'ft_1_32', words: 'a song in levels' }], bare: [], person: false });
    expect(waitsOf(tags('ft_1_21', '- TODO(R2): waits on the home trial: x')[0]!)[0]).toMatchObject({ clause: 'the home trial', person: true });
  });

  it('frees a tag in the change whose test first names the criterion it waits on', () => {
    const waiting = tags('ft_1_21', '- TODO(R2): x; waits on ft_1_07.AC11.');
    expect(messages(waiting, [criterion('ft_1_07.AC11', ['src/a.ts'])])).toEqual([]);
    expect(messages(waiting, [criterion('ft_1_07.AC11', ['src/a.test.ts'])])[0]).toMatch(/ft_1_07.AC11 is built, so this tag is free/);
    // what a person must see is never over by a test
    expect(messages(waiting, [criterion('ft_1_07.AC11', ['src/a.test.ts'], true)])).toEqual([]);
    expect(messages(waiting)[0]).toMatch(/which no feature file lists/);
  });

  it('frees a tag in the change that deletes the tag it waits on, never by its own words', () => {
    const waiting = tags('ft_1_21', '- TODO(R2): x; waits on ft_1_32 "a song in levels".');
    expect(messages([...waiting, ...tags('ft_1_32', '- TODO(R2): a song in levels, one a day')])).toEqual([]);
    expect(messages([...waiting, ...tags('ft_1_32', '- TODO(R2): another')])[0]).toMatch(/no open tag of ft_1_32 says "a song in levels" any more/);
    expect(messages(tags('ft_1_21', '- TODO(R2): x; waits on ft_1_21 "the first".'))).toHaveLength(1);
    // two that wait on the same gone tag do not keep each other waiting
    expect(messages(tags('ft_1_21', '- TODO(R2): x; waits on ft_1_21 "the first".\n- TODO(R2): y. Waits on ft_1_21 "the first".'))).toHaveLength(2);
  });

  it('refuses a wait nothing would end: a feature with no part named, or no one\'s part', () => {
    expect(messages(tags('ft_1_21', '- TODO(R2): x; waits on ft_1_32.'))[0]).toMatch(/not on which part/);
    expect(messages(tags('ft_1_21', '- TODO(R2): x; waits on better days.'))[0]).toMatch(/nothing tells when/);
    expect(messages(tags('ft_1_21', '- TODO(R2): x; waits on the maintainer\'s word on ft_1_32.'))).toEqual([]);
  });
});

describe('a TODO with no work in it', () => {
  it('is refused when it only asks to look at a choice again', () => {
    const idle = lintIdle(tags('ft_1_21', '- TODO(R2): AX-3 provisional: 3 plays\n- TODO(R2): confirm the look\n- TODO(R2): to be reviewed\n- TODO(R2): a review agent for pieces\n- IDEA: review the look'));
    expect(idle.map((i) => i.line)).toEqual([1, 2, 3]);
  });
});
