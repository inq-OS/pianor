import { describe, expect, it } from 'vitest';
import placeholderConversation from '../../../tests/fixtures/contracts/placeholder.conversation.json';
import { strings } from '../text/strings';
import { conversationSchema, type Conversation, type ConversationNode } from './conversation';
import { conditionHolds, continueTalk, lintConversation, startTalk, talkTeaching, type TalkFacts, type TalkStep } from './talk';
import { BAND_MOMENTS } from '../band/evening';
import { beforeAsked } from './turnAbout';

const facts: TalkFacts = { flags: [], items: [], met: [], taught: [], knowledge: false };

function conv(nodes: Record<string, ConversationNode>, start = Object.keys(nodes)[0]!): Conversation {
  return { schemaVersion: 1, id: 'test', start, nodes };
}

const say = (line: string, rest: Partial<ConversationNode> = {}): ConversationNode => ({ speaker: 'character', line, ...rest });

describe('conditionHolds (ft_1_22.AC1)', () => {
  const f: TalkFacts = { flags: ['a'], items: ['shell'], met: ['kiur'], taught: ['echo'], knowledge: true };

  it('reads flags, items, met, taught and the knowledge switch', () => {
    expect(conditionHolds({ flag: 'a' }, f)).toBe(true);
    expect(conditionHolds({ flag: 'b' }, f)).toBe(false);
    expect(conditionHolds({ notFlag: 'b' }, f)).toBe(true);
    expect(conditionHolds({ hasItem: 'shell' }, f)).toBe(true);
    expect(conditionHolds({ met: 'kiur' }, f)).toBe(true);
    expect(conditionHolds({ met: 'other' }, f)).toBe(false);
    expect(conditionHolds({ taught: 'echo' }, f)).toBe(true);
    expect(conditionHolds({ knowledge: true }, f)).toBe(true);
    expect(conditionHolds({ knowledge: false }, f)).toBe(false);
  });

  it('all and any combine', () => {
    expect(conditionHolds({ all: [{ flag: 'a' }, { hasItem: 'shell' }] }, f)).toBe(true);
    expect(conditionHolds({ all: [{ flag: 'a' }, { flag: 'b' }] }, f)).toBe(false);
    expect(conditionHolds({ any: [{ flag: 'b' }, { flag: 'a' }] }, f)).toBe(true);
    expect(conditionHolds({ any: [{ flag: 'b' }, { flag: 'c' }] }, f)).toBe(false);
  });
});

describe('a talk with a student met before (ft_1_22.AC14)', () => {
  const nodes = {
    menu: say('l.menu', { recall: true, choices: [{ text: 'c.more', next: 'menu' }, { text: 'c.bye', next: 'bye' }] }),
    bye: say('l.bye', { effects: [{ leave: true }] }),
  };
  const c: Conversation = { ...conv(nodes), recalls: { answers: ['l.a1', 'l.a2'], storm: ['l.storm'], plain: ['l.menu', 'l.plain'] } };
  const opening = (recalls: TalkFacts['recalls'], recallSeed = '') => startTalk(c, { ...facts, recalls: recalls!, recallSeed })!;
  const seeds = Array.from({ length: 40 }, (_, i) => `${i}`);

  it('ft_1_22.AC14 opens on the strongest memory it has a line for, with the memory\'s words and the node\'s own choices', () => {
    const words = { right: 4, total: 5 };
    const recalls = [{ kind: 'learned', words: { piece: 'x' } }, { kind: 'answers', words }, { kind: 'away', words: { days: 9 } }, { kind: 'storm' }, { kind: 'plain' }] as const;
    const steps = seeds.map((seed) => opening(recalls, seed));
    expect(new Set(steps.map((s) => s.line))).toEqual(new Set(['l.a1', 'l.a2']));
    for (const s of steps) expect(s).toMatchObject({ node: 'menu', words, end: false, choices: nodes.menu.choices });
  });

  it('ft_1_22.AC14 with nothing to remember draws among the lines of the moment, the same line for the same seed', () => {
    const recalls = [{ kind: 'storm' }, { kind: 'plain' }] as const;
    expect(new Set(seeds.map((seed) => opening(recalls, seed).line))).toEqual(new Set(['l.storm', 'l.menu', 'l.plain']));
    for (const seed of seeds) expect(opening(recalls, seed)).toEqual(opening(recalls, seed));
  });

  it('ft_1_22.AC22 says the fitting line not said for the longest, so none comes again before the others were said', () => {
    const recalls = [{ kind: 'storm' }, { kind: 'plain' }] as const;
    const said: string[] = [];
    for (const seed of seeds) said.push(startTalk(c, { ...facts, recalls, recallSeed: seed, said })!.line);
    expect(new Set(said.slice(0, 3))).toEqual(new Set(['l.storm', 'l.menu', 'l.plain']));
    said.forEach((line, i) => expect(said.slice(Math.max(0, i - 2), i)).not.toContain(line));
    // a memory keeps its rank, and changes its words
    expect(startTalk(c, { ...facts, recalls: [{ kind: 'answers' }, { kind: 'storm' }], said: ['l.a2', 'l.storm', 'l.a1'] })!.line).toBe('l.a2');
  });

  it('ft_1_22.AC15 of who stands elsewhere it says a line written for that one, and nothing of one it has no line for', () => {
    const knows: Conversation = { ...c, sees: { oak: ['l.oak'] } }, words = { place: 'at the docks' };
    const lines = (of: string) => new Set(seeds.map((seed) => startTalk(knows, { ...facts, recalls: [{ kind: 'storm' }, { kind: 'sees', of, words }], recallSeed: seed })!).map((s) => `${s.line} ${s.words?.place ?? ''}`));
    expect(lines('oak')).toEqual(new Set(['l.storm ', 'l.oak at the docks']));
    expect(lines('stranger')).toEqual(new Set(['l.storm ']));
    expect(lintConversation(knows, { hasKey: (k) => k !== 'l.oak' })).toEqual([{ message: 'missing string key l.oak' }]);
  });

  it('ft_1_22.AC14 a talk that opens on something else tells the memory when it first comes to such a node, and says so', () => {
    const ill: Conversation = { ...conv({ ill: say('l.ill', { when: { unwell: true }, choices: [{ text: 'c.other', next: 'menu' }], next: 'menu' }), ...nodes }), recalls: c.recalls! };
    const first = startTalk(ill, { ...facts, unwell: true, recalls: [{ kind: 'answers' }] })!;
    expect(first.line).toBe('l.ill');
    expect(first.recalled).toBeUndefined();
    const second = continueTalk(ill, first, 0)!;
    expect(second).toMatchObject({ node: 'menu', recalled: true });
    expect(second.line).toMatch(/^l\.a[12]$/);
  });

  it('ft_1_22.AC14 says the node\'s own line at a first meeting, and whenever the talk comes back to the node', () => {
    expect(startTalk(c, facts)!.line).toBe('l.menu');
    const first = opening([{ kind: 'storm' }]);
    expect(first.line).toBe('l.storm');
    expect(continueTalk(c, first, 0)).toMatchObject({ node: 'menu', line: 'l.menu' });
    expect(continueTalk(c, first, 0)!.words).toBeUndefined();
  });

  it('ft_1_22.AC14 the linter wants a known key for every line, and recalls and a node that opens with them together', () => {
    expect(lintConversation(c, { hasKey: (k) => k !== 'l.storm' })).toEqual([{ message: 'missing string key l.storm' }]);
    expect(lintConversation(conv(nodes))).toEqual([{ message: 'recalls and a node with recall go together' }]);
    expect(lintConversation(c)).toEqual([]);
  });
});

describe('startTalk and continueTalk (ft_1_22.AC1)', () => {
  it('shows the start node with its visible choices and steps by the chosen one', () => {
    const c = conv({
      hi: say('l.hi', { choices: [{ text: 'c.play', next: 'play' }, { text: 'c.secret', next: 'bye', when: { flag: 'x' } }, { text: 'c.bye', next: 'bye' }] }),
      play: say('l.play', { effects: [{ teach: 'echo' }] }),
      bye: say('l.bye', { effects: [{ leave: true }] }),
    });
    const first = startTalk(c, facts)!;
    expect(first.node).toBe('hi');
    expect(first.line).toBe('l.hi');
    expect(first.choices.map((ch) => ch.text)).toEqual(['c.play', 'c.bye']);
    expect(first.end).toBe(false);
    const second = continueTalk(c, first, 1)!;
    expect(second.node).toBe('bye');
    expect(second.outcome).toEqual({ leave: true });
    expect(second.end).toBe(true);
    expect(continueTalk(c, second)).toBeNull();
  });

  it('applies flag and item effects when a node is shown, so later conditions see them, and lists every effect', () => {
    const c = conv({
      a: say('l.a', { effects: [{ setFlag: 'met-x' }, { give: 'shell' }], next: 'b' }),
      b: say('l.b', { when: { all: [{ flag: 'met-x' }, { hasItem: 'shell' }] }, effects: [{ clearFlag: 'met-x' }, { take: 'shell' }], next: 'c' }),
      c: say('l.c', { effects: [{ exchange: true }] }),
    });
    const a = startTalk(c, facts)!;
    expect(a.effects).toEqual([{ setFlag: 'met-x' }, { give: 'shell' }]);
    expect(a.facts.flags).toEqual(['met-x']);
    expect(a.facts.items).toEqual(['shell']);
    const b = continueTalk(c, a)!;
    expect(b.node).toBe('b');
    expect(b.facts.flags).toEqual([]);
    expect(b.facts.items).toEqual([]);
    const end = continueTalk(c, b)!;
    expect(end.outcome).toEqual({ exchange: true });
    expect(facts.flags).toEqual([]);
  });

  it('skips a node whose condition fails to its next, and ends the talk when a skipped node has none', () => {
    const c = conv({
      a: say('l.a', { when: { flag: 'no' }, next: 'b' }),
      b: say('l.b', { effects: [{ checkup: 'p' }] }),
    });
    expect(startTalk(c, facts)!.node).toBe('b');
    expect(startTalk(conv({ a: say('l.a', { when: { flag: 'no' } }) }), facts)).toBeNull();
  });

  it('a node with no next and no choices ends the talk', () => {
    const step = startTalk(conv({ a: say('l.a') }), facts)!;
    expect(step.end).toBe(true);
    expect(step.outcome).toBeUndefined();
    expect(continueTalk(conv({ a: say('l.a') }), step)).toBeNull();
  });

  it('a node whose choices are all hidden ends the talk (the linter refuses a node whose every choice has a condition)', () => {
    const c = conv({ a: say('l.a', { choices: [{ text: 'c', next: 'b', when: { flag: 'no' } }] }), b: say('l.b', { effects: [{ leave: true }] }) });
    const a = startTalk(c, facts)!;
    expect(a.choices).toEqual([]);
    expect(a.end).toBe(true);
    expect(continueTalk(c, a)).toBeNull();
  });

  it('refuses a missing or out-of-range choice, and a choice where there are none', () => {
    const c = conv({ a: say('l.a', { choices: [{ text: 'c', next: 'b' }] }), b: say('l.b', { next: 'a' }) });
    const a = startTalk(c, facts)!;
    expect(() => continueTalk(c, a)).toThrow(RangeError);
    expect(() => continueTalk(c, a, 1)).toThrow(RangeError);
    const b = continueTalk(c, a, 0)!;
    expect(() => continueTalk(c, b, 0)).toThrow(RangeError);
  });

  it('ends instead of looping when skipped nodes go round', () => {
    const c = conv({ a: say('l.a', { when: { flag: 'no' }, next: 'b' }), b: say('l.b', { when: { flag: 'no' }, next: 'a' }) });
    expect(startTalk(c, facts)).toBeNull();
  });
});

describe('lintConversation (ft_1_22.AC1, the AX-0 test)', () => {
  it('passes the contract fixture', () => {
    const fixture = conversationSchema.parse(placeholderConversation);
    expect(lintConversation(fixture)).toEqual([]);
  });

  it('every branch must reach playing or leaving within 4 presses', () => {
    const chain = (n: number) => {
      const nodes: Record<string, ConversationNode> = {};
      for (let i = 0; i < n; i++) nodes[`n${i}`] = say(`l.${i}`, { next: `n${i + 1}` });
      nodes[`n${n}`] = say('l.end', { effects: [{ teach: 'p' }] });
      return conv(nodes, 'n0');
    };
    expect(lintConversation(chain(4))).toEqual([]);
    const five = lintConversation(chain(5));
    expect(five).toHaveLength(1);
    expect(five[0]!.message).toMatch(/4 presses/);
    expect(five[0]!.message).toContain('n0 > n1 > n2 > n3 > n4');
  });

  it('a branch that just ends, a loop with no way out, and a skipped node with no next all fail the AX-0 test', () => {
    const ends = conv({ a: say('l.a', { choices: [{ text: 'c1', next: 'b' }, { text: 'c2', next: 'c' }] }), b: say('l.b', { effects: [{ leave: true }] }), c: say('l.c') });
    expect(lintConversation(ends).map((i) => `${i.node}: ${i.message}`)).toEqual(['c: can never reach playing or leaving', expect.stringMatching(/^a: .*a > c \(the talk ends\)/)]);
    const noWayOut = conv({ a: say('l.a', { choices: [{ text: 'c1', next: 'b' }, { text: 'c2', next: 'd' }] }), b: say('l.b', { next: 'c' }), c: say('l.c', { next: 'b' }), d: say('l.d', { effects: [{ leave: true }] }) });
    expect(lintConversation(noWayOut).map((i) => i.message)).toEqual(['can never reach playing or leaving', 'can never reach playing or leaving']);
    const skipped = conv({ a: say('l.a', { next: 'b' }), b: say('l.b', { when: { flag: 'x' }, effects: [{ leave: true }] }) });
    expect(lintConversation(skipped).map((i) => i.message)).toEqual(expect.arrayContaining([expect.stringMatching(/skipped by its condition/)]));
  });

  it('a branch may come back to the menu it came from (the music tie, then back), when the menu still plays within 4 presses', () => {
    const c = conv({
      hello: say('l.hello', { next: 'menu' }),
      menu: say('l.menu', { choices: [{ text: 'c.teach', next: 'teach' }, { text: 'c.tie', next: 'tie' }, { text: 'c.later', next: 'bye' }] }),
      tie: say('l.tie', { next: 'menu' }),
      teach: say('l.teach', { effects: [{ teach: 'p' }] }),
      bye: say('l.bye', { effects: [{ leave: true }] }),
    });
    expect(lintConversation(c)).toEqual([]);
    // Pushed one press deeper, the menu's own branch is too long.
    const deeper = conv({ ...c.nodes, hello: say('l.hello', { next: 'more' }), more: say('l.more', { next: 'again' }), again: say('l.again', { next: 'menu' }) }, 'hello');
    expect(lintConversation(deeper)[0]!.message).toMatch(/4 presses/);
  });

  it('ft_1_22.AC1, the AX-0 test: a loop whose only way out is behind a condition is refused (it could trap the student)', () => {
    const c = conv({
      menu: say('l.menu', { choices: [{ text: 'k.tie', next: 'tie' }, { text: 'k.teach', next: 'teach', when: { flag: 'ready' } }] }),
      tie: say('l.tie', { next: 'menu' }),
      teach: say('l.teach', { effects: [{ teach: 'p1' }] }),
    });
    expect(lintConversation(c).map((i) => `${i.node}: ${i.message}`)).toEqual(['menu: can never reach playing or leaving', 'tie: can never reach playing or leaving']);
    // A node that may be skipped does not count as the way out either.
    const skippable = conv({ a: say('l.a', { choices: [{ text: 'c', next: 'b' }] }), b: say('l.b', { when: { flag: 'x' }, effects: [{ leave: true }], next: 'a' }) });
    expect(lintConversation(skippable).map((i) => i.message)).toContain('can never reach playing or leaving');
  });

  it('a node whose every choice has a condition is refused: it could end the talk with nothing to pick', () => {
    const c = conv({ a: say('l.a', { choices: [{ text: 'c', next: 'b', when: { flag: 'x' } }] }), b: say('l.b', { effects: [{ leave: true }] }) });
    expect(lintConversation(c).map((i) => i.message)).toEqual(expect.arrayContaining([expect.stringMatching(/every choice has a condition/)]));
  });

  it('conditions do not hide a branch: a choice behind a flag is still checked', () => {
    const c = conv({ a: say('l.a', { choices: [{ text: 'c1', next: 'b' }, { text: 'c2', next: 'c', when: { flag: 'x' } }] }), b: say('l.b', { effects: [{ leave: true }] }), c: say('l.c') });
    expect(lintConversation(c).map((i) => i.node)).toEqual(['c', 'a']);
  });

  it('finds a missing start or target, an unreachable node, choices with a next, a line after the talk ends and two outcomes', () => {
    const bad = conv(
      {
        a: say('l.a', { choices: [{ text: 'c', next: 'b' }, { text: 'c2', next: 'ghost' }], next: 'b' }),
        b: say('l.b', { effects: [{ leave: true }, { teach: 'p' }] }),
        c: say('l.c', { effects: [{ exchange: true }], next: 'b' }),
        d: say('l.d', { effects: [{ leave: true }], choices: [{ text: 'x', next: 'b' }] }),
      },
      'a',
    );
    const messages = lintConversation(bad).map((i) => `${i.node ?? ''}: ${i.message}`);
    expect(messages).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/^a: .*ghost/),
        expect.stringMatching(/^a: .*both choices and next/),
        expect.stringMatching(/^b: .*more than one/),
        expect.stringMatching(/^c: .*never reached/),
        expect.stringMatching(/^c: .*ends the talk/),
        expect.stringMatching(/^d: .*ends the talk/),
      ]),
    );
    expect(lintConversation({ ...bad, start: 'nowhere' })[0]!.message).toMatch(/start/);
  });

  it('a node with a condition may carry next past an outcome, for when it is skipped', () => {
    const c = conv({ a: say('l.a', { when: { flag: 'x' }, effects: [{ exchange: true }], next: 'b' }), b: say('l.b', { effects: [{ leave: true }] }) });
    expect(lintConversation(c)).toEqual([]);
  });

  it('checks every line and choice key when given the known keys', () => {
    const c = conv({ a: say('l.a', { choices: [{ text: 'c.ok', next: 'b' }, { text: 'c.missing', next: 'b' }] }), b: say('l.missing', { effects: [{ leave: true }] }) });
    const known = new Set(['l.a', 'c.ok']);
    const issues = lintConversation(c, { hasKey: (k) => known.has(k) });
    expect(issues.map((i) => i.message).sort()).toEqual(['missing string key c.missing', 'missing string key l.missing']);
  });
});

describe('every conversation in content/conversations (ft_1_22.AC1)', () => {
  it('parses and passes the linter, with every key in the strings table', () => {
    const files = import.meta.glob<unknown>('../../../content/conversations/*.json', { eager: true, import: 'default' });
    for (const [path, raw] of Object.entries(files)) {
      const c = conversationSchema.parse(raw);
      const file = path.split('/').pop()!;
      expect(`${file}: ${c.id}`).toBe(`${file}: ${file.replace(/\.json$/, '')}`);
      expect(lintConversation(c, { hasKey: (k) => k in strings }), file).toEqual([]);
    }
  });
});

describe('Puuvaim\'s conversation: learn before show (ft_1_22.AC3, d135)', async () => {
  const puuvaim = conversationSchema.parse((await import('../../../content/conversations/puuvaim.json')).default);
  const menuOf = (f: TalkFacts) => {
    let step = startTalk(puuvaim, f);
    for (let i = 0; i < 10 && step && step.choices.length === 0 && !step.end; i++) step = continueTalk(puuvaim, step);
    return step;
  };
  /** His list of what to play together, by "Let's play something!". */
  const playOf = (f: TalkFacts) => {
    const menu = menuOf(f)!;
    return continueTalk(puuvaim, menu, menu.choices.findIndex((c) => c.text === 'talk.puuvaim.askPlay'));
  };

  it('ft_1_22.AC3 until his phrase is taught he offers teaching, the song and leaving, never taking turns', () => {
    expect(menuOf({ ...facts, flags: ['met-puuvaim', 'known-puuvaim'] })!.choices.map((c) => c.text)).toEqual(['talk.puuvaim.askTeach', 'talk.puuvaim.askPlay', 'talk.puuvaim.askLater']);
  });

  it('ft_1_22.AC10 until the student asks what he knows and teaches, his menu offers nothing else but leaving; his answer sets known-puuvaim and opens teaching and games', () => {
    const ask = menuOf({ ...facts, flags: ['met-puuvaim'] })!;
    expect(ask.choices.map((c) => c.text)).toEqual(['talk.askKnow', 'talk.puuvaim.askLater']);
    const who = continueTalk(puuvaim, ask, 0)!;
    expect(who).toMatchObject({ node: 'who', line: 'talk.puuvaim.knows', end: false });
    expect(who.facts.flags).toContain('known-puuvaim');
    expect(who.choices.map((c) => c.text)).toEqual(['talk.puuvaim.askTeach', 'talk.puuvaim.askPlay', 'talk.askMore']);
    // more about him, and from there too he teaches and plays
    expect(continueTalk(puuvaim, who, 2)).toMatchObject({ node: 'story', line: 'talk.puuvaim.who', end: false });
    expect(continueTalk(puuvaim, who, 2)!.choices.map((c) => c.text)).toEqual(['talk.puuvaim.askTeach', 'talk.puuvaim.askSong', 'talk.puuvaim.askLater']);
    // talking and leaving is not enough: picking Later leaves him unknown
    expect(continueTalk(puuvaim, ask, 1)!.facts.flags).not.toContain('known-puuvaim');
  });

  it('ft_1_22.AC3 the first talk after teaching sends the student to practise and ends; from the next one he offers taking turns', () => {
    const taught = { ...facts, flags: ['met-puuvaim', 'known-puuvaim'], taught: ['both-hands'], exchange: true };
    const first = startTalk(puuvaim, taught)!;
    expect(first).toMatchObject({ node: 'taught', end: true, outcome: { leave: true } });
    expect(first.facts.flags).toContain('puuvaim-taught-said');
    expect(playOf(first.facts)!.choices.map((c) => c.text)).toEqual(['talk.puuvaim.askExchange', 'talk.puuvaim.askSong', 'talk.puuvaim.askHalves']);
  });

  it('ft_1_22.AC3 taught his phrase, a student who has not asked who he is yet still gets to taking turns in one talk', () => {
    const ask = menuOf({ ...facts, flags: ['met-puuvaim', 'puuvaim-taught-said'], taught: ['both-hands'], exchange: true })!;
    const who = continueTalk(puuvaim, ask, ask.choices.findIndex((c) => c.next === 'who'))!;
    expect(who).toMatchObject({ node: 'who', line: 'talk.puuvaim.knows' });
    expect(who.facts.flags).toContain('known-puuvaim');
    expect(continueTalk(puuvaim, continueTalk(puuvaim, who, 1)!, 0)).toMatchObject({ node: 'exchange', outcome: { exchange: true } });
  });

  it('ft_1_21.AC26 taking turns is offered once there are pairs to ask, and not before', () => {
    const ready = { ...facts, flags: ['met-puuvaim', 'known-puuvaim', 'puuvaim-taught-said'], exchange: true };
    const games = playOf(ready)!;
    expect(games.choices[0]!.text).toBe('talk.puuvaim.askExchange');
    expect(continueTalk(puuvaim, games, 0)).toMatchObject({ node: 'exchange', end: true, outcome: { exchange: true } });
    for (const taught of [[], ['both-hands']]) expect(playOf({ ...ready, taught, exchange: false })!.choices.map((c) => c.text)).not.toContain('talk.puuvaim.askExchange');
  });

  it('ft_1_85.AC7 ft_1_88.AC4 "Let\'s play something!" offers the song and the tune in two halves to everyone; leaving is in the list before', () => {
    const known = { ...facts, flags: ['met-puuvaim', 'known-puuvaim'] };
    expect(startTalk(puuvaim, known)!.choices.map((c) => c.text)).toContain('talk.puuvaim.askLater');
    const games = playOf(known)!;
    expect(games.choices.map((c) => c.text)).toEqual(['talk.puuvaim.askSong', 'talk.puuvaim.askHalves']);
    expect(continueTalk(puuvaim, games, 0)).toMatchObject({ node: 'song', end: true, outcome: { lastWord: true } });
    expect(continueTalk(puuvaim, games, 1)).toMatchObject({ node: 'halves-first', outcome: { halves: true } });
  });

  it('ft_1_88.AC4 of the tune in two halves he says what fits: his half is carried already, or the other one\'s has come', () => {
    const said = (half: 'none' | 'mine' | 'other') => continueTalk(puuvaim, playOf({ ...facts, half, flags: ['met-puuvaim', 'known-puuvaim'] })!, 1);
    expect(['none', 'mine', 'other'].map((half) => said(half as 'none')?.node)).toEqual(['halves-first', 'halves-mine', 'halves-other']);
    expect(said('other')).toMatchObject({ end: true, outcome: { halves: true } });
  });
});

describe('a choice that leads to teaching a piece not in the game', () => {
  const c = conv({
    menu: say('l.menu', { choices: [{ text: 'l.teach', next: 'teach' }, { text: 'l.bye', next: 'bye' }] }),
    teach: say('l.about', { effects: [{ teach: 'draft-piece' }] }),
    bye: say('l.bye', { effects: [{ leave: true }] }),
  });

  it('is not offered when the piece is not among the teachable pieces', () => {
    expect(startTalk(c, { ...facts, teachable: [] })!.choices.map((ch) => ch.next)).toEqual(['bye']);
    expect(startTalk(c, { ...facts, teachable: ['draft-piece'] })!.choices.map((ch) => ch.next)).toEqual(['teach', 'bye']);
    expect(startTalk(c, facts)!.choices.map((ch) => ch.next)).toEqual(['teach', 'bye']);
  });
});

describe('a character that teaches another tune than the one its talk is written with (ft_1_22)', () => {
  const c = conv({
    menu: say('l.menu', { choices: [{ text: 'l.teach', next: 'teach' }, { text: 'l.bye', next: 'bye' }] }),
    teach: say('piece.first.about', { effects: [{ teach: 'first' }] }),
    bye: say('l.bye', { effects: [{ leave: true }] }),
  });

  it('ft_1_22.AC19 tells the story of the tune it teaches, not of the one written there', () => {
    const teaching = talkTeaching(c, { piece: 'second', line: 'piece.second.about' });
    const asked = continueTalk(teaching, startTalk(teaching, { ...facts, teachable: ['second'] })!, 0)!;
    expect(asked).toMatchObject({ node: 'teach', line: 'piece.second.about', outcome: { teach: 'second' }, end: true });
    expect(teaching.nodes['bye']).toEqual(c.nodes['bye']);
    expect(c.nodes['teach']!.line).toBe('piece.first.about');
  });
});

describe('Puuvaim unwell (ft_1_73)', async () => {
  const puuvaim = conversationSchema.parse((await import('../../../content/conversations/puuvaim.json')).default);
  const met = { ...facts, flags: ['met-puuvaim', 'known-puuvaim'] };

  it('ft_1_73.AC1 unwell, he tells what broke and asks before anything else; helping starts the rounds, and something else is his menu', () => {
    const asks = startTalk(puuvaim, { ...met, unwell: true, ails: 'broken-branch' })!;
    expect(asks).toMatchObject({ node: 'unwell', line: 'talk.puuvaim.unwell' });
    expect(asks.choices.map((c) => c.text)).toEqual(['talk.puuvaim.askHelp', 'talk.puuvaim.askOther', 'talk.puuvaim.askLater']);
    expect(continueTalk(puuvaim, asks, 0)).toMatchObject({ node: 'help', end: true, outcome: { help: true } });
    expect(continueTalk(puuvaim, asks, 1)).toMatchObject({ node: 'menu' });
    expect(continueTalk(puuvaim, asks, 2)).toMatchObject({ outcome: { leave: true } });
  });

  it('ft_1_73.AC1 made well, he says so once and the talk ends; well, he says nothing of it', () => {
    expect(startTalk(puuvaim, { ...met, helped: true, ails: 'broken-branch' })).toMatchObject({ line: 'talk.puuvaim.helped', end: true });
    expect(startTalk(puuvaim, met)).toMatchObject({ node: 'menu' });
  });

  it('ft_1_73.AC1 a student who has not met him is greeted first', () => {
    expect(startTalk(puuvaim, { ...facts, unwell: true, ails: 'broken-branch' })).toMatchObject({ node: 'hello' });
  });
});

describe('a character whose rounds the student knows to the last step (ft_1_73)', () => {
  it('ft_1_73.AC11 asks for the pleasure of it, not for help, and the same rounds follow', async () => {
    const load = async (id: 'puuvaim' | 'fisherman') => conversationSchema.parse((id === 'puuvaim' ? await import('../../../content/conversations/puuvaim.json') : await import('../../../content/conversations/fisherman.json')).default);
    for (const [id, ails, line, how] of [['puuvaim', 'broken-branch', 'pleasure', 'pleasureHelp'], ['fisherman', 'lone-boat', 'pleasureGrey', 'keepCompany'], ['fisherman', 'grey-sky', 'pleasureBright', 'cheerUp'], ['fisherman', 'sore-throat', 'pleasureVoice', 'restVoice']] as const) {
      const c = await load(id), known: TalkFacts = { ...facts, flags: [`met-${id}`, `known-${id}`], met: [id] };
      const asks = startTalk(c, { ...known, pleasure: true, ails })!;
      expect(asks.line).toBe(`talk.${id}.${line}`);
      expect(continueTalk(c, asks, 0)).toMatchObject({ line: `talk.${id}.${how}`, outcome: { help: true } });
      expect(continueTalk(c, asks, 1)).toMatchObject({ node: 'menu' });
      // a stranger is greeted first
      expect(startTalk(c, { ...facts, pleasure: true, ails })).toMatchObject({ node: 'hello' });
    }
  });
});

describe('The fisherman under a grey sky (ft_1_73)', async () => {
  const fisherman = conversationSchema.parse((await import('../../../content/conversations/fisherman.json')).default);
  const known: TalkFacts = { ...facts, flags: ['met-fisherman', 'known-fisherman'], met: ['fisherman'] };

  it('ft_1_73.AC5 on a grey day he says whether he wants company or cheering up, and thanks for that', () => {
    const says = { 'lone-boat': ['talk.fisherman.lonely', 'talk.fisherman.keepCompany', 'talk.fisherman.keptCompany'], 'grey-sky': ['talk.fisherman.grey', 'talk.fisherman.cheerUp', 'talk.fisherman.cheered'] } as const;
    for (const ails of ['lone-boat', 'grey-sky'] as const) {
      const asks = startTalk(fisherman, { ...known, unwell: true, ails })!, helps = continueTalk(fisherman, asks, 0)!;
      expect(helps.outcome).toEqual({ help: true });
      expect([asks.line, helps.line, startTalk(fisherman, { ...known, helped: true, ails })!.line]).toEqual(says[ails]);
    }
  });
});

describe('A character asks for its tune again (ft_1_22.AC17)', async () => {
  // every character that teaches a tune
  const cast = Object.values(import.meta.glob<{ id: string; phrases: Record<string, string[]>; ailments?: unknown[] }>('../../../content/characters/*.json', { eager: true, import: 'default' }));
  const talks = await Promise.all(cast.filter((c) => Object.values(c.phrases).flat().length > 0).map(async ({ id, ailments }) => ({ id, ails: ailments !== undefined, conv: conversationSchema.parse((await import(`../../../content/conversations/${id}.json`)).default) })));
  const knows = (id: string): TalkFacts => ({ ...facts, flags: [`met-${id}`, `known-${id}`, `${id}-taught-said`], met: [id], taught: ['both-hands', 'fisherman-1', 'accordionist-1'] });

  it('ft_1_22.AC17 missing a tune it asks first; playing it opens the piano, something else is its menu, and missing none it says nothing of it', () => {
    for (const { id, conv } of talks) {
      const asks = startTalk(conv, { ...knows(id), tuneMissed: 'both-hands' })!;
      expect(asks).toMatchObject({ node: 'tune', line: `talk.${id}.tuneAgain` });
      expect(continueTalk(conv, asks, 0)!.outcome).toEqual({ playTune: true });
      expect(continueTalk(conv, asks, 1)!.node).toBe('menu');
      expect(startTalk(conv, knows(id))!.node).toBe('menu');
    }
  });

  it('ft_1_22.AC17 after the play it says how many notes were right first try, and the talk ends', () => {
    for (const { id, conv } of talks) {
      expect(startTalk(conv, { ...knows(id), tunePlayed: { right: 9, total: 12 } })).toMatchObject({ line: `talk.${id}.tuneSlips`, words: { right: 9, total: 12 }, end: true });
      expect(startTalk(conv, { ...knows(id), tunePlayed: { right: 12, total: 12 } })).toMatchObject({ line: `talk.${id}.tuneWhole`, words: { total: 12 }, end: true });
    }
  });

  it('ft_1_22.AC17 a character that is unwell asks for help first', () => {
    for (const { id, conv } of talks.filter((c) => c.ails)) expect(startTalk(conv, { ...knows(id), tuneMissed: 'both-hands', unwell: true, ails: ({ puuvaim: 'broken-branch', accordionist: 'leaking-bellows', scholar: 'washed-notebook', technician: 'wide-awake', birdwatcher: 'lost-nestling', fiddler: 'snapped-string' } as const)[id as 'puuvaim'] ?? 'grey-sky' })!.node).not.toBe('tune');
  });
});

describe('One need under two names (ft_1_73)', () => {
  it('ft_1_73.AC6 the fisherman asks for the oak spirit\'s rounds with a sore throat of his own, in his own words', async () => {
    const [oak, fisherman] = (await Promise.all([import('../../../content/conversations/puuvaim.json'), import('../../../content/conversations/fisherman.json')])).map((c) => conversationSchema.parse(c.default)) as [ReturnType<typeof conversationSchema.parse>, ReturnType<typeof conversationSchema.parse>];
    const known = (id: string): TalkFacts => ({ ...facts, flags: [`met-${id}`, `known-${id}`], met: [id] });
    const asks = startTalk(fisherman, { ...known('fisherman'), unwell: true, ails: 'sore-throat' })!, helps = continueTalk(fisherman, asks, 0)!;
    expect([asks.line, helps.line, helps.outcome]).toEqual(['talk.fisherman.hoarse', 'talk.fisherman.restVoice', { help: true }]);
    expect(startTalk(fisherman, { ...known('fisherman'), helped: true, ails: 'sore-throat' })!.line).toBe('talk.fisherman.voiceBack');
    const others = startTalk(oak, { ...known('puuvaim'), unwell: true, ails: 'broken-branch' })!;
    expect(continueTalk(oak, others, 0)!.outcome).toEqual(helps.outcome);
    expect(others.line).not.toBe(asks.line);
    const ailments = (def: { default: { ailments?: { need: string; picture: string }[] } }) => def.default.ailments ?? [];
    const [his, its] = [ailments(await import('../../../content/characters/fisherman.json')), ailments(await import('../../../content/characters/puuvaim.json'))];
    expect(his.find((a) => a.picture === 'sore-throat')?.need).toBe(its.find((a) => a.picture === 'broken-branch')?.need);
  });
});

describe('The Tartu student\'s notebook (ft_1_73)', () => {
  it('ft_1_73.AC13 the Tartu student asks for the notes the rain washed off, says when the page is whole, and asks for the pleasure of it once the student knows every step', async () => {
    const conv = conversationSchema.parse((await import('../../../content/conversations/scholar.json')).default);
    const now: TalkFacts = { ...facts, flags: ['met-scholar', 'known-scholar'], met: ['scholar'], ails: 'washed-notebook' };
    for (const [how, line, then] of [['unwell', 'notebookWashed', 'restoreNotebook'], ['pleasure', 'pleasureNotebook', 'pleasureHelp']] as const) {
      const asks = startTalk(conv, { ...now, [how]: true })!, helps = continueTalk(conv, asks, 0)!;
      expect([asks.line, helps.line, helps.outcome]).toEqual([`talk.scholar.${line}`, `talk.scholar.${then}`, { help: true }]);
    }
    expect(startTalk(conv, { ...now, helped: true })!.line).toBe('talk.scholar.notebookWhole');
    // one it has not met yet is greeted first
    expect(startTalk(conv, { ...now, flags: [], met: [], unwell: true })!.line).toBe('talk.scholar.hello');
  });
});

describe('The lamp technician, the birdwatcher and the fiddler (ft_1_73)', () => {
  it.each([
    { id: 'technician', of: 'wide-awake', asks: ['cannotSleep', 'slowTune'], pleased: 'pleasureSlow', well: 'sleepCame', ac: 'ft_1_73.AC14' },
    { id: 'birdwatcher', of: 'lost-nestling', asks: ['nestlingLost', 'bringHome'], pleased: 'pleasureNestling', well: 'nestlingHome', ac: 'ft_1_73.AC15' },
    { id: 'fiddler', of: 'snapped-string', asks: ['stringSnapped', 'otherStrings'], pleased: 'pleasureStrings', well: 'stringNew', ac: 'ft_1_73.AC15' },
  ])('$ac the $id asks for its rounds in its own words, says when all is well, and asks for the pleasure of it once the student knows every step', async ({ id, of, asks, pleased, well }) => {
    const conv = conversationSchema.parse((await import(`../../../content/conversations/${id}.json`)).default);
    const now: TalkFacts = { ...facts, flags: [`met-${id}`, `known-${id}`], met: [id], ails: of as NonNullable<TalkFacts['ails']> };
    for (const [how, line, then] of [['unwell', asks[0], asks[1]], ['pleasure', pleased, 'pleasureHelp']] as const) {
      const first = startTalk(conv, { ...now, [how]: true })!, helps = continueTalk(conv, first, 0)!;
      expect([first.line, helps.line, helps.outcome]).toEqual([`talk.${id}.${line}`, `talk.${id}.${then}`, { help: true }]);
    }
    expect(startTalk(conv, { ...now, helped: true })!.line).toBe(`talk.${id}.${well}`);
    // one it has not met yet is greeted first
    expect(startTalk(conv, { ...now, flags: [], met: [], unwell: true })!.line).toBe(`talk.${id}.hello`);
  });
});

describe('The accordionist\'s bellows (ft_1_73)', () => {
  it('ft_1_73.AC12 the accordionist asks for joined notes because its bellows leak, says when they hold, and asks for the pleasure of it once the student knows them all', async () => {
    const conv = conversationSchema.parse((await import('../../../content/conversations/accordionist.json')).default);
    const now: TalkFacts = { ...facts, flags: ['met-accordionist', 'known-accordionist'], met: ['accordionist'], ails: 'leaking-bellows' };
    for (const [how, line, then] of [['unwell', 'bellowsLeak', 'patchBellows'], ['pleasure', 'pleasureBellows', 'pleasureHelp']] as const) {
      const asks = startTalk(conv, { ...now, [how]: true })!, helps = continueTalk(conv, asks, 0)!;
      expect([asks.line, helps.line, helps.outcome]).toEqual([`talk.accordionist.${line}`, `talk.accordionist.${then}`, { help: true }]);
    }
    expect(startTalk(conv, { ...now, helped: true })!.line).toBe('talk.accordionist.bellowsHold');
    // one it has not met yet is greeted first
    expect(startTalk(conv, { ...now, flags: [], met: [], unwell: true })!.line).toBe('talk.accordionist.hello');
  });
});

describe('A tune sent from one character to another (ft_1_95)', async () => {
  const cast = Object.values(import.meta.glob<{ id: string; phrases: Record<string, string[]>; ailments?: unknown[] }>('../../../content/characters/*.json', { eager: true, import: 'default' }));
  const talks = await Promise.all(cast.filter((c) => Object.values(c.phrases).flat().length > 0).map(async ({ id, ailments }) => ({ id, ails: ailments !== undefined, conv: conversationSchema.parse((await import(`../../../content/conversations/${id}.json`)).default) })));
  const knows = (id: string): TalkFacts => ({ ...facts, flags: [`met-${id}`, `known-${id}`, `${id}-taught-said`], met: [id], taught: ['both-hands', 'fisherman-1', 'accordionist-1'] });
  const tune = { piece: 'both-hands', from: 'a', to: 'b' }, words = { name: 'Friend', tune: 'Both Hands', place: 'at the docks' };

  it('ft_1_95.AC2 it asks for its tune to be taken to a friend; a yes says where that one is, something else is its menu', () => {
    for (const { id, conv } of talks) {
      const asks = startTalk(conv, { ...knows(id), carry: { moment: 'asks', tune, words } })!;
      expect(asks).toMatchObject({ line: `talk.${id}.carry.asks`, words });
      expect(continueTalk(conv, asks, 0)).toMatchObject({ line: 'talk.carry.place', words, outcome: { carry: 'take' }, end: true });
      expect(continueTalk(conv, asks, 1)!.node).toBe('menu');
      // its own tune, missed for days, is asked for first
      expect(startTalk(conv, { ...knows(id), tuneMissed: 'both-hands', carry: { moment: 'asks', tune, words } })!.node).toBe('tune');
    }
  });

  it('ft_1_95.AC2 the friend asks for the tune sent to it, and hears it played', () => {
    for (const { id, conv } of talks) {
      const waits = startTalk(conv, { ...knows(id), carry: { moment: 'arrives', tune, words } })!;
      expect(waits).toMatchObject({ line: `talk.${id}.carry.arrives`, words });
      expect(continueTalk(conv, waits, 0)!.outcome).toEqual({ carry: 'play' });
      expect(continueTalk(conv, waits, 1)!.node).toBe('menu');
      if (conv.nodes['unwell'] ?? conv.nodes['grey']) expect(startTalk(conv, { ...knows(id), unwell: true, ails: id === 'puuvaim' ? 'broken-branch' : 'grey-sky', carry: { moment: 'arrives', tune, words } })!.line).not.toContain('carry');
    }
  });

  it('ft_1_95.AC3 heard whole it says so; with wrong keys it says how many were right and hears it again', () => {
    for (const { id, conv } of talks) {
      expect(startTalk(conv, { ...knows(id), tunePlayed: { right: 12, total: 12 }, carry: { moment: 'heard', tune, words } })).toMatchObject({ line: `talk.${id}.carry.heard`, end: true });
      const slips = startTalk(conv, { ...knows(id), tunePlayed: { right: 9, total: 12 }, carry: { moment: 'slips', tune, words: { ...words, right: 9, total: 12 } } })!;
      expect(slips).toMatchObject({ line: 'talk.carry.slips', words: { right: 9, total: 12 } });
      expect(continueTalk(conv, slips, 0)!.outcome).toEqual({ carry: 'play' });
      expect(continueTalk(conv, slips, 1)!.outcome).toEqual({ leave: true });
    }
  });
});

describe('The fisherman takes turns playing (ft_1_70.AC9)', async () => {
  const fisherman = conversationSchema.parse((await import('../../../content/conversations/fisherman.json')).default);
  const known: TalkFacts = { ...facts, flags: ['met-fisherman', 'known-fisherman', 'fisherman-taught-said'], met: ['fisherman'] };
  const turns = (now: Partial<TalkFacts>) => {
    const top = startTalk(fisherman, { ...known, ...now })!;
    const menu = continueTalk(fisherman, top, top.choices.findIndex((c) => c.text === 'talk.fisherman.askPlay'))!;
    const at = menu.choices.findIndex((c) => c.text === 'talk.fisherman.askExchange');
    return at < 0 ? null : continueTalk(fisherman, menu, at);
  };

  it('ft_1_70.AC9 taking turns is offered once there are pairs to ask, and not before', () => {
    expect(turns({ taught: ['fisherman-1'], exchange: true })).toMatchObject({ node: 'exchange', outcome: { exchange: true } });
    expect(turns({ exchange: true })).toMatchObject({ node: 'exchange' });
    expect(turns({ taught: ['fisherman-1'] })).toBeNull();
    expect(turns({})).toBeNull();
  });

  it('ft_1_93.AC4 one of the band offers to trade bars, also on a day something else comes first', () => {
    const offers = (from: TalkFacts) => {
      const step = startTalk(fisherman, { ...known, ...from })!, other = step.choices.findIndex((c) => c.text === 'talk.fisherman.askOther');
      return (step.node === 'band-member' || other < 0 ? step : continueTalk(fisherman, step, other)!).choices.map((c) => c.text);
    };
    for (const day of [{}, { unwell: true, ails: 'grey-sky' }, { unwell: true, ails: 'lone-boat' }, { pleasure: true, ails: 'grey-sky' }, { tuneMissed: 'fisherman-1' }]) {
      for (const band of ['member', 'wishes', 'wishNears', 'wishReady'] as const) expect(offers({ ...day, band } as unknown as TalkFacts), band).toContain('talk.fisherman.askTrade');
      expect(offers(day as unknown as TalkFacts)).not.toContain('talk.fisherman.askTrade');
    }
  });

  it('ft_1_93.AC4 the accordionist and the scholar trade bars once their tune is learned, with no pairs to ask yet', async () => {
    for (const id of ['accordionist', 'scholar'] as const) {
      const talk = conversationSchema.parse((await import(`../../../content/conversations/${id}.json`)).default);
      const games = (from: TalkFacts) => startTalk({ ...talk, start: 'games' }, from)!.choices.map((c) => c.text);
      expect(games({ ...known, taught: [`${id}-1`], exchange: false })).toContain(`talk.${id}.askTrade`);
      expect(games({ ...known, taught: [`${id}-1`], exchange: false })).not.toContain(`talk.${id}.askExchange`);
      expect(games({ ...known, taught: [], exchange: false })).not.toContain(`talk.${id}.askTrade`);
    }
  });

  it('ft_1_86.AC7 "Let\'s play something!" offers the round to everyone, also to who only now asks who he is', () => {
    const round = (from: TalkFacts, ...choices: string[]) => choices.reduce((step, text) => continueTalk(fisherman, step, step.choices.findIndex((c) => c.text === text))!, startTalk(fisherman, from)!);
    const outcome = { node: 'round', end: true, outcome: { boatRound: true } };
    expect(round(known, 'talk.fisherman.askPlay', 'talk.fisherman.askRound')).toMatchObject(outcome);
    expect(round({ ...known, flags: ['met-fisherman'] }, 'talk.askKnow', 'talk.fisherman.askPlay', 'talk.fisherman.askRound')).toMatchObject(outcome);
  });

  it('ft_1_22.AC10 asked who he is, he offers taking turns too once there are pairs to ask', () => {
    const start = startTalk(fisherman, { ...known, flags: ['met-fisherman', 'fisherman-taught-said'], taught: ['fisherman-1'], exchange: true })!;
    const who = continueTalk(fisherman, start, start.choices.findIndex((c) => c.text === 'talk.askKnow'))!;
    expect(who.choices.map((c) => c.text)).toEqual(['talk.fisherman.askTeach', 'talk.fisherman.askPlay', 'talk.askMore']);
    expect(continueTalk(fisherman, who, 1)!.choices.map((c) => c.text)).toContain('talk.fisherman.askExchange');
  });
});

describe('the games of the fiddler, the birdwatcher and the Tartu student', async () => {
  const games = [
    { id: 'fiddler', ask: 'askHalves', outcome: { halves: true } },
    { id: 'birdwatcher', ask: 'askSong', outcome: { lastWord: 'calls' } },
    { id: 'scholar', ask: 'askRound', outcome: { boatRound: 'made' } },
  ] as const;
  const talks = await Promise.all(games.map(async (game) => ({ ...game, talk: conversationSchema.parse((await import(`../../../content/conversations/${game.id}.json`)).default) })));

  it.each(talks)('ft_1_85.AC12 ft_1_86.AC14 ft_1_88.AC8 $id offers the game to everyone, also to who only now asks who they are', ({ id, ask, outcome, talk }) => {
    const met = { ...facts, flags: [`met-${id}`], met: [id] }, known = { ...met, flags: [`met-${id}`, `known-${id}`] };
    const by = (from: TalkFacts, ...choices: string[]) => choices.reduce((step, text) => continueTalk(talk, step, step.choices.findIndex((c) => c.text === (text === 'askKnow' ? 'talk.askKnow' : `talk.${id}.${text}`)))!, startTalk(talk, from)!);
    expect(by(known, 'askPlay', ask)).toMatchObject({ end: true, outcome });
    expect(by(met, 'askKnow', 'askPlay', ask)).toMatchObject({ end: true, outcome });
  });

  it('ft_1_86.AC14 who has no pairs for the Tartu student to ask yet is offered the round and a way to leave', () => {
    const { talk } = talks[2]!, known = { ...facts, flags: ['met-scholar', 'known-scholar'], met: ['scholar'] };
    const games = (from: TalkFacts) => { const menu = startTalk(talk, from)!; return continueTalk(talk, menu, menu.choices.findIndex((c) => c.text === 'talk.scholar.askPlay'))!.choices.map((c) => c.text); };
    expect(games(known)).toEqual(['talk.scholar.askRound', 'talk.scholar.askLater']);
    expect(games({ ...known, exchange: true })).toEqual(['talk.scholar.askExchange', 'talk.scholar.askTrade', 'talk.scholar.askRound']);
  });

  it('ft_1_88.AC8 the fiddler puts their half to another\'s, and plays their own once more for who carries it already', () => {
    const { talk } = talks[0]!, known = { ...facts, flags: ['met-fiddler', 'known-fiddler'], met: ['fiddler'] };
    const said = (half: 'none' | 'mine' | 'other') => ['askPlay', 'askHalves'].reduce((step, text) => continueTalk(talk, step, step.choices.findIndex((c) => c.text === `talk.fiddler.${text}`))!, startTalk(talk, { ...known, half })!).node;
    expect([said('none'), said('mine'), said('other')]).toEqual(['halves-first', 'halves-mine', 'halves-other']);
  });
});

describe('what a character knows and teaches is asked first', async () => {
  const ids = ['accordionist', 'birdwatcher', 'border-guard', 'fiddler', 'fisherman', 'puuvaim', 'scholar', 'technician', 'traveller'];
  const talks = await Promise.all(ids.map(async (id) => ({ id, talk: conversationSchema.parse((await import(`../../../content/conversations/${id}.json`)).default) })));
  const ends = (talk: Conversation, from: TalkFacts) => {
    const found: TalkStep[] = [], open = [startTalk(talk, from)!], seen = new Set<string>();
    for (let step = open.pop(); step; step = open.pop()) {
      const at = `${step.node} ${step.facts.flags.join()}`;
      if (seen.has(at)) continue;
      seen.add(at);
      if (step.end) found.push(step);
      else if (step.choices.length > 0) open.push(...step.choices.map((_, i) => continueTalk(talk, step, i)!));
      else open.push(continueTalk(talk, step)!);
    }
    return found;
  };

  it.each(talks)('ft_1_22.AC10 $id teaches and plays nothing before it was asked, on the first visit and the next', ({ id, talk }) => {
    const taught = { ...facts, flags: [`met-${id}`, `${id}-taught-said`], met: [id], taught: [`${id}-1`], exchange: true };
    const askings: TalkFacts[] = [
      {}, { unwell: true }, { pleasure: true }, { tuneMissed: 'x' }, ...BAND_MOMENTS.map((band) => ({ band })),
      ...(['asks', 'arrives'] as const).map((moment) => ({ carry: { moment, tune: { piece: 'x', from: 'a', to: 'b' }, words: {} } })),
    ].map((asks) => beforeAsked({ ...taught, ...asks } as TalkFacts));
    for (const first of [{ ...facts, exchange: true }, ...askings.filter(({ band }) => band === undefined)]) {
      const plays = ends(talk, first).filter(({ outcome }) => outcome !== undefined && !('leave' in outcome));
      expect(plays.length).toBeGreaterThan(0);
      expect(plays.filter((step) => !step.facts.flags.includes(`known-${id}`)).map((step) => step.node)).toEqual([]);
    }
  });
});
