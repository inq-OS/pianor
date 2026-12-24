import type Phaser from 'phaser';
import { meetingPlan, meetingTune, type MeetingTune } from '../../core/band/meeting';
import { jobOf } from '../../core/band/tune';
import { FAIR_RULES } from '../../core/island/fairDay';
import type { WorldState } from '../../core/island/worldState';
import type { Together } from '../../io/audio';
import { MUSICIANS } from '../adventure/scenesData';
import { contextOf } from '../context';
import { SCENE_VOICES } from '../humming';
import { partsTaken } from './musiciansUnder';

/** What the musicians of the student's band who are `present` in a scene play together (`meetingPlan`), as music; null with fewer than two. `fair`: the day the whole band plays there. */
export function playedTogether(scene: Phaser.Scene, world: WorldState, fair: boolean, ...[present, now, heard, rng]: Parameters<Together>): MeetingTune | null {
  const { pieces, profiles } = contextOf(scene);
  const plan = meetingPlan(world, present, { musicians: MUSICIANS, tunes: pieces.bandTunes(), learned: (part) => profiles.learnProgressOf(part).learnedAt !== undefined }, heard, rng);
  if (!plan) return null;
  const parts = partsTaken(scene, plan.tune, plan.seats, now).flatMap(({ character, part, ...taken }) => (character === undefined ? [] : [{ ...taken, job: jobOf(part), character, rests: plan.rests[character], habits: SCENE_VOICES.find((v) => v.character === character)?.habits?.map(({ is }) => is) }]));
  // every tune of the band is offered with all its parts, so nobody seated is left without one
  return parts.length === Object.keys(plan.seats).length ? meetingTune(plan.tune, parts, fair ? FAIR_RULES : undefined) : null;
}
