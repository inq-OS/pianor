/**
 * An evening of music by the fire (ft_1_82 rule 22): some evenings are jolly. The tune is drawn first, by the day, and it brings
 * the people: whoever it belongs to and two more who play. Whether the student has won them makes no difference, for they play
 * to please themselves. Pure.
 */
import type { Job, TuneKind } from '../band/tune';
import type { CharacterId, DayString, SceneId } from '../contracts';
import { dayNumber } from '../curriculum/evaluate';
import { Random } from '../random';
import type { SceneData, StandingPlace } from '../scene/scene';
import type { SkyPhase } from '../sky/skyPhase';
import type { Moment } from './habits';

/**
 * `AX-3 provisional:` the scene, the hours of the sky, the most wind it bears (and never rain), how many of such evenings are jolly, how many come,
 * the kinds of tune, how many of them in a row before a quiet one, how loud beside their parts in the student's room, how much
 * quicker than the band plays them, who has a log before the others (seated, the fisherman roasts his herring), and where the one stands who finds none.
 */
export const FIRE_RULES = { scene: 'knoll' as SceneId, phases: ['dusk', 'night'] as readonly SkyPhase[], wind: 1, chance: 0.5, players: 3, kinds: ['sea', 'dance'] as readonly TuneKind[], row: 3, level: 0.9, quick: 1.2, first: 'fisherman' as CharacterId, stands: 'right-of-the-fire' } as const;

/** What those at the fire are called among those Kiur tells of. */
export const FIRE_MUSIC: CharacterId = 'fire';

/** Who on the island plays, and what there is to play. */
export interface FireBook {
  readonly musicians: ReadonlyMap<CharacterId, { readonly jobs: readonly Job[]; readonly tune: string }>;
  readonly tunes: readonly { readonly id: string; readonly kind: TuneKind }[];
}

export interface FireEvening {
  /** The tune of the evening: the first they play. */
  readonly tune: string;
  /** Who comes for it. */
  readonly who: readonly CharacterId[];
}

/** The evening as it is on the island: `guests`, those of `who` whom only the music brings, and who would be nowhere today without it. */
export interface FireHere extends FireEvening { readonly guests: readonly CharacterId[] }

/** The tunes that go with such an evening. */
export const jollyTunes = ({ tunes }: Pick<FireBook, 'tunes'>): string[] => tunes.filter(({ kind }) => FIRE_RULES.kinds.includes(kind)).map(({ id }) => id);

const drawOf = (day: DayString) => { const random = Random.derive('fire', dayNumber(day)); return { random, jolly: random.chance(FIRE_RULES.chance) }; };
/** Whether `day` is one drawn for the fire, come its evening or not. */
export const jollyDay = (day: DayString): boolean => drawOf(day).jolly;

/**
 * The evening by the fire on `day`, or null: only on the days drawn for it, at dusk or night, dry and in little wind, and with enough of
 * `free`, who could be met today. The owner of the tune comes if it can, then whoever has the chords, so that all have something to play.
 */
export function fireEvening(day: DayString, { phase, wind, weather }: Pick<Moment, 'phase' | 'wind' | 'weather'>, book: FireBook, free: readonly CharacterId[]): FireEvening | null {
  const { random, jolly } = drawOf(day), tunes = jollyTunes(book);
  if (!jolly || tunes.length === 0 || wind > FIRE_RULES.wind || weather === 'rain' || !FIRE_RULES.phases.includes(phase)) return null;
  const tune = random.pick(tunes);
  const rank = (id: CharacterId) => { const m = book.musicians.get(id)!; return m.tune === tune ? 0 : m.jobs.includes('chords') ? 1 : 2; };
  const who = random.shuffle([...book.musicians.keys()]).filter((id) => free.includes(id)).sort((a, b) => rank(a) - rank(b)).slice(0, FIRE_RULES.players);
  return who.length < FIRE_RULES.players ? null : { tune, who };
}

/** Where each of them has its place that evening, round the fire: the logs first, then beside them; in another scene nobody has one. */
export function placesByFire({ who }: Pick<FireEvening, 'who'>, scene: Pick<SceneData, 'id' | 'places'>): ReadonlyMap<CharacterId, StandingPlace> {
  if (scene.id !== FIRE_RULES.scene) return new Map();
  const round = [...scene.places.filter((p) => p.seat === 'log'), ...scene.places.filter((p) => p.id === FIRE_RULES.stands)];
  const order = [...who].sort((a, b) => Number(b === FIRE_RULES.first) - Number(a === FIRE_RULES.first));
  return new Map(order.flatMap((id, i) => (round[i] ? [[id, round[i]] as const] : [])));
}
