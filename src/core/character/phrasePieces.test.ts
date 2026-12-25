import { describe, expect, it } from 'vitest';
import { phrasePieceCharacters } from './character';

describe('phrasePieceCharacters', () => {
  it('maps every phrase piece of every level to the character that teaches it; the first listed wins a shared piece', () => {
    const owners = phrasePieceCharacters([
      { id: 'puuvaim', phrases: { 1: ['puuvaim-1'], 3: ['puuvaim-3', 'shared'] } },
      { id: 'other', phrases: { 2: ['shared', 'other-2'] } },
    ]);
    expect([...owners]).toEqual([['puuvaim-1', 'puuvaim'], ['puuvaim-3', 'puuvaim'], ['shared', 'puuvaim'], ['other-2', 'other']]);
  });

  it('ft_1_36.AC19 leaves a whole song out, so Play on it from the songs list plays it and does not ask for it to be learned before its pieces', () => {
    expect([...phrasePieceCharacters([{ id: 'scholar', phrases: { 1: ['scholar-1', 'song:air'] } }]).keys()]).toEqual(['scholar-1']);
  });
});
