import { describe, expect, it } from 'vitest';
import { BAND_MOMENTS } from '../band/evening';
import { conversationSchema, type Conversation } from './conversation';
import { continueTalk, startTalk, type TalkFacts, type TalkStep } from './talk';
import { turnAbout, type AskedKind } from './turnAbout';

const files = Object.values(import.meta.glob<unknown>('../../../content/conversations/*.json', { eager: true, import: 'default' })).map((raw) => conversationSchema.parse(raw));
const carry = { moment: 'arrives', tune: { piece: 'x', from: 'a', to: 'b' }, words: {} } as const;
const knows = ({ id }: Conversation): TalkFacts => ({ flags: [`met-${id}`, `known-${id}`, `${id}-taught-said`], items: [], met: [id], taught: ['both-hands', `${id}-1`], knowledge: false, exchange: true });

/** What the student can start from one press, by any choices. */
function starts(conv: Conversation, facts: TalkFacts): Set<string> {
  const found = new Set<string>(), seen = new Set<string>();
  const go = (step: TalkStep | null): void => {
    if (!step || seen.has(step.node)) return;
    seen.add(step.node);
    if (step.outcome) { if (!('leave' in step.outcome)) found.add(JSON.stringify(step.outcome)); }
    else if (step.choices.length > 0) step.choices.forEach((_, i) => go(continueTalk(conv, step, i)));
    else go(continueTalk(conv, step));
  };
  go(startTalk(conv, facts));
  return found;
}

/** What the student can start in so many presses one after another. */
function startsInTurn(conv: Conversation, facts: TalkFacts, presses: number): Set<string> {
  const found = new Set<string>();
  let asked: readonly AskedKind[] = [];
  for (let i = 0; i < presses; i++) {
    const turn = turnAbout(facts, asked);
    ({ asked } = turn);
    for (const start of starts(conv, turn.facts)) found.add(start);
  }
  return found;
}

describe('what a character asks for takes turns (ft_1_22.AC21)', () => {
  const plain: TalkFacts = { flags: [], items: [], met: [], taught: [], knowledge: false };

  it('ft_1_22.AC21 each asking has a press of its own, the first in rank first, and then they begin again', () => {
    const facts: TalkFacts = { ...plain, unwell: true, tuneMissed: 'x', carry, band: 'tonight' };
    let asked: readonly AskedKind[] = [];
    const opened: AskedKind[] = [];
    for (let i = 0; i < 5; i++) {
      ({ asked } = turnAbout(facts, asked));
      opened.push(asked.at(-1)!);
    }
    expect(opened).toEqual(['health', 'tune', 'carry', 'band', 'health']);
    expect(turnAbout(facts, ['health', 'tune']).facts).toEqual({ ...plain, unwell: false, pleasure: false, carry, band: 'tonight' });
  });

  it('ft_1_22.AC21 a character with one thing to ask asks it at every press, and one with none is left as it is', () => {
    const facts: TalkFacts = { ...plain, unwell: true };
    expect(turnAbout(facts, ['health'])).toEqual({ facts, asked: ['health'] });
    expect(turnAbout(plain, ['health'])).toEqual({ facts: plain, asked: [] });
  });

  it('ft_1_22.AC21 what it says of something just done is never held back, nor does it take a turn', () => {
    for (const done of [{ helped: true }, { tunePlayed: { right: 1, total: 1 } }, { band: 'played' }] as const) {
      const facts: TalkFacts = { ...plain, unwell: true, carry, ...done };
      expect(turnAbout(facts, ['health', 'carry'])).toEqual({ facts, asked: ['health', 'carry'] });
    }
  });

  it('ft_1_22.AC21 whatever two things any character has to ask on a day, both can be taken up within two presses', () => {
    const hidden: string[] = [];
    for (const conv of files) {
      const ails = [...new Set([...JSON.stringify(conv.nodes).matchAll(/"ails":"([^"]+)"/g)].map((m) => m[1]!))] as NonNullable<TalkFacts['ails']>[];
      const asks: Partial<TalkFacts>[] = [
        { tuneMissed: 'x' }, { carry }, { carry: { ...carry, moment: 'asks' } }, 
        // what it says of an evening just over is said once, and hides nothing at the next press
        ...BAND_MOMENTS.filter((band) => turnAbout({ ...plain, band }, []).asked.length > 0).map((band) => ({ band })),
        ...ails.flatMap((picture) => [{ unwell: true, ails: picture }, { pleasure: true, ails: picture }]),
      ];
      // none where the character knows nothing of such a thing
      const own = asks.filter((one) => [...starts(conv, { ...knows(conv), ...one })].some((start) => !starts(conv, knows(conv)).has(start)));
      for (const a of own) for (const b of own) {
        // two of one kind never hold at once
        if (Object.keys(a).some((key) => key in b) || ('ails' in a && 'ails' in b)) continue;
        const both = startsInTurn(conv, { ...knows(conv), ...a, ...b }, 2);
        for (const start of starts(conv, { ...knows(conv), ...b })) if (!both.has(start)) hidden.push(`${conv.id}: ${JSON.stringify(a)} hides ${start} of ${JSON.stringify(b)}`);
      }
    }
    expect(hidden).toEqual([]);
  });
});
