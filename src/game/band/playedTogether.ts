import type Phaser from 'phaser';
import { fireMusic } from '../../core/band/fireMusic';
import { balladTune } from '../../core/band/ballad';
import { sharedHere, sharedTune, type SharedPair } from '../../core/band/sharedTune';
import { meetingPlan, meetingTune, nextMeetingTune, type MeetingPart, type MeetingTune } from '../../core/band/meeting';
import type { Seats } from '../../core/band/seats';
import { jobOf, type Job } from '../../core/band/tune';
import { FAIR_RULES } from '../../core/island/fairDay';
import { FIRE_RULES, type FireEvening } from '../../core/island/fireEvening';
import { STORM_RULES, type LoneEvening } from '../../core/island/stormEvening';
import type { WorldState } from '../../core/island/worldState';
import type { VoiceInstrument } from '../../core/sound/sceneVoices';
import type { Together } from '../../io/audio';
import { bandTuneKinds } from '../adventure/bandWishes';
import { MUSICIANS } from '../adventure/scenesData';
import { contextOf } from '../context';
import { dialsNow, FROM, SCENE_VOICES, sentTune } from '../humming';
import { BALLADS } from './ballads';
import { partsTaken, touchOf } from './musiciansUnder';

interface FirePlayer { readonly instrument: VoiceInstrument; readonly jobs: readonly Job[]; readonly tune: string }
/** Who plays by the fire: the musicians of the island, and the traveler, who has the chords on the guitar. */
const BY_THE_FIRE: ReadonlyMap<string, FirePlayer> = new Map<string, FirePlayer>([...MUSICIANS, ['traveller', { instrument: 'nylon', jobs: ['chords'], tune: '' }]]);

/**
 * What those `present` in a scene play together, as music; null with fewer than two. By the `fire` on a jolly evening whoever plays
 * (`fireMusic`), in a storm the one in the shelter alone (`lone`), elsewhere the musicians of the
 * student's band (`meetingPlan`) in turn with two who share a tune the student carried (`sharedHere`, ft_1_95); `fair`: the day the whole band plays there.
 */
export function playedTogether(scene: Phaser.Scene, world: WorldState, { fair, fire, lone }: { readonly fair: boolean; readonly lone?: LoneEvening | undefined; readonly fire?: FireEvening | undefined }, ...[present, now, heard, rng]: Parameters<Together>): MeetingTune | null {
  const { pieces, profiles, castDefaults } = contextOf(scene);
  if (lone && present.includes(lone.who)) {
    const ids = BALLADS.map((b) => b.tune), next = heard.includes(lone.tune) ? nextMeetingTune(ids, heard, rng) : lone.tune, ballad = BALLADS.find((b) => b.tune === next);
    const touch = dialsNow(lone.who, castDefaults.latest().cast.characters?.[lone.who]?.nature, now);
    return ballad ? balladTune(ballad, { character: lone.who, instrument: 'nylon', touch }, STORM_RULES) : null;
  }
  const partsOf = (tune: string, seats: Seats, rests: Readonly<Record<string, readonly number[]>> = {}): MeetingPart[] => partsTaken(scene, tune, seats, now, BY_THE_FIRE).flatMap(({ character, part, ...taken }) => (character === undefined ? [] : [{ ...taken, job: jobOf(part), character, rests: rests[character], habits: habitsOf(character) }]));
  // every tune of the band is offered with all its parts, so nobody seated is left without one
  const music = (tune: string, seats: Seats, parts: readonly MeetingPart[], how?: Parameters<typeof meetingTune>[2]) => (parts.length === Object.keys(seats).length ? meetingTune(tune, parts, how) : null);
  if (fire) {
    const plan = fireMusic(fire, present, { musicians: BY_THE_FIRE, tunes: bandTuneKinds(scene) }, heard, rng);
    if (plan) return music(plan.tune, plan.seats, partsOf(plan.tune, plan.seats), FIRE_RULES);
  }
  const plan = meetingPlan(world, present, { musicians: MUSICIANS, tunes: pieces.bandTunes(), learned: (part) => profiles.learnProgressOf(part).learnedAt !== undefined }, heard, rng);
  const band = plan && music(plan.tune, plan.seats, partsOf(plan.tune, plan.seats, plan.rests), fair ? FAIR_RULES : undefined);
  // a fair is the band's own; elsewhere the two have their turn after each tune of the band's
  if (fair || (band && heard.at(-1)?.startsWith(FROM))) return band;
  return sharedByTwo(scene, world, present, now, heard) ?? band;
}

/** The tune that two of those `present` share, heard here longest ago, as the two play it; null where nobody shares one that is still in the student's book. */
function sharedByTwo(scene: Phaser.Scene, world: WorldState, present: readonly string[], now: Parameters<Together>[1], heard: readonly string[]): MeetingTune | null {
  const { pieces, profiles } = contextOf(scene), idOf = ({ piece, from }: SharedPair) => sentTune(from, piece);
  const player = (character: string) => {
    const voice = SCENE_VOICES.find((v) => v.character === character);
    return voice && { character, instrument: voice.instrument, touch: touchOf(scene, character, now), habits: habitsOf(character) };
  };
  for (const pair of sharedHere(world, present, heard, idOf)) {
    const chart = profiles.hiddenPieces.includes(pair.piece) ? undefined : pieces.find(pair.piece)?.chart, from = player(pair.from), to = player(pair.to);
    const tune = chart && from && to ? sharedTune(idOf(pair), chart, from, to) : null;
    if (tune) return tune;
  }
  return null;
}

const habitsOf = (character: string) => SCENE_VOICES.find((v) => v.character === character)?.habits?.map(({ is }) => is);
