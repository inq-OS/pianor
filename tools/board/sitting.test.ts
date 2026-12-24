import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { HumanItem } from './humanBoard';
import { coveredBy, lineGroupsOf, linesToRead, sittingOf, staleIn } from './sitting';

const SITTING = [
  '# Doc', '', 'Words before.', '', '## Part: At the piano', '', 'Switch it on.', '',
  '### setup: Set it up', '', '- Press: the gear', '- Expect: 61 keys', '- Ask: Right? [yes / no]', '- Ask: The delay?', '- Frees: the rest', '- Covers: ft_1_89 "the setup"', '',
  '## Part: Sounds', '', '### kiur: Kiur', '', '- Sound: kiur/a.mp3 | a call', '- Ask: Good? [yes / no]', '',
  '## Appendix', '', '### 1. Connect', '', '- not a step',
].join('\n');

const LINES = [
  '# Lines', '', 'Words.', '', '### band: The band', '', '- Where: the jetty', '- Keys: `talk.fisherman.band.*`', '- Doubt: `talk.fisherman.band.ask` "Mina hoian takti." "Takt" is the word.', '',
  '### others: The others', '', '- Keys: `talk.*`, `one.key`',
].join('\n');
const et = { 'talk.fisherman.band.ask': 'Mina hoian lööki.', 'talk.fisherman.hi': 'Tere!', 'one.key': 'Üks', 'one.keys': 'Mitu', 'talk.sign': '{n}/{of}', 'talk.same': 'Piano' };
const en = { 'talk.fisherman.band.ask': 'I will keep the beat.', 'talk.fisherman.hi': 'Hello!', 'one.key': 'One', 'one.keys': 'Many', 'talk.sign': '{n}/{of}', 'talk.same': 'Piano' };
const item = (file: string, text: string): HumanItem => ({ file, line: 1, text, group: 'other' });

describe('the sitting at the keyboard, read from its doc', () => {
  it('takes the steps of each part, with their questions and answers, and leaves the appendix', () => {
    const parts = sittingOf(SITTING);
    expect(parts.map((p) => [p.title, p.lead, p.steps.map((s) => s.id)])).toEqual([['At the piano', 'Switch it on.', ['setup']], ['Sounds', '', ['kiur']]]);
    expect(parts[0]!.steps[0]).toEqual({
      id: 'setup', title: 'Set it up', press: 'the gear', expect: '61 keys', frees: 'the rest', sounds: [], covers: [{ file: 'ft_1_89', words: 'the setup' }],
      asks: [{ text: 'Right?', answers: ['yes', 'no'] }, { text: 'The delay?', answers: [] }],
    });
    expect(parts[1]!.steps[0]!.sounds).toEqual([{ file: 'kiur/a.mp3', what: 'a call' }]);
  });

  it('names the line that does not fit', () => {
    expect(() => sittingOf('## Part: A\n### a: B\n- Pres: x')).toThrow('Unknown item Pres, line 3');
    expect(() => sittingOf('## Part: A\n### a: B\nloose words')).toThrow('line 3');
    expect(() => lineGroupsOf('### a: B\n- Doubt: `k` no quotes')).toThrow('line 2');
  });
});

describe('the Estonian lines to read, taken from the strings', () => {
  const groups = linesToRead(lineGroupsOf(LINES), en, et);

  it('gives a line to the first group that names it, and leaves out what has nothing to read', () => {
    expect(groups.map((g) => g.lines.map((l) => l.key))).toEqual([['talk.fisherman.band.ask'], ['talk.fisherman.hi', 'one.key']]);
    expect(groups[0]!.lines[0]!.doubt).toEqual({ key: 'talk.fisherman.band.ask', suggestion: 'Mina hoian takti.', why: '"Takt" is the word.' });
  });

  it('says what no longer holds: a tag or a string that is gone, a suggestion that is in or loses a value, an id used twice', () => {
    const parts = sittingOf(SITTING);
    expect(staleIn(parts, groups, [item('docs/features/ft_1_89-any-piano.md', 'the setup on the keyboard')])).toEqual([]);
    expect(staleIn(parts, groups, [])).toEqual(['setup: no NEEDS-HUMAN tag in ft_1_89 says "the setup"']);
    const doubts = (key: string, said: string) => staleIn([], linesToRead(lineGroupsOf(`### a: A\n- Keys: \`${key}\`\n- Doubt: \`k\` "${said}" why`), { k: 'x' }, { k: '{n} lugu' }), []);
    expect(doubts('k', '{n} pala')).toEqual([]);
    expect(doubts('k', 'pala')).toEqual(['a: the suggestion for k has other values in braces']);
    expect(doubts('k', '{n} lugu')).toEqual(['a: k says that already']);
    expect(doubts('q', 'pala')).toEqual(['a: no line to read', 'a: k is no line of this group']);
    expect(staleIn([parts[0]!, parts[0]!], [], [item('ft_1_89.md', 'the setup')])).toEqual(['setup: the id is used twice']);
  });

  it('knows the tags a step asks about already', () => {
    const a = item('docs/features/ft_1_89-any-piano.md', 'the setup on the keyboard'), b = item('docs/features/ft_1_89-any-piano.md', 'another'), c = item('docs/features/ft_1_8x.md', 'the setup');
    expect([...coveredBy([{ file: 'ft_1_89', words: 'the setup' }], [a, b, c])]).toEqual([a]);
  });
});

it('the two docs of the repository can be read', () => {
  expect(sittingOf(readFileSync('docs/hardware-test-checklist.md', 'utf-8')).flatMap((p) => p.steps).length).toBeGreaterThan(0);
  expect(lineGroupsOf(readFileSync('docs/estonian-to-read.md', 'utf-8')).length).toBeGreaterThan(0);
});
