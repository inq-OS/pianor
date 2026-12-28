---
title: "Scene: the pier and its statue: what it holds, how it is made, what waits"
---
# Scene: the pier and its statue: what it holds, how it is made, what waits

The southern pier at the village, where the teacher's and the visitors' boats land. The real pier is a plain landing: its bend, its arches, the stone woman with the fire, the platform at her foot, the cask, the net and the rowing boat are ours, not Keri's. On the map the pier curls out to her ([map.md](map.md)).

## The views and the ways between them

| Scene (`content/scenes/`) | What one sees | Ways on |
|---|---|---|
| `pier` | From the sea: she stands in the middle, the pier curls behind her and runs out at the right, beyond them only open sea | the platform; the plaza |
| `pier-platform` | On the round platform at her foot. One walks round her, the view turning smoothly, and stands still at the stairs, before her, at her side, at the pier's wall and over the harbour | from the stairs: up to the pier, down to the rocks; before her: up to the fire |
| `pier-down` | From the rocks beside the stairs into a few feet of water: an old stair, each step dimmer, then the dark | back to the platform; `under-water` once it is open |

The last three scenes, `under-water` among them ([scene-under-water.md](scene-under-water.md)), lie `within` the pier. The pier is `empty` in `content/world/keri.json`: nobody can stand there yet, so no character is drawn to it.

TODO(R2): the diving gear. `under-water` stays `closed` until the student has it: the old stair is seen by everybody, and a press on it says that it is too deep without gear; the way down it is there for nobody but a power user. What the gear is waits on the maintainer.

## What holds in every view

- **She** is a worshipper of the seas, someone who understands the might and the calmness of the water: stout and gracious, eyes closed, never a regular person dressed up. She holds her fire out before her in a chalice, higher than her head. She stands proud and upright, never hunched.
- **One boulder:** she is carved from it, rougher the lower one looks: the robe falls nearly straight and slim, its folds run out in gouges, the tool's marks grow harder, and only at her feet does the stone spread into broken ledges of raw rock. Nothing starts at a line. Folds that run on over the spreading foot read as a tree's roots; a wide base makes her look fat. No carved waves.
- **No stair leads up to her.** The pier runs into the boulder; the way up is the climb (below).
- **Her arms** are alike: nearly straight, long wide sleeves that hang low enough to hide elbow and armpit and are held at the wrist by a carved bracelet, iron rings on the fingers. Chalice, wrists, elbows and shoulders stand once in metres (`pierHold.ts`): change them there, never in one view. Each view has its own drawn hands, posed after a model of a real hand.
- **One face:** brow and nose in one line, full lids with a crease, long lashes, level lips and a round chin.
- **Hair is the same rock:** the braids lie flat on her, with cut grooves. Hair that hangs free reads as real hair.
- **The belt** has a round buckle with hints for puzzles: a keyboard bent into a circle, C at the top, and in its middle the arch over a dot of the stone under the water. AX-3 provisional: the keys C, E and G have a hole bored in them. Nothing hangs from the belt in front of her.
- **The chalice** is cast as a plant (`pierVine.ts`): five ribs rise from its foot, twist round the stem and run on in one spiral under the pan, each to a blossom that sits half over the pan's edge, so that the five are its battlements. Holes where knots have rotted out could take a tool. Under the foot are the mysterious circles of the docks' hut and of the stone under the water, at the same distances (`RINGS` in `hutRunes.ts`); while the fire burns they glow very faintly.
- **The fire burns at dusk and at night.** The pan stands between it and her, so she, her boulder and most of the platform lie in its shadow, and past it the fire lights the pier, the stairs' outer edge, the rocks and the sea: live from the sea, and on the platform as it falls in the middle of its swing (`pierWarm.ts`).
- **The way down to the water** is a handful of fallen rocks beside the stairs that can just be used as one. Under the water they turn into a real stair, old and worn, that curls round the platform's foot (`STONES`, `FLIGHT` in `pierStones.ts`). The view from the sea shows nothing of it: that is the mystery.
- **Seen from near no stone is ruled:** stairs, kerb and parapet are worn stones with round uneven edges, of more than one colour, with grass, thrift and weed in the joints and rain in the hollows.

## How it is made

| What | Where (`src/game/ui/pixel/keri/`) |
|---|---|
| Where everything stands, in metres; the viewpoint from the sea | `pierShape.ts`, `pierStones.ts`, `pierMoored.ts` |
| The view from the sea, and she in it | `pierPicture.ts`, `pierStage.ts`, `pierStone.ts`, `pierStatue.ts` |
| The walk round her | `pierRound.ts`, `pierRock.ts`, `pierWorn.ts`, `pierGrowth.ts`, `pierGear.ts` |
| The look up at her | `pierArrival.ts`, `pierClose.ts`, `pierSculpt.ts`, `pierBelow*.ts`, `pierChisel.ts`, `pierCloth.ts`, `pierSleeve.ts`, `pierCuff.ts`, `pierBelt.ts` |
| Rock, colours | `pierCrag.ts`, `pierCarved.ts`, `pierInks.ts` |
| The look down | `pierDown.ts` |
| Fire and its light; live water and bubbles | `pierFire.ts`, `pierFireLit.ts`, `pierWarm.ts`; `pierSwell.ts`, `pierBreath.ts` |
| Built at build time, unpacked in the game | `pierPack.ts`, `tools/keri-painters.ts`; stands, legs and rows in `src/core/layout/pier.ts` |

- **The walk** is 137 pictures of 640 x 360, two degrees apart, the same at every hour: only the colours change. The circle ends at the harbour side, where the view swings away from her and opens on sheltered water with a free berth (`BERTH`). A flat pan cannot do that: the sea behind her would run the wrong way. What is painted on stone and water is told in metres, never in the picture's pixels, or it would swim while the view turns; only the sky and the far sea go by the way one looks. The pictures travel in four legs, about 3 MB each, and the legs to both sides load while one stands still.
- **The look up** is one picture of 640 x 1097. Its lowest 360 rows are the walk's own picture of that stand, so the view glides up with no cut; as it goes up the eye draws back from 11.5 to about 18 metres, or one would see only the boulder.

## What was learned

- Rock: a near-white sunlit side and a nearly black one with little between, gaps of very unlike width. Gaps all wide read as loose stones, all alike as a laid wall, soft waves as wood, smooth slabs as bland. A dark upright patch reads as a door.
- She reads as carved, not as a person painted grey, by flat planes with hard edges and the tool's strokes side by side. Planes laid by chance over a face read as scales, strokes round the mouth as a beard, a cut in one plain tone as a grey patch, tool strokes on a hand as the lines of a palm.
- A hand: pose a real one first. At 30 pixels it must be one closed shape. Hands round the pan's edge never read; an arm thinner than about half the head's height reads as starved.
- Cask, net and rope after the 1991 game's own (atlas mi2-bg-1-051, 1-057, 2-033; 0-008; 1-048): staves streaked along the grain with black gaps; a net only its strands, sagging over what it hangs on; a rope brown with short pale slanting dashes. Smooth shading, and large flat facets just as much, read as a 3D model.
- Loose stones and dotted cracks on the cliff read as a mess; ground is a few tones darker than she is.

## The climb (planned)

For a student who holds the keys, items and tools of earlier play; without them parts of it stay shut. The way, from the ground up:

1. From the head of the stairs over her gown to the lower end of the braid. Locked. AX-3 provisional: round sockets bored in the gown, placeholders until it is told what goes into them.
2. Up the braid, which is the ladder. The buckle beside it is part of a later puzzle.
3. Behind her head and out on her right shoulder, then up along the right sleeve.
4. From the sleeve's cuff over the bracelet, which holds a puzzle. Locked.
5. Up the chalice's stem, then round the firepan in a spiral along one of its ribs, to the blossom the rib ends in: the last hold before the rim. Various parts of the chalice are locked.

IDEA: a scene of its own that shows the whole climb in detail, with puzzles and challenges on the way. Her side view, painted by day for it, is on the shelf (`shelf/docs/keri/scene-port.md`).

## Left

- TODO(painter, R2): where characters stand and pass behind the rock at each stand, then `empty` goes from the world model. A visitor's boat at the berth is painted (`paintPierRound(at, true)`) and not used yet.
- TODO(painter, R3): the fire's light on the walk swings with the flame, as it does from the sea.
