/**
 * What those who sit by the fire play on a jolly evening (ft_1_82 rule 22): any of them, won by the student or not. They begin
 * with the tune of the evening, and who leads changes from tune to tune. Pure.
 */
import type { CharacterId } from '../contracts';
import { jollyTunes, type FireBook, type FireEvening } from '../island/fireEvening';
import type { Rng } from '../sound/music';
import { meetingSeats, nextMeetingTune } from './meeting';
import type { Seats } from './seats';

/** The tune and who does which job in it; null with fewer than two who can play one together. `heard` are the tunes the band and they played already, oldest first. */
export function fireMusic(evening: FireEvening, present: readonly CharacterId[], book: FireBook, heard: readonly string[], rng: Rng): { readonly tune: string; readonly seats: Seats } | null {
  const tunes = jollyTunes(book), tune = heard.includes(evening.tune) || !tunes.includes(evening.tune) ? nextMeetingTune(tunes, heard, rng) : evening.tune;
  const here = [...book.musicians].flatMap(([character, { jobs, tune: own }]) => (present.includes(character) ? [{ character, jobs, own }] : []));
  if (tune === null || here.length === 0) return null;
  const leaders = here.filter(({ jobs }) => jobs.includes('tune')), leads = leaders.find(({ own }) => own === tune) ?? leaders[heard.length % leaders.length];
  const seats = meetingSeats(here.map((m) => ({ character: m.character, jobs: m.jobs, job: m === leads ? 'tune' : undefined })));
  return seats && { tune, seats };
}
