// Covers core_15 rule 1 (a teacher can add cards to any topic) and core_15.AC5 (nothing earned is lowered).
import { describe, expect, it } from 'vitest';
import catalogJson from '../../../content/lessons/catalog.json';
import { catalogTopicIds, loadCatalog } from '../lessons/catalog.ts';
import { emptyKnowledge, knowledgeSchema } from '../knowledge/knowledge.ts';
import { topicGraph } from '../knowledge/topics.ts';
import { recallCardSchema, recallItem } from './cards.ts';
import { nextSchedule } from './fsrs.ts';
import { addCards } from './recall.ts';
import { addTeacherCards, heldTeacherCards, isTeacherCard, removeTeacherCards, teacherCards } from './teacherCards.ts';

const graph = topicGraph(catalogTopicIds(loadCatalog(catalogJson)), [], []);
const due = '1998-11-17T10:00:00.000Z';
const def = { slug: 'up-a-half', topic: 'D1', kind: 'play', ask: { kind: 'step', semitones: 1, direction: 'up' } };

describe('core_15 rule 1: cards the teacher writes', () => {
  it('makes an ordinary card of the topic, marked as the teacher\'s, that the card schema and the item generator accept', () => {
    const [card] = teacherCards([def], graph, due);
    expect(card).toMatchObject({ id: 'teacher#up-a-half', topic: 'D1', ask: { kind: 'play', generator: 'step', args: { semitones: 1, direction: 'up' } } });
    expect(card!.fsrs).toEqual({ due, stability: 0, difficulty: 0, reps: 0, lapses: 0 });
    expect(recallCardSchema.parse(card)).toEqual(card);
    expect(isTeacherCard(card!)).toBe(true);
    expect(recallItem(card!, 's')).toEqual(recallItem(card!, 's'));
  });

  it('every card kind is allowed; a generator without args makes a card without args', () => {
    const cards = teacherCards(['name', 'play', 'hear', 'spot'].map((kind) => ({ slug: kind, topic: 'E1', kind, ask: { kind: 'majorScale' } })), graph, due);
    expect(cards.map((c) => c.ask.kind)).toEqual(['name', 'play', 'hear', 'spot']);
    expect(cards[0]!.ask).toEqual({ kind: 'name', generator: 'majorScale' });
  });

  it('rejects, naming the card, an unknown topic, kind, generator or args, a bad slug and a repeated slug', () => {
    expect(() => teacherCards([{ ...def, topic: 'Z99' }], graph, due)).toThrow(/up-a-half.*unknown topic Z99/);
    expect(() => teacherCards([{ ...def, kind: 'sing' }], graph, due)).toThrow(/teacher card 0/);
    expect(() => teacherCards([{ ...def, ask: { kind: 'arpeggio' } }], graph, due)).toThrow(/teacher card 0/);
    expect(() => teacherCards([{ ...def, ask: { kind: 'step', semitones: 5, direction: 'up' } }], graph, due)).toThrow(/teacher card 0/);
    expect(() => teacherCards([{ ...def, slug: 'Up A Half' }], graph, due)).toThrow(/teacher card 0/);
    expect(() => teacherCards([def, def], graph, due)).toThrow(/up-a-half.*twice/);
  });

  it('a card held already keeps its schedule when the teacher adds it again', () => {
    const k = addTeacherCards(emptyKnowledge(), [def], graph, due);
    const reviewed = { ...k, cards: [{ ...k.cards![0]!, fsrs: nextSchedule(k.cards![0]!.fsrs, 3, due, 0.9) }] };
    const again = addTeacherCards(reviewed, [def, { ...def, slug: 'b' }], graph, '1998-12-01T10:00:00.000Z');
    expect(again.cards![0]).toEqual(reviewed.cards[0]);
    expect(again.cards).toHaveLength(2);
    expect(addTeacherCards(again, [def], graph, due)).toBe(again);
    expect(knowledgeSchema.parse(JSON.parse(JSON.stringify(again)))).toEqual(again);
  });

  it('lists the teacher\'s cards and removes only them, keeping the log and any lesson card', () => {
    const lessonCard = { ...teacherCards([def], graph, due)[0]!, id: 'half-step#check' };
    const k = addTeacherCards(addCards(emptyKnowledge(), [lessonCard]), [def], graph, due);
    expect(heldTeacherCards(k).map((c) => c.id)).toEqual(['teacher#up-a-half']);
    const log = [{ card: 'teacher#up-a-half', at: due, rating: 3 as const }];
    const gone = removeTeacherCards({ ...k, reviews: log }, ['teacher#up-a-half', 'half-step#check']);
    expect(gone.cards!.map((c) => c.id)).toEqual(['half-step#check']);
    expect(gone.reviews).toEqual(log);
    expect(removeTeacherCards(gone, ['nothing'])).toBe(gone);
  });
});
