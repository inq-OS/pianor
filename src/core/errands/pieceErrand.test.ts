import { describe, expect, it } from 'vitest';
import { deliverList, emptyBook, sendList, setPlayers, type ErrandBook, type Step } from './errands';
import { withPieceChoices } from './lessons';
import { PIECE_ERRAND, pieceErrand, pieceErrandStart } from './pieceErrand';

function ok(step: Step): ErrandBook {
  if (!step.ok) throw new Error(`refused: ${step.why}`);
  return step.book;
}
const choice = { id: 'twinkle', title: 'Twinkle', bars: 12, bpm: 96 };

describe('a piece to practise, sent from the phone or the desk (ft_Y_17.AC36)', () => {
  it('ft_Y_17.AC36 starts as the whole piece at its own tempo, ramped up to it, a few clean runs in a row', () => {
    expect(pieceErrandStart(choice)).toEqual({ from: 1, to: 12, goalBpm: 96, laps: PIECE_ERRAND.laps });
    expect(pieceErrandStart({ id: 'x', title: 'X', bars: 4 }).goalBpm).toBe(PIECE_ERRAND.fallbackBpm);
  });

  it('ft_Y_17.AC36 becomes a snippet mission of the picked bars, which ticks itself by its laps', () => {
    const e = pieceErrand(choice, { from: 3, to: 6, goalBpm: 96, laps: 4, hand: 'right' });
    expect(e).toEqual({
      picture: 'snippet', words: 'Twinkle',
      snippet: { piece: 'twinkle', from: 3, to: 6, startBpm: 96 - PIECE_ERRAND.rampBpm, stepBpm: PIECE_ERRAND.stepBpm, goalBpm: 96, goalLaps: 4, hand: 'right' },
    });
    // a slow goal starts at the slowest tempo, never below it
    expect(pieceErrand(choice, { from: 1, to: 12, goalBpm: 30, laps: 1 })?.snippet?.startBpm).toBe(20);
  });

  it('ft_Y_17.AC36 refuses bars outside the piece or a goal out of range', () => {
    expect(pieceErrand(choice, { from: 1, to: 13, goalBpm: 96, laps: 3 })).toBeUndefined();
    expect(pieceErrand(choice, { from: 5, to: 4, goalBpm: 96, laps: 3 })).toBeUndefined();
    expect(pieceErrand(choice, { from: 1, to: 12, goalBpm: 400, laps: 3 })).toBeUndefined();
    expect(pieceErrand(choice, { from: 1, to: 12, goalBpm: 96, laps: 0 })).toBeUndefined();
  });

  it('ft_Y_17.AC36 goes in a new list beside chores, and the list can take over the screen', () => {
    const base = ok(setPlayers(emptyBook(), [{ id: 'p1', name: 'A' }]));
    const piece = pieceErrand(choice, pieceErrandStart(choice))!;
    const book = ok(deliverList(ok(sendList(base, { id: 'l1', player: 'p1', carrier: { kind: 'kiur' }, prize: { kind: 'none' }, takeover: true, errands: [{ words: 'bed' }, piece] })), 'l1'));
    expect(book.lists[0]!.errands[1]).toMatchObject({ picture: 'snippet', snippet: { piece: 'twinkle' }, progress: { bpm: 76, streak: 0 } });
  });

  it('ft_Y_17.AC36 the game offers each piece with its own tempo, so the phone can start from it', () => {
    const base = ok(setPlayers(emptyBook(), [{ id: 'p1', name: 'A' }]));
    expect(withPieceChoices(base, [choice]).pieces).toEqual([choice]);
  });
});
