---
title: "Scene: the village plaza: notes, what was decided, what is open"
---
# Scene: the village plaza: notes, what was decided, what is open

These notes are the painter's. The reference photographs of Keri and the reference screenshots stay out of the repository ([docs/keri.md](../keri.md) section 6).

## What it is

The open ground between the houses at the lighthouse: the lighthouse's side building (`building-2`), the cinema and engine-room house (`building-3`), the red shed and the old boat shed (`wood-shed`). Layout: `src/core/layout/plaza.ts`; painter: `src/game/ui/pixel/keri/plazaPicture.ts`, with the houses (`plazaHouses.ts`), the lighthouse (`plazaTower.ts`), the serpents (`plazaSerpent.ts`), the small things (`plazaProps.ts`), the bed's tree (`plazaTree.ts`), the knoll's old tree (`shoreTree.ts`) and the night's light (`plazaNight.ts`); scene: `content/scenes/plaza.json`. On the map it is a small cobbled round between the red shed and the blue roofs.

## Sources

The world model's buildings (`content/world/keri.json`), which agree with the public orthophoto of the island, and [keri.md](../keri.md) sections 9 and 10 for what each house is. No ground photograph of this view was at hand.

## What was decided

- **The view:** the viewer looks west-south-west over the corner of the cinema's roof. The whole plaza with its flower bed is in the middle; the right edge cuts through the lighthouse's centre, so the lighthouse towers over the houses; the red shed and the boat shed stand behind the plaza.
- The way in from the warden's house comes between the red shed and the lighthouse and is never hidden by a roof. The path to the pier goes from the plaza close round the boat shed's east side and leaves the picture on the left.
- **The bed in the plaza's middle is for a tree the player plants.** Its middle is open earth, with only low roses along the kerb; the tree is painted at four ages on the same foot (`plazaTree.ts`: none, sprout, young, grown). Which tree it is and what makes it grow is not decided.
- **The plaza takes after Phatt Island's town in the 1991 game:** pale worn ground with small warm cobbles in drifts, most of them only a shaded side, violet in the shade; round the rim stand eight square stone posts with a ball on top, like the notes of a scale. A minigame is planned on them, so each stands whole in the picture, clear of the houses, the paths and the picture's edge.
- **Ways out of the plaza:** a cobbled lane leads in between the lighthouse's side building and the cinema, and a small path goes to the red shed's double doors. The cinema's tiled roof shows along the bottom of the picture, and every chimney stands with its foot inside its roof.
- **A string of carnival flags closes the near left corner:** big worn three-cornered cloths on a rope from the left edge to the end of the cinema's ridge, clear of the ball posts. Smaller strings of the same flags join the roofs: the boat shed to the red shed, the red shed to the side building, the side building to the cinema. Every rope is tied to a corner of a roof (a ridge's end, a gable's peak), never to the middle of one. Two roofs end in sea serpents of wrought iron, as old northern roofs end in dragons' heads. They must read at once as a smith's work, never as a living beast: riveted plates, a gilt comb, a blank eye, a ring in shut jaws, a scroll for a tail, braces to the roof. The cinema's ridge and the side building's gable edge are their backs, and the necks lean out at the corners, low and clear of the plaza's middle and the ball posts. They are ours, not Keri's, as are the boat shed's gear (net, wheel, life ring, oars, anchor, creels), the drying rack, the skerries and the small sailing boat.
- **By night the plaza starts out dim,** lit only by the houses' windows and the lighthouse (the red shed's, one at the warden's house, its lower left, and the cinema's from behind its roof; the lighthouse's own windows, the boarded up side building and the old boat shed stay dark, and no lamplight falls on the boat shed either, or it looks lit from within): lamplight behind the panes throws warm pools on the ground, cut by the ball posts' shadows, and the lighthouse lays a cool light over the paving and stands its beam across the sky (`plazaNight.ts`). The player adds more light by upgrading the plaza; each upgrade is one more lamp in that list, so its light and shadows come by themselves.
  - IDEA(painter): upgrades that light it: lanterns on the eight ball posts, one by one; a lantern in each iron serpent's ring; small lamps along the flags' ropes; a fire pan with the open flame; lights in the grown tree.
- **The knoll is seen from here,** over the red shed's roof, almost at the edge of the sea. It is no thing of its own with a clear outline: the land rises steadily from the right and ends against the water. On it stand a thick old tree slumped toward the sea, after the 1991 game's shore trees (`shoreTree.ts`; the knoll scene's own tree is to be reworked to match it), and, close beside its trunk, the fire place with a thread of smoke. No bush may look over a roof's edge, or it seems to grow on the roof.
- **The lighthouse's metal strips do not rust:** they are plain dark iron, with no rust on them and none running down the stone.
- **The road to the warden's house runs across and over the hills:** the land between is rolling swells, and the road winds up each, goes over its top out of sight and comes up again on the next, narrower every time. The swells are ours, not Keri's. The road forks as on the island: one arm goes off behind the lighthouse to the sauna, the stem goes on to the house, and the well stands beside the fork, on the seaward side, drawn as on the map: a ring of stones under a small roof on two posts. A road sign with two arrow boards stands left of the road just before the fork; its marks are strokes, no words.
- **Nothing machine-made and big:** no tractors or other machines on the plaza.

## Ways and people

AX-3 provisional, all of it:

- Three ways out: the road over the hills leads to the crossroads, the far house to the warden's room, the far knoll to the knoll. The path to the pier has no arrow, because the pier is shelved.
- A character or the traveller may stand here, in one of four places round the bed, drawn at a third to two fifths of a near scene's size, as the houses are; the traveller takes the first place, left of the bed. A teacher's helper is a note lying beside that place, half as large as in a near scene and as easy to press.
- The windows light up at dusk already; at dawn they are dark.

## How the picture is made

- A stage set, not a camera's view: each thing stands in the order and on the side it has from the viewer's spot, larger and nearer than to scale. Houses lean, their roofs sag, and sunlit walls stand against violet shade.
- The hour changes the colours and the light, never the drawing. The sea has its grain by day only: in the dark it reads as noise.
- What moves (`PLAZA_LIFE` in `sceneLife.ts`): every flag on its rope, the clouds, the sea's strokes, the gulls, the smoke of the knoll's fire (not at night), fireflies over the meadow from dusk to dawn. The fire itself is some twelve pixels wide, too small for the house's open flame.
- The palette has no room left at night (256 places): a new material needs a run given up.

## What is open

- TODO(R3): the bed's tree grows in the game; its four ages are painted, but the game always shows the empty bed. Waits on the maintainer: which tree, and what makes it grow.
- TODO(R3): the player's upgrades that light the plaza (the ideas above), once the maintainer picks the first.
- TODO(R3): the minigame on the eight ball posts, once the maintainer describes it.
- KERI-TODO: the real colours of the cinema house and of the side building, and what stands on the real plaza, if the painted one should follow them.
- NEEDS-HUMAN: the look of the scene in the game on the laptop, and whether its motion runs smoothly there.
