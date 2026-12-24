// Covers ft_1_61.AC15 (the songs of the colour row: content, phrases, playback).
import { describe, expect, it } from 'vitest';
import type { Letter } from './colours';
import songsJson from '../../../content/young/songs.json';
import { ROW_LAYOUT } from '../layout/colourRow';
import { compilePiece } from '../piece/compile';
import { rowTunesFor } from './rowTunes';
import { dotInSong, mixForHand, mixTuneForHand, parseSongs, phraseNotes, readSongLine, SONG_PHRASE_NOTES, songForHand, songWithPairs, wholeSong } from './songs';

const songs = parseSongs(songsJson);
const file = (change: Record<string, unknown>) => ({ schemaVersion: 1, songs: [{ ...songsJson.songs[0], ...change }] });

describe('the songs of the colour row (ft_1_61)', () => {
  it('ft_1_61.AC15 reads a written line: letters, the low octave and lengths', () => {
    expect(readSongLine('E2 D/ C3/2 | G,')).toEqual([[{ letter: 'E', midi: 64, beats: 2 }, { letter: 'D', midi: 62, beats: 0.5 }, { letter: 'C', midi: 60, beats: 1.5 }], [{ letter: 'G', midi: 55, beats: 1 }]]);
    for (const bad of ['H', 'C#', 'c', 'C |', 'C0', 'C/0', '']) expect(readSongLine(bad), bad).toBeNull();
  });

  it('ft_1_61.AC15 a phrase fits one page, and the first songs use the fewest colours', () => {
    expect(SONG_PHRASE_NOTES).toBe(ROW_LAYOUT.perPage);
    expect(songs.slice(0, 3).map((s) => s.letters.length)).toEqual([2, 3, 3]);
    expect(songs.every((s) => s.phrases.every((p) => p.dots.length >= 3))).toBe(true);
  });

  it('ft_1_61.AC15 refuses a bar that does not add up, a phrase longer than a page, chords for another number of bars and a picture used twice', () => {
    expect(() => parseSongs(file({ phrases: ['G2 E2 | G G E', 'G G E E | G G E2'] }))).toThrow(/add up/);
    expect(() => parseSongs(file({ phrases: ['G G E E | G G E E | C4', 'C4'] }))).toThrow(/one page/);
    expect(() => parseSongs(file({ chords: 'C | C' }))).toThrow(/bars of chords/);
    expect(() => parseSongs(file({ chords: 'C | X | C | C' }))).toThrow(/cannot be read/);
    expect(() => parseSongs({ schemaVersion: 1, songs: [songsJson.songs[0], { ...songsJson.songs[1], picture: 'rain' }] })).toThrow(/share a picture/);
  });

  it('ft_1_61.AC15 plays a phrase in time, each note naming its dot', () => {
    const { notes, lengthMs } = phraseNotes({ bpm: 60 }, songs[0]!.phrases[0]!);
    expect(notes.map((n) => [n.midi, n.startMs, n.noteIndexes[0]])).toEqual([[67, 0, 0], [64, 2000, 1], [67, 4000, 2], [67, 5000, 3], [64, 6000, 4]]);
    expect(lengthMs).toBe(8000);
  });

  it('ft_1_61.AC15 plays the whole song in time with its chords under the tune, every dot once in order', () => {
    for (const song of songs) {
      const { notes, lengthMs } = wholeSong(song);
      const tune = notes.filter((n) => n.noteIndexes.length > 0);
      const dots = song.phrases.flatMap((p) => p.dots);
      expect(tune.map((n) => n.noteIndexes[0]), song.id).toEqual(dots.map((_, i) => i));
      expect(tune.map((n) => n.midi), song.id).toEqual(dots.map((d) => d.midi));
      // the chords stay under middle C and softer than the tune
      expect(notes.filter((n) => n.noteIndexes.length === 0).every((n) => n.midi < 60 && n.velocity < tune[0]!.velocity), song.id).toBe(true);
      expect(Math.max(...notes.map((n) => n.endMs)), song.id).toBeCloseTo(lengthMs);
      // short enough to listen to
      expect(lengthMs, song.id).toBeLessThanOrEqual(30_000);
    }
    const mary = songs.find((s) => s.id === 'mary-had-a-little-lamb')!;
    expect(dotInSong(mary, 0)).toEqual({ phrase: 0, dot: 0 });
    expect(dotInSong(mary, 7)).toEqual({ phrase: 1, dot: 0 });
    expect(dotInSong(mary, 999)).toEqual({ phrase: 3, dot: 4 });
  });

  it('ft_1_61.AC23 a song for the left hand has the same letters an octave lower, its chords over the tune', () => {
    for (const song of songs) {
      const left = songForHand(song, 'left');
      const midis = (s: typeof song) => s.phrases.flatMap((p) => p.dots.map((d) => d.midi));
      expect(midis(left), song.id).toEqual(midis(song).map((m) => m - 12));
      expect(left.letters).toEqual(song.letters);
      const { notes } = wholeSong(left);
      const chords = notes.filter((n) => n.noteIndexes.length === 0);
      expect(Math.min(...chords.map((n) => n.midi)), song.id).toBeGreaterThan(Math.max(...midis(left)));
    }
    expect(songForHand(songs[0]!, 'right')).toEqual(songs[0]);
  });

  it('ft_1_61.AC23 one far note moves the whole tune an octave more, rather than stick out by itself', () => {
    const dot = (letter: Letter, midi: number) => ({ letter, midi, beats: 1 });
    const tune = { id: 'x@0', piece: 'x', bar: 0, colours: 3, dots: [dot('B', 71), dot('A', 69), dot('G', 67), dot('G', 79)] };
    expect(mixTuneForHand(tune, 'left').dots.map((d) => d.midi)).toEqual([47, 45, 43, 55]);
  });

  it('ft_1_61.AC23 every tune of the mix comes under the left hand, whole octaves down', () => {
    const abcs = import.meta.glob<string>('../../../content/pieces/*/piece.abc', { eager: true, query: '?raw', import: 'default' });
    const metas = import.meta.glob<string>('../../../content/pieces/*/piece.meta.json', { eager: true, query: '?raw', import: 'default' });
    const pieces = Object.entries(abcs).map(([path, abc]) => ({ level: 1, chart: compilePiece({ abc, meta: metas[path.replace('piece.abc', 'piece.meta.json')]! }).chart! }));
    for (const colours of [2, 3, 4, 5, 6, 7]) {
      const tunes = rowTunesFor(pieces, colours);
      const byId = new Map(tunes.map((tune) => [tune.id, tune]));
      const mix = mixForHand(tunes, 'left');
      expect(mix.length).toBeGreaterThan(tunes.length * 0.9);
      for (const left of mix) {
        const tune = byId.get(left.id)!;
        expect(left.dots.map((d) => d.letter)).toEqual(tune.dots.map((d) => d.letter));
        const midis = left.dots.map((d) => d.midi);
        expect((tune.dots[0]!.midi - midis[0]!) % 12, tune.id).toBe(0);
        // C3 to B3; a tune across that border sticks out by at most half an octave, one that would by more is left out
        expect(Math.min(...midis), tune.id).toBeGreaterThanOrEqual(48 - 7);
        expect(Math.max(...midis), tune.id).toBeLessThanOrEqual(59 + 7);
      }
      expect(mixForHand(tunes, 'right')).toEqual(tunes);
    }
  });

  it('ft_1_61.AC24 with two notes at once a bar\'s longest note of its chord has a second one under it, of the song\'s own notes', () => {
    const pairs = (id: string) => songWithPairs(songs.find((s) => s.id === id)!).phrases.map((p) => p.dots.map((d) => d.letter + (d.under?.letter ?? '')).join(' '));
    // the first song: the same two keys, again and again
    expect(pairs('rain-rain')).toEqual(['GE E GE G E', 'GE G E E GE G E']);
    expect(pairs('hot-cross-buns')).toEqual(['EC D C EC D C', 'C C C C D D D D', 'EC D C']);
    for (const song of songs) {
      const own = new Set(song.phrases.flatMap((p) => p.dots.map((d) => d.midi)));
      const paired = songWithPairs(song);
      const unders = paired.phrases.flatMap((p) => p.dots.filter((d) => d.under));
      expect(unders.length, song.id).toBeGreaterThan(0);
      for (const { midi, beats, under } of unders) {
        expect(own.has(under!.midi), song.id).toBe(true);
        // a third under the tune: in reach of a small hand, never a hollow fourth
        expect([3, 4], song.id).toContain(midi - under!.midi);
        expect(beats).toBeGreaterThanOrEqual(1);
      }
      // the tune itself is untouched
      expect(paired.phrases.map((p) => p.dots.map(({ letter, midi, beats }) => ({ letter, midi, beats })))).toEqual(song.phrases.map((p) => p.dots));
      expect(paired.letters).toEqual(song.letters);
      // the left hand's has both an octave lower
      expect(songForHand(paired, 'left').phrases.flatMap((p) => p.dots.map((d) => d.under?.midi))).toEqual(paired.phrases.flatMap((p) => p.dots.map((d) => d.under && d.under.midi - 12)));
    }
  });

  it('ft_1_61.AC24 the game plays both notes of a pair together, the under one softer', () => {
    const { notes, lengthMs } = phraseNotes({ bpm: 60 }, songWithPairs(songs[0]!).phrases[0]!);
    expect(notes.map((n) => [n.midi, n.startMs, n.noteIndexes[0]])).toEqual([[67, 0, 0], [64, 0, 0], [64, 2000, 1], [67, 4000, 2], [64, 4000, 2], [67, 5000, 3], [64, 6000, 4]]);
    expect(notes[1]!.velocity).toBeLessThan(notes[0]!.velocity);
    expect(notes[1]!.endMs).toBe(notes[0]!.endMs);
    expect(lengthMs).toBe(8000);
  });
});
