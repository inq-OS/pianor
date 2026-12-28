import type Phaser from 'phaser';
import { startScene } from './scenes';
import type { Rests } from '../core/band/rounds';
import type { Seats } from '../core/band/seats';
import type { SongData } from './SongScene';
import type { KeriScreen } from './visit/islandVisit';

/** A part of a tune played with the student's band (ft_1_83, slice 2): the tune, and who plays the other parts. */
export interface BandReturn {
  readonly bandTune: string;
  readonly seats: Seats;
  /** The rounds in which a job rests; none left out. */
  readonly rests?: Rests;
  /** The student gives the beat, and the band follows (ft_1_83 rule 7, step 3). */
  readonly leads?: true;
  /** The chords the student gave the tune, the keys at each place of one, where the band goes by them (step 4). */
  readonly chords?: readonly (readonly number[])[];
  /** The student sent the musicians out on the practice screen, or they wait outside while its Wait mode is on; kept with the way back, so it holds through its details and results. */
  readonly out?: 'sent' | 'waits';
  /** Whose evening the band's page was open for (`BandData.host`). */
  readonly host?: string;
}

/** A piece opened in a place on Keri or in the room (ft_1_22.AC20): the place, and the phrase book's pages it lay open at when it came from there (ft_1_22.AC18). */
export interface PlaceReturn {
  readonly place: KeriScreen | 'profile';
  readonly book?: number;
}

/** A number, or a lesson it leads to, opened in an old teaching book (ft_1_59): its book, open again at the number. */
export interface OriginalBookReturn {
  readonly original: string;
  readonly number: number;
}

/**
 * Where a play started from the songs list or a song page goes back to (ft_1_36): the songs list, or the song page it
 * came from, or the page of the student's band, the place on Keri, or an old teaching book. A play with none goes back to the piece book.
 */
export type SongReturn = SongData | 'songs' | BandReturn | PlaceReturn | OriginalBookReturn;

/** The band a play belongs to; null for any other play. */
export const bandOf = (from: SongReturn | undefined): BandReturn | null => (typeof from === 'object' && 'bandTune' in from ? from : null);

/** The place on Keri a play was opened from; null for any other play. */
export const placeOf = (from: SongReturn | undefined): PlaceReturn | null => (typeof from === 'object' && 'place' in from ? from : null);

/** The old teaching book a play was opened from; null for any other play. */
export const originalOf = (from: SongReturn | undefined): OriginalBookReturn | null => (typeof from === 'object' && 'original' in from ? from : null);

type Loose = { -readonly [K in keyof BandReturn]: BandReturn[K] };

/** The same, the band keeping the beat itself. */
export function withoutLead(band: BandReturn): BandReturn {
  const rest: Loose = { ...band };
  delete rest.leads;
  return rest;
}

/** The same, by the chords as they are written. */
export function withoutChords(band: BandReturn): BandReturn {
  const rest: Loose = { ...band };
  delete rest.chords;
  return rest;
}

/** The same, the musicians there. */
export function withoutOut(band: BandReturn): BandReturn {
  const rest: Loose = { ...band };
  delete rest.out;
  return rest;
}

export function goBackFrom(scene: Phaser.Scene, to: SongReturn | undefined): void {
  if (to === undefined) startScene(scene, 'menu');
  else if (to === 'songs') startScene(scene, 'songs');
  else if ('bandTune' in to) startScene(scene, 'band', { tune: to.bandTune, ...(to.host === undefined ? {} : { host: to.host }) });
  else if ('place' in to) startScene(scene, to.place, to.book === undefined ? {} : { book: to.book });
  else if ('original' in to) startScene(scene, 'originalBook', { book: to.original, number: to.number });
  else startScene(scene, 'song', to);
}
