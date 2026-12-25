// Covers ft_1_83.AC3, ft_1_83.AC5: who does which job in the student's room, chosen by the student.
import { describe, expect, it } from 'vitest';
import { worldDocument } from '../save/documents';
import { STUDENT, firstSeats, jobAt, keepRoom, playedSeats, seat, seatsOf, sittersFor, type Member, type Seats } from './seats';
import { JOBS } from './tune';

const HARMONICA: Member = { character: 'fisherman', jobs: ['tune', 'second'], job: 'second' };
const ACCORDION: Member = { character: 'accordionist', jobs: ['tune', 'chords', 'second'], job: 'chords' };
const GUITAR: Member = { character: 'traveller', jobs: ['bass', 'chords'], job: 'bass' };
const FLUTE: Member = { character: 'birdwatcher', jobs: ['tune', 'second'], job: 'tune' };
const ALL = [HARMONICA, ACCORDION, GUITAR, FLUTE];
/** Every band that can be made of them. */
const BANDS = Array.from({ length: 2 ** ALL.length }, (_, mask) => ALL.filter((_, i) => mask & (1 << i)));

/** Whether an arrangement keeps the rules: the student on one job, nobody on two, and each musician on one it can do. */
function sound(seats: Seats, members: readonly Member[]): boolean {
  const sitters = JOBS.flatMap((job) => (seats[job] === undefined ? [] : [seats[job]]));
  return sitters.filter((who) => who === STUDENT).length === 1 && new Set(sitters).size === sitters.length
    && JOBS.every((job) => seats[job] === undefined || seats[job] === STUDENT || members.some((m) => m.character === seats[job] && m.jobs.includes(job)));
}

describe('who does which job in the band', () => {
  it('ft_1_83.AC5 a student with no band yet plays the tune alone', () => {
    expect(firstSeats([])).toEqual({ tune: STUDENT });
  });

  it('at first each musician has the job it joined with, and the student the highest job left', () => {
    expect(firstSeats([HARMONICA])).toEqual({ second: 'fisherman', tune: STUDENT });
    expect(firstSeats([HARMONICA, ACCORDION, GUITAR])).toEqual({ second: 'fisherman', chords: 'accordionist', bass: 'traveller', tune: STUDENT });
    // the last job left is the student's, whoever could do it
    expect(firstSeats(ALL)).toEqual({ second: 'fisherman', chords: 'accordionist', bass: 'traveller', tune: STUDENT });
  });

  it('a musician who finds its job taken never takes that of one who joined with it', () => {
    const first: Member = { character: 'fiddler', jobs: ['tune', 'second'], job: 'tune' };
    expect(firstSeats([FLUTE, first, HARMONICA])).toEqual({ tune: 'birdwatcher', second: 'fisherman', chords: STUDENT });
  });

  it('two change places when both can do the other\'s job, and whoever cannot rests', () => {
    expect(seat({ tune: STUDENT, second: 'fisherman' }, 'second', STUDENT, [HARMONICA])).toEqual({ second: STUDENT, tune: 'fisherman' });
    expect(seat({ chords: STUDENT, second: 'fisherman' }, 'second', STUDENT, [HARMONICA])).toEqual({ second: STUDENT });
    expect(seat({ tune: STUDENT, second: 'fisherman' }, 'bass', STUDENT, [HARMONICA])).toEqual({ bass: STUDENT, second: 'fisherman' });
    expect(seat({ tune: STUDENT }, 'tune', 'fisherman', [HARMONICA])).toEqual({ tune: 'fisherman', second: STUDENT });
    expect(seat({ tune: STUDENT, second: 'fisherman' }, 'second', null, [HARMONICA])).toEqual({ tune: STUDENT });
  });

  it('ft_1_83.AC3 every choice offered, one after another from any arrangement of any band, leaves the student one job and nobody two', () => {
    for (const members of BANDS) {
      const seen = new Map<string, Seats>(), left = [firstSeats(members)];
      for (let seats = left.pop(); seats; seats = left.pop()) {
        const key = JOBS.map((job) => seats[job] ?? '-').join(' ');
        if (seen.has(key)) continue;
        seen.set(key, seats);
        expect(sound(seats, members), key).toBe(true);
        for (const job of JOBS) {
          const offered = sittersFor(seats, job, members);
          expect(offered).toContain(seats[job] ?? null);
          for (const who of offered) {
            const next = seat(seats, job, who, members);
            expect(next[job] ?? null).toBe(who);
            left.push(next);
          }
        }
      }
      // the student can come to every job, whoever is in the band
      expect(new Set([...seen.values()].map((seats) => jobAt(seats, STUDENT)))).toEqual(new Set(JOBS));
    }
  });

  it('what the student left holds for as long as it can: a musician no longer known or able rests', () => {
    expect(seatsOf({ tune: 'fisherman', bass: STUDENT }, [HARMONICA])).toEqual({ tune: 'fisherman', bass: STUDENT });
    expect(seatsOf({ tune: 'nobody', bass: 'fisherman' }, [HARMONICA])).toEqual({ tune: STUDENT });
    expect(seatsOf(undefined, [HARMONICA])).toEqual(firstSeats([HARMONICA]));
  });

  it('is kept in the world save', () => {
    const world = keepRoom(worldDocument.empty(), { tune: 'up-she-rises', seats: { tune: 'fisherman', bass: STUDENT }, full: true, leads: true, ownChords: true, both: true });
    expect(worldDocument.parse(JSON.stringify({ schemaVersion: worldDocument.schemaVersion, ...world }))).toEqual(world);
  });

  it('ft_1_83.AC12 with both hands the student has the chords too and their musician rests, but only under the tune', () => {
    const seats: Seats = { tune: STUDENT, chords: 'accordionist', bass: 'traveller' };
    expect(playedSeats(seats, true)).toEqual({ tune: STUDENT, chords: STUDENT, bass: 'traveller' });
    expect(jobAt(playedSeats(seats, true), STUDENT)).toBe('tune');
    expect(jobAt(playedSeats(seats, true), 'accordionist')).toBeNull();
    expect(playedSeats(seats, false)).toBe(seats);
    const bass: Seats = { tune: 'fisherman', bass: STUDENT };
    expect(playedSeats(bass, true)).toBe(bass);
  });
});
