import { describe, expect, it } from 'vitest';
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
});
