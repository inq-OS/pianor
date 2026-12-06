// Covers core_15 rule 1 (slice 3): the card the teacher's Cards page writes.
import { describe, expect, it } from 'vitest';
import { TOPIC_GRAPH } from '../lessonContent';
import { teacherCards } from '../../core/recall/teacherCards';
import { CARD_ASKS, cardDef, firstItem, heldAlready, newCardDraft, stepIn } from './cardForm';

describe('the teacher\'s card form (core_15 rule 1)', () => {
  it('core_15 rule 1: a draft makes a card the format takes, its slug named by topic, kind and ask, numbered past those held', () => {
    const def = cardDef(newCardDraft('D1'), []);
    expect(def).toEqual({ slug: 'd1-play-half-up', topic: 'D1', kind: 'play', ask: { kind: 'step', semitones: 1, direction: 'up' } });
    expect(() => teacherCards([def], TOPIC_GRAPH, '1998-11-17T10:00:00.000Z')).not.toThrow();
    expect(cardDef(newCardDraft('D1'), ['teacher#d1-play-half-up', 'teacher#d1-play-half-up-2', 'half-step#check']).slug).toBe('d1-play-half-up-3');
    for (const ask of CARD_ASKS.keys()) expect(() => teacherCards([cardDef({ topic: 'D1', kind: 'name', ask }, [])], TOPIC_GRAPH, '1998-11-17T10:00:00.000Z')).not.toThrow();
  });

  it('the preview is the first item the card asks, the same on every draw; the steps wrap round', () => {
    const item = firstItem({ topic: 'D1', kind: 'play', ask: 0 });
    expect(item.answer[0]! - item.shown.at(-1)!).toBe(1);
    expect(firstItem({ topic: 'D1', kind: 'play', ask: 0 })).toEqual(item);
    expect(stepIn(['a', 'b', 'c'], 'a', -1)).toBe('c');
    expect(stepIn(['a', 'b', 'c'], 'c', 1)).toBe('a');
  });

  it('a card the player already holds, by topic, kind and ask, is found, so Add does not ask the same thing twice', () => {
    const draft = newCardDraft('D1');
    expect(heldAlready(draft, [])).toBe(false);
    expect(heldAlready(draft, ['teacher#d1-play-half-up'])).toBe(true);
    expect(heldAlready(draft, ['teacher#d1-play-half-up-2'])).toBe(true);
    expect(heldAlready({ ...draft, kind: 'name' }, ['teacher#d1-play-half-up'])).toBe(false);
    expect(heldAlready(draft, ['half-step#check', 'teacher#d1-play-half-up-down'])).toBe(false);
  });
});
