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
/** The styles that go with rain, wind and the night, and the others. */
const SOFT: readonly JamStyleId[] = ['bossa', 'blues'], LIVELY: readonly JamStyleId[] = ['swing', 'rumba'];
/** A harp keeps the slower rhythms only. */
const keeps = (rhythm: CharacterId, style: JamStyleId): boolean => rhythm !== 'puuvaim' || SOFT.includes(style);
/** How often the best at it keeps the rhythm, where another can. */
const BEST = 0.65;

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
  /** The scenes free for it. */
  readonly scenes: readonly SceneId[];
  /** Those out who stand by themselves, each with the scenes it may stand in: friends leave them a place each where they can. */
  readonly others: readonly (readonly SceneId[])[];
  readonly mayPlay: (id: CharacterId, scene: SceneId) => boolean;
}

/** How many places at once a player of `level` may find. */
export const jamPlaces = (level: number): number => 1 + [JAM_RULES.two, JAM_RULES.three, JAM_RULES.four].filter((from) => level >= from).length;

/** The style most of them play; where it is a draw, or nearly, the one that drew them, or one or the other. */
function styleOf(who: readonly CharacterId[], soft: boolean, random: Random, drawn: JamStyleId): JamStyleId {
  const share = (id: JamStyleId) => who.filter((one) => PLAYS[id].includes(one)).length / who.length + (SOFT.includes(id) === soft ? 0.2 : 0) + (id === drawn ? 0.3 : 0) + random.next() * 0.1;
  return (Object.keys(PLAYS) as JamStyleId[]).filter((id) => keeps(who[0]!, id)).map((id) => ({ id, share: share(id) })).reduce((best, one) => (one.share > best.share ? one : best)).id;
}

/** How many of `others` can stand each in a scene of its own out of `scenes`. */
function placed([one, ...rest]: readonly (readonly SceneId[])[], scenes: readonly SceneId[]): number {
  if (!one) return 0;
  return Math.max(placed(rest, scenes), ...scenes.filter((id) => one.includes(id)).map((id) => 1 + placed(rest, scenes.filter((s) => s !== id))));
}

/** Who meets where on this walk out, the fullest place first; none without two friends who can play together. */
export function jamsOn({ day, moment, level, friends, from, rhythm, scenes, others, mayPlay }: JamInput): Jam[] {
  const random = Random.derive('jams', `${dayNumber(day)}/${moment.move}`), free = new Set(random.shuffle([...friends.keys()].sort()));
  const soft = moment.phase === 'night' || moment.weather === 'rain' || moment.wind >= 2;
  const most = jamPlaces(level), left = new Set(scenes), groups: { readonly scene: SceneId; readonly drawn: JamStyleId; readonly who: CharacterId[] }[] = [];
  // each place draws those of one style before the others, so that they have something in common
  const drawn = ([...SOFT, ...LIVELY]).map((id) => ({ id, at: random.next() - (SOFT.includes(id) === soft ? 0.35 : 0) })).sort((a, b) => a.at - b.at).map(({ id }) => id);
  const next = (scene: SceneId, style: JamStyleId, but: (id: CharacterId) => boolean = () => false) => { const can = [...free].filter((id) => mayPlay(id, scene) && !but(id)); return can.find((id) => PLAYS[style].includes(id)) ?? can[0]; };
  const join = (who: CharacterId[], id: CharacterId) => { free.delete(id); who.push(id); };
  const order = random.shuffle([...scenes]), spared = (scene: SceneId) => placed(others, [...left].filter((id) => id !== scene)) < placed(others, [...left]);
  // where every place is wanted by somebody, friends still have one
  for (const [scene, last] of [...order.map((id) => [id, false] as const), ...order.map((id) => [id, true] as const)]) {
    if (groups.length >= most || (last && groups.length > 0)) break;
    if (!last && spared(scene)) continue;
    const can = rhythm.filter((id) => free.has(id) && mayPlay(id, scene)), first = can.length > 1 && !random.chance(BEST) ? can[random.int(1, can.length - 1)] : can[0];
    const style = [...drawn.slice(groups.length), ...drawn].find((id) => first === undefined || keeps(first, id))!;
    // one more who can keep the rhythm is left for the next place, unless nobody else is there
    const second = first === undefined ? undefined : next(scene, style, (id) => id === first || rhythm.includes(id)) ?? next(scene, style, (id) => id === first);
    if (first === undefined || second === undefined) continue;
    const who: CharacterId[] = [];
    for (const id of [first, second]) join(who, id);
    groups.push({ scene, drawn: style, who });
    left.delete(scene);
  }
  const mean = (who: readonly CharacterId[]) => who.reduce((sum, id) => sum + friends.get(id)!, 0) / who.length - from;
  for (const { scene, drawn: style, who } of groups) {
    const room = () => Math.min(ROOM[scene] ?? JAM_RULES.most, JAM_RULES.most, 2 + Math.floor(mean(who) / JAM_RULES.more));
    for (let id = next(scene, style); id !== undefined && who.length < room(); id = next(scene, style)) join(who, id);
  }
  return groups.map(({ scene, drawn, who }) => ({ scene, who, style: styleOf(who, soft, random, drawn), soft, rich: Math.min(1, Math.max(0, mean(who) / JAM_RULES.full)) })).sort((a, b) => b.who.length - a.who.length);
}

/** Where each of them has its place: round the fire on the knoll, elsewhere its own, or the next one near and free. */
export function placesOfJam({ who }: Pick<Jam, 'who'>, scene: Pick<SceneData, 'id' | 'places'>, ownPlace: (id: CharacterId) => string | undefined): ReadonlyMap<CharacterId, StandingPlace> {
  const places = new Map<CharacterId, StandingPlace>(scene.id === FIRE_RULES.scene ? placesByFire({ who }, scene) : []), free = () => scene.places.filter((p) => !p.beyond && !p.seat && (p.scale ?? 1) === 1 && ![...places.values()].includes(p));
  for (const id of who) { const own = free().find((p) => p.id === ownPlace(id)); if (!places.has(id) && own) places.set(id, own); }
  for (const id of who) { const next = free()[0]; if (!places.has(id) && next) places.set(id, next); }
  return places;
}
