import { describe, expect, it } from 'vitest';
import { emptyBook, openListOf, sendList, setPlayers } from '../../core/errands/errands';
import { parseSnippet } from '../../core/errands/snippet';
import { CARRIERS, HANDS, PRIZES, handChoices, newSnippetDraft, pickBar, snippetList, snippetOf, stepSnippet } from './snippetForm';

const draft = () => newSnippetDraft('au-clair', 100, HANDS);

describe('the teacher writes a snippet (ft_Y_21 rule 8, d318)', () => {
  it('a new snippet starts at four fifths of the piece tempo and aims at the piece tempo, +5 a step, 8 laps, both hands, by Kiur', () => {
    expect(draft()).toMatchObject({ piece: 'au-clair', bars: null, startBpm: 80, stepBpm: 5, goalBpm: 100, goalLaps: 8, hand: 'both', carrier: 0, prize: 0 });
    expect(CARRIERS[0]).toEqual({ kind: 'kiur' });
  });

  it('the first tap marks a bar, the second the last bar (in order), a third starts again', () => {
    let d = pickBar(draft(), 4);
    expect(d.bars).toEqual({ first: 4, last: null });
    d = pickBar(d, 2);
    expect(d.bars).toEqual({ first: 2, last: 4 });
    expect(pickBar(d, 6).bars).toEqual({ first: 6, last: null });
    expect(pickBar(pickBar(draft(), 3), 3).bars).toEqual({ first: 3, last: 3 });
  });

  it('ft_Y_21.AC1 the step stays 1 to 5, the goal never below the start, the laps 1 to 20', () => {
    expect(stepSnippet(draft(), 'stepBpm', 1).stepBpm).toBe(5);
    expect(stepSnippet(stepSnippet(draft(), 'stepBpm', -10), 'stepBpm', -1).stepBpm).toBe(1);
    expect(stepSnippet(draft(), 'startBpm', 30)).toMatchObject({ startBpm: 110, goalBpm: 110 });
    expect(stepSnippet(draft(), 'goalBpm', -30)).toMatchObject({ startBpm: 70, goalBpm: 70 });
    expect(stepSnippet(draft(), 'goalLaps', 30).goalLaps).toBe(20);
    expect(stepSnippet(draft(), 'goalLaps', -30).goalLaps).toBe(1);
  });

  it('ft_Y_21.AC5 the tempos stay where practice can play them: 30 to 200 percent of the piece tempo', () => {
    expect(stepSnippet(draft(), 'goalBpm', 500)).toMatchObject({ goalBpm: 200 });
    expect(stepSnippet(draft(), 'startBpm', -500)).toMatchObject({ startBpm: 30 });
    expect(stepSnippet(draft(), 'startBpm', 500)).toMatchObject({ startBpm: 200, goalBpm: 200 });
    // the snippet's own bounds still hold for a slow or fast piece
    expect(stepSnippet(newSnippetDraft('slow', 40, HANDS), 'startBpm', -500).startBpm).toBe(20);
    expect(stepSnippet(newSnippetDraft('fast', 200, HANDS), 'goalBpm', 500).goalBpm).toBe(300);
  });

  it('hands, carrier and prize turn through their choices', () => {
    expect(stepSnippet(draft(), 'hand', 1).hand).toBe('left');
    expect(stepSnippet(draft(), 'hand', -1).hand).toBe('right');
    // a piece for one hand: that hand, named, and not a choice
    expect(handChoices(['RH', 'LH'])).toEqual(HANDS);
    expect(handChoices(['RH'])).toEqual(['right']);
    expect(handChoices(['LH'])).toEqual(['left']);
    expect(handChoices([])).toEqual(['both']);
    const oneHand = newSnippetDraft('au-clair', 100, handChoices(['RH']));
    expect(oneHand.hand).toBe('right');
    expect(stepSnippet(oneHand, 'hand', 1).hand).toBe('right');
    expect(stepSnippet(draft(), 'prize', -1).prize).toBe(PRIZES.length - 1);
    expect(stepSnippet(draft(), 'carrier', CARRIERS.length).carrier).toBe(0);
  });

  it('ft_Y_21.AC1 a snippet is made only with both bars marked, and it validates', () => {
    expect(snippetOf(draft())).toBeNull();
    expect(snippetOf(pickBar(draft(), 2))).toBeNull();
    const s = snippetOf(pickBar(pickBar(stepSnippet(draft(), 'hand', 2), 2), 3));
    expect(s).toEqual({ piece: 'au-clair', from: 3, to: 4, startBpm: 80, stepBpm: 5, goalBpm: 100, goalLaps: 8, hand: 'right' });
    expect(parseSnippet(s)).toEqual(s);
  });

  it('ft_Y_21.AC2 the snippet goes as a list of one snippet errand, with the piece title as its words, and the book takes it', () => {
    const d = pickBar(pickBar(draft(), 0), 1);
    const list = snippetList(d, { id: 'l-1', player: 'p1', title: 'Au clair de la lune' })!;
    expect(list.errands).toEqual([{ picture: 'snippet', words: 'Au clair de la lune', snippet: snippetOf(d) }]);
    const players = setPlayers(emptyBook(), [{ id: 'p1', name: 'A' }]);
    if (!players.ok) throw new Error('players');
    const book = sendList(players.book, list);
    if (!book.ok) throw new Error(book.why);
    expect(openListOf(book.book, 'p1')?.errands[0]?.progress).toEqual({ bpm: 80, streak: 0 });
    expect(snippetList(draft(), { id: 'l-1', player: 'p1', title: 'x' })).toBeNull();
  });

  it('a long title is cut to the 60 characters an errand holds', () => {
    const d = pickBar(pickBar(draft(), 0), 0);
    expect(snippetList(d, { id: 'l-1', player: 'p1', title: 'x'.repeat(80) })!.errands[0]!.words).toHaveLength(60);
  });
});
