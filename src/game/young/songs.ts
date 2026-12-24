import songsJson from '../../../content/young/songs.json';
import type { Hand } from '../../core/contracts';
import { parseSongs, songForHand, type YoungSong } from '../../core/young/songs';

/** The songs of the colour row (ft_1_61 rule 12), read once. */
export const YOUNG_SONGS: readonly YoungSong[] = parseSongs(songsJson);
export const youngSong = (id: string | undefined, hand: Hand): YoungSong | undefined => {
  const song = YOUNG_SONGS.find((s) => s.id === id);
  return song && songForHand(song, hand);
};
