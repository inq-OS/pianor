import { describe, expect, it } from 'vitest';
import { emptyPiece, placeNote, type EditorPiece } from '../editor/model';
import { importPieceFile } from '../editor/pieceFile';
import { checkOf, ownPieceFile, SOURCES, sourceOf, type Draft } from './studio';

function piece(): EditorPiece {
  const edit = placeNote(emptyPiece({ title: 'Mänguasi kell', hands: 'RH', beats: 4, bars: 4 }), { hand: 'RH', bar: 0, start: 0, length: 'quarter', step: 'C', octave: 4 });
  if (!edit.ok) throw new Error('no note');
  return edit.piece;
}

describe('the import studio (ft_Y_24)', () => {
  it('ft_Y_24.AC1 names the source of a file by its ending, whatever the case, and nothing else', () => {
    expect(sourceOf('Sheet.JPG')).toBe('photo');
    expect(sourceOf('book.pdf')).toBe('pdf');
    expect(sourceOf('song.mxl')).toBe('score');
    expect(sourceOf('minor swing.MP3')).toBe('audio');
    expect(sourceOf('tune.mid')).toBe('midi');
    expect(sourceOf('notes.txt')).toBeNull();
    expect(sourceOf('mp3')).toBeNull();
  });

  it('ft_Y_24.AC1 every source is chosen first and opened last, and a file ending belongs to one source only', () => {
    const endings = Object.values(SOURCES).flatMap((s) => s.extensions);
    expect(new Set(endings).size).toBe(endings.length);
    for (const info of Object.values(SOURCES)) {
      expect(info.steps[0]).toBe('choose');
      expect(info.steps.slice(-2)).toEqual(['check', 'open']);
      expect(info.steps).toContain('read');
    }
    expect(SOURCES.audio.needsProgram).toBe(false);
    expect(SOURCES.photo.needsProgram).toBe(true);
  });

  it('ft_Y_24.AC2 the check step counts the bars with something to fix and the share that came in whole', () => {
    const draft: Draft = { kind: 'audio', piece: piece(), problems: [{ bar: 2, beat: 1, hand: 'RH', what: 'x' }, { bar: 2, beat: 3, hand: 'RH', what: 'y' }], warnings: [] };
    expect(checkOf(draft)).toEqual({ bars: 4, problemBars: [2], readiness: 0.75 });
  });

  it('ft_Y_24.AC3 writes any draft as an own piece file the piece maker takes back unchanged', () => {
    const made = ownPieceFile(piece(), 'audio import');
    expect(made.id).toBe('own-manguasi-kell');
    expect(made.fileName).toBe('own-manguasi-kell.pianor-piece.json');
    const back = importPieceFile(made.text);
    expect(back.ok).toBe(true);
    if (back.ok) {
      expect(back.file.piece).toEqual(piece());
      expect(JSON.parse(back.file.meta)).toMatchObject({ license: 'NaN', status: 'approved' });
    }
  });
});
