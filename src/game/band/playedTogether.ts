import type Phaser from 'phaser';
import { fireMusic } from '../../core/band/fireMusic';
import { meetingPlan, meetingTune, type MeetingPart, type MeetingTune } from '../../core/band/meeting';
import type { Seats } from '../../core/band/seats';
import { jobOf, type Job } from '../../core/band/tune';
import { FAIR_RULES } from '../../core/island/fairDay';
import { FIRE_RULES, type FireEvening } from '../../core/island/fireEvening';
import type { WorldState } from '../../core/island/worldState';
import type { VoiceInstrument } from '../../core/sound/sceneVoices';
import type { Together } from '../../io/audio';
import { bandTuneKinds } from '../adventure/bandWishes';
import { MUSICIANS } from '../adventure/scenesData';
import { contextOf } from '../context';
import { SCENE_VOICES } from '../humming';
import { partsTaken } from './musiciansUnder';

interface FirePlayer { readonly instrument: VoiceInstrument; readonly jobs: readonly Job[]; readonly tune: string }
/** Who plays by the fire: the musicians of the island, and the traveler, who has the chords on the guitar. */
const BY_THE_FIRE: ReadonlyMap<string, FirePlayer> = new Map<string, FirePlayer>([...MUSICIANS, ['traveller', { instrument: 'nylon', jobs: ['chords'], tune: '' }]]);

/**
 * What those `present` in a scene play together, as music; null with fewer than two. By the `fire` on a jolly evening whoever plays
 * (`fireMusic`), elsewhere the musicians of the student's band (`meetingPlan`); `fair`: the day the whole band plays there.
 */
export function playedTogether(scene: Phaser.Scene, world: WorldState, { fair, fire }: { readonly fair: boolean; readonly fire?: FireEvening | undefined }, ...[present, now, heard, rng]: Parameters<Together>): MeetingTune | null {
  const { pieces, profiles } = contextOf(scene);
  const partsOf = (tune: string, seats: Seats, rests: Readonly<Record<string, readonly number[]>> = {}): MeetingPart[] => partsTaken(scene, tune, seats, now, BY_THE_FIRE).flatMap(({ character, part, ...taken }) => (character === undefined ? [] : [{ ...taken, job: jobOf(part), character, rests: rests[character], habits: SCENE_VOICES.find((v) => v.character === character)?.habits?.map(({ is }) => is) }]));
  // every tune of the band is offered with all its parts, so nobody seated is left without one
  const music = (tune: string, seats: Seats, parts: readonly MeetingPart[], how?: Parameters<typeof meetingTune>[2]) => (parts.length === Object.keys(seats).length ? meetingTune(tune, parts, how) : null);
  if (fire) {
    const plan = fireMusic(fire, present, { musicians: BY_THE_FIRE, tunes: bandTuneKinds(scene) }, heard, rng);
    if (plan) return music(plan.tune, plan.seats, partsOf(plan.tune, plan.seats), FIRE_RULES);
  }
  const plan = meetingPlan(world, present, { musicians: MUSICIANS, tunes: pieces.bandTunes(), learned: (part) => profiles.learnProgressOf(part).learnedAt !== undefined }, heard, rng);
  return plan && music(plan.tune, plan.seats, partsOf(plan.tune, plan.seats, plan.rests), fair ? FAIR_RULES : undefined);
}
