import { existsSync, readFileSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';
import { crossroadsPlan } from '../src/core/layout/crossroads.ts';
import { docksPlan } from '../src/core/layout/docks.ts';
import { lanternPlan } from '../src/core/layout/lantern.ts';
import { UNDER_WATER_FINE } from '../src/core/layout/underWater.ts';
import { knollPlan } from '../src/core/layout/knoll.ts';
import { legTurns, PIER_FINE, PIER_LEGS } from '../src/core/layout/pier.ts';
import { plazaPlan } from '../src/core/layout/plaza.ts';
import { roomPlan } from '../src/core/layout/room.ts';
import type { ScenePlace } from '../src/core/world/openScenes.ts';
import { SKY_PHASES, type SkyPhase } from '../src/core/sky/skyPhase.ts';
import { loadWorld, type World } from '../src/core/world/world.ts';
import { privatePortrait } from '../src/game/room/privatePortrait.ts';
import { packCrossroads } from '../src/game/ui/pixel/keri/crossroadsPack.ts';
import { paintCrossroads } from '../src/game/ui/pixel/keri/crossroadsPicture.ts';
import { paintAboveStill } from '../src/game/ui/pixel/keri/deepAbove.ts';
import { packDeep } from '../src/game/ui/pixel/keri/deepPack.ts';
import { deepPalette } from '../src/game/ui/pixel/keri/deepInks.ts';
import { packDocks } from '../src/game/ui/pixel/keri/docksPack.ts';
import { paintDocks } from '../src/game/ui/pixel/keri/docksPicture.ts';
import { paintHutInside } from '../src/game/ui/pixel/keri/hutInside.ts';
import { packFoot } from '../src/game/ui/pixel/keri/footPack.ts';
import { paintFoot } from '../src/game/ui/pixel/keri/footPicture.ts';
import { packHut, packHutOutside } from '../src/game/ui/pixel/keri/hutPack.ts';
import { paintHut } from '../src/game/ui/pixel/keri/hutPicture.ts';
import { packLantern } from '../src/game/ui/pixel/keri/lanternPack.ts';
import { paintLantern } from '../src/game/ui/pixel/keri/lanternPicture.ts';
import { packDown, packLookUp, packPier, type PackedLeg } from '../src/game/ui/pixel/keri/pierPack.ts';
import { paintPierArrival } from '../src/game/ui/pixel/keri/pierArrival.ts';
import { paintPierDown, waterAtHour } from '../src/game/ui/pixel/keri/pierDown.ts';
import { SHARED as PIER_COLOURS } from '../src/game/ui/pixel/keri/pierInks.ts';
import { paintPier } from '../src/game/ui/pixel/keri/pierPicture.ts';
import { paintPierRound } from '../src/game/ui/pixel/keri/pierRound.ts';
import { packKnoll } from '../src/game/ui/pixel/keri/knollPack.ts';
import { paintKnoll } from '../src/game/ui/pixel/keri/knollPicture.ts';
import { packMap } from '../src/game/ui/pixel/keri/mapPack.ts';
import { paintMapTop } from '../src/game/ui/pixel/keri/mapTopPicture.ts';
import { packPlaza } from '../src/game/ui/pixel/keri/plazaPack.ts';
import { paintPlaza } from '../src/game/ui/pixel/keri/plazaPicture.ts';
import { roomArt } from '../src/game/ui/pixel/keri/roomLife.ts';
import { packRoom } from '../src/game/ui/pixel/keri/roomPack.ts';
import { paintRoom } from '../src/game/ui/pixel/keri/roomPicture.ts';

/**
 * What the build paints and how (`tools/vite-keri.ts` caches and shares out the work): the painter of each picture, the
 * files it is painted from, and the sources it reads. Kept apart from the plugin so that an edit to the plugin's cache
 * logic does not look like an edit to the art: the cache keys on this file, and the plugin is not in it.
 */
export const WORLD_FILE = 'content/world/keri.json';
/** The private portrait's file (gitignored): the room's key holds its content. */
export const PRIVATE_PORTRAIT_FILE = 'private/room/portrait.json';

/**
 * The files each picture is painted from, by their entry points: the build bundles them (tree-shaken), so a change counts
 * for a picture only where its code reaches the picture's painting, however deep it lies, and for no other.
 * `tools/vite-keri.test.ts` fails for a painted file that no picture lists.
 */
export const PICTURE_ENTRIES: Record<string, readonly string[]> = {
  room: ['src/game/ui/pixel/keri/roomPicture.ts', 'src/game/ui/pixel/keri/roomPack.ts', 'src/game/ui/pixel/keri/roomLife.ts', 'src/core/layout/room.ts', 'src/game/room/privatePortrait.ts'],
  map: ['src/game/ui/pixel/keri/mapTopPicture.ts', 'src/game/ui/pixel/keri/mapPack.ts'],
  knoll: ['src/game/ui/pixel/keri/knollPicture.ts', 'src/game/ui/pixel/keri/knollPack.ts', 'src/core/layout/knoll.ts'],
  docks: ['src/game/ui/pixel/keri/docksPicture.ts', 'src/game/ui/pixel/keri/docksPack.ts', 'src/core/layout/docks.ts'],
  'docks-hut': ['src/game/ui/pixel/keri/hutPicture.ts', 'src/game/ui/pixel/keri/hutPack.ts', 'src/core/layout/docksHut.ts'],
  'docks-hut-inside': ['src/game/ui/pixel/keri/hutInside.ts', 'src/game/ui/pixel/keri/hutPack.ts', 'src/core/layout/docksHut.ts'],
  'lighthouse-foot': ['src/game/ui/pixel/keri/footPicture.ts', 'src/game/ui/pixel/keri/footPack.ts', 'src/core/layout/lighthouseFoot.ts'],
  'lighthouse-back': ['src/game/ui/pixel/keri/footPicture.ts', 'src/game/ui/pixel/keri/footPack.ts', 'src/core/layout/lighthouseFoot.ts'],
  crossroads: ['src/game/ui/pixel/keri/crossroadsPicture.ts', 'src/game/ui/pixel/keri/crossroadsPack.ts', 'src/core/layout/crossroads.ts'],
  plaza: ['src/game/ui/pixel/keri/plazaPicture.ts', 'src/game/ui/pixel/keri/plazaPack.ts', 'src/core/layout/plaza.ts'],
  pier: ['src/game/ui/pixel/keri/pierPicture.ts', 'src/game/ui/pixel/keri/pierPack.ts', 'src/core/layout/pier.ts'],
  'pier-platform': ['src/game/ui/pixel/keri/pierArrival.ts', 'src/game/ui/pixel/keri/pierPack.ts', 'src/core/layout/pier.ts'],
  'pier-walk': ['src/game/ui/pixel/keri/pierRound.ts', 'src/core/layout/pier.ts'],
  'pier-down': ['src/game/ui/pixel/keri/pierDown.ts', 'src/game/ui/pixel/keri/pierPack.ts'],
  'under-water': ['src/game/ui/pixel/keri/deepAbove.ts', 'src/game/ui/pixel/keri/deepPack.ts', 'src/core/layout/underWater.ts'],
  lantern: ['src/game/ui/pixel/keri/lanternPicture.ts', 'src/game/ui/pixel/keri/lanternPack.ts', 'src/core/layout/lantern.ts'],
};

/** The private portrait where this machine has it (d107, ft_1_08.AC10), else null: the room then shows the drawn one. */
export function privatePortraitFile(): unknown {
  if (!existsSync(PRIVATE_PORTRAIT_FILE)) return null;
  try {
    return JSON.parse(readFileSync(PRIVATE_PORTRAIT_FILE, 'utf8')) as unknown;
  } catch {
    return null;
  }
}

/** What the pictures are painted from: the private portrait (or null) and the island as shipped. */
export interface Sources {
  portrait: unknown;
  world: World;
}

/** A leg of the walk round the pier's platform, deflated as `unpackLeg` reads it. */
function paintLeg(leg: string): PackedLeg {
  const at = PIER_LEGS.find(({ id }) => id === leg);
  if (!at) throw new Error(`no leg "${leg}" of the walk round the platform`);
  const turns = legTurns(at).map((turn) => paintPierRound(turn)), deflated = (flat: Uint8Array): string => deflateRawSync(flat, { level: 9 }).toString('base64');
  return { w: PIER_FINE.w, h: PIER_FINE.h, turns: turns.map(({ pixels }) => deflated(pixels)), warm: turns.map(({ warm }) => deflated(warm)) };
}

/**
 * Every picture the build paints, by its name in `virtual:keri-pictures`: from the sources, a painter of it at an hour of
 * the sky, packed. Each is also in `tools/art/pictures.ts`, where the art rules are held: `tools/art/pictureRules.test.ts`
 * fails for a picture that is here and not there.
 */
const PAINTERS = {
  room: ({ portrait }: Sources) => {
    const art = roomArt(privatePortrait(portrait));
    const plan = roomPlan({ w: art.portrait.width, h: art.portrait.height });
    return (phase: SkyPhase) => packRoom(paintRoom(plan.fine, plan.camera, phase, plan, art));
  },
  // the travel map, ft_1_18.AC2: a caricature with numbers of its own (`mapTopGround.ts`), not the world model's metres
  map: () => (phase: SkyPhase) => packMap(paintMapTop(phase)),
  // the grassy knoll, ft_1_19.AC9
  knoll: ({ world }: Sources) => {
    const plan = knollPlan();
    return (phase: SkyPhase) => packKnoll(paintKnoll(world, plan, phase));
  },
  // the docks, ft_1_19
  docks: ({ world }: Sources) => {
    const plan = docksPlan();
    return (phase: SkyPhase) => packDocks(paintDocks(world, plan, phase));
  },
  // the docks' hut, from the sea and from inside with no sign out on its floor yet, ft_1_19
  'docks-hut': () => (phase: SkyPhase) => packHutOutside(paintHut(phase)),
  'docks-hut-inside': () => (phase: SkyPhase) => packHut(paintHutInside(phase)),
  // the lighthouse's foot, at the iron doors and at the anchor round the tower, ft_1_19
  'lighthouse-foot': () => (phase: SkyPhase) => packFoot(paintFoot(phase, 'doors')),
  'lighthouse-back': () => (phase: SkyPhase) => packFoot(paintFoot(phase, 'back')),
  // the crossroads, the path's fork by the green hut (d113)
  crossroads: ({ world }: Sources) => {
    const plan = crossroadsPlan();
    return (phase: SkyPhase) => packCrossroads(paintCrossroads(world, plan, phase));
  },
  // the village plaza by the lighthouse, ft_1_19
  plaza: ({ world }: Sources) => {
    const plan = plazaPlan();
    return (phase: SkyPhase) => packPlaza(paintPlaza(world, plan, phase));
  },
  // the southern pier, ft_1_19: from the sea, the look up at her from the platform, the walk round it, and the look down from the rocks
  pier: () => (phase: SkyPhase) => packPier(paintPier(phase)),
  'pier-platform': () => (phase: SkyPhase) => packLookUp(paintPierArrival(phase)),
  'pier-walk': () => paintLeg,
  'pier-down': () => (phase: SkyPhase) => packDown(paintPierDown(phase), PIER_COLOURS.at(phase), waterAtHour(phase)),
  // down into the water beside the statue, ft_1_19
  'under-water': () => (phase: SkyPhase) => packDeep(paintAboveStill(phase), deepPalette(phase), UNDER_WATER_FINE),
  // the lantern over the open sea, the main menu's picture (ft_1_07)
  lantern: () => {
    const plan = lanternPlan();
    return (phase: SkyPhase) => packLantern(paintLantern(plan, phase));
  },
} as const;
export const KERI_PICTURES = Object.keys(PAINTERS);

/** The parts a picture is painted and travels in: the hours of the sky, but for the walk round the platform its legs, which are the same at every hour. */
export const partsOf = (name: string): readonly string[] => (name === 'pier-walk' ? PIER_LEGS.map(({ id }) => id) : SKY_PHASES);

/** One part of a picture (`partsOf`), packed. */
export function paintOne(name: string, part: string, sources: Sources): unknown {
  const painter = (PAINTERS as unknown as Record<string, (sources: Sources) => (part: string) => unknown>)[name];
  if (!painter) throw new Error(`no picture "${name}"`);
  return painter(sources)(part);
}

/** The world as shipped, as the painters read it. */
export function shippedWorld(): World {
  return loadWorld(JSON.parse(readFileSync(WORLD_FILE, 'utf8')) as unknown);
}

/**
 * The pictures of the scenes still `closed` (d113: nobody can enter them), left out of a release build (`VITE_PIANOR_RELEASE`,
 * `tools/release/pack.sh`): not painted and not shipped, which is about 4.5 MB of the game's files. Every build for development
 * and the tests keeps them. A scene that opens loses its `closed` mark and is in the next release.
 */
export function closedPictures(release = process.env.VITE_PIANOR_RELEASE === '1', scenes: readonly ScenePlace[] = shippedWorld().scenes ?? []): string[] {
  if (!release) return [];
  const closed = new Set(scenes.filter((scene) => scene.closed).map((scene) => scene.id));
  return KERI_PICTURES.filter((name) => closed.has(name));
}
