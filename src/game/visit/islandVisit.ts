import type { SkyPhase } from '../../core/sky/skyPhase';
import { mayStandIn, type Haunt, type Roamer } from '../../core/island/haunts';
import type { PlaceKind } from '../../core/world/placeKind';
import type Phaser from 'phaser';
import keriJson from '../../../content/world/keri.json';
import { castSceneOf, meetingPlaces, openScenes, reachableExits } from '../../core/world/openScenes';
import { seesAllOfKeri } from '../fullAccess';
import { t } from '../../core/text/strings';
import { VISIT, nextVisit } from '../../core/visit/islandVisit';
import { loadWorld, type World } from '../../core/world/world';
import { contextOf } from '../context';
import { startScene } from '../scenes';

/** The island as shipped (content/world/keri.json, d108), validated once. */
const KERI: World = loadWorld(keriJson);

/**
 * Every scene of the world model that has a screen, and its name: the map's buttons (ft_1_19.AC2) and the screensaver's
 * round (ft_1_17.AC4). A scene without one is painted on the map but is no button and is not visited.
 */
/** The scenes of Keri that have a screen, by their scene key. */
export type KeriScreen = 'knoll' | 'docks' | 'docks-hut' | 'docks-hut-inside' | 'lighthouse-foot' | 'lighthouse-back' | 'crossroads' | 'plaza' | 'pier' | 'pier-platform' | 'pier-down' | 'under-water';

export const SCENE_SCREENS: Readonly<Record<string, { scene: KeriScreen; label: () => string }>> = {
  knoll: { scene: 'knoll', label: () => t('map.scene.knoll') },
  docks: { scene: 'docks', label: () => t('map.scene.docks') },
  'docks-hut': { scene: 'docks-hut', label: () => t('map.scene.docks-hut') },
  'docks-hut-inside': { scene: 'docks-hut-inside', label: () => t('map.scene.docks-hut-inside') },
  'lighthouse-foot': { scene: 'lighthouse-foot', label: () => t('map.scene.lighthouse-foot') },
  'lighthouse-back': { scene: 'lighthouse-back', label: () => t('map.scene.lighthouse-back') },
  crossroads: { scene: 'crossroads', label: () => t('map.scene.crossroads') },
  plaza: { scene: 'plaza', label: () => t('map.scene.plaza') },
  pier: { scene: 'pier', label: () => t('map.scene.pier') },
  'pier-platform': { scene: 'pier-platform', label: () => t('map.scene.pier-platform') },
  'pier-down': { scene: 'pier-down', label: () => t('map.scene.pier-down') },
  'under-water': { scene: 'under-water', label: () => t('map.scene.under-water') },
};

/** What a scene of Keri is started with: `visiting` when the screensaver shows it (ft_1_17.AC4). */
export interface VisitData {
  visiting?: boolean;
  /** The character the student has just made well (ft_1_73): it speaks as the student comes back to it. */
  helped?: string;
  /** The puzzle of the adventure the student has just solved (ft_1_84): what it says now is said as they come back. */
  solved?: string;
  /** Back from what a musician asked (ft_1_83): it speaks as the student comes back; `played` when it was its part, played to it to the end. */
  band?: { character: string; played?: true; /** The evening it asked the band to begins (ft_1_83, "Events"). */ evening?: { readonly hour: SkyPhase; /** Who of the band comes along. */ readonly with: readonly string[] } };
  /** The character whose tune the student has just learned (ft_1_22.AC24): it speaks as they come back. */
  taught?: string;
  /** Back from a wanderer's ask (ft_1_37.AC7): its scene hears the first whole play of `piece` after `since`. */
  wanderer?: { id: string; piece: string; since: string };
  /** Back from a tune of the phrase book (ft_1_22.AC18): the book opens again at these pages. */
  book?: number;
}

/** The scene of Keri whose characters stand in scene `id` (`castSceneOf`). */
export function castSceneHere(id: string): string {
  return castSceneOf(KERI.scenes ?? [], id);
}

/** The ways out of a scene that show to this player (ft_1_24.AC9): none to a closed scene but for a power user (d113). */
export function shownExits<E extends { to: string }>(from: Phaser.Scene, exits: readonly E[]): E[] {
  return reachableExits(exits, KERI.scenes ?? [], seesAllOfKeri(from));
}

/** What kind of place scene `id` is (water, nature, village). */
export function sceneKinds(id: string): readonly PlaceKind[] {
  return (KERI.scenes ?? []).find((s) => s.id === id)?.kinds ?? [];
}

/** The scenes of Keri `who` may be met in, open or not, in the world model's order (d376). */
export function scenesFor(who: Roamer): string[] {
  return meetingPlaces(KERI.scenes ?? []).map((s) => s.id).filter((id) => mayStandIn(who, id));
}

/** The open scenes that have a screen, as places a character is drawn to (d376); a part of a place (the docks' hut) is met through it. */
export function openHaunts(from: Phaser.Scene): Haunt[] {
  const open = new Set(visitable(from));
  return meetingPlaces(KERI.scenes ?? []).filter((s) => open.has(s.id));
}

/** The open scenes (every one built and not closed, d113) that have a screen, in the world model's order. */
export function visitable(from: Phaser.Scene): string[] {
  const open = openScenes(KERI.scenes ?? [], seesAllOfKeri(from));
  return open.filter((id) => SCENE_SCREENS[id] !== undefined);
}

/**
 * The screensaver goes on to the open scene after `current` (null: its first), as a visitor (ft_1_17.AC4). False, and
 * nothing happens, when no scene is open.
 */
export function visitNext(from: Phaser.Scene, current: string | null): boolean {
  const id = nextVisit(visitable(from), current);
  if (id === null) return false;
  startScene(from, SCENE_SCREENS[id]!.scene, { visiting: true });
  return true;
}

/**
 * While the screensaver shows scene `id` (ft_1_17.AC3, AC4): any key, any note on the piano, a tap or a move of the
 * pointer goes back to the room, and after `VISIT.stayMs` the next open scene is shown. Call it before the scene's own
 * keyboard handling is set up, so a key only ends the visit and does nothing else.
 */
export function watchVisit(scene: Phaser.Scene, id: string): void {
  let done = false;
  const home = (event?: Event): void => {
    event?.stopImmediatePropagation();
    event?.preventDefault();
    if (done) return;
    done = true;
    startScene(scene, 'profile');
  };
  window.addEventListener('keydown', home, true);
  scene.events.once('shutdown', () => window.removeEventListener('keydown', home, true));
  scene.events.once('shutdown', contextOf(scene).keyboard.onNote(() => home()));
  scene.input.once('pointerdown', () => home());
  scene.input.once('pointermove', () => home());
  scene.time.delayedCall(VISIT.stayMs, () => {
    if (done) return;
    done = true;
    if (!visitNext(scene, id)) startScene(scene, 'profile');
  });
}
