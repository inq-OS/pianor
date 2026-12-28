import pictures from 'virtual:keri-pictures';
import { loadedOnce } from '../pack';
import { unpackCrossroads } from './crossroadsPack';
import { unpackDeep } from './deepPack';
import { unpackDocks } from './docksPack';
import { unpackFoot } from './footPack';
import { unpackHut, unpackHutOutside } from './hutPack';
import { unpackKnoll } from './knollPack';
import { unpackLantern } from './lanternPack';
import { unpackMap } from './mapPack';
import { unpackDown, unpackLeg, unpackLookUp, unpackPier } from './pierPack';
import { unpackPlaza } from './plazaPack';
import { unpackRoom } from './roomPack';

/**
 * The painted pictures of Keri as the game keeps them (d143, ft_1_24.AC7): each picture at each hour is loaded when a
 * scene first shows it, unpacked once and kept; the game's own file carries none of them. A scene asks with
 * `PixelScene.loaded`, which shows a short loading view until the picture is there.
 */
export const PAINTED = {
  room: loadedOnce(pictures.room, unpackRoom),
  map: loadedOnce(pictures.map, unpackMap),
  knoll: loadedOnce(pictures.knoll, unpackKnoll),
  docks: loadedOnce(pictures.docks, unpackDocks),
  'docks-hut': loadedOnce(pictures['docks-hut'], unpackHutOutside),
  'docks-hut-inside': loadedOnce(pictures['docks-hut-inside'], unpackHut),
  'lighthouse-foot': loadedOnce(pictures['lighthouse-foot'], unpackFoot),
  'lighthouse-back': loadedOnce(pictures['lighthouse-back'], unpackFoot),
  crossroads: loadedOnce(pictures.crossroads, unpackCrossroads),
  plaza: loadedOnce(pictures.plaza, unpackPlaza),
  pier: loadedOnce(pictures.pier, unpackPier),
  'pier-platform': loadedOnce(pictures['pier-platform'], unpackLookUp),
  'pier-walk': loadedOnce(pictures['pier-walk'], unpackLeg),
  'pier-down': loadedOnce(pictures['pier-down'], unpackDown),
  'under-water': loadedOnce(pictures['under-water'], unpackDeep),
  lantern: loadedOnce(pictures.lantern, unpackLantern),
};
