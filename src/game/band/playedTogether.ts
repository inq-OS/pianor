import type Phaser from 'phaser';
import { meetingSeats, meetingTune, nextMeetingTune, type MeetingTune } from '../../core/band/meeting';
import { bandMembers } from '../../core/band/persuade';
import { jobOf, PARTS, partPieceId } from '../../core/band/tune';
import type { WorldState } from '../../core/island/worldState';
import type { Together } from '../../io/audio';
import { MUSICIANS } from '../adventure/scenesData';
import { contextOf } from '../context';
import { partsTaken } from './musiciansUnder';

/**
 * What the musicians of the student's band who are `present` in a scene play together (ft_1_82 rule 17), on the jobs and in the
 * rounds the student gave them in the room: a tune one of them was won with, the one set in the room, or one the student has learned a part of. Null with fewer than two.
 */
export function playedTogether(scene: Phaser.Scene, world: WorldState, ...[present, now, heard, rng]: Parameters<Together>): MeetingTune | null {
  const here = bandMembers(world).flatMap(({ character, job }) => {
    const musician = MUSICIANS.get(character);
    return musician && present.includes(character) ? [{ character, jobs: musician.jobs, job, tune: musician.tune }] : [];
  });
  const { room } = world.band ?? {}, seats = meetingSeats(here, room?.seats);
  if (!seats) return null;
  const { pieces, profiles } = contextOf(scene), playing = new Set(Object.values(seats));
  const own = new Set([...here.filter((m) => playing.has(m.character)).map((m) => m.tune), room?.tune]);
  const learned = (tune: string) => PARTS.some((part) => profiles.learnProgressOf(partPieceId(tune, part)).learnedAt !== undefined);
  const tune = nextMeetingTune(pieces.bandTunes().filter((id) => own.has(id) || learned(id)), heard, rng);
  if (tune === null) return null;
  const parts = partsTaken(scene, tune, seats, now).flatMap(({ character, part, instrument, chart, touch }) => (character === undefined ? [] : [{ job: jobOf(part), character, instrument, chart, touch }]));
  return parts.length < 2 ? null : meetingTune(tune, parts, room?.rests);
}
