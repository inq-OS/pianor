---
title: "Scene: the grassy knoll: notes, what was noticed, improvement tips"
---
# Scene: the grassy knoll: notes, what was noticed, improvement tips

These notes are what the agent saw on the reference pictures. They may be wrong, and nobody has confirmed them. The pictures stay out of the repository ([docs/keri.md](../keri.md) section 6); they are named by their file number; input-log items 14 to 17 (section 4 there) are files 18 to 21.

## What it is

The first scene: a grassy knoll with a bonfire place (just embers and smoke left), between the warden's house and the lighthouse. It is level 1, so open from the start, and its place on the map is a ring of stones with embers and a thread of smoke. The picture is [ft_1_19.AC9](../features/ft_1_19-scenes-on-keri.md); the rules are in [d113](../decisions/game.md#d113) and the picture's manner in [d111](../decisions/art.md#d111). Its place in the world model (x -50, y -2 metres from the lighthouse) was set by eye from a marker on the photographs and is good to about 15 m.

## Sources

Input log items 14, 15 and 16 (drone and ground photographs with the knoll marked), 17 (the knoll's feel) and 3 to 6 (the drone photographs for colours).

## Direction for the picture

- 2D pixel art in the Monkey Island 2 manner, with soul, depth and quirkiness, never photorealistic or pushed towards 3D; the model for how a knoll is shown is that game's grassy knoll: a round hill under a starry sky, its body painted with long sweeps that follow its roundness, crooked things on its top, a strip of verbs below. More of the sea shows than of the land.
- No one stands in it but Puuvaim in his tree; the picture stays clean. The right side is open sea, with nothing standing at the right edge.
- The clouds are curls and swirls, never two alike, drawn after Monkey Island 3's skies (d111; the studied pictures and a note of the rules are in `style-reference-mi3/`): each cloud one stroke with a fine tail, a fattening streamer and a solid rolled head, no outline, two big fat ones behind three long thin ones, small ones low over the sea, all heads leading to the left as the wind of this view blows.
- The grass is alive, as Monkey Island 2 paints it: never a flat ground with tufts all or nothing, but every step between (see "How the picture is made").
- The knoll is not symmetric: the land carries on to the left edge level with the top and does not drop off; a hedge of dog roses (kibuvits) closes the lower left corner, taller and thicker than a bush, since the wild dog rose grows at least 3 m high; the land right-back is rocky shore.
- The fire circle is no perfect circle: trampled ground and a few crooked logs to sit on, never straight sawn ones, as round the campfire in the 1991 game's opening ("The fire place" below). Firewood is stacked at the fireplace.
- The knoll is a plateau that rises gradually from the house; its ground is rocky but soft with moss and low meadow plants, and an outdoor gym stands between the well house and the fireplace. Seen from the house, the sea's waterline meets the fireplace. The plateau cuts off abruptly with a drop to a rocky shore, where one could sit on the edge and hang one's feet over it; this picture shows no sharp cut or wedge of it: on the right the plateau's edge leads off down to the right with no step, grass standing high at the right edge and the shore a strip between it and the water. The grass just ends over the shingle, ragged with tufts and a few stones, the shingle beside it in a little shade, with no earth face. A broken dark turf line runs along the lip with tufts over it; shore stones lie in three hard bands, darker under the bank; patches of loose gravel and dry gold show in the turf; at night a warm pool of the embers' light glows from the ring's middle and falls off fast over the ground, while the ring's stones and the logs are lit further out, only on the side that faces the fire.
- The lighthouse is behind this view; any view of the knoll that shows it (the second view below, the beam at night) paints it grand.
- The worn path, the boulder and the dry stems are the painter's and open to the maintainer's review.

## Noticed on the reference pictures

State: `drawn` (it is in the scene or its map place), `not drawn`, or `unsure`.

| What | On which picture | State |
|---|---|---|
| Tall wind-blown grass, dry gold and green | 21 | drawn nearest the viewer (blades of every height, gold mixed into the green, bent by a gust through eight looks); the rest of the plateau is low meadow, as described |
| A plateau that rises gently from the house and breaks off over a rocky shore; rocky ground, moss, low meadow plants | the description and photographs | drawn (the lip across the picture with the sea over it; on the right the edge leads off down to the right with no step, the grass ending over the shingle with no bank drawn; flat stones sunk in the turf, moss cushions, small white and yellow flowers) |
| Firewood stacked at the fireplace | the description and photographs | not drawn (art review) |
| Red slat chairs by the fireplace | photograph 3 | not drawn: the logs stand for the seats; `KERI-TODO`: ask the maintainer whether the chairs are wanted |
| Small white flowers among the grass | 21 | drawn |
| A stone at the lower left | 21 | not drawn: the art review found the boulder a sticker that pulled the eye into the corner; the tall roses close that corner now, and stones lie all over the plateau |
| Bushes left and right at the shore | 21 | drawn on the left, behind the ground that carries on; the right one was taken out, since the land right-back is rocky shore |
| Dog roses (kibuvits) | the description (at least 3 m high) | drawn (a thicket taller than the viewer up the left side, over the horizon at the edge; pink flowers and red hips). `KERI-TODO`: which rose grows on Keri and where; the thicket's place is the painter's |
| Rocky shore right-back of the knoll | the description | drawn (a strip below the plateau's right edge: slabs, shingle and boulders from the grass to the water) |
| Red-brown stalks (dock or sorrel) by the shore | 21 | not drawn: they read as fence posts (art review) |
| The shore and a choppy sea with white caps; the view from the knoll is to the sea | 21 | drawn: the sea is a wide band across the whole picture, with white caps, glints and surf on a shingle shore with boulders |
| A ship far out on the horizon | 21 | drawn (a small dark hull, left of the middle) |
| An overcast sky | 21 | not drawn: the sky is the hour's sky (ft_1_14) |
| The knoll lies between the warden's house and the lighthouse, south of the path | 18, 19, 20 | drawn (the scene's place in the world model; the map's fire place) |
| A concrete path fork by a green hut near the knoll | 20 | not drawn: it lies behind the viewer |
| The red shed and the wood shed by the lighthouse | 18, 19 | not drawn: they are left of the view now |
| The letter D in the sea south of the knoll, with a red line | 19 | unsure: meaning not known; ask the maintainer |

## How the picture is made

The grass and the bushes are painted by the painter's kit (d124; `src/game/ui/pixel/keri/kit/grass.ts` and `bushes.ts`), lifted out of this scene's painter because they are the model for every scene (grass, bushes and foliage of the knoll). The scene keeps where things go: its ground for the kit (`KnollPainter.ground`: the plateau's crest, how far down a pixel is, its light, the trodden place round the fire, the stones that cover the turf), the rows of clumps, the corner's roses and stems, the stones in the turf (`flags()`), the logs and the fire ring. The lift left the picture as it was at every hour, frame for frame, except one rose flower at the thicket's top edge: a flower now opens only among the thicket's own leaves, not where the shore's bush behind it happens to share their green.

The tree that overhangs the plateau from the left is not on Keri: it is added in the manner of the first Monkey Island 2 picture. It stood hidden too far left behind the roses: its trunk, the dry stems before it and Puuvaim's face moved 28 fine pixels right, so the twisted trunk stands out against the sea; the crown's far reach over the plateau stayed short of the fire's smoke. It is the knoll's own, not a kit type: a twisted trunk out of the roses, one long limb sagging over the plateau and a crown of flat dark tiers lit on top, with the sky between them. How it is painted: `projects/painter/artists-notes/trees.md`; the departure is listed in `docs/keri.md` section 9.

Pixel art painted when the game is built (d111; `src/game/ui/pixel/keri/knollPicture.ts`): small things in flat tones, and what shades off (the sky, the sea, the plateau's body, the stones) through the whole run of its material in bands and streaks, mixed between neighbours with a scattered grain, never an ordered dither (the art review measured our checkerboards at 5 to 9 times MI2's, whose backgrounds are scanned paint). Back to front: the sky with its clouds, each one stroke that rolls up into a head (d111), the sea with wave strokes, the rocky shore below the cut and the top of its bank, the plateau with its stones, moss, low meadow and grass, the fire ring by the lip, then the overhanging tree, the dog roses and the dry stems near the viewer. Its colours are Keri's shared palette (`keri/keriPalette.ts`, d111): named runs of grass, stone, shingle, sea and the rest, each with colours between its named tones so that no step of lightness is over 8 L* (201 colours with the game's own), and the four hours. The hour changes the colours, not the drawing; the night adds the moon, stars and the moon's glints on the water.

From the world model come only two things (`src/core/layout/knoll.ts`): the way the viewer looks, south-south-west, where the shore is nearest (about 40 m), and where the water's edge lies in each column of the picture, so the bay is the real one. No house stands that way. The knoll's shape is the given description drawn by the painter (`KNOLL_PLATEAU`): a plateau the viewer stands on, the ground rising gently to a lip that runs across the picture a little higher by the fire, never ruled, with the sea straight over it (you could sit on the lip with your feet over the edge); on the left it carries on to the edge (the red line drawn on it); past its shoulder on the right it breaks off at once, and its side runs down toward the viewer over the rocky shore. It replaced a round hill, as a child would draw it, that the reference photographs showed was not the knoll.

**The grass** (after three reference examples). What they share, looked at enlarged: no part of the ground is one flat tone; the field is broken marks of one to three pixels in many tones of one run (measured by the thread "Find math patterns in MI2 art": 16 to 35 tones in a patch, a colour running 1.3 to 1.6 pixels before it changes); the ground rises and dips in swells, each with a pale top over the dark foot of the one behind it, and every edge is ragged with blade tips; dry and earth colours are mixed into the green; single tall blades are few and stand out of the mass without a foot of their own. Ours had a smooth body of two or three tones with tufts set on it, each on a brown block. Now: under everything the body's tones with low swells in them (`SWELL`: a light top, a shaded hollow behind); over it one short blade beside the other, each a few places up or down the run from the ground it stands on, 2 pixels long by the crest and longer toward the viewer, shortest on the lawn the feet keep down round the fire; gold blades among the green everywhere and most of the blades where the grass is dry; then the tufts, of every height from just over the grass to a tall one, most of them low, with a line of shade for a foot. Measured the same way after the repaint: 16 to 20 tones in a patch, a colour running 1.3 to 1.7 pixels across. The blades stand still; the tufts bend with the wind.

**The fire place** (after the campfire example). What the example shows, looked at enlarged: the bare ground is no figure, its edge runs in and out and the grass leans in over it; the logs are found trunks, each crooked its own way, thick at one end and thin at the other, with no line round them: a pale worn streak along the top, warm wood under it, dark below, and a deep shade on the ground on the side away from the fire; an end is a dark hollow with a light rim, never a clean sawn face. Ours: the trodden ground (`clearing`) has lobes and a ragged edge, the ground is scuffed bare before the logs (the worn path the painter had added was taken out: a path is for the maintainer to tell, rule 14); the grass by the bare ground is dry and trampled; the ring's stones sit off the round and two have rolled out. Four logs (`KNOLL_LOGS`, drawn by `log`): one behind the fire by the lip, one left, one right, a short one in front, each with its own bend, taper and branch stub. `KERI-TODO`: what people really sit on by the fire on Keri (driftwood, sawn rounds, a bench).

Corners (d111): upper left, tall dry stems with seed heads before a thicket of dog roses that stands up the whole left side; the right side is open to the sky and the sea (a tall bush stood there first; it was awkward, and nothing has to stand there); below, dark grass that stands between the viewer and the picture.

What moves (the scenes are dynamic), with the motion every painted place shares (`paint/motion.ts`, `paint/smoke.ts`, `windMotion.ts`; [art-direction.md](../art-direction.md) rule 17):

- a gust that runs over the plateau to the left, the way the wind blows: eight looks of the grass, the stems, the sea and the gulls in a loop, the whole loop in 4.4 s on a calm day, 2.7 s in a breeze and 1.1 s in a storm. A calm day was still at first, which read as no movement at all: about one day in four is calm, so a calm now breathes slowly instead (AX-3 provisional, `windMotion.ts`). In the sea each row of wave strokes rocks on its own beat, the caps come and go, the glints twinkle each on its own beat and the surf breathes;
- the clouds, each its own picture over the bare sky, drifting to the left behind the stems and gulls (what stands before the sky in each look is laid over them), the nearer ones higher in the sky faster. The day picks where each starts, a row a little higher than painted, its own pace round the wind's and how many show (at least five, the big ones first; every one in a storm), since the clouds' movement, pattern and placement vary, especially once different weathers are considered. AX-3 provisional until the weather sets the cover;
- the embers (three strengths) and their light on the stones (stronger at night);
- the smoke: one thin thread, not puffs (more like a thin vine than puffs of balls), one pixel over the embers and winding wider as it rises, bent east toward its top by the wind, broken into rising pieces at its end; an 8 s loop.

The clouds' shapes were changed with it: the two top ones looked like inverses of each other and their proportions felt off (one rolled its head down and swept its tail up, the other the other way, both small heads on long tails). Of three sketches, A was picked: the left one a short heap with its bulk in the middle, the right one a long cloud that waves once with a curl breaking forward; the long one over the stems was made the same way (rises and falls once, a fuller head, a blunter tail). Every cloud still keeps rule 13's measures.

One thing the two sources disagree on: on the orthophoto the grass ends 10 to 20 m south of the knoll and bare stone lies between it and the water; on photograph 21 grass reaches almost to the shore. The picture followed the photograph at first, but the land right-back is rocky shore; now it is stone there and meadow on the left.

## Improvement tips (not built; the maintainer picks)

- Something crooked and of the place on the plateau, as the tombstones are on the reference screenshot: a driftwood log as a seat, a weathered post, a net float. Only what really lies there.
- The lighthouse beam sweeping over the sea at night.
- White caps only at wind 2 and 3 (today the sea has them at every wind; the grass, the clouds and the smoke already follow the wind).
- An overcast look, as on the reference photograph, on some days: the clouds' cover already varies by day, so the weather would only set it (and perhaps a darker cloud set).
- A second view from the knoll turned toward the lighthouse (it must be grand).
- Characters of Keri peeking from the tall grass rather than standing in the open (`KERI-TODO`: who they are).
- The room in the same manner, if one manner is chosen for all pictures (it is a lit set today).
- The fire's light (the pick in the consistency review: light and heat after the docks' lantern, checked against Woodtick): it lands only on what is lit already and falls off fast; a pixel warms by how high it sits in its own run and how near it is to the fire's middle, so the ring glows from its middle; a ring stone takes the light only on the side that faces the fire (orange splashed over every stone of the ring reads as lava), in steps of the ember run with no dither. At night it takes stone, shingle, dry grass, earth and ash; by day, dawn and dusk only earth and ash.

## From the MI subject studies

What the subject studies of the 1991 game (projects/painter/vocabulary/) find in this picture. Sizes are at MI2's 320-wide pixels (double them for ours).

**Sky and the shared hours**
- TODO(painter, R2): the night sky is a steady ramp from L* 5 at the top to 27 at the horizon, C 15 to 30, with no glow band; MI2's night top is L* 14 to 26 and lightens to a band of L* 35 to 69 low in the sky (behind the hill in mi2-bg-0-017), C 34 to 56. The cause is `KERI_HOURS` in `keriPalette.ts`, so every scene changes with it: ask the architect whether to move `night.sky` to MI2's night, lift `night.sea[0]` so the night sea starts lighter than the sky at the horizon (it is darker in every scene), lower the day's `cloud[0]` (pure white) to L* 90 to 95 with a touch of blue, and give the day horizon (L* 88, C 15) more blue (MI2 L* 60 to 81, C 25 to 38) (vocabulary/sky.md, water.md; mi2-bg-0-017, mi2-bg-0-109, mi2-bg-0-023, mi2-bg-2-028).
- TODO(painter, R2): the stars are about 7 times too dense (one per about 45 px) and 84% are a single fine pixel; MI2 has one per 300 to 370 px, half of them 3 x 3 crosses with a near-white centre, in loose clusters of 2 to 4 (vocabulary/sky.md; mi2-bg-0-017, mi2-bg-0-109).
- TODO(painter, R2): at night only 0.9% of the knoll below the horizon is lighter than L* 70; in MI2 the moon lights 2% to 12% of the land as broad pale-blue tops (the hill's crest, the stone tops), not rims (vocabulary/sky.md; mi2-bg-0-017, mi2-bg-0-016, mi2-bg-0-109).
- IDEA(painter): a pale glow band low in the night sky over the sea, right of the tree, where the stars thin out and stop at about L* 35, as behind MI2's knoll (vocabulary/sky.md; mi2-bg-0-017, mi2-bg-0-023).

**The tree**
- TODO(painter, R2): the crown is too smooth to read as paint: each tier is level bands of 6 greens, 9 colours cover 90% of it, 12% lone grain, drips evenly spaced along each underside; MI2's near crowns have 23 to 32 colours for 90%, 32% to 63% lone grain, hooked tufts of 2 to 4 px at uneven gaps (vocabulary/plants.md; mi2-bg-1-061, mi2-bg-1-047, mi2-bg-0-004).
- TODO(painter, R2): the trunk goes straight into the bottom tier, with no fork and no limbs between the tiers; MI2's trunk forks at 30% to 45% of the height into 3 or 4 limbs seen in the gaps between the plates, a long limb under the crown, sky between (vocabulary/plants.md; mi2-bg-1-047, mi2-bg-0-004, mi2-bg-0-020).
- TODO(painter, R2): the tiers' top edges are rows of upright 1 px blades that read as grass on a shelf, and no sky shows through the crown; MI2's leaf lumps touch the sky with 1 to 2 px notches and 4 to 10 ragged sky holes of 2 to 8 px near the edge and under the limbs (vocabulary/plants.md; mi2-bg-1-061, mi2-bg-1-046, mi2-bg-1-047).
- TODO(painter, R2): by night the crown's lights are teal (h 189 to 202, C 20) on about 5% of it and its near-blacks strongly blue (C 36 to 46); MI2's night leaf has near-blacks at C 4 to 18 and lit tops in royal blue (h 285 to 295, C 43 to 62) rising to pale cyan, as dabs over 10% to 15% of the crown on the top and the moon's side (vocabulary/plants.md; mi2-bg-0-004, mi2-bg-0-017, mi2-bg-0-016).
- IDEA(painter): turn the leaf hue as it lightens: ours stays at h 140 to 151 with a single top at 132; MI2 runs from plum-black (h 324 to 348) through green to yellow-green (h 115 to 126) at L* 55 to 70, the very top greying a little (vocabulary/plants.md; mi2-bg-1-061, mi2-bg-1-047).
- IDEA(painter): a grey trunk in place of the warm brown one: MI2's broadleaf trunks are mauve-grey, teal or blue-grey, half lit by day; brown is for palms. The house recipe asks for green-brown, so the maintainer chooses (vocabulary/plants.md; mi2-bg-1-060, mi2-bg-1-061, mi2-bg-4-097).

**Bushes**
- TODO(painter, R2): the rose thicket carries about 170 pink and red specks of 1 to 3 px spread down into its darkest lower half; MI2 leaves a leaf mass without flowers, or sets 4 to 6 large ones (8 to 12 px) in one clump. Keep Keri's roses in bloom, as a few larger flowers grouped on the lit upper edge (vocabulary/plants.md; mi2-bg-2-041, mi2-bg-4-096, mi2-bg-4-097).
- TODO(painter, R2): the thicket's darkest tone is a teal green (L* 11, C 13, h 162), and neutral near-black is 2.6% of the frame; MI2's darkest inside of foliage is a neutral near-black (L* 2 to 10, C under 6) (vocabulary/plants.md; mi2-bg-4-096, mi2-bg-4-098, mi2-bg-2-035).
- TODO(painter, R2): by night the thicket is a blank (82% under L* 15) while its pink specks stay pink; night foliage keeps dabs of two or three blues on the upper edges of each heap, rims where it meets the sky, and no colour but the goal's warm accent (vocabulary/plants.md; mi2-bg-0-004, mi2-bg-0-016, mi2-bg-0-109).
- IDEA(painter): a longer green run for the kit's bush (ours five tones; MI2 8 to 12 main steps and 34 to 110 greens a room), and a run warmer by 10 to 15 degrees in the light; both change the recipe's five tones, so check Keri's photographs first (vocabulary/plants.md; mi2-bg-4-096, mi2-bg-1-060).
- IDEA(painter): soften the edge of the thicket's lower half, where it frames the picture, into a 2 to 4 px ramp held at one flat dark tone, as MI2 paints its nearest leaves out of focus (vocabulary/plants.md; mi2-bg-1-051, mi2-bg-2-035, mi2-bg-1-061).

**Grass and ground**
- TODO(painter, R2): at night the plateau's lit grass stays green (h 134 at L* 35 to 50); MI2's night ground runs from violet in the dark (h 292 to 311) to cyan-blue at the lit end (259 to 269). Part of the shared hour grade (vocabulary/plants.md; mi2-bg-0-017, mi2-bg-0-016).
- TODO(painter, R2): the trodden earth round the fire ring is grey-brown at C 9 to 25 in 16 colours; MI2's bare earth sits at C 30 to 40 by day and up to 69 with 106 colours by a fire (vocabulary/ground.md; mi2-bg-4-086, mi2-bg-0-005).
- IDEA(painter): a longer grass run: 17 greens in a 390 x 100 box against MI2's 34 to 86 in an 80 x 30 piece; the hue turn already matches (vocabulary/plants.md; mi2-bg-1-058, mi2-bg-2-038).
- IDEA(painter): violet shade (h 300 to 326, C 20 to 45) where the logs, the ring stones and the tree cast it by day on earth and turf (vocabulary/ground.md; mi2-bg-1-046, mi2-bg-1-054, mi2-bg-1-047).
- IDEA(painter): let the plateau stay level or lighten toward the bottom edge (it now falls from L* 56 to 33), the near dark coming from the dark corner grass only, as MI2's walkable ground does (vocabulary/ground.md; mi2-bg-1-047, mi2-bg-2-038).

**Rocks**
- TODO(painter, R2): the flat stones in the turf have no dark foot and no darker grass under them; MI2 lays blades 2 to 5 px over a stone's foot and darkens the grass for 6 to 8 rows under it (vocabulary/rocks.md; mi2-bg-2-038, mi2-bg-0-004).
- TODO(painter, R2): at night the turf stones stay mid-light (median L* 41, none under 15) and read as pale patches; MI2's night rock is mostly dark with a 1 to 2 px pale rim on its lit edges (vocabulary/rocks.md; mi2-bg-0-004, mi2-bg-0-023).
- TODO(painter, R2): the fire ring's stones are all one size and one round build; no two alike, about 3 to 1 between the biggest and the smallest (vocabulary/rocks.md; mi2-bg-0-004, mi2-bg-2-035).
- TODO(painter, R2): the rocky shore right-back is a fine grey scatter of one build of lump (16 colours, 11% lone) with a black notch under the stone on the horizon; MI2's far rock in the sea is dark teeth with a 1 px rim, its middle-distance rock 33% to 59% lone grain (vocabulary/rocks.md; mi2-bg-0-020, mi2-bg-3-068, mi2-bg-1-051).
- IDEA(painter): a few yellow-green lichen patches (a pixel to about 7 px) on the lit tops of the larger turf stones only, as on the grey cliff's ledges (vocabulary/rocks.md; mi2-bg-1-058).

**Water**
- TODO(painter, R2): the sea strip holds 10 colours in a 160 x 40 patch, 2 per row; MI2's water areas hold 30 to 75 (vocabulary/water.md; mi2-bg-2-028, mi2-bg-1-081, mi2-bg-2-038).
- TODO(painter, R2): the dark band under the horizon is 1 row deep, with the sea lightening below it; MI2's dark far band is 10 to 34 rows deep. Widen it, or take the other order, palest far and darkening toward the viewer, which fits a far sea seen from a height (vocabulary/water.md; mi2-bg-1-081, mi2-bg-2-028, mi2-bg-2-038).
- TODO(painter, R2): the sun's glints by day and the moon's by night are scattered single dots in a column; MI2 lays light on water as pale level dashes 1 px thick, and the moon as a glitter band along the horizon (vocabulary/water.md; mi2-bg-1-081, mi2-bg-2-038, mi2-bg-0-004).
- IDEA(painter): under the 1 px foam line of the shingle shore on the right, a strip of wet stones 2 to 5 px tall, 15 to 25 L* darker than the dry shingle, kept grey (vocabulary/water.md; mi2-bg-2-037, mi2-bg-1-059).

**Furniture and props**
- IDEA(painter): the logs used as seats have grey lit tops (L* 76, C 8); MI2's wood for sitting lightens toward cream-yellow (h 50 to 96, C 30 to 45). KERI-TODO: are the real logs weathered grey? (vocabulary/furniture.md; mi2-bg-0-011, mi2-bg-0-015).
- IDEA(painter): if the improvement tip's weathered post is picked, paint it as a stake: a pale cut top, red-brown below, leaning 5 to 15 degrees its own way, blades over its foot (vocabulary/props.md; mi2-bg-1-047).
