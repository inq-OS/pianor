import type Phaser from 'phaser';
import type { Curriculum } from '../../core/curriculum/curriculum';
import { withCastDefaults } from '../../core/island/cast';
import { eventOn } from '../../core/island/eventDay';
import { DEFAULT_PRESENCE_RULES } from '../../core/island/presenceRules';
import type { WorldState } from '../../core/island/worldState';
import type { SceneLook } from '../../core/sky/sceneLook';
import { dayString } from '../../io/teacher/teacherDesk';
import { CHARACTERS } from '../adventure/scenesData';
import { contextOf } from '../context';
import { currentLook } from '../ui/pixel/sky/skyLooks';
import { openHaunts, type VisitData } from './islandVisit';

/** The answer last given and what it was given for: the look is asked for many times a minute. */
let last: { readonly world: WorldState; readonly curriculum: Curriculum; readonly day: string; readonly event: boolean } | null = null;

/** Whether an event is planned for the active player on the day of `instant`, by their documents as last read or saved; not before they are read. */
function eventToday(scene: Phaser.Scene, instant: number): boolean {
  const { profiles, castDefaults } = contextOf(scene), { worldSeen: world, curriculumSeen: curriculum } = profiles, day = dayString(new Date(instant));
  if (!world || !curriculum) return false;
  if (last?.world !== world || last.curriculum !== curriculum || last.day !== day) {
    const input = { world, curriculum: withCastDefaults(curriculum, castDefaults.latest().cast), day, openScenes: openHaunts(scene), characters: CHARACTERS.values() };
    last = { world, curriculum, day, event: eventOn(input, DEFAULT_PRESENCE_RULES) };
  }
  return last.event;
}

/**
 * The look of the island now, as `scene` shows it and its sounds are heard: the hour, the wind and the weather, fine on a day with an event
 * (ft_1_14.AC13). A scene opened for an evening with the band has that evening's hour and is fine on any day. The dev switches go before all of it,
 * but for the evening's hour.
 */
export function lookNow(scene: Phaser.Scene): SceneLook {
  const { sky } = contextOf(scene).flags, instant = sky.now ?? Date.now(), evening = (scene.sys.settings.data as VisitData | undefined)?.band?.evening;
  return currentLook(instant, evening?.hour ?? sky.phase, sky.wind, sky.weather, evening !== undefined || eventToday(scene, instant));
}
