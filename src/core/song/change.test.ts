import { describe, expect, it } from 'vitest';
import { emptyPiece, setBpm, setKey, type EditorPiece } from '../editor/model.ts';
import { changeValue, followers } from './change.ts';
import { newSong } from './edit.ts';
import { resolveSong, type PieceFacts } from './resolve.ts';
import { walkSong, type Song, type SongValues } from './schema.ts';

const piece = (title: string, octave = 4): EditorPiece => ({
  ...setBpm(setKey(emptyPiece({ title, hands: 'RH', beats: 4, bars: 4 }), 0, 'major'), 80),
  notes: [{ hand: 'RH', bar: 0, start: 0, length: 'quarter', step: 'C', octave, alter: 0 }],
});

/** Intro (own-a), a group of two (own-b, own-c), and an outro (own-d) in a tempo and key of its own. */
function sample(pieces: Record<string, EditorPiece> = { 'own-a': piece('A'), 'own-b': piece('B'), 'own-c': piece('C'), 'own-d': setBpm(setKey(piece('D'), -1, 'major'), 60) }) {
  const song: Song = {
    ...newSong('own-song', 'Song', 'x'),
    nodes: [
      { kind: 'piece', id: 'a', piece: 'own-a' },
      { kind: 'group', id: 'g', name: 'G', nodes: [{ kind: 'piece', id: 'b', piece: 'own-b' }, { kind: 'piece', id: 'c', piece: 'own-c' }, { kind: 'link', id: 'b2', to: 'b' }] },
      { kind: 'piece', id: 'd', piece: 'own-d' },
    ],
  };
  const facts = (id: string): PieceFacts | undefined => {
    const p = pieces[id];
    return p && { title: p.title, bars: p.bars, bpm: p.bpm!, key: { fifths: p.fifths, mode: p.mode }, meter: { num: p.beats, den: 4 }, phrases: [] };
  };
  const resolved = (s: Song) => resolveSong(s, facts).rows;
  const change = <F extends keyof SongValues>(id: string | null, field: F, value: SongValues[F] | undefined, s = song) => changeValue(s, resolved(s), id, field, value, (p) => pieces[p]);
  return { song, pieces, resolved, change };
}

describe('a changed value of a song goes into its pieces (ft_1_36 rule 4)', () => {
  it('ft_1_36.AC16 the song\'s tempo is written into every piece that follows it, and into none with its own', () => {
    const { change } = sample();
    const next = change(null, 'bpm', 100);
    expect(next.song.bpm).toBe(100);
    expect([...next.pieces].map(([id, p]) => [id, p.bpm])).toEqual([['own-a', 100], ['own-b', 100], ['own-c', 100]]);
  });

  it('ft_1_36.AC16 the song\'s key moves the notes of every piece that follows it; one with its own key stays', () => {
    const next = sample().change(null, 'key', { fifths: 2, mode: 'major' });
    expect([...next.pieces.keys()]).toEqual(['own-a', 'own-b', 'own-c']);
    expect([...next.pieces.values()].every((p) => p.fifths === 2 && p.notes[0]!.step === 'D')).toBe(true);
  });

  it('ft_1_36.AC16 a group\'s value goes into its own pieces, and cleared they follow the song again', () => {
    const { change, pieces, resolved } = sample();
    const own = change('g', 'bpm', 120);
    expect([...own.pieces.keys()]).toEqual(['own-b', 'own-c']);
    expect(walkSong(own.song.nodes).find(({ node }) => node.id === 'g')!.node).toMatchObject({ bpm: 120 });
    Object.assign(pieces, Object.fromEntries(own.pieces));
    expect(followers(resolved(own.song), null, 'bpm').map((r) => r.id)).toEqual(['a']);
    // a link shows its piece's value, so it takes a new one with it
    expect(followers(resolved(own.song), 'g', 'bpm').map((r) => r.id)).toEqual(['g', 'b', 'c', 'b2']);
    const back = change('g', 'bpm', undefined, own.song);
    expect([...back.pieces.values()].map((p) => p.bpm)).toEqual([80, 80]);
    expect(walkSong(back.song.nodes).find(({ node }) => node.id === 'g')!.node).not.toHaveProperty('bpm');
  });

  it('ft_1_36.AC16 a piece\'s own value is written in the piece alone, and following takes the song\'s', () => {
    const { change, song } = sample();
    const own = change('a', 'bpm', 70);
    expect([...own.pieces].map(([id, p]) => [id, p.bpm])).toEqual([['own-a', 70]]);
    expect(own.song).toEqual(song);
    const follows = change('d', 'key', undefined);
    expect([...follows.pieces].map(([id, p]) => [id, p.fifths, p.notes[0]!.step])).toEqual([['own-d', 0, 'G']]);
  });

  it('ft_1_36.AC16 a key that puts a note off the keyboard is refused, naming the piece and its bar', () => {
    const next = sample({ 'own-a': piece('A'), 'own-b': { ...piece('High', 7), notes: [...piece('High', 7).notes, { ...piece('Low', 2).notes[0]!, start: 480 }] }, 'own-c': piece('C'), 'own-d': piece('D') }).change(null, 'key', { fifths: 2, mode: 'major' });
    expect(next.refused).toEqual([{ piece: 'own-b', name: 'High', bar: 1 }]);
  });

  it('ft_1_36.AC16 a meter is never written into a piece', () => {
    const next = sample().change(null, 'meter', { num: 3, den: 4 });
    expect(next.pieces.size).toBe(0);
    expect(next.song.meter).toEqual({ num: 3, den: 4 });
  });
});
