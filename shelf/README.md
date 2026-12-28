# Shelf: scenes kept out of the game

Pier/harbour (`port`), terrace and the docks hut's rune views. Their art, layout, content, scene notes and tests are kept here until the places are properly designed and drawn. Nothing under `shelf/` is imported by the game, the build, the art tools or any test: `tsconfig.json`, `vite.config.ts` (tests), eslint and knip all skip it, so it costs nothing at runtime and in the bundle.

The tree mirrors the repository: `shelf/<path>` is the file's own path. To bring a scene back, move its files to the same path without `shelf/` and wire it up again (the places below). The shelved code was last built against the main of the day it was shelved, except the statue, which is older.

## What is here

- **Harbour**: `src/core/layout/port*`, `src/game/ui/pixel/keri/port{Picture,Pack,Boats,Wonders}*`, `content/scenes/port.json`, `docs/keri/scene-port.md`; the teacher's galleon (`content/actors/galleon.json`, `content/scripts/teacher-arrives.json`, their tests and e2e); the harbour and terrace e2e tests are excerpted in `tests/e2e/room-terrace-port.spec-excerpt.ts`. The raised-eye view and a separate low landing scene (the dive to the reef, the rowing boat, the fire pan) are the plan for its return; a sketch is on branch `claude/project-thread-w6nays`.
- **Terrace** (pass 5, the last one the maintainer did not reject): `src/core/layout/terrace*`, `terracePicture`/`terracePack`, `content/scenes/terrace.json`, `docs/keri/scene-terrace.md`. Passes 6 (calm, props removed) and 7 (view back at the house from the walk's head) were rejected; ask the maintainer for the vision before painting again. Branch `claude/project-thread-t2s6mb` holds them.
- **Pier-end statue**: `src/game/ui/pixel/keri/kit/statue.ts` (stage 3 try 2, front view; the three-quarter repaint was not started), sketches in project files `statue/`.
- **The docks hut's rune views** (`src/game/ui/pixel/keri/hutUnder.ts` with its test, from under the overhang; `hutFloor.ts`, the floor from above): approved, waiting for the rune puzzle. They stand on the hut's modules in the game (`hutPicture.ts`, `hutRoom.ts`, `hutScene.ts`, `hutRunes.ts`, `stoneDrawing.ts`); what each shows is in `docs/keri/scene-docks.md`. To bring one back: its file to its own path, an entry in `tools/art/pictures.ts` and `tools/keri-painters.ts`, a scene file.
- **The cavern's mouth under the water** (`src/game/ui/pixel/keri/deepPicture.ts`, `deepThings.ts`): painted, for later play; it paints from the `deep*` modules of the scene `under-water`. Notes: `docs/keri/scene-under-water.md`.
- **The statue's side** (`src/game/ui/pixel/keri/pierBeside*.ts` with its test): one tall picture up to her head, painted by day, for the climb. It paints from the pier's modules in the game (`lookFrom` in `pierSculpt.ts` has to be exported for it). Notes: `docs/keri/scene-port.md` here, the climb in `docs/keri/scene-pier.md`.
- **World entries**: `content/world/scenes-shelved.json` holds the `port` and `terrace` scene entries (places and notes) of `content/world/keri.json`; the map's terrace landmark stays in the world, it is the deck the map draws.

- **The old cloud brush** (`src/game/ui/pixel/keri/curlCloud.ts` with its test), which the harbour's and the terrace's pictures still draw with; when either comes back, give it the kit's clouds (`kit/clouds.ts`) instead.

## Wiring to put back

`content/world/keri.json` scene entries; `tools/vite-keri.ts` (`PAINTERS`) and `tools/art/pictures.ts`; `src/virtual-keri.d.ts` and `keriPictures.ts`; `sceneLife.ts` and `sceneLiving.ts` (the `SceneLife` of each, still generic: `dive`, `figures`); `islandVisit.ts`, `scenes.ts`, `AdventureScene.ts`'s `isAdventureScene`, `KiurAsksScene.ts`'s `ShoulderBack`; wanderer scene lists (`wanderer.ts`, `content/world/wanderers.json`); `tools/art/pictureRules.test.ts` and `tools/e2e/areas.ts`. The low picture size `LOW_PICTURE = { w: 320, h: 124 }` was in `src/core/layout/room.ts`; the swimmers type is now `Swimmers` in `swimMotion.ts` (was `PortSwimmers`); the fish-jump layer (`leap.ts`) and `bobAt` (`sway.ts`) stay in the engine, unused.
- The fisherman is not shelved; he is moved to the docks by another piece of work. His end-to-end spec (`shelf/tests/e2e/fisherman.spec.ts`) started the port and needs to be restored and pointed at the docks.
- Decisions d175 and d176 (the harbour and the terrace) were removed from the ledger with their scenes; d176 now holds only the paused garden.
