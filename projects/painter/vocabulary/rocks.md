# Rocks

What the 1991 game does with rock, cliff and stone, with MI1, MI3 and Fate of Atlantis as second opinions. Numbers are at the game's own pixel size (320 wide; ours are 640, so halve ours), each **measured** (by script: CIELAB, hue angle h, chroma C; "lone" = pixels unlike all four neighbours; "step" = median L* step between unlike neighbours), **traced** (row by row on one edge) or **by eye** (off a gridded enlargement).

## Five families of rock, each with its own build (mi2-bg-0-004, mi2-bg-1-058, mi2-bg-2-035, mi2-bg-2-037, mi2-bg-1-052)
- Pick the family by the place before drawing a shape: night shore loaves (long leaning lumps with a pale rim, mi2-bg-0-004, mi2-bg-0-023); a grey cliff of angular slabs wider than tall (mi2-bg-1-058, mi2-bg-1-059); warm sandstone blocks with flat lit faces by water (mi2-bg-2-035, mi2-bg-4-085); twisted red-brown rods and fingers round a cave (mi2-bg-2-037); pitted round cobbles piled on a bank (mi2-bg-1-052). By eye.
- A picture's subject rock is one family; only the near corner rocks may differ, in shape and hue (the waterfall's sandstone blocks with blue-violet round boulders in both lower corners, mi2-bg-2-035).
- A lone boulder or small rock is one mass with creases or facets, not a heap of lumps; a heap is several separate rocks overlapping (mi2-bg-4-085, mi2-bg-2-035, mi2-bg-0-023).

## Night shore loaves and heaps (mi2-bg-0-004, mi2-bg-0-023, mi2-bg-0-018, mi2-screen-0-009)
- Each rock is a long loaf or rounded wedge that leans, 15 to 50 px long, several nested and overlapping, all leaning the same way; the near ones in a corner are about one figure wide (about 48 x 36 px against figures of about 42, by eye).
- Most of the rock is dark: 54% to 71% of a night rock's pixels are under L* 15 (measured). The lit part is a top plane plus a pale rim, not equal bands stacked by height.
- The rim is 1 to 2 px along the edges facing the moon (90th percentile 5 px where it widens into a lit top plane; measured, mi2-bg-0-023). No rim on the side away from the light: the shade side runs into the dark between rocks.
- 30 to 50 colours on a rock of 25 x 25 px, lone grain 33% to 43%, steps 3.5 to 5.9 L* (measured, mi2-bg-0-004): night rock is grainy but in smaller steps than day rock.
- A natural arch is two thick legs and one leaning top slab, banded with long strokes along its length, sky and pale water seen through it (by eye, mi2-bg-0-004 right end).
- Ours: `docksPicture.ts` `boulder()` paints heaped lumps in three flat bands with dark seams and an ink outline round each lump (pass 3). `knollPicture.ts` paints its stones as one speckled grey run.

## Grey cliff of slabs under a grass cap (mi2-bg-1-058, mi2-screen-2-061, mi2-bg-1-059, mi2-bg-2-038)
- The face is angular, faceted blocks wider than tall: width median 12 px (90th percentile 45), height median 6 (90th percentile 25), measured between seams. Never rounded.
- Seams 1 px (75th percentile 2 to 3, up to 4 under an overhanging ledge; measured), running mostly level or tilted 10 to 20 degrees, with shorter vertical cracks between (by eye).
- Lit pale: median L* 53 (5th to 95th percentile 21 to 84), 140 colours in 130 x 70 px, lone grain 48%, step 7.5 L*; the lit faces reach near-white grey (measured). Grey rock stays grey, C under 10 at every lightness: the colour is in the stains and the lichen.
- A rust-red stain in the recesses under ledges, about 6% of the face, patches up to about 75 px, h 28 to 35, C 18 to 34 (measured).
- Lichen and moss only here, only on ledge tops: about 4.5% of the face in yellow-green (h 85 to 135); two thirds of the patches are single pixels or pairs, but most lichen pixels lie in a few patches of 7 to 100 px (measured). None on night rock, sandstone or cave rods.
- The grass cap hangs 3 to 6 px over the edge in blade tips, a dark green band of 2 to 4 px under the tips, and 2 to 6 px of near-black under the overhang before the lit face starts (by eye, mi2-bg-1-058, mi2-bg-2-037).
- The lit face is framed by near-black rock at both sides of the picture, dark slabs with only a few lit edges (by eye, mi2-bg-1-058, mi2-bg-1-059).
- From straight above, a sea stack is a long near-black shape (60 to 80 by 20 to 30 px) with pale lavender streaks along its lit side and a grass tuft on top (by eye, mi2-bg-1-059).

## Warm sandstone blocks by water (mi2-bg-2-035, mi2-screen-2-032, mi2-bg-4-085)
- Chunky rounded rectangles 15 to 35 px wide (one to one and a half figures), each with a pale salmon top, an orange-brown front and a dark brown side (by eye).
- About 86 colours in 37 x 55 px, step 7.9 L*, lone grain 33%, half the pixels at L* 35 to 55 (measured, mi2-bg-2-035).
- Seams open into dark pockets: median 2 px, 75th percentile 4, 90th 8 (measured). Wider rock above the blocks is diagonal strata streaks, not blocks (by eye).
- A lone beach boulder is one creased mass about 45 x 22 px, pale pinkish-grey faces, brown in the creases, 75 colours in 40 x 20 px, C 14 to 20 (mi2-bg-4-085).

## Twisted rods round a cave (mi2-bg-2-037, mi2-screen-2-100)
- Twisted fingers and rods 5 to 12 px thick and 20 to 40 px long, each lit on its upper left in pale salmon, red-brown in the middle, near-black between (by eye).
- Half of it dark: 49% under L* 25, 83 colours in 100 x 45 px, lone grain 47%, step 8.1 L* (measured).
- The cave mouth is about two figures tall, the mass about 190 x 60 px against a figure of about 27 (by eye, mi2-screen-2-100).

## Hue turns as the tone lightens (mi2-bg-0-004, mi2-bg-1-058, mi2-bg-2-035, mi2-bg-2-037, mi2-bg-0-007)
- Never shade a rock by darkening one hue. Measured runs, dark to light: night rock h 305 to 309 (violet) to h 245 to 276 (cyan-blue); grey cliff h 330 to 350 (red-violet) to h 135 to 170 (faint green-grey); sandstone h 45 to 50 to h 67; cave rods h 22 (red) through h 44 to 54 to h 68 to 76 (yellow).
- So the shade leans red-violet and the light yellow by day or cyan at night.
- Chroma peaks in the middle tones and falls at both ends: night rock C 34 to 39 at L* 25 to 45 and C 9 to 10 in the darks and lights; sandstone C 51 at L* 35 to 45 and C 25 to 29 at the ends (measured).
- A lantern adds a warm orange rim of 2 to 3 px along the top edge it faces, the face below staying moonlit blue (by eye, mi2-bg-0-007). A pale rock under a lantern can hang in folds: bright vertical tongues 4 to 8 px wide parted by dark blue grooves (mi2-bg-0-007).

## Cracks, pits, barnacles (mi2-bg-4-087, mi2-bg-1-052, mi2-bg-1-065)
- A crack is a dark line 1 to 2 px (median 2, measured) running straight between nodes and branching there, the pieces between 25 to 55 px across, with a 1 px pale lip on one side (by eye, mi2-bg-4-087).
- A jungle cobble is pitted with dark specks of 1 to 3 px, about 9% of its pixels, 12 L* darker than their neighbours (measured, mi2-bg-1-052).
- Under water, ledges carry barnacles as pale rings with a dark centre, 4 to 8 px, in clusters, and weed in tufts (by eye, mi2-bg-1-065, mi2-screen-2-084).

## Rocks standing in water (mi2-bg-0-004, mi2-bg-2-035, mi2-bg-3-068, mi2-bg-0-007, mi2-bg-1-065)
- Every rock in water is a wedge or slab that leans, never a ball: a slanted top plane two tones paler than its faces, one face to the light and one two tones darker.
- They stand in groups of three to six leaning the same way, a big one with small ones before and beside it; single rocks are rare. Sizes in a group run about 3 to 1; no shape repeats.
- The lowest row is the darkest of the rock's own run, with no green weed above the waterline; weed belongs to rock under water (mi2-bg-1-065).
- Wet mid-tones take the water's hue: on a warm rock in a blue pool the lights stay peach (h 60, C 25) while L* 35 to 65 turns violet-grey (h 307 to 330, C 8 to 11) (measured, mi2-bg-2-035).
- In the sea, the water at the foot breaks into short pale strokes on the side the waves come from; in a still pool or stream the water's dashes run up to the rock unchanged (by eye, mi2-bg-0-004, mi2-bg-3-068, mi2-bg-2-035, mi2-bg-1-052).
- Small pool rocks are 4 to 10 px wide, 3 to 6 tall, in pairs or threes, one big and one small (mi2-bg-2-035). Lantern-lit water tints the foot of a pale rock with its own colour (mi2-bg-0-007).
- Ours: the map's rocks follow this (`slab` in `mapPicture.ts`); the kit's boulder is still a heap of round lumps. IDEA(painter): a kit type `slab` for rocks in water, for the docks and the knoll's shore.

## Rocks in grass and in sand (mi2-bg-2-038, mi2-bg-0-004, mi2-bg-4-085, mi2-bg-2-037, mi2-bg-1-059)
- In grass, blades 2 to 5 px high cover the rock's foot, and the grass is darker for 6 to 8 rows under it: about 4 rows of near-black (L* 6) right under the rock, then L* 29 to 45 against 59 to 67 further off (traced, mi2-bg-2-038).
- On sand, the foot is a dark line of 2 to 3 rows (L* 29 to 38), then sand at full light at once, with no spread shadow (traced, mi2-bg-4-085). Small beach rocks are half buried, a dark hollow under one side (mi2-bg-2-037).
- A cast shadow on sand is the same sand turned about 25 degrees redder and about 20 L* darker, chroma kept: lit h 66 to 78, shadow h 36 to 48 at C 34 to 43 (measured, mi2-bg-1-059).

## Pebbles, stepping stones and stone fields (mi2-bg-1-051, mi2-bg-1-052, mi2-bg-0-020)
- Pebbles are sparse dabs of 2 to 5 px in pale grey-blue, gathered along the waterline, with a few rounded stones of 8 to 15 px at the water's edge (mi2-bg-1-051). No MI2 beach is covered with pebbles; a shingle shore that Keri's photographs call for is our density, not MI2's.
- Stepping stones are one row of flat pale ovals 6 to 12 px wide and 3 to 5 tall, lit on top and dark under, unlike in size and spacing (mi2-bg-1-052).
- At night a field of stones is packed near-black facets of 8 to 15 px with 1 px pale edges on their lit sides, bigger toward the viewer (mi2-bg-0-020).

## Caves (mi2-bg-2-037, mi2-bg-0-018, mi2-bg-3-079)
- By day the inside of a cave is dark red-brown, not black: L* under 15 at h 22, C 8 (measured, mi2-bg-2-037). A tunnel mouth in a lit room may be pure black (mi2-bg-3-079).
- A cave at night is near-black masses traced by pale rims 3 to 4 px wide (90th percentile 8 to 11), 68% of the picture under L* 15 (measured, mi2-bg-0-018).

## Near, middle and far (mi2-bg-2-035, mi2-bg-3-068, mi2-bg-3-069, mi2-bg-0-004)
- The middle distance has the most tones and grain: lone grain 33% to 59%, steps 7.5 to 10.4 L*, 75 to 140 colours (measured, mi2-bg-1-058, mi2-bg-2-035, mi2-bg-2-037, mi2-bg-4-085).
- Near corner rocks are big and cut by the frame (50 to 80 px wide), 56% to 85% of their pixels under L* 15, only 26 to 32 colours, lone grain 9% to 14%; they keep a lit rim up to L* 44 and take the scene's shade hue, not the subject rock's (blue-violet h 264 to 292 beside sandstone at h 45 to 50; measured, mi2-bg-2-035, mi2-bg-3-068). A big lit face seen close may be a soft gradient (lone 15%, step 3.0 L*, mi2-bg-4-087).
- Far rocks in the sea are near-black teeth 8 to 15 px wide with a 1 px pale rim and a pale water line at the foot, not lightened with distance (41 colours, 61% under L* 15; measured, mi2-bg-3-068; mi2-bg-3-069, mi2-bg-0-004).
- Far mountains at night are rocky lumps, the lit tops speckled pale in dabs, the slopes dark (mi2-bg-0-109).

## Sizes against the figure and the frame (mi2-screen-2-061, mi2-bg-0-007, mi2-bg-3-068, mi2-bg-4-085, mi2-bg-1-052)
- A cliff face fills about 60% of the frame's height (about 90 of 144 px) with a figure of about 50 px on its top (by eye, mi2-bg-1-058, mi2-screen-2-061).
- A big rock in a wing may fill 80% of the height (mi2-bg-0-007); a near sea stack 35% of a 200 px picture (mi2-bg-3-068).
- A boulder by a path is about half a figure tall and one figure wide (mi2-bg-4-085, mi2-bg-0-004); a jungle cobble a third of a figure, 12 to 20 px (mi2-bg-1-052).

## Rocks on the island maps (mi2-bg-0-002, mi2-bg-1-045, mi2-bg-2-026)
- No two rocks of a map are alike: a low flat one, a tooth, a pair, a stack; sizes from a few pixels to one stack as tall as a house of the map's town. The absurdly oversized one is the one to keep.
- An islet is a flat-topped stack: a green cap, a vertical face of grey-brown or red-brown strokes, a dark foot (mi2-bg-1-045, mi2-bg-2-026); at night the coast cliffs are pale grey-blue with green tints, lit on their sea faces (mi2-bg-0-002).
- No ring lies round a rock: a pale halo of shallows and one or two short pale arcs or broken dark wavy strokes, of unlike length at unlike distances (mi2-bg-0-002, mi2-bg-1-045).
- A foot is never one level row: it is ragged, lifts at its ends and is the rock's darkest part.
- A rock near a place is part of the shore (a head of a reef with small ones about it), never a lone stone off it.
- Ours: `rock`, `slab`, `ripples` and `giantRock` in `mapPicture.ts` (five builds by seed, tint and weed by seed).

## What the other shelves do differently (mi1-bg-2-seesaw, mi1-bg-2-fork, mi3-bg-part1-020, mi3-bg-part3-003, indy4-screen-20230603-174851)
- MI1 (EGA): angular polyhedra in 4 to 11 colours with 41% to 66% checkerboard dither and steps of 24 L*, edged in black (measured); MI2 rock has 0.6% to 2.4% checkerboards. Take MI1's shapes (the long layered slab, the stepping stones of mi1-bg-2-fork), never its dither.
- MI3: smooth cel gradients (step 2.2 to 2.3 L*, lone 18% to 29%), C 13 or less, a black ink line round each mass, tall pointed spires and volcanic rock pitted with round holes (mi3-bg-part1-020, mi3-bg-part3-003, mi3-bg-part3-024). Not in an MI2-manner place.
- Fate of Atlantis: plausible grey megalith slabs and caves lit by a blue rim on the near edges (indy4-screen-20230603-174827, indy4-screen-20230603-174851): a lesson for a cave's rim light only.

## Ours
- TODO(painter, R2): give the knoll's stones and the corner rocks of other pictures the hue turn, the dark share and the rim on the lit side only, as above (the aim of about 70 percent of MI2, docs/art-direction.md section 1).
- TODO(painter, R2): tag the MI2 cliff rooms `cliff` (mi2-bg-1-058, mi2-bg-2-037, mi2-bg-1-059) and the rooms with rock that lack `rock` (mi2-bg-1-052, mi2-bg-2-038, mi2-bg-4-085, mi2-bg-1-051, mi2-bg-0-020, mi2-bg-4-087), so `find --tags cliff` and `--tags rock` return them.
