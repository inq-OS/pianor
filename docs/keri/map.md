---
title: "Keri map: what the picture holds and how it is made"
---
# Keri map: what the picture holds and how it is made

The travel map is one painted picture, reached through the room's door ([ft_1_18.AC2](../features/ft_1_18-keri-island.md), [d125](../decisions/game.md#d125)), with a place to press for every scene ([ft_1_19.AC2](../features/ft_1_19-scenes-on-keri.md), [d113](../decisions/game.md#d113)). What the study of the 1991 game's island maps taught is in `projects/painter/vocabulary/maps.md`.

## The view

- From the air off the island's west end, looking east, so north is on the left. The warden's house stands at the picture's foot and only its roof shows; everything west of it (generator house, lattice mast, helicopter pad) lies behind the viewer.
- **The other half** is shelved: no painting, no way to it, no sign of it on the map until the maintainer asks. It gets no characters, only puzzles.
- The picture is 800 x 404 fine pixels; every screen shows the 640 x 360 at its foot (`MAP_MAIN`), a larger one more sea and sky (`MAP_ROOM`).

## What stands where

- **Numbers:** the shore, the lie of the land, the ways and the spots are map metres in `mapTopGround.ts`, not the world model's. Broader land behind the village and the longer tail are the map's own.
- **The docks:** the thatched hut on its boulder in the water, in the proportions of its own scene (a wide low straw roof on open posts, the boulder about as high as the hut), a walk of boards beside it. Only a trodden trail leads there.
- **The knoll** lies at the shore, not on the road, with its fire ring and the leaning pine.
- **The crossroads** has the signpost in the meadow right of the way, above the well.
- **The lighthouse:** a fat pale stone foot with dark hoops and no rust, the red iron tower, the gallery's rail. No door shows from this side. The side building leans directly on it.
- **The village** matches the plaza's own view: the cinema with a red roof and windows to the plaza, the paved round with its rose bed, pale posts with balls, one string of flags, the red shed (its door on its other side), the boat shed with a slip down to the water.
- **The pier:** the stone pier curls out to the statue on her boulder, who holds the chalice out to sea; a paved road joins it to the plaza. Her outline follows the pier's own pictures.
- **The tail** (Kagusäär) is cobbles and shingle, not sand: pale under the water, leaving the shore steeply and bending right. One tail only.
- **Rocks, clouds, islets:** no outline with one round end on a tongue; run them out to points.

## What the game lays over it

- **Names:** each place's name stands on a small plate that always shows, close to the thing it names and off its neighbours, and lights up under the pointer. AX-3 provisional: a place not open yet has a fainter plate.
- **Boats:** none is painted. The teacher's comes from the mainland's side and lands at the pier; the fisherman's lies at one of eight berths by the day, ashore in a storm (`mapBoat.ts`). AX-3 provisional: which berths.
- **The scroll** is the shared parchment with the name in the main menu's lettering (`ui/lettering/mapName.ts`), painted at the screen's own sharpness; it dims a step with the hour.
- **The beam** pales what lies under it in three flat bands with torn ends and passes behind the dome (`beam.ts`).
- **Fires** burn at dusk and at night only, on the knoll and in the statue's chalice (`mapFire.ts`).

## How it is made

Shapes in metres (`mapTopThings.ts`) seen by one camera (`paint/stage.ts`), toned by what they are and how the sun falls on them (`mapTopTones.ts`, `mapTopInks.ts`), then the brush's dabs, rocks, bushes and grain (`mapTopPicture.ts`). Look at it with `npm run art:render -- map [hour]`. The places, ways and berths the game uses are pixel numbers in `src/core/layout/keriMap.ts` and `mapBoat.ts`; `mapTopPicture.test.ts` fails when the painting moves away from them.

## Left

- TODO(painter, R3): the night's stone and shore a step greyer against the sea; a lit window in the red shed; a paler rim on the statue's chalice by day, together with the pier's pictures.
- TODO(painter, R3): the pier gets its own place on the map when its scene ships.
