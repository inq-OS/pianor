import { describe, expect, it } from 'vitest';
import { toAbc, toMeta } from '../editor/abc.ts';
import { emptyPiece } from '../editor/model.ts';
import type { PieceFile } from '../editor/pieceFile.ts';
import { newSong } from './edit.ts';
import { songSchema, type Song } from './schema.ts';
import { exportSongFile, importedSong, importSongFile, piecesOf } from './songFile.ts';

function pieceFile(id: string, title: string): PieceFile {
  const piece = { ...emptyPiece({ title, hands: 'RH', beats: 4, bars: 4 }), notes: [{ hand: 'RH' as const, bar: 0, start: 0, length: 'quarter' as const, step: 'C' as const, octave: 4, alter: 0 as const }] };
  return { id, author: 'Test', contentVersion: 1, piece, abc: toAbc(piece), meta: JSON.stringify(toMeta(piece, { id, author: 'Test', level: 1 })) };
}

const files: Record<string, PieceFile> = { 'own-a': pieceFile('own-a', 'A'), 'own-b': pieceFile('own-b', 'B') };
const song: Song = {
  ...newSong('own-song-river', 'River', 'x'), bpm: 100,
  nodes: [
    { kind: 'piece', id: 'a', piece: 'own-a', labels: ['intro'] },
    { kind: 'group', id: 'g', name: 'Verse', nodes: [{ kind: 'piece', id: 'b', piece: 'own-b' }, { kind: 'link', id: 'a2', to: 'a' }, { kind: 'blank', id: 'c', name: 'Later', bars: 12 }] },
  ],
};
const text = exportSongFile(song, (id) => files[id]);
const edited = (change: (raw: { schemaVersion: number; pieces: unknown[]; song: { nodes: unknown[] } }) => void): string => {
  const raw = JSON.parse(text) as Parameters<typeof change>[0];
  change(raw);
  return JSON.stringify(raw);
};

describe('own songs as files (ft_1_36 rule 14)', () => {
  it('ft_1_36.AC17 a song written to a file and read back is the same song with the same pieces', () => {
    expect(importSongFile(text)).toEqual({ ok: true, song, pieces: [files['own-a'], files['own-b']] });
  });

  it('ft_1_36.AC17 it becomes a new own song that points at its pieces under their new ids, links and blanks kept', () => {
    const made = importedSong(song, 'own-song-river-2', 'River 2', new Map([['own-a', 'own-a-2'], ['own-b', 'own-b']]));
    expect(piecesOf(made)).toEqual(['own-a-2', 'own-b']);
    expect(made).toMatchObject({ id: 'own-song-river-2', title: 'River 2', bpm: 100, nodes: [{ id: 'a', labels: ['intro'] }, { id: 'g', nodes: [{ id: 'b' }, { to: 'a' }, { bars: 12 }] }] });
    expect(songSchema.safeParse(made).success).toBe(true);
  });

  it('ft_1_36.AC17 a piece the file does not hold stays missing, never a piece of this device with the same id', () => {
    const read = importSongFile(exportSongFile(song, (id) => (id === 'own-a' ? files[id] : undefined)));
    expect(read.ok && read.pieces.map((p) => p.id)).toEqual(['own-a']);
    const made = importedSong(song, 'own-song-x', 'X', new Map([['own-a', 'own-a']]));
    expect(piecesOf(made)).toEqual(['own-a', 'own-song-x-missing-b']);
    expect(songSchema.safeParse(made).success).toBe(true);
  });

  it('ft_1_36.AC17 another file, a newer one and a damaged one are refused, each with its reason', () => {
    expect(importSongFile('no')).toEqual({ ok: false, reason: 'not-a-song' });
    expect(importSongFile('{"kind":"pianor-piece"}')).toEqual({ ok: false, reason: 'not-a-song' });
    expect(importSongFile(edited((raw) => { raw.schemaVersion = 2; }))).toEqual({ ok: false, reason: 'newer-version' });
    expect(importSongFile(edited((raw) => { raw.song.nodes = []; }))).toEqual({ ok: false, reason: 'invalid' });
    expect(importSongFile(edited((raw) => { raw.pieces.push(raw.pieces[0]); }))).toEqual({ ok: false, reason: 'invalid' });
    expect(importSongFile(edited((raw) => { (raw.pieces[0] as { piece: { notes: { octave: number }[] } }).piece.notes[0]!.octave = 9; }))).toEqual({ ok: false, reason: 'invalid' });
  });
});
