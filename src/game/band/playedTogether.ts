import type Phaser from 'phaser';
import { fireMusic } from '../../core/band/fireMusic';
import { JAM_STYLES, jamTune } from '../../core/band/jam';
import { balladTune } from '../../core/band/ballad';
import { bandOrShared, sharedHere, sharedTune, type SharedPair } from '../../core/band/sharedTune';
import { meetingPlan, meetingTune, nextMeetingTune, type MeetingPart, type MeetingTune } from '../../core/band/meeting';
import { styleTune } from '../../core/band/styleTune';
import type { Seats } from '../../core/band/seats';
import { jobOf } from '../../core/band/tune';
import { FAIR_RULES } from '../../core/island/fairDay';
import { FIRE_RULES, type FireEvening } from '../../core/island/fireEvening';
import type { Jam } from '../../core/island/jams';
import { levelWith, type PlayedWith } from '../../core/island/company';
import { playingAt } from '../../core/voices';
import { STORM_RULES, type LoneEvening } from '../../core/island/stormEvening';
import { STYLE_RULES } from '../../core/island/styleEvening';
import type { WorldState } from '../../core/island/worldState';
import type { Together } from '../../io/audio';
import { bandTuneKinds } from '../adventure/bandWishes';
import { MUSICIANS } from '../adventure/scenesData';
import { contextOf } from '../context';
import { styleCells } from '../generatorContent';
import { dialsNow, FROM, SCENE_VOICES, sentTune } from '../humming';
import { BALLADS } from './ballads';
import { STYLE_TUNES } from './styleTunes';
import { partsTaken, touchOf } from './musiciansUnder';

/**
 * What those `present` in a scene play together, as music; null with fewer than two. By the `fire` on a jolly evening whoever plays
 * (`fireMusic`), on their evenings the one alone in the shelter or whoever plays in a style (`lone`), elsewhere the musicians of the student's band (`meetingPlan`)
 * in turn with two who share a tune the student carried (`sharedHere`, ft_1_95); `fair`: the day the whole band plays there.
 */
export function playedTogether(scene: Phaser.Scene, world: WorldState, { fair, fire, lone, jam }: { readonly fair: boolean; readonly lone?: LoneEvening | undefined; readonly fire?: FireEvening | undefined; readonly jam?: Jam | undefined }, ...[present, now, heard, rng]: Parameters<Together>): MeetingTune | null {
  const { pieces, profiles } = contextOf(scene);
  if (jam && !fair) return jamOf(jam, present, rng);
  const evening = lone && eveningTune(scene, lone, present, now, heard, rng);
  if (evening) return evening;
  const partsOf = (tune: string, seats: Seats, rests: Readonly<Record<string, readonly number[]>> = {}): MeetingPart[] => partsTaken(scene, tune, seats, now).flatMap(({ character, part, ...taken }) => (character === undefined ? [] : [{ ...taken, job: jobOf(part), character, rests: rests[character], habits: habitsOf(character) }]));
  // every tune of the band is offered with all its parts, so nobody seated is left without one
  const music = (tune: string, seats: Seats, parts: readonly MeetingPart[], how?: Parameters<typeof meetingTune>[2]) => (parts.length === Object.keys(seats).length ? meetingTune(tune, parts, how) : null);
  // the two of an evening in a style go on with dances, as by the fire
  const merry = fire ?? (lone?.partner !== undefined && present.includes(lone.partner) ? { tune: lone.tune, who: [lone.partner, lone.who] } : undefined);
  if (merry) {
    const plan = fireMusic(merry, present, { musicians: MUSICIANS, tunes: bandTuneKinds(scene) }, heard, rng);
    if (plan) return music(plan.tune, plan.seats, partsOf(plan.tune, plan.seats), FIRE_RULES);
  }
  const plan = meetingPlan(world, present, { musicians: MUSICIANS, tunes: pieces.bandTunes(), learned: (part) => profiles.learnProgressOf(part).learnedAt !== undefined }, heard, rng);
  const band = plan && music(plan.tune, plan.seats, partsOf(plan.tune, plan.seats, plan.rests), fair ? FAIR_RULES : undefined);
  return bandOrShared(band, () => sharedByTwo(scene, world, present, now, heard), { fair, heard, isShared: (id) => id.startsWith(FROM) });
}

/** What `lone` plays on the evening that calls them: the tune in a style that opens it, alone or with a partner, or a ballad alone; null where neither has its turn. */
function eveningTune(scene: Phaser.Scene, lone: LoneEvening, ...[present, now, heard, rng]: Parameters<Together>): MeetingTune | null {
  const { profiles, castDefaults } = contextOf(scene);
  // whole tunes alone are for those who know the student a little; before that the one in the shelter plays its short ones (rule 25)
  const whole = playsWhole(profiles.playedWith, lone.who);
  const style = whole && !heard.slice(-STYLE_RULES.again).includes(lone.tune) ? STYLE_TUNES.find(({ id }) => id === lone.tune) : undefined;
  if (style) {
    // a tune in a style opens its evening; with the partner gone home there is nobody to play it with
    const partner = lone.partner === undefined ? undefined : MUSICIANS.get(lone.partner), traveler = { character: lone.who, instrument: 'nylon' as const };
    const seats = lone.partner !== undefined && partner ? { lead: { character: lone.partner, instrument: partner.instrument }, ground: traveler } : { lead: traveler };
    if (present.includes(lone.who) && (lone.partner === undefined || present.includes(lone.partner))) return styleTune(style, seats, STYLE_RULES);
  }
  if (whole && lone.partner === undefined && present.includes(lone.who)) {
    const ids = BALLADS.map((b) => b.tune), next = heard.includes(lone.tune) ? nextMeetingTune(ids, heard, rng) : lone.tune, ballad = BALLADS.find((b) => b.tune === next);
    const touch = dialsNow(lone.who, castDefaults.latest().cast.characters?.[lone.who]?.nature, now);
    return ballad ? balladTune(ballad, { character: lone.who, instrument: 'nylon', touch }, STORM_RULES) : null;
  }
  return null;
}

/** Whether `id` plays a whole tune alone for the student by now. */
const playsWhole = (played: PlayedWith, id: string): boolean => playingAt(levelWith(played, id)).along;

/** `AX-3 provisional:` how loud a jam is beside a musician in the student's room, how many tunes before a quiet one, and the seconds between two. */
const JAM_SOUND = { level: 0.9, row: 2, rest: 7 } as const;

/** The jam as those of it who are `present` play it, another each time; null without the one who keeps the rhythm, or with nobody else. */
function jamOf(jam: Jam, present: readonly string[], rng: () => number): MeetingTune | null {
  const [rhythm, ...leads] = jam.who.flatMap((character) => { const m = MUSICIANS.get(character); return m && present.includes(character) ? [{ character, instrument: m.instrument }] : []; });
  const style = JAM_STYLES.find(({ id }) => id === jam.style);
  if (!style || !rhythm || rhythm.character !== jam.who[0] || leads.length === 0) return null;
  return { ...jamTune({ id: `jam-${jam.scene}-${Math.floor(rng() * 1e6)}`, style, rhythm, leads, rich: jam.rich, soft: jam.soft, cells: styleCells(), level: JAM_SOUND.level }), row: JAM_SOUND.row, rest: JAM_SOUND.rest };
}

/** The tune that two of those `present` share, heard here longest ago, as the two play it; null where nobody shares one that is still in the student's book. */
function sharedByTwo(scene: Phaser.Scene, world: WorldState, present: readonly string[], now: Parameters<Together>[1], heard: readonly string[]): MeetingTune | null {
  const { pieces, profiles } = contextOf(scene), idOf = ({ piece, from }: SharedPair) => sentTune(from, piece);
  const player = (character: string) => {
    const voice = SCENE_VOICES.find((v) => v.character === character);
    return voice && { character, instrument: voice.instrument, touch: touchOf(scene, character, now), habits: habitsOf(character) };
  };
  for (const pair of sharedHere(world, present, { heard, hidden: profiles.hiddenPieces }, idOf)) {
    const chart = pieces.find(pair.piece)?.chart, from = player(pair.from), to = player(pair.to);
    const tune = chart && from && to ? sharedTune(idOf(pair), chart, from, to) : null;
    if (tune) return tune;
  }
  return null;
}

const habitsOf = (character: string) => SCENE_VOICES.find((v) => v.character === character)?.habits?.map(({ is }) => is);
