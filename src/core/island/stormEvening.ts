/**
 * A stormy or rainy evening (ft_1_82 rule 23): one alone sits in shelter and plays ballads. The ballad is drawn first, by the day, and
 * it brings the one whose it is; everybody else keeps away from there. Pure.
 */
import type { CharacterId, DayString, SceneId } from '../contracts';
import type { Curriculum } from '../curriculum/curriculum';
import { dayNumber } from '../curriculum/evaluate';
import { Random } from '../random';
import type { SceneData, StandingPlace } from '../scene/scene';
import type { SkyPhase } from '../sky/skyPhase';
import type { Moment } from './habits';

/**
 * `AX-3 provisional:` who plays, the scene whose shelter it is, the hours of the sky, how many evenings of each wind (calm, breeze, wind, storm) are such ones, how many at least in rain,
 * how many ballads in a row before a quiet tune, the seconds between them, and how loud beside a musician in the student's room.
 */
export const STORM_RULES = { who: 'traveller' as CharacterId, scene: 'docks' as SceneId, phases: ['dusk', 'night'] as readonly SkyPhase[], chance: [0, 0, 0.35, 1], wet: 0.7, row: 2, rest: 7, level: 0.95 } as const;

/** What the one in the shelter is called among those Kiur tells of. */
export const LONE_MUSIC: CharacterId = 'lone';

/** The evening as it is on the island: `guest`, whether only the music brings them. */
export interface LoneEvening { readonly tune: string; readonly who: CharacterId; readonly scene: SceneId; readonly guest: boolean }

/** The ballad evening on `day`, or null: at dusk or night, in rain or enough wind, unless the teacher keeps the player away, and with another scene open for everybody else. */
export function stormEvening(day: DayString, { phase, wind, weather }: Pick<Moment, 'phase' | 'wind' | 'weather'>, ballads: readonly string[], { curriculum, open }: { readonly curriculum: Curriculum; readonly open: readonly { readonly id: SceneId }[] }): Omit<LoneEvening, 'guest'> | null {
  const { who, scene, phases, chance, wet } = STORM_RULES, random = Random.derive('storm', dayNumber(day)), lonely = random.chance(Math.max(chance[wind], weather === 'rain' ? wet : 0));
  if (!lonely || ballads.length === 0 || !phases.includes(phase)) return null;
  if (curriculum.cast?.characters?.[who]?.on === false || !open.some(({ id }) => id === scene) || open.length < 2) return null;
  return { tune: random.pick(ballads), who, scene };
}

/** Where they sit in `scene`, the shelter's own or one it is a part of: the ledge. */
export const shelterIn = (scene: Pick<SceneData, 'places'>): StandingPlace | undefined => scene.places.find((p) => p.seat === 'ledge');

/** The place of the one who plays alone in a storm, in every view of the shelter: `scene`, whose characters are those of `characters`; nobody's elsewhere. */
export function placeAlone(scene: Pick<SceneData, 'places'>, characters: string, lone: Pick<LoneEvening, 'who' | 'scene'> | undefined): ReadonlyMap<CharacterId, StandingPlace> {
  const place = lone?.scene === characters ? shelterIn(scene) : undefined;
  return new Map(lone && place ? [[lone.who, place]] : []);
}
