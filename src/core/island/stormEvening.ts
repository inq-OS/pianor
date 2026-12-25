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
import { wandererPlace } from './haunts';

/**
 * `AX-3 provisional:` who plays, the scene whose shelter it is, the hours of the sky, how many evenings of each wind (calm, breeze, wind, storm) are such ones, how many at least in rain,
 * how many ballads in a row before a quiet tune, the seconds between them, and how loud beside a musician in the student's room.
 */
export const STORM_RULES = { who: 'traveller' as CharacterId, scene: 'docks' as SceneId, phases: ['dusk', 'night'] as readonly SkyPhase[], chance: [0, 0, 0.35, 1], wet: 0.7, row: 2, rest: 7, level: 0.95 } as const;

/** What the one in the shelter is called among those Kiur tells of. */
export const LONE_MUSIC: CharacterId = 'lone';

/**
 * The evening as it is on the island: `guest`, whether only the music brings them. One in a style (`styleEvening.ts`) is `told` of by another name and
 * may have a `partner`, who joins them where others may stand too; `partnerGuest`, whether only the music brings that one.
 */
export interface LoneEvening {
  readonly tune: string; readonly who: CharacterId; readonly scene: SceneId; readonly guest: boolean;
  readonly told?: CharacterId; readonly partner?: CharacterId; readonly partnerGuest?: boolean;
}

/** The scene somebody has to themselves this evening: nobody else is where one plays alone. */
export const keptAlone = (lone: Pick<LoneEvening, 'scene' | 'partner'> | null | undefined): SceneId | undefined => (lone && lone.partner === undefined ? lone.scene : undefined);

/** What an evening is settled by besides its day: the teacher's cast and the scenes open. */
export interface Shelter { readonly curriculum: Curriculum; readonly open: readonly { readonly id: SceneId }[] }

/** Whether `who` can play in `scene` at all: not kept away by the teacher, and with another scene open for everybody else. */
export const mayBeAlone = (who: CharacterId, scene: SceneId, { curriculum, open }: Shelter): boolean =>
  curriculum.cast?.characters?.[who]?.on !== false && open.some(({ id }) => id === scene) && open.length >= 2;

/** The ballad evening on `day`, or null: at dusk or night, in rain or enough wind, unless the teacher keeps the player away, and with another scene open for everybody else. */
export function stormEvening(day: DayString, { phase, wind, weather }: Pick<Moment, 'phase' | 'wind' | 'weather'>, ballads: readonly string[], island: Shelter): Omit<LoneEvening, 'guest'> | null {
  const { who, scene, phases, chance, wet } = STORM_RULES, random = Random.derive('storm', dayNumber(day)), lonely = random.chance(Math.max(chance[wind], weather === 'rain' ? wet : 0));
  if (!lonely || ballads.length === 0 || !phases.includes(phase)) return null;
  return mayBeAlone(who, scene, island) ? { tune: random.pick(ballads), who, scene } : null;
}

/** `cast` as a scene of the shelter has it: the one alone is in whichever of them is looked at (the docks, the hut there, inside it). */
export function atShelter<T extends { readonly lone?: LoneEvening; readonly wanderers: Readonly<Record<string, { readonly scene: string }>> }>(cast: T, at: { readonly own: string; readonly characters: string }): T {
  const { lone, wanderers } = cast, here = lone && wanderers[lone.who];
  return here && lone.scene === at.characters ? { ...cast, wanderers: { ...wanderers, [lone.who]: { ...here, scene: at.own } } } : cast;
}

/** Where they sit in `scene`, the shelter's own or one it is a part of: the ledge, or a log by the fire. */
export const shelterIn = ({ places }: Pick<SceneData, 'places'>): StandingPlace | undefined => places.find((p) => p.seat === 'ledge') ?? places.find((p) => p.seat === 'log');

/** Where the wanderer `id` is in `scene`, whose characters are those of `characters`: playing there on such an evening, on the scene's seat where it has one; else on the wanderers' place. */
export const wandererSpot = (scene: Pick<SceneData, 'places'>, characters: string, id: string, lone: Pick<LoneEvening, 'who' | 'scene'> | undefined): StandingPlace | undefined =>
  lone?.who === id && lone.scene === characters ? shelterIn(scene) ?? wandererPlace(scene) : wandererPlace(scene);
