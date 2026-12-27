---
title: "Scene: under the water at the pier: notes, how it is made, what waits"
---
# Scene: under the water at the pier: notes, how it is made, what waits

Everything down here is ours, not the real island's: nobody has told what lies on the bed at the southern pier.

## Direction for the picture

- In the manner of the 1991 game's two sunken-ship rooms: near-black water, dark rocks leaning in from both sides, one thing in a pool of light. No ship or wreck is drawn unless the maintainer asks for one ([docs/keri.md](../keri.md) section 9).
- **The view is from the top:** sand, and in its middle a boulder like the one under the docks hut, rolled on its side and half gone in the silt: a hint that something mysterious is below. The cavern does not show.
- Its flat carved top bears some of the rings of the hut's floor, worn until they are barely a hint, and in its centre stands another symbol than the docks have. AX-3 provisional: the symbol, an arch over a dot (the music sign for a hold, which may be taken for an eye).
- Dawn is pale and a little gold, dusk violet; at night the moon barely reaches the bed.
- **No stair and no rocks to step on show here**: not a trace of the way down. The old stair is seen only from the pier's rocks, through the first few feet of water, and in the cavern's picture.
- Only a player with the level (the diving gear) gets here; the others see a few feet of water from the rocks and then the dark ([scene-port.md](../../shelf/docs/keri/scene-port.md)).
- What moves: the net of light on the sand, breaths of bubbles, a school that swims round the boulder, one curious fish before the carved stone, sparks of plankton at dusk and night. The fish are gone by night.

## How it is made

| What | Where (`src/game/ui/pixel/keri/`) |
|---|---|
| The still picture at each hour | `deepAbove.ts` |
| The boulder, its rings (`hutRunes.ts`: the same distances and the same hand) and its symbol | `deepBuried.ts` |
| Rocks; sand, light and shade; corals, weed and fish | `deepRock.ts`, `deepWater.ts`, `deepGrowth.ts` |
| Colours and the hours | `deepInks.ts` |
| What moves, laid over the still picture as the game runs | `deepLife.ts` |
| Built at build time, unpacked in the game | `deepPack.ts`, `src/core/layout/underWater.ts` |

The scene is `content/scenes/under-water.json`, `within` the pier, `closed` in `content/world/keri.json` until the pier is in the game: a release leaves its picture out.

## What the pier's scene must do when it comes

TODO(painter, R2): join the two: a press on the rocks beside the pier's stairs leads to the look down from them (`pierDown.ts`), and from there on to `under-water` for a player who has the diving gear; the exit `to-surface` leads to `pier` instead of `map`; `closed` goes from `content/world/keri.json`; the release test in `tools/vite-keri.test.ts` expects no closed picture again; an end-to-end test walks pier, down and up again; the ergonomics review (d293) covers both ways.

## For later play: the cavern's mouth

`shelf/src/game/ui/pixel/keri/deepPicture.ts` and `deepThings.ts`: the dark mouth in the foot of the statue's boulder, worn steps going up into it, the old stair coming down beside it, uneven, as if carved from the rock. Treasures lie inside the cavern, never outside it. Its stair is the last run of the one that begins under the pier's rocks (`pierStones.ts`) and curls round the platform's foot; `FLIGHT` in the picture's file holds its own metres. It paints from the modules above, moved back to the same path.
