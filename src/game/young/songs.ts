import songsJson from '../../../content/young/songs.json';
import { parseSongs, type YoungSong } from '../../core/young/songs';

/** The songs of the colour row (ft_1_61 rule 12), read once. */
export const YOUNG_SONGS: readonly YoungSong[] = parseSongs(songsJson);
export const youngSong = (id: string | undefined): YoungSong | undefined => YOUNG_SONGS.find((song) => song.id === id);
