import type Phaser from 'phaser';
import type { Curriculum } from '../../core/curriculum/curriculum';
import { withCastDefaults } from '../../core/island/cast';
import { eventOn } from '../../core/island/eventDay';
import { DEFAULT_PRESENCE_RULES } from '../../core/island/presenceRules';
import type { WorldState } from '../../core/island/worldState';
import type { SceneLook } from '../../core/sky/sceneLook';
import type { SkyPhase } from '../../core/sky/skyPhase';
import { dayString } from '../../io/teacher/teacherDesk';
import { CHARACTERS } from '../adventure/scenesData';
import { contextOf, type GameContext } from '../context';
import { currentLook } from '../ui/pixel/sky/skyLooks';
import { openHaunts } from './islandVisit';

/** What decides a player's event days, as last read, and the answer for the day last asked. */
interface Plans {
  readonly player: string;
  readonly world: WorldState;
  /** With the admin's cast defaults under it. */
  readonly curriculum: Curriculum;
  readonly openScenes: ReturnType<typeof openHaunts>;
  asked?: { readonly day: string; readonly event: boolean };
}
let plans: Plans | null = null;

/** A player's plans as a screen has just read them. */
export function notePlans(next: Plans): void {
  plans = next;
}

/** Reads the active player's plans as they come in, so that the first room they see has the right weather; any trouble leaves the day its own. */
export async function readPlans(scene: Phaser.Scene): Promise<void> {
  const { profiles, castDefaults } = contextOf(scene), player = profiles.profile.id;
  const [world, curriculum, defaults] = await Promise.all([profiles.worldOf(player).catch(() => null), profiles.curriculumOf(player).catch(() => null), castDefaults.read().catch(() => null)]);
  if (world && curriculum && defaults) notePlans({ player, world, curriculum: withCastDefaults(curriculum, defaults.cast), openScenes: openHaunts(scene) });
}

let eveningOn = false;
/** The scene opened for an evening with the band, on its day or a later one (true), or for anything else. */
export function noteEvening(on: boolean): void {
  eveningOn = on;
}

function eventToday(player: string, instant: number): boolean {
  if (eveningOn) return true;
  if (plans?.player !== player) return false;
  const day = dayString(new Date(instant));
  if (plans.asked?.day !== day) plans.asked = { day, event: eventOn({ ...plans, day, characters: CHARACTERS.values() }, DEFAULT_PRESENCE_RULES) };
  return plans.asked.event;
}

/**
 * The look of the island now, for every screen and for the sounds: the hour (or `hour`, an evening's own), the wind and the weather, fine
 * on a day with an event (ft_1_14.AC13); the dev switches go before all of it.
 */
export function lookNow({ flags: { sky }, profiles }: Pick<GameContext, 'flags' | 'profiles'>, hour?: SkyPhase): SceneLook {
  const instant = sky.now ?? Date.now();
  return currentLook(instant, hour ?? sky.phase, sky.wind, sky.weather, eventToday(profiles.profile.id, instant));
}
