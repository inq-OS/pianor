# Plants

Grass, trees, bushes and foliage in the 1991 game, with MI1, MI3 and Fate of Atlantis as second opinions. Sand, earth, paths and paving are in [ground.md](ground.md). Numbers are at the game's own pixel size (320 x 144; screens squeezed back to 320 x 200; ours are 640 wide, so halve ours); the figure is about 47 px. Each number is **measured** (by script: CIELAB, hue h, chroma C; "lone" = pixels unlike all four neighbours), **traced** (row by row on one edge) or **by eye** (off a gridded enlargement). Keri is a real island: the tropical plants of the game are lessons in shape and colour, never plants to put on Keri.

## Grass

### A lawn by day is one lit plane of soft patches (mi2-bg-1-058, mi2-bg-2-038, mi2-bg-1-047, mi2-bg-4-086, mi2-bg-2-036)
- Soft patches 10 to 40 px across of a lit yellow-green and a mid green, joined by grain (by eye); median L* 62 to 73 (measured).
- Marks are few: pixels 10 L* or more off their 15 px surroundings cover 6% to 15% (darker) and 2% to 10% (lighter) of a lit lawn, as blobs of median 3 x 2 px, 1 in 10 up to 10 x 8 (measured). The busiest lawn, mi2-bg-2-036, reaches about 30% each way.
- Blobs, not upright blades: lightness runs only 1.1 to 1.2 times longer across than down (measured).
- Grain: 26% to 42% lone, runs of one colour 1.4 to 1.6 px (measured).
- The hue turns yellower as it lightens, about 25 degrees over 60 L*: darks (L* 10 to 30) h 129 to 150, mids h 118 to 127, lights (L* 70 to 85) h 115 to 120 (measured over 10 lawns). Chroma peaks at L* 60 to 80 (C 55 to 68) and falls to C 14 to 27 in the darks.
- 34 to 86 colours in an 80 x 30 px piece, 4 to 17 in each 10 L* band (measured).
- No gold in a day lawn: hues 60 to 100 with C over 30 cover 0% to 2.5% (measured). Gold and cream grass is long grass lit by a fire (mi2-bg-0-005).
- Shade lies in long soft bands across the slope, 8 to 20 rows deep and not parallel, not in swells (mi2-bg-1-058: lit 74 to 84, a band at 61, lit again, a deeper band at 34 to 45; measured). A lawn turns blue-green where shaded (mi2-bg-2-036).
- Under a canopy the lawn is dark (median L* 19 to 31) with soft lit flecks 15 to 40 px wide and 3 to 6 px tall (mi2-bg-1-060, mi2-bg-1-052).
- A lawn marked out for a game: chalk lines pale and soft (L* about 80, C about 21), lanes about a figure wide, stakes casting violet dabs (mi2-bg-1-047).

### Night hills: an abrupt crest, a slow fade, a flat hollow (mi2-bg-0-017, mi2-bg-0-016)
- Each swell steps up sharply at its crest and fades slowly downhill: 20 L* over 2 rows, back down over 16 to 20 (mi2-bg-0-017); 42 L* over 10 rows (mi2-bg-0-016) (traced). The hollow stays flat dark for 6 to 16 rows. Swells are unequal (one about 54 rows crest to crest, the next cut by the frame).
- The crest has a fuzzy top: a fringe of 1 px upright ticks 1 to 3 px tall (mi2-bg-0-017).
- The hue turns from violet in the darks (h 292 to 311) to cyan-blue in the lights (h 259 to 269); chroma peaks at 52 to 62 around L* 30 to 45 (measured).
- 109 to 160 colours in the ground of one night room, 10 to 26 per 10 L* band (measured): not three or four blues, but three or four value bands each a long run.
- Marks: long soft streaks 10 to 40 px by 2 to 4 along the contour (mi2-bg-0-016), or a fine grain with no direction (mi2-bg-0-017).
- 3 to 5 pale tufts per screen stand on the open slope where a lit crest meets a dark hollow: 3 to 5 blades 1 px wide and 6 to 10 tall, fanned a little (mi2-bg-0-017).
- Night hills and jungle floors darken toward the viewer; a day lawn does not ([ground.md](ground.md)).

### Long grass is strokes (mi2-bg-0-005, mi2-bg-0-004, mi2-bg-4-085, mi2-bg-2-038)
- Near the viewer: strokes 1 to 2 px wide and 8 to 15 long, curving over at the top, most leaning one way 30 to 50 degrees from upright, in 3 or 4 rows with paler tips on each row, over a near-black blue body (L* 10 to 30, h 296 to 310) at night (mi2-bg-0-005).
- Further back the same grass is a hatching of 1 px diagonal strokes 3 to 6 px long at about 45 degrees in close rows (mi2-bg-0-004).
- A fire or lamp turns the strokes cream to orange on their lit side (mi2-bg-0-005, mi2-bg-0-004).
- By day, long grass in a near corner is blades 10 to 25 px in a lit and a mid green with dark between (mi2-bg-4-085); a near corner may hold near-black spikes 20 to 30 px long and 3 to 6 wide at the foot, leaning 30 to 60 degrees, each with a mid-green lit edge (mi2-bg-2-038).
- Where long grass meets trodden earth the strokes lean in over the edge with no line under them (mi2-bg-0-005).

### Grass in the swatches (grass-1 to grass-5)
- Day (grass-3 to grass-5): big patches of lit yellow-green and darker green joined by grain; single blades only at an edge against something dark, or as dark spikes in the near corner.
- Night (grass-1, grass-2): long curved strokes along the slope, the hilltops smooth and lit, dark tufts at the edges.
- Ours: `knollPicture.ts` and art-direction rule 23 make grass broken marks of 1 to 3 pixels everywhere; MI2 keeps such marks for edges and the foreground and lets the middle be soft grain.
- IDEA(painter): in a day scene, soft grain in the middle distance, blades only at edges and near the viewer; ask the maintainer before changing rule 23.

## Trees

### Five kinds and three jobs (mi2-bg-0-004, mi2-bg-1-047, mi2-bg-1-060, mi2-bg-4-085, mi2-bg-0-020)
- The kinds: the umbrella broadleaf, a flat-topped crown on a forked trunk (mi2-bg-0-004, mi2-bg-1-047, mi2-bg-1-061); the giant trunk with no crown in view (mi2-bg-1-060, mi2-bg-4-097); the palm (mi2-bg-2-036, mi2-bg-4-085); the swamp trunk hung with moss (mi2-bg-0-020); the far tree that is only a lump or a grain on a hill (mi2-bg-2-037, mi2-bg-0-109).
- No conifer, fir or bare winter tree stands in the 1991 game; bare wood is a dead branch or a fallen log in jungle (mi2-bg-1-052). Firs are MI1's (mi1-bg-0-bridge).
- The jobs: a wing at the side framing the lit middle (mi2-bg-0-004, mi2-bg-1-054), a dark accent in the middle distance against the palest thing (the dark tree against the sea in mi2-bg-1-047), or the subject itself (mi2-bg-1-060, mi2-bg-1-061). A wing hides its foot; a subject shows it (the giant's roots on open grass, mi2-bg-1-060).

### Umbrella broadleaf: trunk, fork and limbs (mi2-bg-1-047, mi2-bg-0-004, mi2-bg-1-061, mi2-bg-1-046)
- One trunk forking once at 30% to 45% of the tree's height into 3 or 4 limbs fanning up and out 30 to 50 degrees apart; only the night-shore tree has several trunks from one foot (traced).
- A mid-distance tree: trunk 5 to 7 px below the fork, limbs 3 to 4, taller than two figures and running off the top, the crown at least 120 px wide (mi2-bg-1-047). A back-row tree behind houses: trunk 3 to 4 px, 50 to 60 px tall, crown 50 to 70 wide, a plain Y fork (mi2-bg-1-046).
- Limbs are tapering tubes, 12 px at the fork to 3 or 4 where they enter the leaf, a lit strip of 1 to 3 px along the top and a dark line under (traced).
- A limb may run nearly straight for 40 to 60 px when it sweeps sideways under the crown; the bends are at the forks and the tips (mi2-bg-0-004, the long limb under the crown; mi2-bg-1-047).

### Umbrella broadleaf: the crown (mi2-bg-1-047, mi2-bg-0-017, mi2-bg-1-061, mi2-bg-0-020, mi2-bg-1-046)
- 2 to 5 flat-bottomed plates stacked and overlapping, each lit along its top and near black under, sky or the lit distance between them; a small tree gets one plate per limb (a 55 x 20 px pad in mi2-bg-1-061) (traced).
- A back-row or lit tree may instead be 2 or 3 rounded lumps side by side, each 25 to 40 px, lit on top-left, a dark seam between (mi2-bg-1-046).
- The crown is wider than the whole tree is tall (70 px on a 55 px tree; 290 px on the night-shore tree, nearly the left half of its room) and hangs its bottom edge at 28% to 42% of the room's height (traced).
- No outline against the sky: the leaf lumps touch the sky directly with 1 to 2 px notches, and 4 to 10 ragged sky holes of 2 to 8 px near the edge and under the limbs (mi2-bg-1-061, mi2-bg-1-046, mi2-bg-1-047).
- The underside carries small hooked tufts 2 to 4 px long in the darkest two tones (mi2-bg-0-004, mi2-bg-0-020).

### Leaf colour by day (mi2-bg-1-061, mi2-bg-1-047, mi2-bg-1-046)
- A near tree's run: plum-black (L* 4 to 5, h 324 to 348) under the plates, olive (L* 13 to 16, h 108 to 121), green (L* 25 to 38, h 128 to 136, C 33 to 44), yellow-green (L* 54 to 60, h 123 to 126, C 56 to 60), and a top light that greys and cools (L* 64, h 135, C 37) (measured, mi2-bg-1-061).
- Chroma peaks two steps below the top (L* 55 to 70); the very top lights lose 15 to 25 chroma (mi2-bg-1-047: C 68 at L* 69, 49 at L* 77). Hue turns 15 to 20 degrees yellower over the run (h 135 at L* 40 to h 115 to 121 at L* 69 to 77) (measured).
- 3 or 4 value steps, each a grain of near tones: a near crown holds 76 to 109 colours, 23 to 32 of them making 90% of it; lone 32% to 63%; runs of one colour 1.2 to 1.8 px (measured, mi2-bg-1-061, mi2-bg-1-047, mi2-bg-2-036).
- Neighbouring trees take opposite values: a lit yellow-green crown (3% under L* 25) beside a dark blue-green one (75% under L* 25, its lights grey-green at C 17 to 29) (measured, mi2-bg-1-047).

### Giant trunk and bark (mi2-bg-1-060, mi2-bg-1-061, mi2-screen-2-063)
- A giant tree is a trunk with no crown in view, about two figures wide (87 px at the top of the room, 107 near the foot), running off the top edge, its roots spreading over most of the width (traced, mi2-bg-1-060).
- The trunk twists: broad light and shade bands and the bark lines slant 35 to 45 degrees from upright, like twisted cloth; never upright strokes (traced).
- Bark marks: 1 px dark crack lines in a loose net on the lit side, pale blotches of 5 to 10 px, and about 12 dark oval holes of 3 x 2 to 4 x 3 px in diagonal rows along the twist.
- The lit side is 50% to 60% of the trunk; 42% of the trunk is under L* 25 (measured).
- Bark is grey, not brown: darks warm near-neutral (L* 7 to 16, h 19 to 21), mids mauve-grey (L* 20 to 45, h 345 to 356, C 8 to 12), the top light turned yellow-green by the canopy light (L* 74, h 109, C 9); 113 colours, 27 making 75% of the trunk (measured).
- Roots: 5 or 6 finger roots, tubes 6 to 15 px thick with pale cross-bands every 3 to 4 px, splayed flat over the grass, two running 60 to 100 px sideways, grass tufts over their ends (traced).
- Moss and vines hang from the limbs as dark drips 2 to 3 px wide and 10 to 25 long; a vine coils round a root (mi2-bg-1-060, mi2-bg-1-052, mi2-bg-0-020).

### Jungle trunks by day (mi2-bg-4-097, mi2-screen-4-007)
- Cool teal-grey and lighter than the undergrowth behind: darks h 224 to 264, mids L* 30 to 54 at h 220 to 258, the lit side turning green (L* 60 to 69, h 159 to 186); median L* 42 (measured).
- A near jungle trunk is 12 to 14 px, flaring to about 30 at the foot into 3 or 4 roots; back trunks 5 to 8 px, paler and nearly upright, one with a V fork; all run off the top (traced). The lit side is about half the trunk in long upright strokes; the shade side 1 to 3 px of near black.

### Dead branch and fallen log (mi2-bg-1-052, mi2-bg-1-058)
- A dead branch is a bare forked tube, 5 to 6 px at the base to 1 to 2 at the tips, forking 3 to 4 times at 30 to 50 degrees with an elbow at each fork; pale grey near-neutral top (L* 71 to 75), dark line under (traced, measured).
- A fallen log crosses the frame on a shallow diagonal, pale grey on top with long dark cracks along it, its broken end a sawtooth of 3 to 5 splinters (mi2-bg-1-052).
- A small dead shrub on a cliff edge is a few 1 px twisting twigs with a pale rim (mi2-bg-1-058).

### Palms (mi2-bg-2-036, mi2-bg-4-085, mi2-bg-2-041, mi2-screen-2-033)
- At middle distance: trunk 4 to 7 px, 65 to 80 px tall (1.4 to 1.7 figures), crown 30 to 60 across (traced). Near trunks are 12 to 20 px (mi2-bg-4-085). Far palms 25 to 40 px tall on 2 to 3 px trunks, lower contrast (mi2-bg-1-060, mi2-bg-1-054).
- The upper trunk leans 15 to 40 degrees from upright; some palms bow in one curve, some break at an elbow about a third up from the foot, the part below lying near 60 degrees (traced).
- In a beach row all lean the same way, toward the open side, each at its own angle, height (25, 65 and 70 px in one row) and size, crowns overlapping at different levels; a garden clump fans out from one spot (mi2-bg-4-085, mi2-bg-2-041).
- Trunk colour by place: warm red-brown on a beach or jungle palm (L* 9 to 44, h 40 to 69, C up to 55) with cream ticks on the lit side; thin green trunks in a garden clump (measured).
- Rings: on a mid palm, a column of 1 px cream ticks every 2 to 3 px on the lit side; on a near trunk, chevron bands every 3 to 4 px, cream lit and red-brown dark (traced).
- Fronds: against dark jungle, 6 to 8 pinnate combs 15 to 20 px long lit pale yellow-green; on a subject palm, 7 or 8 broad straps 4 to 6 px wide and 20 to 30 long, lit on top, near black under, tips drooping. Fronds cut by the frame against the sky are dark spikes with a lit upper edge (mi2-bg-2-038, mi2-bg-2-035).

### Swamp trunks (mi2-bg-0-020)
- Near swamp trunks are flat near black (53% pure black), 25 to 40 px wide, with a 1 to 2 px blue rim on both sides from the lit swamp behind (L* 27 to 55, h 276 to 287) (measured). The foot flares into roots that curl over the ground like snakes, each with its own 1 px rim.
- Far swamp trunks are pale grey-mauve, low chroma (L* 21 to 56, C 4 to 14), warm in the darks and cool in the lights, hung with moss as upright pale drips (measured).

### Trees at night (mi2-bg-0-004, mi2-bg-0-016, mi2-bg-0-017, mi2-bg-0-020)
- The leaf run: near black with a warm (h 19) or violet (h 306 to 311) cast (L* 7 to 12), blue (L* 16 to 22, h 289 to 297, C 28 to 39), royal blue (L* 32 to 45, h 285 to 295, C 43 to 62), pale cyan tops (L* 59 to 75, h 249 to 264, C 20 to 35): violet to cyan as it lightens, chroma highest at L* 32 to 40 (measured). No green hue in a moonlit crown.
- Only the top and the side toward the moon are lit: lit dabs cover 10% to 15% of a night crown, 63% to 78% stays under L* 25 (measured). On a plate crown the lit tops are short horizontal dashes of one saturated blue (L* 40, C 79) over near black (mi2-bg-0-017).
- 35 colours in a night crown by the shore, 85 to 135 in the night tree masses by the graves (measured).
- A far night tree is a silhouette in 2 or 3 tones, its limbs thin black zigzags spreading sideways under a flat crown (mi2-bg-0-004). Night trunks are the darkest tones of the picture with mid-blue streaks of 1 to 2 px along the lit side, a 1 to 2 px rim where they meet a lit background (mi2-bg-0-004, mi2-bg-0-020).
- The night-shore tree (mi2-bg-0-004, a chosen reference): two or three trunks from one foot among boulders, each leaning out over the water and forking twice; the crown a flat wide roof over the top of the picture, leaf heaps lit blue on top over a near-black body, stars in small ragged holes near its edge; the trunks set against the palest thing, the moonlit surf; the foot hidden in boulders, grass spikes and shade.
- Ours: the knoll's tree follows that reference (it does not actually exist on Keri): recipe in [artists-notes/trees.md](../artists-notes/trees.md).

### Near and far trees (mi2-bg-1-052, mi2-bg-1-051, mi2-bg-2-037, mi2-bg-0-109, mi2-bg-1-054)
- By day a far jungle wall is lighter and yellower but keeps its chroma (median L* 62 to 66, C 50 to 57, under 20% dark), soft upright streaks hinting at trunks (measured, mi2-bg-1-052). Distance lifts value and yellows the green, never greys it; grey haze is only the swamp's night (mi2-bg-0-020).
- A far forest on an island keeps near-black seams (L* 10, 15% of the pixels) and lights to L* 68 at h 134 to 144: rounded lumps, lit tops, dark seams (measured, mi2-bg-1-051, mi2-bg-1-045).
- A far tree on a hilltop is a lump of 5 to 10 px with a dark underside, beside a house of about 12 px (mi2-bg-2-037). A night forest seen from far is a texture: dark masses with a grain of 1 px pale blue flecks on top and a dark band at the waterline (mi2-bg-0-109).
- A near tree in the frame is a flat near-black silhouette: corner sprays of pointed leaves 8 to 12 px in whorls of 5 or 6 on a 2 to 3 px twig, one flat neutral (L* 10, C 0), at most 1 px of mid green on one leaf edge (measured, mi2-bg-1-051, mi2-bg-1-054).

### No two trees repeat (mi2-bg-1-046, mi2-bg-1-047, mi2-bg-4-085, mi2-bg-0-020)
- Change at least two of size, value, hue and shape between neighbours: three tree groups along one street are a Y-trunk umbrella, two pale lumpy crowns and a dark bushy one (mi2-bg-1-046).
- Set a lit tree against a dark one and a near against a far (mi2-bg-1-047; mi2-bg-0-020: a black near trunk, a blue middle tree, grey far trunks).

## Bushes and foliage

### The green run of a plant room (mi2-bg-4-096, mi2-bg-4-097, mi2-bg-2-036, mi2-bg-1-060, mi2-bg-2-041)
- A room with plants has 34 to 110 greens (median 59 over 19 day rooms); 5 to 20 carry half the green pixels and 15 to 50 carry four fifths (measured). A plant is a run of 8 to 12 main steps with near tones scattered between them, not five flat tones.
- The hue turns 2 to 8 degrees toward yellow per 10 L* (median about 4): shadow greens h 140 to 148, lit 117 to 125, top lights 100 to 125. A cool blue-green side run (h 145 to 160) sits beside the mid tones, and in far lumps a teal dark (h about 200) lies in the seams (measured).
- Chroma rises with the light (C 10 to 26 at L* 10 to 25, up to 46 to 68 at L* 55 to 70) and drops at the very top in 15 of 19 rooms, the top lights going paler and creamier (measured).
- The darkest inside of foliage is a neutral near-black, not a dark green: in 17 of 19 day rooms the darkest tenth of the plant pixels is L* 2 to 10 at C under 6, and neutral near-black is 8% to 27% of the frame (measured). Exceptions: violet darks in the beach jungle (h about 324, mi2-bg-4-085), partly dark olive in a sunny clearing (mi2-bg-1-060).
- Rooms of one place share one green run: the three jungle-path rooms share 8 or 9 of their 12 main greens; no other two rooms compared share more than one (measured).

### Depth: near dark and flat, middle lit and busy, far soft (mi2-bg-4-098, mi2-bg-2-035, mi2-bg-1-060, mi2-bg-1-052, mi2-bg-2-036)
- The middle plane has the most contrast and marks: mean step between neighbours 10 to 13 L*, lone 47% to 59% (measured). Leaves are where MI2 puts its hardest contrast.
- Depth comes from darkening the near plane, not lightening the far one: the band along the frame edge has 40% to 70% of its plant pixels under L* 15 (median L* 13 to 20), the middle bands 19% to 33% (median 32 to 42) (measured by 36-row bands).
- The far plane is softened by fewer marks, not lifted: steps of 4 to 6.5 L*, 24% to 36% lone, its darkest tones still L* 4 to 6 (measured, mi2-bg-2-036 hills, mi2-bg-1-052 far wall). Only a sunlit jungle behind a shaded foreground is lighter far (median L* 57 to 59 against 42 near, mi2-bg-1-052).
- Lit marks are short strokes about three times as long as wide (median 4 to 6 by 1.5 to 2 px, the longest tenth 9 to 25), following the leaf; they keep that size from top to bottom of a jungle room while the leaves grow (measured).

### Undergrowth fans and spiky plants (mi2-bg-4-098, mi2-bg-4-097, mi2-bg-4-096, mi2-bg-2-036)
- A near fan is a near-black silhouette: blades 3 to 5 px wide and 15 to 40 long from one dark base, pointed, bending outward, lit only by a 1 px dull green line along the upper edge; the plant about one figure, cut by the bottom edge (57% of its pixels under L* 10, 8% above L* 60; measured, mi2-bg-4-098).
- A middle fan has lit blades 2 to 4 px wide and 10 to 25 long, each lit along its upper side and dark along its lower, near black between; a row of 25 to 50 px clumps along a path edge. Small tufts have blades of 4 to 12 px.
- A fan palm in the undergrowth: 8 to 10 blades of 3 to 5 by 15 to 25 px radiating from a dark centre, tips drooping, about 50 px across against near black (mi2-bg-4-098).

### Broad leaves and split leaves (mi2-bg-4-097, mi2-bg-4-098, mi2-bg-4-086, mi2-bg-2-041)
- Overlapping ovals laid like shingles on a slant, each 8 to 16 by 6 to 10 px in the middle plane: upper half lit yellow-green, lower half mid green, a 1 px dark midrib, a 1 to 2 px near-black seam between leaves.
- A broad-leaf patch carries the room's full run: L* 0 to 75, 60 to 110 colours, a fifth under L* 20 (measured).
- A split leaf near the side edge is 20 to 30 px, pale yellow-green, cut by dark slots from the rim (mi2-bg-4-086). Glossy shrub leaves by a house are 6 to 12 px with a lit edge each, a few long blades rising over the mass (mi2-bg-2-041).

### Ferns and fronds (mi2-bg-4-086, mi2-bg-2-035, mi2-bg-2-038)
- A frond is a 1 px pale rib on a curve with leaflets as parallel lit strips 2 to 3 px wide and 8 to 12 long at 30 to 45 degrees to the rib, 1 to 2 px near-black gaps; the frond 50 to 80 px long (mi2-bg-4-086).
- A hillside of ferns is tiers of drooping fronds: each tier 6 to 10 px tall, its top lit (L* 75 to 93), short dark ticks hanging under, a seam of L* 5 to 21 before the next; tiers overlap downhill like shingles (traced, mi2-bg-2-035).
- A near frond hanging into the frame has leaflets 15 to 25 px long and 5 to 6 wide on an 8 to 9 px period (traced, mi2-bg-2-038).

### Bushes in a garden, town or clearing (mi2-bg-1-060, mi2-bg-1-046, mi2-bg-1-053, mi2-bg-1-054, mi2-bg-2-041)
- A band of bushes is rows of humps: each 10 to 25 px wide and 9 to 15 tall, a lit cap of 2 to 5 rows (L* 55 to 73), a body of L* 30 to 45, then a dark seam of 1 to 3 rows (L* 10 to 29) where the next row tucks behind; the step into the seam is 25 to 60 L* (traced). Each hump is lit on its own, so the lumps read one by one.
- A clearing's bushes are warm and light: h 114 to 135, 6% to 22% under L* 20, 14 main greens from L* 25 to 61 (measured, mi2-bg-1-060). Far hill lumps have five or six greens over a near-black with the teal dark in the seams (mi2-bg-2-036).
- A bush against a house front is a tall mass of small leaf clusters, lit blobs of 3 to 6 px on mid green with dark gaps, as tall as the ground storey or more (one 60 x 95 px, two figures; 132 colours, 31% under L* 20) (mi2-bg-1-046).
- A clipped bush on a lawn is a rounded lump 20 to 35 px wide and about 25 tall, lit (median L* 60, 4% under L* 20), its sky edge scalloped in 3 to 5 px lobes (mi2-bg-1-054, mi2-bg-1-053). A clipped hedge under a terrace is a dark flat-topped band, a quarter of it under L* 10, a few lit horizontal ticks about 10 px long (mi2-bg-2-041).

### Canopy and jungle walls (mi2-bg-1-061, mi2-bg-4-085, mi2-bg-1-052)
- A crown plate is flat-bottomed and wide, about 60 x 20 px, its top a lit yellow-green surface of short dark ticks, a near-black band under, its rim ragged in 2 to 3 px tufts (mi2-bg-1-061).
- A jungle wall behind a beach is stacked masses and fronds filling the top two thirds, about 160 colours over 250 x 90 px, a quarter under L* 20, leaning palms set into it (measured, mi2-bg-4-085).
- A sunlit far wall is a pale field (median L* 57 to 59) of soft fronds and vertical streaks with low contrast (4.8 to 6.5 L* between neighbours), one paler fern silhouette before it (mi2-bg-1-052).

### Leaves that frame the picture (mi2-bg-1-051, mi2-bg-2-035, mi2-bg-1-061, mi2-bg-1-054, mi2-bg-2-038)
- The leaves nearest the viewer are out of focus: one flat near-black tone (L* 4 to 10, chroma near 0) held over runs of 15 to 50 px, the edge a soft ramp of 2 to 4 px into the sky (up to 10 in steps), no rim and no single leaves (traced).
- They carry the least detail in the room: steps 4.5 to 6 L*, 18% to 35% lone, against 11 to 13 L* and 52% to 59% in the middle plane (measured).
- Big and few: leaves 20 to 40 px long in a mass 50 to 90 px across at one or two corners, cut by the frame. A sunlit near frond over the sky may stay mid green (median L* 67) and is just as soft (mi2-bg-2-038).
- Near rocks in a jungle corner are treated the same way: flat near-black rounded silhouettes (mi2-bg-2-036, mi2-bg-2-035).

### Vines, creepers and hanging moss (mi2-bg-4-085, mi2-bg-1-060, mi2-bg-1-052, mi2-bg-0-020)
- A vine on a trunk is a 1 to 2 px near-black line wound round it in a loose spiral, crossing the bark bands (mi2-bg-4-085).
- Hanging moss from the top edge: wavy strands 2 to 3 px wide and 10 to 25 long in a dark olive, slightly soft (mi2-bg-1-060); under a bough, drips 2 to 4 px wide and 3 to 10 long (mi2-bg-1-052).
- At night moss and swamp leaves are curtains of hooked strap leaves 2 to 3 px wide and 8 to 15 long, dark navy with a 1 px pale blue rim on the upper edge (mi2-bg-0-020).

### Foliage at night (mi2-bg-0-004, mi2-bg-0-016, mi2-bg-0-020, mi2-bg-0-109)
- The green run turns fully blue: darks violet (h 287 to 311), lights blue toward cyan (h 250 to 285, the swamp mist to 220), 5 to 12 degrees toward cyan per 10 L* (measured).
- A night crown is dark and short of tones: 36 colours over 100 x 45 px, 62% under L* 20, the lightest leaves at L* 52 (mi2-bg-0-004); a hilltop clump 69% under L* 20 (mi2-bg-0-016). The near-black body is violet or warm (L* 3 to 7, C 4 to 18).
- Leaves are horizontal dabs of 2 to 5 px in two or three blues gathered on the upper edges of each heap.
- A mass is rimmed wherever it meets bright sky or lit sea, not only on top: the rim 10 to 20 L* above the inside (measured).
- Far night island trees are a speckle of 1 to 2 px pale blue dots on the moonlit side (mi2-bg-0-109).

### Flowers (mi2-bg-2-041, mi2-bg-4-096, mi2-bg-4-097)
- Leaf masses carry no flowers: of 23 plant rooms one has any; in the jungle-path rooms warm or white pixels inside green are under 0.1% of the frame (measured).
- Where flowers are, they stand as one or two clumps at the frame: 4 and 5 to 6 lily-like flowers, each 8 to 12 px, 4 to 6 pointed petals with darker red streaks, orange to red (h 32 to 68, C 42 to 57), on strap leaves at the left edge and the bottom right corner (mi2-bg-2-041).

### Variety (mi2-bg-4-098, mi2-bg-4-097, mi2-bg-4-086, mi2-bg-1-046)
- A jungle room uses 3 to 5 leaf kinds (fans, broad ovals, ferns, split leaves, tufts), each patch one kind, a lit kind set against a dark kind.
- Plants cover the path's edges and leave the path the only light, quiet strip: 60% to 80% of a jungle-path frame is plant (measured). In a town or garden plants take 18% to 37%, gathered at house feet, behind walls and in the corners (measured, mi2-bg-1-046, mi2-bg-2-041, mi2-bg-1-054).

## What the other shelves do differently
- **MI1** (mi1-bg-2-gen-jungl, mi1-bg-2-beach, mi1-screen-3-026, mi1-bg-0-road): EGA greens in two or three tones with checkerboard dither, trunks plumb and parallel with upright bark lines, palms upright in rows of near-equal height, firs in the night forests, ground as dither crossed by wavy contour lines; the VGA screens give near leaves a crisp 1 px bright outline and a hue that hardly turns. Take nothing but the umbrella silhouette of mi1-bg-0-road.
- **MI3** (mi3-bg-part1-009, mi3-bg-part1-010, mi3-bg-part1-019, mi3-bg-part3-025): a black ink line round every leaf, trunk and limb, cel fills in 2 or 3 flat steps, lawns as smooth gradients with olive darks, the big tree warm tan with plum-red shade, thick ringed palms. Its hue turns like MI2's; its line does not belong in an MI2-manner place.
- **Fate of Atlantis** (indy4-screen-20230603-175837, indy4-screen-20230603-175948, indy4-screen-20230603-180350): naturalistic slender olive-brown trunks, low-chroma grey-green crowns, blue-grey haze on far ridges, a lawn hue that does not turn (h 130 to 140) and flat green shade. A broad crown roofing the top third over S-curved trunks is the one lesson it shares with MI2.
