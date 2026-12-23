# Living things: what moves in a place, and how

**Model:** the docks hut's firepan for open flames, the knoll for embers and their sparks, the harbour for water and wind, the room for the small things indoors. The world uses the full capability of Phaser to be dynamic, so that organic randomness is not hard-coded statically; particle emitters are not against the vision (modern sparks and fireflies with 1990s pixel art are a good combination); and every future scene considers these small details too. The picture is 1991 pixel art; its small living things are made to the highest grade the stack allows (d314). Decisions: [d156](../../../docs/decisions/art.md#d156), [d314](../../../docs/decisions/art.md#d314). Code: `src/game/ui/pixel/` (`windField.ts`, `flicker.ts`, `motes.ts`, `flock.ts`, `sway.ts`, `wisps.ts`, `leap.ts`, `liveWater.ts`, `swimMotion.ts`), laid by `PixelScene` (`liveWater`, `liveLayer`, `motes`, `gulls`, `blend`).

A painted place is not done when its picture is. **For every place the painter answers five questions, in `src/game/adventure/sceneLiving.ts`: what fire, what water, what wind, what birds, what small life?** Each gets a sentence, or `none:` and why. `SceneLife.living` is required and `sceneLiving.test.ts` fails for a scene with no list or an empty answer, so a new scene cannot be added as a still picture without someone having decided so. A room or the map has no such list yet: walk the same five questions by hand.

## Types

| Kind | What there is | How it is made | State |
|---|---|---|---|
| fire | flames behind glass (the stove) | one smooth loop of drawings, tongues rising in turn, each blended into the next, at a pace that wanders (`flameAt`) | picked (the flame licks, never bites) |
| fire | open flames: a firepan of any size | not a loop: each tongue is the trail of hot gas from one place in the bowl, carried by the wind, the bowl's own eddy and small rising whirls, so it wraps round, rolls up and tears off by itself; the tongues slide along the bowl; laid in flat tones of the `ember` run (`windFireAt` with `FIREPAN_LOOK`, `keri/windFire.ts`) | picked: the house's fire wherever flames stand open; never a filled ball, sky stays between the parts |
| fire | an open flame's sparks | born in small bursts, they ride the flame's whirls, slip free and drift off on the wind, pale to dark red, sharp dots with a short tail while young (`laySparks`) | picked |
| fire | embers, a lamp's, a lantern's light | looks blended at a strength that wanders with flares (`glowAt`, `PixelScene.blend`) | picked (approved) |
| fire | sparks | sharp dots, no glow; they leave the whole bed of coals (`Bed`) and swirl and dance up as the clouds move: shared eddies of the hot air carry the plume, and each spark spins round its own small eddy that widens as it climbs; they cool white to red; about one in three climbs on into the sky (`sparksAt`) | picked: sharp dots, not glow; some reach the sky; never straight up from one point (live fire moves akin to the clouds) |
| fire | a spark's streak | a young spark draws a short streak of one dimmer, cooler dot under it (`sparksAt`, d314) | candidate |
| fire | a stirred bed | a crowd of sparks bursting up at once | turned down: the scene stays steady, no sudden agitation of the coals |
| fire | smoke | one thin thread the gusts bend (`paint/smoke.ts`); by day and in the half light only | picked (a thin thread, not puffs of balls; no smoke during the night, none from boats) |
| water | the sea's strokes, glints, rings, surf | recorded by the painter, lit by the game (`paint/live.ts`, `liveWater.ts`) | picked (approved) |
| water | spray off rocks | drops thrown in a gust, falling back (`sprayAt`) | built, not yet judged alone |
| water | a moored boat | painted once; rides the swell by parts of a pixel, each boat in its own time (`bobAt`) | candidate |
| water | a jumping fish | now and then, an arc and a spreading ring; a silver side under a grey back, the ring two rows of dashes in the water's own pale tone, white only where it breaks the water (`leap.ts`) | candidate (art review 2: white strokes "read as brackets") |
| water | kelp, weed | painted once in still water, cut out, its rows swayed (`sway.ts` kind `weed`) | candidate |
| water | what changes its place under water from look to look (fans, anemones, sea grass, the wonders) | cut out of each look and stepped whole over looks that blend only the water's light (`PortPainter.moving`, `deepThings`) | candidate (art review 2: blended, they stood twice, half see-through) |
| water | fish, a school, jellyfish, bubbles | sprites on pure courses; the school as a flock (`swimMotion.ts`, `flock.ts`) | picked (approved) |
| wind | clouds, the looks' clock, water, smoke, gulls | all read one wind whose gusts cross the picture (`windField.ts`, `airOf`) | picked (approved) |
| wind | a pennant, washing on a line | painted once in still air, cut out with its contour, bent by the game (`sway.ts` kinds `flag`, `hang`) | candidate |
| birds | gulls | a flock (boids), each bird a three-look sprite, gliding mostly (`flock.ts`); over ground as pale as the bird (the map) a dark line under it (`gullLooks` with `edge`) | picked (approved); the line is a candidate |
| small | fireflies | soft glowing motes over grass, dusk to dawn (`firefliesAt`) | picked (the combination of modern sparks and fireflies with 1990s pixel art) |
| small | moths | sharp dots circling a lit lamp, warm as the lamp so they are not taken for stars (`mothsAt`) | candidate |
| small | dust in window light | soft specks in a slanted beam from the window to its patch on the floor, dawn and day, at depths, lit only inside the beam with soft sides, a flat flake flashing now and then as it turns (`dustIn` over `sunBeam`) | candidate |
| small | steam over a mug | short wisps leaving in their own time, in blocks of two by two as the room's sprites, bright at the mouth, gone half way up their box (`steamAt`) | candidate (mugs may steam; art review 2: a line one pixel thin "reads as a scratch") |
| small | a sleeper's letters | a z with each breath out, breaths of uneven length (`zzzAt`, `breathAt`) | candidate (Kiur may sleep with Zs) |

A candidate becomes picked when the maintainer has seen it and said yes; write the rule as one or two plain lines (no date, d165).

## Recipe

1. **Nothing organic is painted as a loop of frames.** The painter paints the thing once (or records where it may appear) and the game moves it. A loop repeats and steps; both are seen (a change of frame is very noticeable).
2. **Pure, from the time and the day's seed.** No dice while the game runs, no Phaser particle emitter: every motion is a function `(time, seed) -> pixels or places`, so the same moment always looks the same, tests and screenshots stay still, and reduced motion shows the first moment.
3. **Uneven on purpose.** Gaps between events, lengths of lives, paces and paths all come from the seed's dice or a slow noise; a clock that wanders must still only run forward (`windTime`, `flameAt`, `breathAt` show how).
4. **One wind.** Whatever the wind could move reads the place's `Air`: its clock for pace, its gust for strength, its way for direction. A new moving thing never brings its own wind.
5. **It follows the laws a student knows** (water follows natural laws): sparks rise and cool, spray falls back, steam thins, a flag is fast at its hoist, washing hangs from its line.
6. **Pixel art stays pixel art; the light round it is modern (d314).** A moved thing's heart lands on whole fine pixels; its glow, its depth, the light it throws on the picture round it and the smoothness of its path may use all the stack has (additive light, WebGL, a shader where the target laptop keeps its frame rate). A picked verdict holds: a fire's sparks are sharp dots with no glow.
11. **Depth and light make it alive.** A field of motes lies at depths: a near one bigger, softer and quicker across the eye, a far one a small bright point. A mote in a beam lights only inside the beam and fades over its soft sides, so it kindles as it drifts in. Where a mote is bright enough to light what is near it (an ember over the grass, a firefly over a leaf), that light is worth more than another mote.
7. **Calm before busy.** Fire licks, it does not bite; a boat rides, it does not hop. When a motion looks nervous, slow it and blend it before adding more of it.
8. **Blend tone, never place.** Two looks may melt into each other only where they differ in tone (light on water, a glow). A thing that stands in another place in the next look shows twice in a blend, half see-through: cut it out and step it whole, or move it live.
9. **A live thing is of its picture.** It is drawn at the size of the pixels round it (blocks of two by two in the room) and in the tones of what it lies on or is lit by: a ring in the water's pale tone, a moth warm as its lamp. Pure white and a line one fine pixel thin are the two things that read as a fault on the picture.
10. **To move a painted thing:** paint the picture without it, paint it once more with it, cut it out by its owner number so it keeps its contour (`BoatPainter.blownParts`, `PortPainter.kelps`), say its kind (`flag`, `hang`, `weed`), and lay it with `blownAt`.

## Open

The highest-grade pass (d314), in this order; each shown on the target machine at 1920 x 1080 before the next:

- TODO(painter, R2): the room's dust in its beam (built: `dustIn` over `sunBeam`); then a faint shaft of light laid on with light in the same beam, if it reads as light and not as a veil (no shadow or vignette over a picture).
- TODO(painter, R2): the knoll's flying embers: built, the swirl and the short streak of a young spark; next, the light a hot spark throws on the grass and the smoke near the fire. The sharp-dot verdict holds.
- TODO(painter, R2): fireflies at the knoll and the crossroads at depths, each lighting the blades under it as it passes.
- TODO(painter, R3): moths round the docks' lamp catching the lamp's light on their wings; steam over the room's mug as soft light; the sea's glints with a short bloom at the sun's path.

- TODO(painter, R3): from art review 2, not about motion and so left as they are: the letters of Kiur's sleep are hard to see at night (the room shades them as it shades him); the knoll's fire at night is a flat sheet of orange with no flames standing in it.
- IDEA(painter): the sea's colours cycle by palette rotation, which adds nothing to the build size.
- IDEA(painter): Kiur blinks while awake; a far boat crossing the map's sea; rain and snow as motes on the wind when the weather means something.
- NEEDS-HUMAN: look at the candidates above on the target laptop and say which stay.
