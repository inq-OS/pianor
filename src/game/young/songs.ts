import songsJson from '../../../content/young/songs.json';
import { parseSongs, songForHand, songWithPairs, type YoungSong } from '../../core/young/songs';
import type { SongWay } from '../../core/young/youngPlayer';

/** The songs of the colour row (ft_1_61 rule 12), read once. */
export const YOUNG_SONGS: readonly YoungSong[] = parseSongs(songsJson);
export const youngSong = (id: string | undefined, { hand, pairs }: Pick<SongWay, 'hand' | 'pairs'>): YoungSong | undefined => {
  const song = YOUNG_SONGS.find((s) => s.id === id);
  return song && songForHand(pairs ? songWithPairs(song) : song, hand);
};
