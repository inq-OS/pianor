---
title: "Scene: the docks: notes, what was noticed, improvement tips"
---
# Scene: the docks: notes, what was noticed, improvement tips

These notes are what the painter saw on the reference pictures. They may be wrong, and nobody has confirmed them. The pictures stay out of the repository ([docs/keri.md](../keri.md) section 6); they are kept in the painter project's private folder under `painter/docks/`, with input-log items 24 to 26 (section 4 there).

## What it is

The jetty on the north shore behind the warden's house (it can be seen behind the warden's house; it looks like Monkey Island 2, not like modern gear). A scene of [ft_1_19](../features/ft_1_19-scenes-on-keri.md), closed until the maintainer opens it (d113). Its place in the world model (x -101, y 100 metres from the lighthouse) is the jetty's middle, set by eye from the reference aerial photograph on the orthophoto's shore, good to about 10 m.

## Sources

Reference pictures ([keri.md](../keri.md) section 4) items 24 (the aerial photograph with "C terminal", "Liitsiht" and two red arrows), 25 (the jetty from above with "Kinnituskohad") and 26 (two pictures of docks in Monkey Island 2 as first released in 1991, Woodtick and Scabb Island at night).

## Direction for the picture

- The northern jetty, which can be seen behind the warden's house, in the manner of Monkey Island 2 and never like modern gear; the 1991 game's docks of Scabb Island are the kind of spot that serves as inspiration. The view is along the jetty from its root.
- Never trying to look realistic; quirkiness is good ([docs/art-direction.md](../art-direction.md) section 1).
- The walk comes round the big rock from the left side, and the landing area is behind the rock. The small roofed tower on the rock is a birdwatching tower, not a hut to stay in, and can become a scene of its own later.

## Noticed on the reference pictures

| What | On which picture | State |
|---|---|---|
| A walk on legs from the shingle out over shallow water to a big boulder | 24, 25 | drawn: wood and rope instead of aluminium and steel, going on round the boulder's left side |
| The landing (a grounding area) behind the boulder | 25 and the description given with it | drawn as a long deck at the walk's end behind the boulder, its right end showing past it, with a ladder down to the water |
| A small roofed birdwatching tower on the boulder | a description, not on a picture; the thatched lookout picked from the 1991 game's treehouses | drawn as a hut built straight on the stone, the stone its floor (no legs at all, the hut built directly on top of the stone; in a future scene the floor of the hut is the stone it stands on): stout corner posts set into the rock, a log sill, an open rail of thin balusters with a gap where the stair comes up, a round shaggy thatched roof with a knob and a gull on it, a spyglass on the rail; a stair from the walk up the rock. Earlier it was a tall tower on braced legs with a red shingle roof, too high and rather featureless |
| Mooring points ("Kinnituskohad"): rings on the boulder and in the water | 25 | drawn: an iron ring low on the boulder's face. Not drawn: the ring in the water and the blue rope to it |
| Granite boulders scattered in the shallow water, the pale stones of the bottom showing through | 24, 25 | drawn |
| A pale grey shingle shore of round stones | 24 | drawn, with a line of dried seaweed and the stones showing under the shallows |
| A boat coming in, far out | 24 | drawn (small, near the horizon) |
| "Liitsiht", a red dashed line north from the jetty with two red arrows on the shore | 24 | not drawn. `KERI-TODO`: are the two arrows the leading marks (two marks on shore that a boat lines up to find the jetty), and what do they look like? |
| The lattice mast and the warden's house | 24 | not drawn: both are behind the viewer in this view (take C showed them) |
| A boat slip from the back of the warden's house down to the north shore | the orange line drawn on the orthophoto (blog picture K160), recorded in `docs/keri.md` section 10 | not drawn yet: its foot on the shore, about (-107, 95), lies about 15 degrees left of north and 17 m from the viewer, just inside the picture's left edge behind the dark corner rocks. TODO(painter, R2): show its ramp running into the water at the left edge (`boat-slip-north` in the world model). The lattice mast moved to about (-137, 62), still behind the viewer |
| The jetty's real length and height | 24, 25 | drawn longer and higher than measured, so it reads as the place's one big thing (rule 4) |

## How the picture is made

Pixel art painted when the game is built, in the knoll's manner (d111; `src/game/ui/pixel/keri/docksPicture.ts`, its plan `src/core/layout/docks.ts`): small things in flat tones, what shades off through the whole run of its material, back to front. From the world model come the way the viewer looks (north-north-east, out along the jetty), where the viewer stands (on the shingle where the jetty starts) and where the water's edge is in each column (`docksShore`), so the bay between the two points of land is the real one: near on the left, opening out to the right. The jetty's way round the boulder (`JETTY`, `jettyAt`), the tower (`TOWER`), the boulders and the props are the painter's, placed in metres on the viewer's plan and seen through one bent lens (`docksProject`): what stands up fans out from the middle, the 1991 game's wide-angle look rather than a camera's (rule 3, and the rule that it must not try to look realistic). The horizon and level lines are straight: from pass 3 to pass 7 they bowed down toward the edges, and the curvature was questioned; `DOCKS.bow` is 0 since pass 8. Where the coast steps out (the spit on the right stands further out than the bay before it) the water's row is eased over a few columns (`docksShore`), so the land runs down into the sea rather than ending in a sheer edge.

What the two reference pictures of the 1991 game share, and what was taken: nothing is straight or level; planks are fat, each with a pale top and a dark gap behind it, and the walk sags between its legs; every leg leans its own way and is dark and weedy at the water; rocks are heaped round lumps lit in flat bands, with a hard shade side and a dark seam where two lumps meet; one big dark thing near the viewer leans across a corner (here a mooring post with rope wound on it); a lantern on a post is the warm light. The sea was the knoll's at first (bands of its run, wave strokes, glints). For more Monkey Island 2 quirkiness every thing has a dark line round it in the darkest tone of its own colour where it lies over what is behind it (a line one pixel thin keeps its colour), the rocks are lit in three flat bands with dark seams between their lumps, and the shingle has fewer, bigger stones. After the second art review the picture has a value plan as MI2's rooms do: dark rocks close both lower corners and the near shingle lies in a dark band of wet stones and weed, so the lit jetty and tower sit in the middle; at night a broad plane of the bay catches the moon in two flat bands and the lantern warms the tower in steps of the embers' run that keep the grain of the wood and shingles; each cloud has one head. The near band is laid calm: its dark lies in level pockets between bigger stones, the wet strip and the wrack line in short dashes, and the grain leaves them as laid (a single-pixel scatter there read as static); the sky is smooth with no grain (rule 12). Over the rest lies the grain of scanned paint (`paint/grain.ts`, rule 12): the gauge against the MI2 atlas rose from 29, 58, 71 and 61 (day, dawn, dusk, night) to 61, 91, 98 and 78.

Pass 10 repaints the water and the wood after the Phatt dock of the 1991 game (mi2-bg-2-028), picked from a sheet of that room over the docks: both follow the Phatt dock (the sea gets a dark far band, pale swirls in the shallows and dark reflections; the jetty's wood turns warm, chunky and crooked). The recipes are `projects/painter/artists-notes/water.md` and `wood.md`. Under one pale row on the horizon the sea holds its darkest navy for about two fifths of the way to the bay's shore in short level dashes of its near tones, steps through a row of mid blue to a brighter body that steps up again toward the viewer, and is palest in two steps over the shallows; nowhere a gradient. Round each leg and boulder pale bands of the sea's two lightest tones curl outward and trail off with the drift in long S curves, further apart away from the thing, the families of neighbouring legs running together (`rings`); they slide outward by one band over the loop, so no look jumps. Under every leg lie broken near-black blobs, wider than the leg (`reflections`). The planks are broad and few (0.42 m), each its own warm brown and lighter toward its lit end, with grain strokes along it, a pale top edge and a near-black gap that no shingle shows through; ends stick out by different amounts, now and then one is missing. The legs are thick (0.19 m), lean each its own way, are near-black on their shade side and darker where wet, and their cut tops are pale; they stand above the deck by different heights. Under the deck is dark. The hut keeps its shape (as picked) and takes the warm wood's colours; its thatch is straw (the dry grass's run over the wood's two darkest tones), so the hut stands apart from the walk. After the third art review the bands are only the sea's own pale tones (no white ring closes round a post or a rock; a boulder's bands open on its upstream side), the reflections are broad near-black blobs, the posts' cut tops are cream, and at night the far band is navy and the bands a step darker. Pass 10 was accepted. Its sea, bands, reflections, planks and posts were then lifted into the painter's kit pixel for pixel, picked on that acceptance (`src/game/ui/pixel/keri/kit/water.ts`: `water/sea`, `water/rings`, `water/reflection`; `kit/wood.ts`: `wood/planks`, `wood/post` and the warm run `KIT_WOOD`); the docks keep where the water and the jetty are (`seaGround`, the planks' and legs' points through the docks' lens) and the kit paints them.

Its boulders, pebbles, lantern and the lantern's light are the painter's kit's (d124, `src/game/ui/pixel/keri/kit/`: `stones/boulder`, `stones/pebble`, `lights/lantern`, `lights/lamp`), the docks being their model; where they go (`rock()`, `cornerRocks()`, `pebbles()`, the lamp's layer) and the hut, the walk and the landing are the scene's own.

Its colours are Keri's shared palette (only the nine materials it paints with, `use`, so the night of d123 fits in 256 colours) and one run of its own: `wood` (warm red and orange browns after the Phatt dock since pass 10, its shade toward violet and its light toward straw; before it a weathered grey-brown); the hut's thatch is the dry grass's run. The hour changes the colours, not the drawing; the night adds the moon, the stars and the moon's glints, and at dusk and night the lantern is lit and glows.

The main thing is the birdwatching hut on the boulder, a little right of the middle and standing over the horizon, the sky showing through its open rail and under its roof; the lantern hangs from a bracket at its near right post and glows at dusk and night. The glow follows Woodtick's lamps in the MI2 atlas (mi2-bg-0-007, mi2-bg-0-014; light and heat are checked against Woodtick): a round halo in two steps over the sky, warm light only on what is lit already and falling off fast (seams and shade keep the night's colour), and a broken column of warm dashes on the water under the lantern where the sea shows. TODO(painter, R2): at dusk and night the light still lies as a rounded orange splash over the edge of the thatch and the post beside the lantern (light-and-heat recipe 7): light whole planes facing the lamp instead.

Corners (d111): lower left a heap of boulders at the water's edge; right the leaning mooring post with its hanging board and the jetty's near planks; the upper corners are open sky.

What moves (the shared motion kit, `paint/motion.ts`, `windMotion.ts`): the sea's strokes, the pale bands round the legs and boulders, the reflections, its glints, the surf, the foam round the legs and boulders, the gulls and the shore's grass in a gust's loop of eight looks; the clouds drift over the bare sky, behind the lamp post and the mooring post; the lamp's light flickers at dusk and night.

Props, not known on Keri (the maintainer may take any out): the lantern on the tower, the stair up the boulder, the landing's bollard, coil of rope, small barrel and ladder, the barrel and the crate on the near planks, the mooring post near the viewer with its board and painted fish, the rope rail, the gull on the hut's knob and the spyglass on its rail. The fisherman's tarred rowing boat is moored alongside the walk where it bends round the boulder, in the open water before it with its hull clear of the deck (the maintainer circled the place; `DOCKS_BOAT`, painted into the picture by `rowBoat.ts`, so the walk's legs stand before it).

## The hut's own scenes (planned)

The hut gets two scenes of its own, an outside and an inside. The views were chosen from pencil sketches; both are being painted. What the maintainer decided:

- **Outside:** seen from the sea beside the walk, looking back at the island, with the end of the docks in the picture and room for a boat there. The lighthouse stands at the left, the hut right of the middle, and the stair fills the right side; no house and no road back in the picture.
- **The wooden walk hugs the boulder in one round sweep** and ends under the overhang, with room to stand there: characters use it as cover from sun and rain; there is no straight landing beside it, and a boat lies in the open water at its edge.
- **The hut is round:** its base and its railing are circles, not a square.
- **The floor is one flat stone with mysterious engravings,** circles of runes, part of a later puzzle: three layers of runes in the middle of the floor (out to about 1.5 m, the floor being about 2.3 m), bare stone around them. What the signs mean is not decided.
- **The look is the island's own** (`docs/art-direction.md` section 2, held by the art checks), close to the approved docks picture: calm wood with little grain, thatch in flat ragged tones, no heavy ink drawing.
- **No rope and no posts standing over the deck:** they clutter the view; only the legs under the walk show.
- **The walk's legs are never straight:** crooked trunks that come out from under the boards and bend inwards, toward the boulder, never sideways only; askew as the 1991 game's houses are.
- **A stone fairy carries the fire.** She has no wings. Her hair is full on the crown and falls light and close to her back in fine strands, never heavier than she is; its ends roll up as the clouds do (`curlCloud.ts`), never in spikes. Its shape is seven numbers, `HAIR` in `hutFairy.ts`. Below the waist she has no legs, only her robe: one sweep of folds that spread, flatten and become the boulder's own ledges and cracks, as if she had always been part of it; its right edge runs down into the rock's own edge in one curve with no corner. She leans out of the rock's right shoulder to the right, out over the wooden path, a small firepan hanging on chains from her hands, so whoever walks there walks under it. No lantern. The fire burns in the dark only, at dusk and night; by day the pan hangs cold with its dead coals (`HOUR` in `hutFire.ts`). It is a living fire blown by the wind (`windFire.ts`), and its light moves with it (`fireLight.ts`) over the fairy, the rock, the hut's posts and straw, the path, the chains and the water under it; its glow in the air is a see-through layer of its own.
- **The viewer is low over the water,** so the boulder looks massive and the far shore lies small behind it, yet the walk still shows its round sweep.
- **The wooden path leaves to the right.** From the real docks the warden's house stands in plain sight; the path's way out makes the view look further left than it does, so the house stays out of the picture.
- **The shore is one island,** never split in two by the water behind the boulder: a pale shingle beach runs on behind it. Rocks are few and big, not many and small, painted as the 1991 game paints its small ones: leaning wedges of a few planes with a pale slanted top, in groups that lean one way (`leanRock.ts`), never round heaps; none lies under the ledge the fisherman sits on.
- **The land is pot-bellied:** it swells and rolls away, a steep full belly under the lighthouse and a lower one before it, with a few bushes.
- **The lighthouse village lies over the hill:** as the world model places it, seen from the docks, the cinema house and the side building are left of the lighthouse, the red shed and the old boat shed right of it, all behind the hill's top, some with only the roof showing. The lighthouse's stone drum is wide and flares at its foot, nearly as wide there as it is high.
- **The sauna** stands nearer, before the boulder, the slope of its roof to the sea. Its mint boards and lichened roof are the crossroads picture's. `KERI-TODO`: what is on its wall toward the sea (a door, a window)?
- **The rowing boat is small and moored close to the walk's left end,** its nose toward the viewer, with nothing in it but its oars (`bowBoat.ts`).
- **The sky has soft level streaks** in this picture.
- **The stair must stand out from the boulder at a glance:** few big rough steps, pale and worn on top, with dark fronts that face the viewer.
- **The stair begins with a broad, low, level step** that reaches out to the right over the walk's boards, and wanders a little to one side and the other on its way up; no step looks tilted.
- **The underside of the overhang is the other side of the runes** on the floor above it, for the same later puzzle or adventure. At first a thin crust of dirt and moss covers it, which the player scrapes away; no pile of stones, the hollow under the overhang stays open.
- **The stair is carved into the boulder itself,** on the seaward side, and is not visible from the shore. It must look robustly hacked out of the rock: uneven worn steps in a rough cleft, never a neat stair built round the boulder.
- **The boulder is carved away on one side** (the left, seen from the sea), so the hut stands at the edge over empty space.
- **An opening in the railing** on the side toward the lighthouse, where the fisherman sits on the ledge of the overhang and fishes. The ledge stands over open water: no balcony, and no stones in the water below.
- **Inside:** the engravings on the floor are what the view is for, so they lie in the picture's middle; the lighthouse just shows at the far right.
- **At first only the circles are cut in the floor.** Each rune, and the spiral in the middle, comes out as the player solves puzzles; the painters take the set of signs that are out (`hutRunes.ts`), one by one or a ring at a time. What each puzzle brings out is not decided.
- **The floor is carved, never polished:** hacked out of the boulder, with rows of pick marks, pits, faces that lie a little askew, cracks and chipped, uneven circles; yet one stone, so no joints like paving. Its edge is broken rock.
- **Wood and rock never meet cleanly:** posts and the rail's sill are let into rough holes, the rock stands up round them, with broken stone and dirt along the joint. The wood itself is sound and dry: no green, blotches or spots on it, they read as mould; moss grows only on the rock, a little away from the wood.
- **Moss and dirt grow out of the rock, never lie on it as a patch** (after the 1991 game's cliff, mi2-bg-1-058): dirt only colours the rock, whose faces, cracks and light stay visible through it, and it ends in stains and dabs, with no outline; moss starts in the cracks and low places, closes to cushions, and under the overhang it hangs in small tufts, dark at the root and light at the tip, a clump one tone.
- **The floor has a view of its own straight from above** (`hutFloor.ts`), every ring whole, turned as somebody in the door sees it.
- **Inside, as painted** (`hutInside.ts`; what both inside views share is in `hutRoom.ts`, the timber and straw shared with the view from the sea in `hutTimber.ts`): the viewer stands in the door. After the 1991 game's rooms nothing is straight: posts bow and twist, rails ride up and down; the things near the viewer are dark shapes in the corners round one pool of light (`hutProps.ts`). The sun comes in from the south between two posts and lies on the innermost ring; only the posts and the roof throw shade, so the rings stay clear. The straw is pushed up toward the lighthouse so that it is seen whole. The shore lies far off across open water, a low strip under the lighthouse's hill. Ours: the net and its glass float, the drying fish, the barrel, the coil of rope. AX-3 provisional: the shapes of the signs.
- **From below, as painted** (`hutUnder.ts`): the viewer stands low at the walk's end with the back to the open sea and looks up at the plate; the stalk stands in a near dark hollow, and the plate is lit by what the water throws up. The rings and signs are the floor's own, seen from the other side; the innermost ring is lost in the stalk. The crust covers all of them. The game shows the covered picture and lets the clean one through where the player has scraped, so any shape can be scraped free. The plate swells down toward the stalk in this view, so that the signs face the viewer. AX-3 provisional: which signs are out here follows the floor.

TODO(painter, R2): bring the docks picture in line with them (its hut is square with a wooden stair on the side facing the shore; `TOWER` in `src/core/layout/docks.ts` and the stair in `docksPicture.ts`).

## Improvement tips (not built; the maintainer picks)

- The leading marks of "Liitsiht", once the maintainer says what they look like.
- Kiur or a gull standing on the bollard.
- The blue mooring rope from the landing down into the water, as on the photograph.
- The other two viewpoints (B from the shore to the east, C back to the house) as more scenes or a second look.

The fisherman lives at the docks (`content/characters/fisherman.json`, `scenes: ["docks"]`); the pier is not his home any more. He stands in the hut on the boulder (the place `in-the-hut`, the scene's last, where a character stands; the maintainer asked for it), holds his fishing rod (`rod` in `figureModel.ts`: tip high before him, a line and a red float), and visits the knoll's fire now and then to grill fish. His five prizes are drawn (`prizeArt.ts`).

TODO(R3): what the software layer still owes the fisherman at the docks (he stands in the hut with his rod, and talks and tugs when asked):
- the knoll visit: a rare day (and part of the day) when presence puts him at the knoll instead of the docks, standing at `before-the-fire-left` or `-right`; the chance, the days and the hours are the teacher's presence rules (ft_1_25), the default is the builder's AX-3 provisional pick; both scenes never hold him at once;
- Kiur's heads-up for the knoll visit (`kiur.headsUp.fisherman.knoll`, en and et) and his talk there (the conversation is per character, not per scene; a line that says he is grilling fish);
- the grilling itself as a state or held thing at the fire: until the painter draws it he stands with the rod at the fire (TODO(painter, R3): a fish on a stick held over the firepan, and his rod leaned against the rock while he grills);
- a way up to the hut when he walks: waits on the walkers (ft_1_24);
- the rowing boat is part of the picture (`rowBoat.ts`), so it does not rock and cannot be hidden: TODO(R3): hide it while presence has him away only if the maintainer wants it to leave with him.

TODO(painter, R2): the north docks' open list: navy boards at night, and the landing's stub right of the boulder, which reads loose.

## From the MI subject studies

What the subject studies of the 1991 game (projects/painter/vocabulary/) find in this picture. Sizes are at MI2's 320-wide pixels (double them for ours).

**Rocks**
- TODO(painter, R2): the big boulder under the hut and the sea rocks stand on a level band of green weed about 3 rows deep at the waterline; the lowest row should be the darkest of the rock's own run, ragged, with no green weed above the water (vocabulary/rocks.md; mi2-bg-0-004, mi2-bg-2-035, mi2-bg-3-068).
- TODO(painter, R2): at night the big boulder is too light and its darks too saturated: 23% of its pixels under L* 15 with the darks at C 37, against 54% to 71% and C 9 to 10 in MI2's night rock; the near corner heap's darks are C 39 against C 0 to 10 (vocabulary/rocks.md; mi2-bg-0-004, mi2-bg-0-023, mi2-bg-3-068).
- TODO(painter, R2): at night every lump of the lower-left corner heap is traced by a pale line all round; the rim belongs only on the edges facing the light, 1 to 2 px (vocabulary/rocks.md; mi2-bg-0-023, mi2-bg-0-018, mi2-bg-0-004).
- TODO(painter, R2): the sea rocks left and right of the jetty are lone round domes; rocks in water are leaning wedges in groups of three to six, a big one with small ones before it (vocabulary/rocks.md; mi2-bg-0-004, mi2-bg-0-023).
- TODO(painter, R2): the big boulder by day is flat for the picture's subject rock: 37 colours and 20% lone grain over 40 x 15 px; MI2's middle-distance rock has 75 to 140 colours and 33% to 59% lone grain (vocabulary/rocks.md; mi2-bg-1-058, mi2-bg-2-035, mi2-bg-2-037).
- IDEA(painter): keep Keri's pale shingle, but break its even scatter of same-built ovals: pebbles unlike in size and spacing, the biggest along the waterline, thinning toward the near dark band (vocabulary/rocks.md; mi2-bg-1-051, mi2-bg-1-052).

**Water**
- TODO(painter, R2): the far band of the sea is 6 flat colours with no grain; MI2's far band is about 8 main tones of short dashes with some grain, about 7% lone (vocabulary/water.md; mi2-bg-2-028, mi2-bg-1-081).
- TODO(painter, R2): the bay's body reads as one-pixel noise, not level dashes: checkerboards 10%, lone grain 28% to 46%; MI2's sea is 1 px dashes that grow toward the viewer, checkerboards 0.5% to 2.9%, lone 7% to 29% (vocabulary/water.md; mi2-bg-2-028, mi2-bg-1-081, mi2-bg-3-069).
- TODO(painter, R2): the reflections under the legs are thin dashes of black and teal-black about 10 rows long; MI2's are blobs 2 to 3 rows tall stepping 20 to 25 rows down, in the wood's own dark browns at L* 5 to 20 (vocabulary/water.md; mi2-bg-2-028).
- TODO(painter, R2): at night the far band of the sea is near-black (L* about 12) for a dozen rows and more under a sky of L* 62; the shared night keeps one dark line at the horizon and then lies lighter, so narrow the scene's own band to that line (vocabulary/water.md; mi2-bg-0-023, mi2-bg-0-004).
- TODO(painter, R2): the moon on the water is a cloud of single cream dots right of the hut; MI2 lays a glitter band of pale level dashes along the horizon (vocabulary/water.md; mi2-bg-0-004, mi1-screen-4-061).
- IDEA(painter): drop the white bar at each leg's waterline: foam stands only where surf breaks or a hull moves; still legs get swirls and dark reflections (vocabulary/water.md; mi2-bg-2-028, mi2-bg-1-081, mi2-bg-0-024).

**Sky**
- TODO(painter, R2): over the sky the halo is a deep orange ring (L* about 57, C about 82) on navy; MI2's halo over sky is pale cream (L* 68 to 71, C 37 to 51), and far off the sky round a lamp lightens to a cyan ring 2 to 4 px (vocabulary/sky.md; mi2-bg-0-007, mi2-bg-0-014).
- IDEA(painter): the moon's halo is a solid ring 3 to 4 fine pixels wide; MI1 draws its small moon bare with a 1 px greyer rim, MI2 draws none and shows the moon by its light. Try a bare disc (vocabulary/sky.md; mi1-screen-1-002, mi2-bg-0-016).
- IDEA(painter): a 1-row pale line on the far sea on the moon's side at night (L* about 85) in place of the near-black far band (vocabulary/sky.md; mi2-bg-0-016).

**Props**
- TODO(painter, R2): the leaning mooring post at the right edge is lit mid-brown with the jetty's detail; a near-frame post outdoors is a dark shape (median L* 3 to 15) with one pale rim on the sky side and soft steps (vocabulary/props.md; mi2-bg-2-027, mi2-bg-0-023).
- TODO(painter, R2): the barrel on the near planks is straight-sided with pale grey hoops; a barrel bellies 1 to 2 px each side at mid height, its hoops near-black and bowed with the curve, one vertical sheen stripe a quarter in from the lit edge (vocabulary/props.md; mi2-bg-1-047, mi2-bg-0-015, mi2-bg-1-057).
- TODO(painter, R2): the lantern's lower panes are orange-yellow at night (C 69); lit glass is near-white cream (L* 86 to 100, C under 40) with the bars across it, the orange only a 1 to 2 px ring (vocabulary/props.md; mi2-bg-0-007, mi2-bg-0-014).
- IDEA(painter): the hanging board's arm on the mooring post is a straight bar with a square corner: end it in a curl 4 to 8 px across and tilt the board 8 to 15 degrees, as signs hang in the wharf town (vocabulary/props.md; mi2-bg-0-007, mi2-bg-0-014).
- IDEA(painter): the rope lashed round the mooring post as diagonal bands about 3 px wide, light and dark in turn, in place of level ochre bands (vocabulary/props.md; mi2-bg-0-023).

**Ground**
- IDEA(painter): violet cast shade (h 300 to 326, C 20 to 45, in horizontal blotches) under and beside the near jetty's legs and the mooring post on the lit shingle by day; the shingle's shade is C about 6 now (vocabulary/ground.md; mi2-bg-1-046, mi2-bg-1-054, mi2-bg-2-027).

Trees, bushes and furniture hardly appear here; nothing from those studies.
