# Sky

The sky by hour in the 1991 game, with MI1, MI3 and Fate of Atlantis as second opinions. Swatches sky-1 to sky-6 (`refcat.py swatches --subject sky`) show the kinds below. Numbers are at the game's own pixel size (320 x 144; ours are 640 wide, so halve ours).

Sources: every MI2 background with open sky (day: mi2-bg-2-028, 1-081, 0-024, 2-037, 2-036, 2-038, 1-051, 1-054, 2-041, 4-110, with the small gaps of 1-046, 1-047, 1-053, 2-027; night: 0-017, 0-016, 0-023, 0-109, 0-004, 0-020, 0-014, 0-007; storm: 3-083, 3-068, 3-069), the MI2 screens that show them, and as second opinions 6 MI1 VGA screens, 3 MI1 EGA backgrounds, 6 Fate of Atlantis screens and 12 MI3 backgrounds. MI2 backgrounds measured at their own 320 x 144 (stored x4, nearest), screens squeezed back to 320 x 200. A box of clean sky was cut by hand per room (no ship, leaf or roof in it), held to sky hues (Lab hue 200 to 345, or pale and grey). **Measured** = by script over that box; **by eye** = read off an x4 to x8 gridded crop. "Top" = the first eighth of the sky's rows, "horizon" = the last eighth.

## Day sky, deep kind: a blue ramp from a dark top (mi2-bg-2-028, mi2-bg-2-037, mi2-bg-0-024, mi2-bg-1-081, mi2-bg-4-110)
- Paint the top L* 27 to 50 (median 38), Lab hue 280 to 290, chroma 38 to 55: a saturated royal blue, never a pale one (measured, 7 rooms: mi2-bg-2-028 50, mi2-bg-0-024 43, mi2-bg-2-036 43, mi2-bg-2-037 38, mi2-bg-1-081 32, mi2-bg-2-041 30, mi2-bg-4-110 27).
- Lighten it 19 to 39 L* toward the horizon, to L* 60 to 81 (median 71), and turn it cyan as it lightens: hue 241 to 260, chroma still 25 to 38 at the horizon, never grey-white (measured: mi2-bg-2-028, mi2-bg-0-024, mi2-bg-2-037, mi2-bg-2-036).
- Lay the ramp as 6 to 13 tones a step of 3 to 6 L* apart, each the commonest tone over 3 to 10 rows (measured: 9 tones in 50 rows in mi2-bg-2-028, 11 in mi2-bg-2-037, 10 in mi2-bg-0-024). No row is one colour: the commonest tone covers only 15% to 57% of a row, the rest is its neighbours a tone up and down (measured, mi2-bg-2-028, mi2-bg-2-037).
- The ramp need not be steady: below the cloud tiers the sky can go lighter and darker again in streaky bands 3 to 8 rows tall (L* 51 to 81 alternating in the lower half of mi2-bg-2-037; by eye in mi2-bg-1-081, mi2-bg-2-036).
- Grain, not dither: unlike neighbour steps median 4.1 to 5.7 L*, pixels unlike all four neighbours 10% to 25%, 2 x 2 checkerboards only 1.3% to 4.1%, a colour runs 2.2 to 3.0 px along a row on average with 8% to 13% of runs 6 px or longer, so the scatter reads as short horizontal dashes (measured: mi2-bg-2-028, mi2-bg-2-036, mi2-bg-2-037, mi2-bg-0-024). 28 to 60 colours in a box of clean day sky (measured).

## Day sky, pale kind: a hazy white-cyan sky behind a near subject (mi2-bg-2-038, mi2-bg-1-051, mi2-bg-1-047)
- Where the subject is near and leafy (a cottage under palms, a bay under overhanging trees), paint the whole sky pale: L* 75 to 88 from top to horizon, hue 215 to 243 (cyan, not blue), chroma 9 to 32, with no dark top (measured: mi2-bg-2-038 L* 78 to 85, chroma 9 to 20; mi2-bg-1-051 L* 75 at the top, 81 to 85 lower).
- Its clouds are near-white lumps (L* up to 97, mi2-bg-1-051) or faint soft-edged patches only 3 to 6 L* off the sky (mi2-bg-2-038); grain is finer there (step median 2.9 L*, runs 1.6 px; measured mi2-bg-2-038).
- Use the pale kind in about 1 day room in 4 with open sky (2 of 10 measured, plus the gaps of mi2-bg-1-047); the deep kind for open sea, beaches, decks and streets.

## Day clouds: lens streaks, cumulus banks, one wisp (mi2-bg-2-037, mi2-bg-2-036, mi2-bg-2-028, mi2-bg-1-081, mi2-bg-1-051)
- Give a day sky 1 to 5 clouds covering 9% to 29% of it (measured: mi2-bg-2-028 9%, mi2-bg-1-081 10%, mi2-bg-4-110 9%, mi2-bg-2-037 20%, mi2-bg-2-036 22%, mi2-bg-0-024 29%), mostly in its middle third; keep the last 3 to 6 rows over the horizon clear or give them one thin streak (measured cover by thirds; by eye).
- **Lens streaks:** 56 to 128 px long, 2 to 21 tall, 6 to 12 times as long as tall, tapered at both ends, in 2 or 3 tiers offset sideways by 20 to 60 px and stacked 6 to 15 rows apart, the upper tier the shorter (measured: mi2-bg-2-037 113 x 10, 73 x 6, 63 x 10; mi2-bg-2-036 a stack of three, 128 x 21 in all). A last hairline streak just over the horizon can run 90 px by 1 to 2 (mi2-bg-2-028, 92 x 2).
- **Cumulus banks:** lumpy tops of 6 to 15 px lobes over a flat or streaky bottom, 24 to 114 px wide and 9 to 23 tall (2.7 to 8 times as wide as tall), in a row along the sky or low behind roofs and hulls, often cut by the top edge or by a subject (measured: mi2-bg-2-028 114 x 14, 59 x 14, 24 x 9; by eye mi2-bg-1-051, mi2-bg-0-024, mi2-bg-1-046).
- **A wisp:** one long curl sweeping down from a top corner across a quarter of the width, about 70 x 30 px, with a white leading edge (measured bbox, mi2-bg-1-081; by eye mi2-bg-1-054 has two such diagonal bands).
- Colour a day cloud as the top of the sky's own run, not as white plus grey: body L* 80 to 90, brightest tone L* 86 to 97 with a touch of blue (chroma 5 to 13, never pure white); shade in 2 to 4 tones L* 60 to 80 that are less saturated than the sky beside them (chroma 14 to 33 against 32 to 50) and lean cyan (hue 237 to 257) (measured: mi2-bg-2-028, mi2-bg-0-024, mi2-bg-1-046, mi2-bg-1-051).
- Light the top: the top third of a streak or bank is 1 to 5 L* lighter than its bottom third, the lobes of a bank lit on their upper rims (measured mi2-bg-2-037, mi2-bg-2-036; by eye mi2-bg-2-028, mi2-bg-1-051). The edge of a cloud is grainy, the lit edge one hard row brighter.

## Night sky: a royal blue that lightens to a glow band, never a black (mi2-bg-0-017, mi2-bg-0-109, mi2-bg-0-016, mi2-bg-0-023)
- Paint the top L* 14 to 26, hue 291 to 297, chroma 34 to 56: a saturated mid-dark blue, not navy-black (measured: mi2-bg-0-109 14, mi2-bg-0-017 19, mi2-bg-0-023 23, mi2-bg-0-016 26).
- Lighten it 15 to 45 L* toward a pale band low in the sky, at 40% to 100% of the sky's height: a glow behind a hill (mi2-bg-0-017, to L* 35 median and 73 at its brightest), a bright band at mid sky (mi2-bg-0-016, L* 63 to 69, chroma 45), the sky over the horizon (mi2-bg-0-109, L* 39), or a lit cloud bank (mi2-bg-0-023, L* 44 to 59) (measured row medians). The band turns cyan as it lightens (hue 267 to 285).
- Grain as by day but finer: step median 3.0 to 3.7 L*, lone pixels 14% to 30%, checkerboards 0.5% to 4.3%, 46 to 121 colours (measured: mi2-bg-0-017, mi2-bg-0-109, mi2-bg-0-023, mi2-bg-0-016).

## Stars (mi2-bg-0-017, mi2-bg-0-109, mi2-bg-0-023, mi2-bg-0-007)
- One star per 300 to 370 px of dark sky (measured: mi2-bg-0-017 32 stars, mi2-bg-0-109 17).
- About half are single pixels or 2-pixel dabs of pale blue (peak L* 60 to 75); the other half are 3 x 3 crosses, a near-white centre (L* 85 to 100) with four 1-px arms one tone of pale blue darker; 1 or 2 per room are 5 px across, a second fainter pixel on each arm and dim diagonals, the brightest star (measured sizes: mi2-bg-0-017 15 singles, 14 five-pixel crosses, 2 bigger; by eye at x8).
- Scatter them in loose clusters of 2 to 4 (nearest neighbour 5 to 10 px against a mean spacing near 17), spread evenly through the dark part (47% to 50% in its upper half), and stop them where the sky passes about L* 35 and behind cloud (measured: mi2-bg-0-017, mi2-bg-0-109; by eye mi2-bg-0-023).

## Night clouds (mi2-bg-0-109, mi2-bg-0-017, mi2-bg-0-023)
- 1 to 3 clouds: lens shapes 60 to 96 px long and 12 to 25 tall, or one long band across half the sky (measured: mi2-bg-0-109 76 x 25, mi2-bg-0-017 96 x 12, mi2-bg-0-023 60 x 25 plus a band).
- Body L* 47 to 70 in the sky's own blues, lit edge L* 77 to 87 turning cyan (hue 258 to 270), soft and grainy, never a hard outline (measured: mi2-bg-0-109, mi2-bg-0-023).
- Light them along the bottom more often than the top (bottom third 8 to 22 L* lighter in mi2-bg-0-017 and mi2-bg-0-023; the top lighter in mi2-bg-0-109) (measured).
- A dark puff may sit on a lit cloud as its own small shape (by eye, mi2-bg-0-109).

## Moon and sun (mi2-bg-0-017, mi2-bg-0-016, mi2-bg-0-109, mi1-screen-1-002, mi3-bg-part3-006)
- MI2 shows no moon and no sun disc in any background; the moon is implied by its light: pale lit tops of hills and stones, the glow band, the pale far sea (by eye, every MI2 night and day room).
- If a moon is drawn, take MI1's small one, not MI3's: a disc about 10 px across near the top of the sky, pale lavender L* 65 to 79, one or two darker marks, a 1-px greyer rim, no halo (measured palette, by eye size: mi1-screen-1-002).
- MI3's moon (a disc about 130 of 640 px with a halo half again as wide, spiral cloud over it, mi3-bg-part3-006, mi3-bg-part3-025, mi3-bg-part0-002) is the MI3 manner and does not belong in an MI2-manner picture.

## Storm sky: stacked banks over half the picture (mi2-bg-3-083, mi2-bg-3-068, mi2-bg-3-069)
- Give the storm 55% to 57% of the height (measured horizon rows: 80 of 144, 112 and 113 of 200).
- Paint it as 7 to 9 horizontal banks 8 to 14 rows thick running the whole width, each edge rising and falling 3 to 8 px over 100 (by eye), in violet-grey: hue 292 to 301, chroma about 17, the full value range L* 6 to 91 (measured, all three).
- Darkest at the top (median L* 23 to 43 in the top rows, 3-083 and 3-068), lighter toward the horizon (median L* 52 to 75 in the bottom tenth) (measured); in mi2-bg-3-069 the top rows are a lit bank (L* 62), so the dark can sit second from the top.
- Light each bank along its rounded upper rim and leave its flat underside dark; edges where dark meets light below come 1.0 to 1.3 times as often as the reverse (measured edge count; by eye x4).
- Open 4% to 5% of the sky as cyan gaps between banks (L* 60 to 67, chroma 30 to 35, hue 256 to 262), long thin slits mostly in the lower 60% of the sky (measured).
- Lay a near-white band 3 to 5 rows tall (L* 74 to 80) right on the horizon, then the sea at L* 11 to 15 (measured, mi2-bg-3-083; by eye mi2-bg-3-069).
- Coarser grain than any other sky: step median 5.5 to 6.9 L*, 65 to 99 colours (measured).

## Where sky meets sea and land (mi2-bg-2-028, mi2-bg-1-081, mi2-bg-0-024, mi2-bg-2-038, mi2-bg-0-016)
- Rule the sea's horizon dead level, one row, across the whole width (by eye in every sea room).
- By day the far sea is the darkest band of the sea, 40 to 60 L* under the sky just above it (sky L* 70 to 81, sea L* 16 to 31), often with one row of a middle blue (L* 55 to 62) as the seam, or a 1 to 2 row pale line (L* 80 to 90) just above it (measured: mi2-bg-2-028, mi2-bg-1-081, mi2-bg-0-024).
- Under a pale sky the far sea is lighter (L* 59, darkening to 45 below) but still 20 L* under the sky (measured, mi2-bg-2-038).
- At night the far sea can be the lightest line of the picture: a 1-row band of L* 87 under a sky of L* 43 (measured, mi2-bg-0-016).
- Land cuts the sky with a crisp edge of its own value; a lit grass or rock top reads against the sky by value and hue, without an outline (by eye: mi2-bg-2-037, mi2-bg-2-036, mi2-bg-0-017).

## How the sky's light colours the land (mi2-bg-0-017, mi2-bg-0-109, mi2-bg-3-068, mi2-bg-2-037, mi2-bg-2-036)
- **Night:** give the land the sky's own run. Darks (L* under 25) at hue 290 to 300, chroma 18 to 34, blue not grey; mids chroma 39 to 59; the lightest pixels turn cyan as the sky does at its glow (74% to 87% of land pixels over L* 70 at hue 225 to 270) (measured: mi2-bg-0-017, mi2-bg-0-016, mi2-bg-0-109).
- **Night lit planes:** the moon lights whole top planes, not only rims: 2% to 12% of the land below the horizon is over L* 70, hill crests and stone tops lit as broad pale-blue shapes (measured: mi2-bg-0-017 12%, mi2-bg-0-016 10%, mi2-bg-0-109 2%).
- **Storm:** the land takes the clouds' violet-grey: darks a* +5 to +8, b* -4 to -21 (chroma 6 to 24), mids blue (chroma 42), lights almost all cyan-blue (96% to 99%) (measured: mi2-bg-3-068, mi2-bg-3-069). No warm colour anywhere in a storm room.
- **Day:** shade is not blue. The darkest land (L* under 20) is near-neutral (b* 0 to +4), the mid tones keep their own warm or green colour (b* +11 to +45), the lightest land goes a little paler and cooler than its mids (measured over 10 day rooms: mi2-bg-2-037, mi2-bg-2-036, mi2-bg-1-046, mi2-bg-1-053). The sky shows on day land only in what reflects it: sea, wet sand, window glints.

## Variety between rooms (mi2-bg-2-037, mi2-bg-1-081, mi2-bg-2-028, mi2-bg-2-038, mi2-bg-1-054)
- No two day skies share a cloud kind and a top value: streak tiers (mi2-bg-2-037, mi2-bg-2-036), a cumulus bank (mi2-bg-2-028), one wisp (mi2-bg-1-081), diagonal bands in a dull teal sky (mi2-bg-1-054), a pale hazy sky (mi2-bg-2-038, mi2-bg-1-051); pick one kind per picture (by eye).
- MI2's day tops span 27 to 50 L* across its rooms (measured). Keri does not follow that: one island at one hour has one sky (art-direction rule 27); only the clouds differ from scene to scene.
- No MI2 room shows dawn, a warm dusk, a sun, a rainbow or a moon disc (by eye over every MI2 background and screen on the shelf).

## Where the shelves differ (mi1-screen-1-002, mi1-screen-4-061, mi1-screen-3-015, indy4-screen-20230603-174827, mi3-bg-part3-022)
- **MI1 VGA night:** near black at the top (L* 3 to 4), violet toward the horizon (L* 21 to 25, hue 296 to 302, chroma rising from 13 to 56), in 8 to 11 even bands 5 to 6 rows tall joined by ordered dither (checkerboards 19% to 20% of the sky against MI2's 0.5% to 4.3%), step 2.3 L*; stars mostly dim single pixels (peak L* 22 to 58), one per 400 to 460 px, a few crosses up to 11 px; a small moon (measured: mi1-screen-1-002, mi1-screen-4-061). Take its moon, never its dither or its black top.
- **MI1 day and EGA:** cyan skies (hue 209 to 221, L* 72 to 84), cloudless, flat or banded with dithered seams; the EGA day sky is one flat cyan (measured mi1-screen-3-015, mi1-screen-3-018; by eye mi1-bg-1-seamonkey, mi1-bg-0-cu-dock).
- **Fate of Atlantis:** smooth ramps with little grain (lone 6% to 14%, checkerboard about 2%): a violet dusk with long dark streaks (L* 24 to 59, hue 295 to 302, 16 tones in 30 rows, indy4-screen-20230603-174827), a near-flat pale day sky (L* 85, indy4-screen-20230603-180350), a window sky dithered (checkerboards 25%, indy4-screen-20230603-172041). Its dusk is violet, not orange.
- **MI3:** spiral cumulus in purple-grey shade, a very saturated day top (chroma 77, mi3-bg-part1-014); teal-green nights (hue 164 to 212, chroma 10 to 28) with a huge haloed moon and stars as sparkles (mi3-bg-part3-022, mi3-bg-part3-006, mi3-bg-part3-025). The art direction names MI3's skies as a lesson for curl only (d111); its hue, moon and spirals stay out of an MI2-manner picture.

## Our hours against the pictures (keriPalette.ts KERI_HOURS; mi2-bg-2-028, mi2-bg-0-024, mi2-bg-0-017, mi2-bg-0-109, mi2-bg-3-083)
- Day sky runs L* 50 to 89, hue 278 to 251, chroma 48 to 15: the top is in MI2's range, but the horizon is paler and greyer than any deep-kind MI2 sky (MI2 L* 60 to 81, chroma 25 to 38).
- Day cloud's lit tone is pure white (L* 100, chroma 0); MI2's brightest cloud tone is L* 86 to 97 with chroma 5 to 13.
- Night sky runs L* 18 at the top to a glow band of L* 62 low down, inside MI2's (top L* 14 to 26, glow band L* 35 to 69).
- Dawn and dusk skies end in pink, orange and yellow at the horizon (hue 21 to 75); no picture on the MI2, MI1 or Fate of Atlantis shelves has a warm sky. The warm dusk is ours, from the island, not from the manner.
- Day sea's first tone (L* 25, the dark line under the horizon) matches MI2's far sea (L* 16 to 31).
- TODO(painter, R2): `day.cloud[0]` in `KERI_HOURS` down from pure white to L* 90 to 95 with a touch of blue, and the day sky's horizon deeper than L* 89; both change every scene, so show the maintainer the scenes before and after.

