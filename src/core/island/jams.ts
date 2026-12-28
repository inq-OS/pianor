/**
 * Where friends meet to play (ft_1_82 rule 27): characters of a high level with the student gather at one place or at more of them
 * at once, at any hour and in any weather. What they play comes from who has gathered, for nobody is bound to a place; the hour and
 * the weather only turn it soft. Pure, and the same for the same walk out.
 */
import type { JamStyleId } from '../band/jam';
import type { CharacterId, DayString, SceneId } from '../contracts';
import { dayNumber } from '../curriculum/evaluate';
import { Random } from '../random';
import type { SceneData, StandingPlace } from '../scene/scene';
import { FIRE_RULES, placesByFire } from './fireEvening';
import type { Moment } from './habits';

/**
 * `AX-3 provisional:` the player's level from which there are two, three and four places at once; how many levels more bring one more
 * to a place, over two and up to `most`; the levels over the first of a friend's at which a jam is all it can be.
 */
export const JAM_RULES = { two: 8, three: 12, four: 16, more: 2, most: 5, full: 8 };

/** What friends who meet to play are called among those Kiur tells of. */
export const JAM_MUSIC: CharacterId = 'jam';

/** How many can stand together in a scene with fewer places than `most`. */
const ROOM: Readonly<Record<SceneId, number>> = { docks: 3 };

/** `AX-3 provisional:` who has a style in their fingers. */
const PLAYS: Readonly<Record<JamStyleId, readonly CharacterId[]>> = {
  swing: ['traveller', 'fiddler', 'accordionist', 'scholar'],
  blues: ['fisherman', 'technician', 'border-guard', 'traveller'],
  rumba: ['traveller', 'fiddler', 'birdwatcher'],
  bossa: ['scholar', 'birdwatcher', 'technician', 'puuvaim'],
};
/** The styles that go with rain, wind and the night. */
const SOFT: readonly JamStyleId[] = ['bossa', 'blues'];

export interface Jam {
  readonly scene: SceneId;
  readonly style: JamStyleId;
  /** Who plays: first the one who keeps the rhythm, then the others in the order of their solos. */
  readonly who: readonly CharacterId[];
  /** How much of a jam it is, 0 to 1, by the levels of those who play. */
  readonly rich: number;
  readonly soft: boolean;
}

/** The jam as it is on the island: `guests`, those of `who` whom only the music brings. */
export interface JamHere extends Jam { readonly guests: readonly CharacterId[] }

export interface JamInput {
  readonly day: DayString;
  readonly moment: Moment;
  /** The player's own level. */
  readonly level: number;
  /** The characters whose level lets them stand together, with that level, and the level from which it does. */
  readonly friends: ReadonlyMap<CharacterId, number>;
  readonly from: number;
  /** Who can keep the rhythm, the best at it first. */
  readonly rhythm: readonly CharacterId[];
  /** The scenes free for it, and whether one of them is left to somebody who stands by themselves. */
  readonly scenes: readonly SceneId[];
  readonly leaveOne: boolean;
  readonly mayPlay: (id: CharacterId, scene: SceneId) => boolean;
}

/** How many places at once a player of `level` may find. */
export const jamPlaces = (level: number): number => 1 + [JAM_RULES.two, JAM_RULES.three, JAM_RULES.four].filter((from) => level >= from).length;

/** The style most of them play; where it is a draw, or nearly, one or the other. */
function styleOf(who: readonly CharacterId[], soft: boolean, random: Random): JamStyleId {
  const share = (id: JamStyleId) => who.filter((one) => PLAYS[id].includes(one)).length / who.length + (SOFT.includes(id) === soft ? 0.3 : 0) + random.next() * 0.35;
  return (Object.keys(PLAYS) as JamStyleId[]).map((id) => ({ id, share: share(id) })).reduce((best, one) => (one.share > best.share ? one : best)).id;
}

/** Who meets where on this walk out, the fullest place first; none without two friends who can play together. */
export function jamsOn({ day, moment, level, friends, from, rhythm, scenes, leaveOne, mayPlay }: JamInput): Jam[] {
  const random = Random.derive('jams', `${dayNumber(day)}/${moment.move}`), free = new Set(random.shuffle([...friends.keys()].sort()));
  const soft = moment.phase === 'night' || moment.weather === 'rain' || moment.wind >= 2;
  const take = (id: CharacterId | undefined): CharacterId[] => (id !== undefined && free.delete(id) ? [id] : []);
  const most = Math.min(jamPlaces(level), Math.max(1, scenes.length - Number(leaveOne))), groups: { readonly scene: SceneId; readonly who: CharacterId[] }[] = [];
  for (const scene of random.shuffle([...scenes])) {
    if (groups.length >= most) break;
    const first = rhythm.find((id) => free.has(id) && mayPlay(id, scene)), second = [...free].find((id) => id !== first && mayPlay(id, scene) && (!rhythm.includes(id) || free.size === 2));
    if (first !== undefined && second !== undefined) groups.push({ scene, who: [...take(first), ...take(second)] });
  }
  const mean = (who: readonly CharacterId[]) => who.reduce((sum, id) => sum + friends.get(id)!, 0) / who.length - from;
  for (const { scene, who } of groups) {
    const room = () => Math.min(ROOM[scene] ?? JAM_RULES.most, JAM_RULES.most, 2 + Math.floor(mean(who) / JAM_RULES.more));
    for (let next = [...free].find((id) => mayPlay(id, scene)); next !== undefined && who.length < room(); next = [...free].find((id) => mayPlay(id, scene))) who.push(...take(next));
  }
  return groups.map(({ scene, who }) => ({ scene, who, style: styleOf(who, soft, random), soft, rich: Math.min(1, Math.max(0, mean(who) / JAM_RULES.full)) })).sort((a, b) => b.who.length - a.who.length);
}

/** Where each of them has its place: round the fire on the knoll, elsewhere its own, or the next one near and free. */
export function placesOfJam({ who }: Pick<Jam, 'who'>, scene: Pick<SceneData, 'id' | 'places'>, ownPlace: (id: CharacterId) => string | undefined): ReadonlyMap<CharacterId, StandingPlace> {
  const places = new Map<CharacterId, StandingPlace>(scene.id === FIRE_RULES.scene ? placesByFire({ who }, scene) : []), free = () => scene.places.filter((p) => !p.beyond && !p.seat && (p.scale ?? 1) === 1 && ![...places.values()].includes(p));
  for (const id of who) { const own = free().find((p) => p.id === ownPlace(id)); if (!places.has(id) && own) places.set(id, own); }
  for (const id of who) { const next = free()[0]; if (!places.has(id) && next) places.set(id, next); }
  return places;
}
