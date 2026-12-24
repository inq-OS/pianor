import { describe, expect, it } from 'vitest';
import motifsJson from '../../../content/world/kiur-motifs.json';
import { parseMotifs } from './kiurMotifs';
import { VOICE, kiurCall, kiurSong, singsAt } from './kiurSong';

const SEEDS = Array.from({ length: 200 }, (_, i) => i * 7919);

describe('Kiur\'s song (ft_1_66)', () => {
  it('ft_1_66.AC9 a song keeps to its length and to his voice, and its notes follow one another', () => {
    for (const seed of SEEDS) for (const seconds of [2.9, 4, 5.3]) {
      const notes = kiurSong(seed, seconds);
      expect(notes.length).toBeGreaterThan(3);
      notes.forEach((note, i) => {
        expect(note.at + note.lasts).toBeLessThanOrEqual(seconds);
        if (i > 0) expect(note.at).toBeGreaterThan(notes[i - 1]!.at);
        for (const hz of note.hz) { expect(hz).toBeGreaterThan(VOICE.low * 0.9); expect(hz).toBeLessThan(VOICE.high * 1.02); }
        expect(note.loud).toBeGreaterThan(0);
        expect(note.loud).toBeLessThanOrEqual(1);
      });
    }
  });

  it('ft_1_66.AC9 every song ends as the tree pipit\'s does: long notes sliding down, slower and slower', () => {
    for (const seed of SEEDS) {
      const end = kiurSong(seed, 5).slice(-3);
      for (const note of end) { expect(note.lasts).toBeGreaterThan(0.2); expect(note.hz[2]).toBeLessThan(note.hz[1] * 0.7); }
      expect(end[2]!.at - end[1]!.at).toBeGreaterThan(end[1]!.at - end[0]!.at);
    }
  });

  it('ft_1_66.AC9 no two songs in a row are the same, and one seed always gives the same song', () => {
    expect(kiurSong(1, 5)).toEqual(kiurSong(1, 5));
    expect(kiurSong(1, 5)).not.toEqual(kiurSong(2, 5));
  });

  it('ft_1_66.AC9 his bill is open while a note sounds', () => {
    const notes = kiurSong(4, 4);
    for (const note of notes) expect(singsAt(notes, note.at + note.lasts / 2)).toBe(true);
    expect(singsAt(notes, 0)).toBe(false);
    expect(kiurCall(3).length).toBeLessThanOrEqual(2);
  });

  describe('with motifs of classical pieces', () => {
    const MOTIFS = parseMotifs(motifsJson);
    /** The motif a song begins with, by its notes' pitches. */
    const quoted = (seed: number, seconds: number) => {
      const song = kiurSong(seed, seconds, MOTIFS);
      return MOTIFS.find(({ notes }) => notes.length <= song.length && notes.every((note, i) => song[i]!.hz[1] === note.hz));
    };

    it('ft_1_66.AC15 every motif is a few notes in his voice, short enough for a song of his, and none is a whole piece', () => {
      expect(new Set(MOTIFS.map((m) => m.id)).size).toBe(MOTIFS.length);
      for (const { id, notes, seconds } of MOTIFS) {
        expect(notes.length, id).toBeLessThanOrEqual(10);
        expect(seconds, id).toBeLessThan(3.6);
        for (const { hz } of notes) { expect(hz, id).toBeGreaterThan(VOICE.low * 0.9); expect(hz, id).toBeLessThan(VOICE.high * 1.02); }
      }
    });

    it('ft_1_66.AC15 some of his songs begin with one, each of them in turn, and still end as the pipit ends', () => {
      const all = SEEDS.concat(SEEDS.map((seed) => seed + 1)).map((seed) => quoted(seed, 5.2));
      const share = all.filter(Boolean).length / all.length;
      expect(share).toBeGreaterThan(0.3);
      expect(share).toBeLessThan(0.6);
      expect(new Set(all.filter(Boolean).map((m) => m!.id)).size).toBe(MOTIFS.length);
      for (const seed of SEEDS) {
        const song = kiurSong(seed, 5.2, MOTIFS), end = song.at(-1)!;
        expect(end.at + end.lasts).toBeLessThan(5.2);
        if (quoted(seed, 5.2)) expect(end.hz[2], `${seed}`).toBeLessThan(end.hz[1] * 0.7);
        song.forEach((note, i) => { if (i > 0) expect(note.at).toBeGreaterThanOrEqual(song[i - 1]!.at + song[i - 1]!.lasts * 0.99); });
      }
    });

    it('ft_1_66.AC15 a motif keeps the written steps and rhythm, three octaves up, sharps, flats and rests with them', () => {
      const [motif] = parseMotifs({ schemaVersion: 1, motifs: [{ id: 'x', work: 'x', composer: 'x', license: 'Public Domain', beat: 0.4, notes: 'F#4:1 r:0.5 Bb4:0.5 C5:2' }] });
      expect(motif!.notes.map(({ hz }) => Math.round(69 + 12 * Math.log2(hz / 440)))).toEqual([66 + 36, 70 + 36, 72 + 36]);
      expect(motif!.notes.map(({ at }) => Number(at.toFixed(3)))).toEqual([0, 0.6, 0.8]);
      expect(motif!.notes.map(({ lasts }) => Number(lasts.toFixed(3)))).toEqual([0.4, 0.2, 0.8]);
      expect(motif!.seconds).toBeCloseTo(1.6);
      const song = SEEDS.map((seed) => kiurSong(seed, 5, [motif!])).find((notes) => notes[0]!.hz[1] === motif!.notes[0]!.hz)!;
      expect(song.slice(0, 3).map(({ at }) => Number(at.toFixed(3)))).toEqual([0.15, 0.75, 0.95]);
    });

    it('ft_1_66.AC15 a song too short for a motif goes without one', () => {
      for (const seed of SEEDS) expect(quoted(seed, 2)).toBeUndefined();
    });
  });
});
