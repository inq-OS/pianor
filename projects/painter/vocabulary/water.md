# Water

The sea, the shore and other water in the 1991 game, with MI1, MI3 and Fate of Atlantis as second opinions. Swatches sea-1 to sea-7 (`refcat.py swatches --subject sea`) show the kinds below. Numbers are at the game's own pixel size (320 x 144; ours are 640 wide, so halve ours).

Sources: 27 MI2 rooms (mi2-bg-0-004, 0-007, 0-019, 0-020, 0-023, 0-024, 0-109, 1-045, 1-046, 1-051, 1-059, 1-063, 1-064, 1-065, 1-081, 2-026, 2-027, 2-028, 2-035, 2-036, 2-037, 2-038, 2-041, 3-068, 3-069, 3-083, 4-085) and 13 from the other shelves (mi1-bg-0-cu-dock, mi1-bg-0-dock, mi1-bg-1-seamonkey, mi1-bg-2-beach, mi1-screen-3-000, mi1-screen-4-061, mi3-bg-part1-002, mi3-bg-part1-016, mi3-bg-part1-020, mi3-bg-part3-022, indy4-screen-20230603-174827, indy4-screen-20230603-174851, indy4-screen-20230603-174819). Rooms measured at their own 320 x 144 (tall ones 320 x 200); MI1 screens squeezed to 320 x 200. L* and hue are CIELAB (hue in degrees: 200 cyan, 250 sky blue, 290 navy-violet, 130 green). **measured** = by script over a box of pure water; **traced** = row by row or column by column on one edge; **by eye** = read off a gridded crop at x4 to x12.

## Open sea by day: two value orders (mi2-bg-2-028, mi2-bg-1-081, mi2-bg-0-024, mi2-bg-2-038, mi2-bg-1-051)
- Pick one order per room and keep it across the width. **Dark far band:** the first water rows are navy, L* 16 to 25, hue 293 to 297, chroma 44 to 50; the sea then lightens toward the viewer to L* 35 to 50 (measured: mi2-bg-2-028 25 to 50, mi2-bg-1-081 19 to 45, mi2-bg-0-024 22 to 44).
- **Grazing light:** the first water rows are the palest water, L* 45 to 58, and the sea darkens steadily toward the viewer to L* 18 to 45 (measured: mi2-bg-2-038 58 to 18 over 38 rows, mi2-bg-1-051 52 to 45, mi2-bg-2-041 45 to 35). Both orders occur on open sea to the horizon and at like eye heights (mi2-bg-1-051 horizon at 36%, mi2-bg-2-028 at 35%).
- The dark band is 10 rows deep (mi2-bg-1-081) to 34 rows, two fifths of the sea (mi2-bg-2-028), and then steps up through two or three mid blues in 6 to 10 rows (measured).
- Turn the hue with the value: pale far water leans toward the sky (hue 230 to 260, chroma 19 to 24), the body sits at hue 270 to 290 with chroma 40 to 56, dark bands at 290 to 297 (measured: mi2-bg-1-051, mi2-bg-2-041, mi2-bg-2-028, mi2-bg-2-038, mi2-bg-2-027).
- By day the sea's first row is always darker than the sky just above it, by 25 to 54 L* (measured: mi2-bg-1-081 54, mi2-bg-2-028 49, mi2-bg-0-024 47, mi2-bg-1-046 45, mi2-bg-2-041 31, mi2-bg-2-027 31, mi2-bg-1-051 30, mi2-bg-2-038 25).
- A strip of sea seen between houses is the dark-band kind: one mid row, then navy L* 30 to 40, 45 L* under the sky (measured, mi2-bg-1-046; same at mi2-bg-2-027).

## The horizon line (mi2-bg-2-028, mi2-bg-0-024, mi2-bg-2-027, mi2-bg-2-038, mi2-bg-1-081)
- Rule it level and unbroken across the whole width, scrolling rooms included (by eye: mi2-bg-2-027, mi2-bg-3-083).
- Put one transition row between sky and sea. Either a pale row 3 to 8 L* lighter than the sky, then one mid-blue row, then the sea (measured: mi2-bg-2-028 sky 74, line 80, mid row 55, sea 30; mi2-bg-0-024 69, 75, 32, 17), or only the mid row (measured: mi2-bg-2-027 76, 56, 43; mi2-bg-1-046 75, 62, 39; mi2-bg-2-038 82, 76, 58).
- The pale line is a choice per room, not a rule: present in mi2-bg-2-028, mi2-bg-0-024, mi2-bg-3-083; absent in mi2-bg-1-081 (sky L* 71 straight onto navy 17), mi2-bg-2-038, mi2-bg-1-051, mi2-bg-2-041, mi2-bg-3-069 (measured).
- Under a storm sky the line is a pair: one dark row (L* 19), one pale row (59), then the darkest band (11 to 12) (measured, mi2-bg-3-083; mi2-bg-3-069 similar by eye).

## Dashes near and far (mi2-bg-1-081, mi2-bg-3-069, mi2-bg-3-068, mi2-bg-2-028)
- Lay the sea as horizontal dashes 1 px thick. Far third: pale dashes median 1 to 2 px long, 90th percentile 3 to 7. Near third: median 3 to 5, 90th percentile 11 to 23, the longest 28 to 64 (measured: mi2-bg-1-081 far 2 and 3, near 5 and 21 to 23, longest 64; mi2-bg-3-069 far 1 and 7, near 4 and 11 to 14, longest 29).
- Keep dashes 1 px thick at every distance; only the largest near crests reach 2 to 3 px (measured, mi2-bg-1-081, mi2-bg-3-068).
- Dark dashes run as long as the pale ones or longer (near median 6 to 11, 90th percentile 14 to 27; measured mi2-bg-1-081, mi2-bg-3-069).
- Runs of one colour along a row stay short: median 1 to 2 px, 90th percentile 3 to 8 over 22 water areas; longer runs (90th percentile 9 to 15) only in calm night water (measured, mi2-bg-0-109, mi2-bg-2-028).
- Rolling near water under a ship: dark navy lens strokes 10 to 30 px long with a pale cyan crest line 1 px thick arched over each, rows of them 6 to 12 rows apart (by eye, mi2-bg-1-081; mi2-bg-0-024 right edge).

## Tones and grain of water (mi2-bg-2-028, mi2-bg-1-081, mi2-bg-2-027, mi2-bg-3-083)
- A far band is 8 main tones (each at least 1% of its pixels, together 94%), a sea body 13, a 10-row band of open sea 7 (measured: mi2-bg-2-028, mi2-bg-1-081).
- A whole water area holds 30 to 75 colours (14 to 96 at the extremes; measured over 22 areas, among them mi2-bg-2-028 38, mi2-bg-1-081 61, mi2-bg-3-083 73).
- Lone grain by day 7% to 29% (mi2-bg-2-028 7 to 9, mi2-bg-1-081 20, mi2-bg-2-027 29); checkerboards 0.5% to 2.9%; median step between unlike neighbours 4 to 9 L* (measured).

## Sky gaps lie on the water (mi2-bg-3-083, mi2-bg-3-068, mi2-bg-3-069)
- Under a broken dusk or storm sky, paint the sea as lit lenses 40 to 100 px wide and 6 to 15 rows tall, each a stack of pale streaks 1 px thick up to 30 px long, between bands of near-black water (L* 11 to 18); put the lenses under the sky's bright gaps (by eye; the lit middle at L* 55 to 61 measured in mi2-bg-3-083).
- Order in mi2-bg-3-083: dark band 16 rows (L* 11 to 31), lit middle 30 rows (55 to 61), darker again at the bottom edge (46) (measured).
- At dusk the sea's first rows are only 12 to 16 L* under the sky (measured, mi2-bg-3-083, mi2-bg-3-069).

## Shallows: value follows depth (mi2-bg-2-037, mi2-bg-1-059, mi2-bg-2-028, mi2-bg-2-038)
- Make water palest where it is shallow (next to sand, round a dock's legs) and darkest where deep, whatever the distance: a beach seen from the sea is pale at the top and dark at the bottom (mi2-bg-2-037, mi2-bg-1-059), a dock seen from land pale at the bottom (mi2-bg-2-028).
- Beach shallows are pale sky blue: L* 64 to 72, hue 247 to 264, chroma 27 to 30; the deep water 10 to 14 rows further is L* 38 to 45, hue 278 to 283, chroma 40 to 45 (measured mi2-bg-2-037; mi2-bg-1-059 51 to 58 then 41).
- Join shallow and deep with soft-edged blobs of the deep blue 10 to 40 px wide reaching into the pale, never with a line (by eye, mi2-bg-2-037, mi2-bg-1-059).
- Under a steep bank or a cliff the water is darkest (L* 11 to 18), the bank's shadow on it (measured mi2-bg-2-038 bottom rows; mi2-bg-1-051 left by eye).

## Swirls round posts and points (mi2-bg-2-028, mi2-bg-1-051, mi2-bg-0-004)
- Bands of the two palest body tones (L* 60 to 75), 1 to 2 rows thick where a column crosses them and 6 to 13 px where a row does (they run on a slant), 3 or 4 bands, trailing 40 to 50 px from the post (a seventh of the width); past that the sea is plain dashes (traced, mi2-bg-2-028 x 212 to 260).
- Round a sandy point the same bands shade toward green-cyan (hue 150 to 200) over the sand (by eye, mi2-bg-1-051 right).
- At night round rocks the bands are the palest thing, curling between near-black rocks (by eye, mi2-bg-0-004).

## Surf and foam (mi2-bg-2-037, mi2-bg-1-059, mi2-bg-0-024, mi2-bg-1-081)
- Foam band height: at a beach seen from the walk median 3 px, 1 to 5 (measured mi2-bg-2-037); seen from straight above median 13, 5 to 17 (measured mi2-bg-1-059); at a moving bow median 5, up to 11, thrown up the hull (measured mi2-bg-0-024); none round a ship at anchor (1 px in 43 of 260 columns, measured mi2-bg-1-081).
- Foam is L* 77 to 88 with chroma under 20; a wide band gets one blue-grey shade tone inside it (measured; shade by eye in mi2-bg-1-059, mi2-bg-0-024).
- The sand side is a near-hard edge running in lobes 10 to 40 px wide; the sea side breaks into pale blue blotches 1 to 4 px (by eye, mi2-bg-1-059, mi2-bg-2-037).
- Under the foam lies 1 to 2 rows of very pale blue (L* 75 to 80, chroma about 16), then the shallows (measured, mi2-bg-2-037, mi2-bg-1-059).

## The wet band (mi2-bg-2-037, mi2-bg-1-059, mi2-bg-4-085)
- Between dry sand and the foam paint a dark wet band 4 to 10 rows tall, 15 to 25 L* darker than the dry sand, redder and more saturated (measured: mi2-bg-2-037 dry 57 to 62, wet 39 to 47 over 4 or 5 rows; mi2-bg-1-059 dry #cc9c60 at L* 65, wet #a44018 at 41, chroma 38 to 58, hue 72 to 48, 8 to 10 rows).
- Where calm water has no foam the wet band shrinks to a 1 to 2 px dark red-brown line (#683018, L* 28) with a 1 px pale line (L* 71) on the water side (measured, mi2-bg-4-085; mi2-bg-2-036 banks by eye).

## Reflections of solid things (mi2-bg-2-028, mi2-bg-1-081, mi2-bg-1-051, mi2-bg-2-041, mi2-bg-4-085)
- Under a post or leg: blobs in the thing's own hue darkened to L* 5 to 20 (for wood #383028, #282020, #301810; measured mi2-bg-2-028), horizontal lozenges 4 to 10 px wide and 2 to 3 rows tall with 2 to 4 rows of water between, stepping along the leg's lean, 20 to 25 rows in all (by eye, mi2-bg-2-028).
- Under a hull at anchor: a band of darker water about 8 rows deep (L* 11 to 18 against 25 to 35 round it) in the water's own navy, with no colour of the hull (measured, mi2-bg-1-081; mi2-bg-0-023 by eye).
- Land over calm water: a band in the land's hue, darker than the land (L* 26 to 48 under a land of 50 to 63), 0.45 to 0.8 of the land's visible height, the last third giving way to the water's blue (measured: mi2-bg-1-051 9 rows under 11; mi2-bg-2-041 8 rows under 18).
- A lagoon under jungle mirrors it: the water takes the green (hue 117 to 148, L* 39 to 80, measured), and leaning trunks reflect leaning the other way, broken into horizontal dashes 3 to 10 px and reaching the bottom edge (by eye) (mi2-bg-4-085; mi2-bg-0-020).
- Every reflection is broken by the water's dashes; a smooth, soft mirror is MI3's, not MI2's (mi3-bg-part1-020 against mi2-bg-2-028, mi2-bg-4-085).

## Water at night (mi2-bg-0-023, mi2-bg-0-004, mi2-bg-0-109, mi1-screen-4-061)
- Make the far sea lighter than the sky at the horizon: the night sky darkens down to L* 10 at the horizon and the sea starts at 37 (measured mi2-bg-0-023); a moonlit glitter band 8 rows tall at L* 68 to 87 under one dark row (23), the sky above at 37 to 50 (measured mi2-bg-0-004).
- Then darken toward the viewer: 37 to 17-24 (mi2-bg-0-023), 40 to 11 over 60 rows (mi2-bg-0-109) (measured).
- An open night sea keeps dashes and grain: a clean patch of mi2-bg-0-023 holds 60 colours in 18 x 45 px, L* 28 to 51, chroma 38, lone 19% (measured). Flat water is only the near part of a calm bay: mi2-bg-0-109's near rows hold 3 to 8 colours per 4 rows, 8 main tones within L* 10 to 25, lone 2% to 8% (measured).
- A moonlit shore makes the sea the lightest thing, rocks near-black with pale rims 1 to 3 px; lone grain 44% (measured; rims by eye) (mi2-bg-0-004, mi2-bg-3-068).

## Lights on night water (mi2-bg-0-109, mi2-bg-0-007)
- A small light (a far window or lamp) gives a dot or a 2-row streak 1 to 2 px wide straight under it (measured, mi2-bg-0-109 right; mi2-bg-0-007 by eye).
- A big light gives a broken upright column: under a fire 19 x 6 px, 14 rows long (2.3 times the source's height), 1 to 5 px wide (a fifth of its width), in 5 or 6 pieces, yellow-white at the top through orange to grey-brown, starting 4 rows below the source past the dark shore line (measured warm-pixel map, mi2-bg-0-109; small streaks mi2-bg-0-007).
- On light, lamp-lit water the reflected lights turn into scattered horizontal dashes 4 x 2 px (90th percentile 8 x 4) of orange, yellow and white (measured, 23 marks, mi2-bg-0-007; compare the upright streaks of mi2-bg-0-109).

## A lamp-lit harbour (mi2-bg-0-007, mi2-bg-0-020)
- Water among many lamps may glow yellow-green, the lightest thing in the room: L* 81 to 85, hue 120 to 140, chroma 30 to 44, lone 27% to 40%, with a pale line at its horizon (measured, mi2-bg-0-007).
- Legs and hulls reflect on it as dark horizontal strokes, median 4 px wide (90th percentile 19) and 3 rows tall (90th percentile 11) (measured, mi2-bg-0-007; the swamp's posts in mi2-bg-0-020 by eye).

## Waterfalls (mi2-bg-2-035, indy4-screen-20230603-174851)
- Draw a fall as upright streaks 1 px wide: one-colour vertical runs median 1 to 2 px, 90th percentile 3 to 4, longest 11 to 15; horizontal runs 1 to 2 (measured, mi2-bg-2-035). A frozen fall is the same streaks in grey-blues (by eye, indy4-screen-20230603-174851).
- Give the fall the pool's own value (L* 54 against 52), 22 to 28 colours, hue 250 to 280, and darken its shadow-side 1 to 2 columns to L* 29 to 42 (measured, mi2-bg-2-035; streaks by eye in indy4-screen-20230603-174851).
- Each drop is narrow and widens to the foot: 12 px for the upper drop, 22 to 24 for the lower (by eye, mi2-bg-2-035), with a rounded pale lip at the top (by eye).
- At the foot: 2 rows 8 to 10 L* lighter (63 to 66), one dark row (48), then the pool in horizontal dashes; no white boil (measured, mi2-bg-2-035; the pool's dashes as in mi2-bg-2-036).

## River in the jungle (mi2-bg-2-036, mi2-bg-2-035)
- A narrow river between banks: pale cyan-blue water (hue 244 to 277, L* 25 to 78, 39 colours in 60 x 14 px), single white glints of 1 to 2 px, darker water along the banks, the banks a near-black edge with no foam (measured; glints and edges by eye).

## Swamp (mi2-bg-0-020, mi3-bg-part1-016)
- Lay swamp water as flat horizontal lenses and S-bands, no dashes and no foam: teal under the night sky (hue 157 to 181, L* 54 to 59), yellow-green near glowing lights (hue 114 to 129, L* 58 to 66), lone grain 30% to 39% (measured, mi2-bg-0-020).
- Reeds stand out of it as near-black blades; posts reflect as short red-brown upright strokes; a light's glow lies on it as a horizontal yellow lens about 60 x 5 px (by eye, mi2-bg-0-020). MI3's swamp is a smooth grey-blue fill with no bands (by eye, mi3-bg-part1-016).

## Under the surface (mi2-bg-1-064, mi2-bg-1-063, mi2-bg-1-065)
- Under water, a smooth vertical gradient from L* 45 at the top to 1 over 90 rows, 2 to 5 colours per 12-row band, no grain (measured, mi2-bg-1-064); things on the bottom lit pale blue from above (by eye, mi2-bg-1-065).
- Looking up at the surface: concentric pale rings round a bright centre (by eye, mi2-bg-1-063); the deep view down keeps the plain gradient with no rings (mi2-bg-1-064).

## Water seen from above (mi2-bg-0-019, mi2-bg-1-045, mi2-bg-2-026)
- From above, the strokes follow the drift or the shore: dark navy streaks 15 to 40 px long on a pale ice-blue sheet, all on one diagonal (by eye, mi2-bg-0-019); behind surf, pale lace lines that follow the shore 5 to 10 px apart (by eye, mi2-bg-1-059).
- On a map the dark wavy coast lines are 5 to 15 px pieces with single white pixels along their coast side; rocks off the coast get a pale halo and two or three such pieces (by eye, mi2-bg-1-045, mi2-bg-2-026).

## Puddles (none in the catalogue)
- No room on any shelf shows a puddle or wet ground after rain (checked: every MI2 background, the MI1 and MI3 rooms tagged water, the Fate of Atlantis screens). A spill beside a tub in mi2-bg-2-040 is too small to read. If one is needed, the calm-water rules apply by inference: a dark band in the hue of what stands over it, broken in dashes (mi2-bg-1-051, mi2-bg-4-085).

## Variety rules (mi2-bg-2-028, mi2-bg-2-038, mi2-bg-1-081, mi2-bg-4-085, mi2-bg-0-007)
- Decide per room, and write down: the value order (dark far band or grazing light), pale horizon line or not, the dash scale (1 to 2 px far, 3 to 5 near median), and the water's hue family from what stands over it (sky blue, jungle green, lamp yellow-green) (measured across the rooms named).
- Vary the value order and the horizon between rooms of one place: the three sea rooms of one island use three different ones, a dark band with a pale line, grazing light with no line, and beach shallows with no horizon (measured, mi2-bg-2-028, mi2-bg-2-038, mi2-bg-2-037).
- Water takes the light of the moment: lit lenses under sky gaps at dusk (mi2-bg-3-083), a glitter band under the moon (mi2-bg-0-004), glow under many lamps (mi2-bg-0-007).

## What the other shelves do differently (mi1-bg-1-seamonkey, mi1-screen-3-000, mi3-bg-part1-002, mi3-bg-part1-020, indy4-screen-20230603-174827)
- MI1 EGA: 2 to 4 colours per water area, checkerboards 8.5% to 12%, steps 27 to 29 L*: dithered horizontal bands and black wave lines (measured, mi1-bg-1-seamonkey, mi1-bg-2-beach; mi1-bg-0-cu-dock by eye). Never in an MI2-manner place.
- MI1 VGA: turquoise water (hue 197 to 235) that darkens smoothly toward the viewer (L* 62 to 44), foam median 2 px (1 to 4), no dark wet band (sand dims from 82 to 68 to the foam); a night sea dark at the horizon with a pale cyan glitter band of dashes in the middle distance (measured mi1-screen-3-000; by eye mi1-screen-4-061).
- MI3: few colours (7 in a 100 x 60 patch), a navy band under the horizon then flat turquoise, no dashes, soft blurred mirror reflections of lit windows, night lagoons flat at L* 26 to 32 with fine noise (steps 1.5) (measured mi3-bg-part1-002, mi3-bg-part3-022; by eye mi3-bg-part1-020).
- Fate of Atlantis: a far fjord as smooth grey-violet blue, 5 to 16 colours per 3 rows, lighter far (L* 44) and darker near (36) with fine dither; maps a flat blue (measured indy4-screen-20230603-174827; by eye indy4-screen-20230603-174819).


## Ours
- The docks' sea (`docksPicture.ts`) is closest to the dark-far-band kind (mi2-bg-2-028); its night has no lights on the water.
- IDEA(painter): lights on night water by the rules above: a 1 to 2 px dot or short streak under a small lamp, a broken column about 2.3 times the source's height under the lighthouse's or a fire's light.


## Sand under clear water, from the air (a reference drone photograph of Keri's south-east strip)
- A sand bank under shallow water is no colour of the land: the sea over it turns from blue through green to a pale sand where the sand nearly breaks the surface, in bands that follow the bank's edge.
- A thin broken white line lies where the sea breaks on its shallowest ridge, on one side more than the other.
- The strip is long, thin where it leaves the land and broader further out, and it bends: from above it reads as a creature under the water.
- Mixing sea blue with sand yellow gives grey, which a palette snaps to stone. The green between them has to be colours of its own (the map's `SHOAL_DAY`); at dawn, dusk and night the sea's own paler tones do it.
- Ours: `sandColour` in `mapPicture.ts`. The docks' and the knoll's shallows have no sand yet.
