/**
 * Provided by `tools/vite-keri.ts`: the painted pictures of Keri (d111), the warden's room (ft_1_18.AC3) and the map of
 * the island (ft_1_18.AC2) and the scenes (the grassy knoll, ft_1_19.AC9; the docks and their hut from the sea and from inside, and both sides of the lighthouse's foot, ft_1_19; the crossroads; the village plaza; the pier from the sea, up at the woman on its end, round the platform at her foot and down from its rocks; the view down into the water; the lantern over Keri, the main menu's, ft_1_07), each for every hour of the sky, packed (`roomPack.ts`, `mapPack.ts`, `knollPack.ts`, `docksPack.ts`, `hutPack.ts`, `crossroadsPack.ts`, `plazaPack.ts`, `pierPack.ts`, `deepPack.ts`, and `lanternPack.ts` in
 * `src/game/ui/pixel/keri/` unpack them). Each picture at each hour (the walk round the platform: each leg) is a loader of its own module, fetched when a scene
 * shows it (d143, ft_1_24.AC7); `src/game/ui/pixel/keri/keriPictures.ts` keeps them.
 */
declare module 'virtual:keri-pictures' {
  // An ambient module cannot `import` a relative path, so the types come in through `import()` type queries.
  type SkyPhase = import('./core/sky/skyPhase').SkyPhase;
  type Loaders<P> = Record<SkyPhase, () => Promise<{ default: P }>>;
  type PackedRoom = import('./game/ui/pixel/keri/roomPack').PackedRoom;
  type PackedMap = import('./game/ui/pixel/keri/mapPack').PackedMap;
  type PackedKnoll = import('./game/ui/pixel/keri/knollPack').PackedKnoll;
  type PackedDocks = import('./game/ui/pixel/keri/docksPack').PackedDocks;
  type PackedHut = import('./game/ui/pixel/keri/hutPack').PackedHut;
  type PackedHutOutside = import('./game/ui/pixel/keri/hutPack').PackedHutOutside;
  type PackedFoot = import('./game/ui/pixel/keri/footPack').PackedFoot;
  type PackedCrossroads = import('./game/ui/pixel/keri/crossroadsPack').PackedCrossroads;
  type PackedPlaza = import('./game/ui/pixel/keri/plazaPack').PackedPlaza;
  type PackedPier = import('./game/ui/pixel/keri/pierPack').PackedPier;
  type PackedLookUp = import('./game/ui/pixel/keri/pierPack').PackedLookUp;
  type PackedLeg = import('./game/ui/pixel/keri/pierPack').PackedLeg;
  type PackedDown = import('./game/ui/pixel/keri/pierPack').PackedDown;
  type PierLeg = import('./core/layout/pier').PierLeg;
  type PackedDeep = import('./game/ui/pixel/keri/deepPack').PackedDeep;
  type PackedLantern = import('./game/ui/pixel/keri/lanternPack').PackedLantern;
  const pictures: { room: Loaders<PackedRoom>; map: Loaders<PackedMap>; knoll: Loaders<PackedKnoll>; docks: Loaders<PackedDocks>; 'docks-hut': Loaders<PackedHutOutside>; 'docks-hut-inside': Loaders<PackedHut>; 'lighthouse-foot': Loaders<PackedFoot>; 'lighthouse-back': Loaders<PackedFoot>; crossroads: Loaders<PackedCrossroads>; plaza: Loaders<PackedPlaza>; pier: Loaders<PackedPier>; 'pier-platform': Loaders<PackedLookUp>; 'pier-walk': Record<PierLeg, () => Promise<{ default: PackedLeg }>>; 'pier-down': Loaders<PackedDown>; 'under-water': Loaders<PackedDeep>; lantern: Loaders<PackedLantern> };
  export default pictures;
}
