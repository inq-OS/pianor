/**
 * Whose music is heard on a screen of Keri (ft_1_82 rule 26): of those who stand there, else of those who play nearest, as it
 * comes over the grass or through the room's window (`earshot.ts`). The scenes, the room and the map ask the same way, so the music of a place goes on from one to the next.
 */
import type Phaser from 'phaser';
import keriJson from '../../../content/world/keri.json';
import type { Curriculum } from '../../core/curriculum/curriculum';
import type { DayString } from '../../core/contracts';
import type { CastToday } from '../../core/island/castToday';
import { heardBest, heardHere, type Ear, type Heard } from '../../core/island/earshot';
import { fairGoers, FAIR_RULES } from '../../core/island/fairDay';
import { FIRE_RULES } from '../../core/island/fireEvening';
import { DEFAULT_PRESENCE_RULES } from '../../core/island/presenceRules';
import type { WorldState } from '../../core/island/worldState';
import { loadWorld } from '../../core/world/world';
import { CHARACTERS } from '../adventure/scenesData';
import { playedTogether } from '../band/playedTogether';
import { contextOf } from '../context';
import { SCENE_VOICES } from '../humming';
import { castSceneHere } from './islandVisit';

const KERI = loadWorld(keriJson);
const PLACES = (KERI.scenes ?? []).filter(({ within }) => within === undefined);
const VOICED: ReadonlySet<string> = new Set(SCENE_VOICES.map(({ character }) => character));
/** The room's window, in the warden's house. */
const WINDOW: Ear = { ...KERI.places['livingRoom'], through: 'window' };

/** Where the student was last: over the map they hear what was heard there. */
let stood: Ear = WINDOW;

/** Where the student listens and what is known there. */
export interface Listener {
  /** The room, the map, or the scene they are in. */
  readonly at: string;
  /** Who stands where; null until it is read. */
  readonly cast: () => CastToday | null;
  readonly day: () => DayString;
  readonly world: () => WorldState | null;
  readonly curriculum: () => Curriculum | null;
  /** Who stands in the scene itself; null while somebody talks. */
  readonly present?: () => readonly string[] | null;
}

/** Where the student listens at `at`. */
export function earAt(at: string): Ear {
  const place = PLACES.find(({ id }) => id === castSceneHere(at));
  if (at === 'map') return { ...stood, through: 'air' };
  return place ? { x: place.x, y: place.y } : WINDOW;
}

/** Who is heard and from where: those `present` where the student is or standing there, else those of the places around; null with nobody in earshot. */
export function heardFrom(at: string, ear: Ear, present: readonly string[], cast: Pick<CastToday, 'characters' | 'wanderers'> | null): { readonly heard: Heard; readonly ids: readonly string[] } | null {
  const own = castSceneHere(at);
  const standing = !cast ? [] : [...Object.entries(cast.characters), ...Object.entries(cast.wanderers).map(([id, { scene }]) => [id, castSceneHere(scene)] as const)].filter(([id]) => VOICED.has(id));
  // of this place are also those who stand in a part of it the picture does not show (the docks from inside their hut), or whose picture is still being drawn
  const here = [...new Set([...present, ...standing.flatMap(([id, scene]) => (scene === own ? [id] : []))])];
  if (here.some((id) => VOICED.has(id))) return { heard: heardHere(own), ids: here };
  const heard = heardBest(ear, PLACES.filter(({ id }) => standing.some(([, scene]) => scene === id)));
  return heard && { heard, ids: standing.flatMap(([id, scene]) => (scene === heard.at ? [id] : [])) };
}

/** Whether the student's whole band plays at `place` today (ft_1_82 rule 19). */
export function fairAt(place: string, world: WorldState | null, curriculum: Curriculum | null, day: DayString): boolean {
  return place === FAIR_RULES.scene && world !== null && curriculum !== null && fairGoers({ world, curriculum, day, characters: CHARACTERS.values() }, DEFAULT_PRESENCE_RULES).length > 0;
}

/** The music of whoever is heard on `scene`'s screen, until it closes. */
export function hearMusic(scene: Phaser.Scene, listener: Listener): void {
  const ear = earAt(listener.at);
  if (listener.at !== 'map') stood = ear;
  const now = () => {
    const present = listener.present ? listener.present() : [];
    // who is out is told together with the world they play in: before it is read nobody knows what they play
    return present && heardFrom(listener.at, ear, present, listener.world() && listener.cast());
  };
  const leaves = contextOf(scene).placeSounds?.peopled(
    // null is said only of a talk: with nobody heard nobody is present
    () => (listener.present?.() === null ? null : now()?.ids ?? []),
    // those of the student's band play together (rule 17), by the fire whoever plays (rule 22), and on their evenings the one in the shelter (rule 23) or whoever plays in a style (rule 24), and friends who have met (rule 27)
    (...asked) => {
      const world = listener.world(), place = now()?.heard.at, cast = listener.cast();
      if (!world || place === undefined) return null;
      const fair = fairAt(place, world, listener.curriculum(), listener.day());
      return playedTogether(scene, world, { fair, fire: place === FIRE_RULES.scene ? cast?.fire : undefined, lone: place === cast?.lone?.scene ? cast.lone : undefined, jam: cast?.jams?.find(({ scene: at }) => at === place) }, ...asked);
    },
    () => now()?.heard ?? null,
  );
  if (leaves) scene.events.once('shutdown', leaves);
}
