// Covers ft_1_61.AC20 (a phrase played in time at the student's own pace).
import { describe, expect, it } from 'vitest';
import songsJson from '../../../content/young/songs.json';
import { whiteKeyLetter } from './colours';
import { parseSongs, phraseNotes } from './songs';
import { playedSteady, SONG_TIME_RULES } from './steady';

const tune = (beats: number[]) => ({ id: 'x', dots: beats.map((b, i) => { const midi = [60, 62, 64, 65][i % 4]!; return { midi, letter: whiteKeyLetter(midi)!, beats: b }; }) });
/** The presses of `beats` at `beatMs` a beat, each moved by its share of a beat in `off`. */
const presses = (beats: number[], beatMs: number, off: number[] = []) => {
  let at = 1000;
  return beats.map((b, i) => { const t = at + (off[i] ?? 0) * beatMs; at += b * beatMs; return t; });
};

describe('a phrase in time (ft_1_61 rule 16)', () => {
  const lamb = [1, 1, 1, 1, 1, 1, 2];
  const john = [0.5, 0.5, 0.5, 0.5, 1, 1];

  it('ft_1_61.AC20 is steady at any pace the student keeps, slow or fast', () => {
    for (const beatMs of [350, 600, 1200, 2500]) for (const beats of [lamb, john]) expect(playedSteady(tune(beats), presses(beats, beatMs))).toBe(true);
  });

  it('ft_1_61.AC20 lets a small hand waver, and hears a stop', () => {
    expect(playedSteady(tune(lamb), presses(lamb, 700, [0, 0.1, -0.08, 0.12, 0, -0.1, 0.05]))).toBe(true);
    const stopped = presses(lamb, 700).map((t, i) => (i >= 4 ? t + 900 : t));
    expect(playedSteady(tune(lamb), stopped)).toBe(false);
  });

  it('ft_1_61.AC20 long and short notes played alike are not in time', () => {
    const even = john.map((_, i) => 1000 + i * 500);
    expect(playedSteady(tune(john), even)).toBe(false);
  });

  it('ft_1_61.AC20 a phrase of a few notes keeps no beat to judge', () => {
    expect(playedSteady(tune([1, 1]), presses([1, 1], 600))).toBe(false);
    expect(playedSteady(tune(lamb), [0, 600])).toBe(false);
  });

  it('ft_1_61.AC20 every phrase of every song can earn its star: the game\'s own playing does', () => {
    for (const song of parseSongs(songsJson)) for (const phrase of song.phrases) {
      expect(playedSteady(phrase, phraseNotes(song, phrase).notes.map((n) => n.startMs), song.bpm), phrase.id).toBe(true);
    }
  });

  it('ft_1_61.AC20 its band is less than the half beat between a long and a short note', () => {
    expect(SONG_TIME_RULES.band).toBeLessThan(0.5);
  });
});
