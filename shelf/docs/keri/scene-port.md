---
title: "Scene: the southern harbour: notes, what was noticed, improvement tips"
---
# Scene: the southern harbour: notes, what was noticed, improvement tips

These notes are the painter's. The reference photographs of Keri and the reference screenshots stay out of the repository ([docs/keri.md](../keri.md) section 6). On the map the southern pier is a stone quay with a square head, its beacon and two small boats (`southDock` in `mapPicture.ts`), so the map and the scene agree.

## The new design

The pier, its statue and the view are designed anew; the passes below are lessons, not something to keep. Still shelved: the main view is painted, with its live fire, and nothing of it is in the game.

- **Main view:** from the sea at a raised eye, the statue in the middle, the pier curling behind it and running out of the picture at the right, and beyond them only the open sea: no village and no land, so that nothing competes with her. The island is turned about a quarter against the map for it. She stands so that the sky over the pan has room for the whole fire.
- **The statue** is carved from one massive boulder, and the pier runs right up to it and merges into it: the right part of the pier's end is the half-carved boulder. There are no stairs from the pier up to the statue: the way up is a rocky cliff, a locked area the player has to unlock. Her lower part stays an uncarved boulder, so the robe is short and slim and grows out of the raw stone. She is a worshipper of the seas, someone who understands the might and the calmness of the water: stout, but never a regular person dressed up. She is calm above and storm below: closed eyes, a plain wet robe with a ship's rope for a girdle, and the pan raised clear of her head like an offering. No carved waves round her: the robe goes straight over into the raw rock.

Painted: the statue, `src/game/ui/pixel/keri/pierStatue.ts` with its colours in `pierInks.ts`, in a measure of her own that is set to the 640 x 360 picture (`U`); her hands, eyes, mouth and flowers are drawn for this one size and must be drawn again for another. She is seen from about 25 degrees to the left of straight ahead, and both hands visibly hold the pan: it rests in her palms, the wrists bent back, the fingers slim and running outward and up along its side, the thumbs behind it and out of sight (a thumb on our side of the bowl reads as a hand put on the wrong arm). The hands are cut pixel by pixel after a posed model of a real hand. Her hair is the same rock as she is: the plaits lie flat on her chest and robe in low relief, with cut grooves, no line round them and no sky behind them, and the mass of the hair runs into neck and shoulders. Hair that hangs free reads as real hair in a stone colour. The near plait is broken off above the rope. Her arms are clothed to the elbow in wide wet sleeves that sag to her sides in one long curve, their few folds following it (folds fanned out from the shoulder read as a sea shell). Her face is gracious: a soft long oval, high thin brows, lashes bent down like a bowl, small lips with the corners lifted, the head bowed a little the way she looks.

The scene round her: `paintPier` in `pierPicture.ts` (the paint), `pierShape.ts` (where everything stands, in metres, and the viewpoint), `pierStone.ts` (the masonry), `pierFire.ts` (the fire and its light). The sun stands at the upper left.

- **The fire burns at dusk and at night**, the firepans' own fire (`windFire.ts`). The pan stands between it and her, so its light never falls on her or her boulder: they stand dark in the pan's round shadow, which swings with the flame, and past it the fire lights the pier, the rocks and the sea.
- **The stairs go on into the water:** their outer half continues past the platform's edge and down under the sea, hewn from the living rock with chipped edges and hollowed treads (`DIVE` in `pierShape.ts`, in metres); the view under the water shows the rest of the same stair. Under the surface its treads are the sea's own pale tones and fade with the depth.
- **One rock:** no line runs where the pier meets the boulder. The cliff's foot spreads out over the deck, and the pier's courses run a few steps into it and end as cracks. A dark upright patch on the cliff reads as a door, so its shade starts at a slanting ridge.
- **Ground is darker than she is:** deck, stairs and platform lie a few tones under her robe, so that the eye goes to her.
- **Rock as in the 1991 game's cliffs** (atlas `cliff`, rooms 1-058 and 1-059): split into long slivers of unlike width (`split` in `pierStatue.ts`), each lit on the sun's side and dark on the other, with near-black cracks that open and close. Smooth slabs in near tones read as bland.
- **Closed below by dark rocks** right under the viewer in both lower corners, and long curling pale lines on the water round the platform with a deep blue one behind each (rooms 1-051 and 2-028). Grass grows on the rocks only where they are nearly level.
- **Moss and lichen** on the boulder are lone specks, the weed sits only at its foot; patches read as paint laid on.
- Ours, not the island's: the pier's bend, its arches, the platform, the creels and the boat.
- `TODO(painter)`: the dawn by eye, moving water and clouds as layers, the entry in `tools/art/pictures.ts`, the second close-up, the other hours of the first, and the walk boxes in `content/scenes/` once the scene format holds them.

- **The round platform** round its foot lies almost at sea level; the stairs go down to it from the left of the pier's end. It ends at the stairs: to their left there is only open water. The statue keeps its height.
- **Close-up 1:** from the low platform, a click on the statue's foot pans the view up along it. It only shows that the statue is a place of interest. Painted by day: `paintPierBelow` in `pierBelow.ts`, one picture of 640 x 920 whose lowest 360 rows are the start screen, with the pan out of sight above. The viewer stands about 18 metres from her, a little to the left. Her head and arms are modelled in the round (`pierSculpt.ts`, `pierBelowHer.ts`) and laid in flat planes, since a drawing made for the front view does not turn; her hands (`pierBelowHands.ts`) are cut pixel by pixel after a posed model of a real hand, the fingers no longer than the back of the hand (long even bars reaching to the wrist read as alien); masonry and sea are the main view's own (`pierStage.ts`). The raw rock is the same in both views (`pierCrag.ts`): beds that slope across the whole boulder, two faults where they have slipped, blocks wider than tall, a ledge with a lit lip and deep shade under it where one bed stands out; long upright slivers read as bark. Its stone has more than one colour: rust under the ledges, ochre and lichen on them, slate in the shade, a violet cast on lit faces; she herself keeps to the one grey, so that she stands out from it. So that she reads as carved and not as a person painted grey, `pierChisel.ts` works her over clearly, not faintly: skin and cloth are cut into flat planes with hard edges, the tool's strokes run side by side over them, veins of the rock run on through sleeve, plait and robe, and a few edges are chipped. The planes of her face are placed by hand (`MIDLINE`, `PAIRS` in `pierBelowHer.ts`): planes laid by chance read as scales, and strokes round the mouth as a beard. No cut of her face is one plain tone, or it reads as a grey patch: each keeps some of the round form's shading and fine strokes of the tool, the shade under the chin too. Her folds are a few deep troughs and many faint ones; even dark lines read as pinstripes. The tool's strokes stay off her hands, where they read as the lines of a palm. Her belt (`pierBelt.ts`) arches up in the look from below and lies level in the main view, which sees it from a little above; it is a flat band with a thin rope along each edge and a round buckle in the middle that holds hints for puzzles; nothing hangs down from it in front of her, since a rope's end there never reads as a rope. The buckle shows a keyboard bent into a circle, C at the top and on clockwise, and in the middle the arch over a dot of the stone under water. AX-3 provisional: three of the keys have a hole bored in them (C, E, G) until the puzzle says which. Eyes, mouth and the edges between her parts are cut grooves with a lit lip under them, never ink. A gull on the boulder's shoulder gives the measure.
- **Close-up 2:** the statue's side, one tall picture up to the head, where the player arrives once it is unlocked and can try to climb with all the needed items.

## What it is

The southern port, at the slipway south of the lighthouse: the wider stone dock where most visitors land, the teacher among them. The north jetty (the docks scene) is the warden's and a few special characters'. Its place in the world model is the slipway's foot by the water, (34.5, -90) m from the lighthouse (`scenes` in `content/world/keri.json`), where the map draws its pier. It is closed until the maintainer opens it (d113).

## Direction for the picture

- The southern docks, a wider stone dock where most visitors arrive, so that various boats can be shown; not the northern docks (used by the warden and some special characters).
- It need not match the real place one to one; it is painted in the 1991 game's manner, with its flavour, and its runs follow the atlas.
- The view looks west to east, with no coast, no buildings and no features: only the pier, much larger and heavier, the water and any boats that visitors came with, landing on the far side.
- The view has two stages: the pier with no underwater scenery, and the underwater one, where a click on the water pans the view down into a rich, coral-like world for future underwater characters.

## Pass 2: the atlas review and what changed

The first art review of the port found everything ruler-straight (the waterline, the parapet, the courses, the plumb head, the boats), no dark foreground, props as perfect boxes, the reef's fans as grids and its tubes as bars, no reflection under the quay, a weak lamp and no moonlit water at night. Pass 2 answers it:

- **Bent:** the courses rise and fall (`settle`), the quay's foot is lumpy (`footAt`), the face and the head lean back (`batter`), the parapet's blocks are lumpy, the bollards lean, the crates are skewed and the barrel leans.
- **Closed below:** the quay's dark reflection under its foot, broken into level dashes, a foam line where the water laps, and below it the near water in the swell's long bands (`nearWater`): each a stroke of the trough's tone with now and then a pale crest, thicker and wider toward the foot, so the sea is strokes all over. By day the troughs are the sea's darkest and close the picture below; at night the near water is one moonlit plane a step over the far water, lighter again under the moon, its troughs a step under it. The two near piles are old trunks (`nearPile`): each leans its own way and bends, swells toward its foot, its sides wander, its top is cut askew and chipped, one iron band bent with the wood with rust running under it, ragged weed at the water line; flat dark shapes the grain leaves alone.
- **Props off the box:** a real coil of rope; two fat old mooring piles (one at the far left, one off the head) standing to the bed.
- **The reef organic:** the fans' ribs wobble and their hoops break, the tubes bend and flare, the kelp's blades come off one side at a time.
- **Night:** the moon stands high over the open water between the boats and lights a broad plane of it, and the beacon's lantern glows over the far sea, its warm dashes on the water under it.

The beacon post at the quay's head is the quay's own gear, as the bollards and the ladder are, not a building or a feature of the view (the view holds only the pier, the water and any boats that visitors came with); it is the one light at night.

## Pass 3: arches, boats and wonders

- The underwater arches stay, with just their top part visible above the water.
- Boats after the 1991 game's houseboat and small galleon, painted by us: a tubby houseboat, a crooked little house on its deck and a grey seal carved at its bow, and a stubby carved galleon with a high stern castle and no letter or shield on it (`houseboat` and `galleon` in `portBoats.ts`). The houseboat lies at the quay while `PORT_MOORED` is provisional; the galleon is the teacher's and sails in with her arrival script (ft_1_27).
- More Monkey Island quirkiness, especially underwater, where the painter is free to invent; a locked treasure chest. The coral creatures need not exist in the real world.
- For now the galleon is the teacher's boat.

What changed: the three arches are full round heads that cross the water, no two alike (`PORT_ARCHES`): their crowns and wedge stones show above it, dark under them, their shoulders and piers under it. The ladder and the tyres hang on the piers between. Under the water are the wonders no real sea has (`portWonders.ts`): the locked chest and invented corals and creatures.

## Pass 4: smooth behind, grain on the things

- The sky, ground and plants may be separate layers with separate palettes; the sky and background are smooth as in Monkey Island, while the details, buildings and so on are pixel art with grain.

What was wrong: the sky had 11 tones over its 68 rows, mixed with an ordered dither and then moved about by the grain in long strokes, so the eye saw the steps between far-apart tones as noise. The 1991 game's skies have grain too, but between many near tones (80 to 100 colours in a patch of sky of the two screenshots), and that reads as smooth.

What changed:

- **The sky is laid smooth:** a run of 23 tones (`scenePalette(..., { sky: 3 })`: no step of lightness over 3, where the shared run steps by up to 8), one tone to a row, no dither and no grain.
- **The water takes no grain:** the sea keeps the kit's own bands and dashes of light, and the water under the surface is flat bands with its shafts of light. The grain of scanned paint lies on the things only: the stone, the wood, the reef, the paint.
- **No chessboard in the water:** with the grain off, the ordered dither the kit's sea lays where a band shades into the next showed as a pattern (art review 4). The port turns it into short level dashes of the two tones (`calm` in `portPicture.ts`), and its own near water and the water under the surface are laid without dither.
- **Where the colours came from:** the picture holds 256 and was full, so the port names no grass run any more (12 places); the weed's and the kelp's greens are the bush's (`LEAF` in `portPicture.ts`, `leaf` in `portWonders.ts`).
- The boats stay as they were in pass 3 (no grain was added to them).

The landing:

- The stair does not just end: a small lower level reaches the waterline and smaller boats.
- The stair now ends on a low landing of stone a step over the water (`PORT_LANDING` in `portPicture.ts`): wet slabs before the quay's face and on round its head toward the pile, one course of long blocks for its near face with weed at the water, a stub of a bollard at its seaward corner and an iron ring in the quay's face over it for a small boat's line. Under the water it stands on two legs with a low round opening between them, in the sea's blues as the quay's foundation is.

## How the picture is made

- **One tall cut** (`src/core/layout/port.ts`): 640 fine pixels wide and 560 tall. The view on top is its first 360 rows, the whole main area of the screen (art-direction rule 2): 108 rows of sky, the quay and the water line in the upper 248 rows, and near water below, where two big dark piles close the lower left corner. The view under the water is the 360 rows from row 200 down, so the sea under the quay is 294 rows deep. Above the water the two views are the same paint (`portPicture.ts` copies the top view's first look), so the pan between them shows no seam.
- **On top** (`portPicture.ts`): the bare sky, smooth in a run of 23 tones (the clouds are their own pictures and drift), the sea from the kit (`water/sea`) with level dashes of light where the sun or the moon lies, then the quay. The quay is a parapet along its far edge, a strip of top slabs, a coping, and a face of big blocks laid by hand (`blockCourses`: no two courses the same height, no two blocks the same length), lit by the hour, with slime and barnacles at the water. On the quay are bollards, iron rings, tyres on ropes, a rusty ladder, a stair at the head down to the low landing, crates, a barrel, a coil of rope and the beacon post with the kit's lantern.
- **The boats** (`portBoats.ts`): each kind its own picture in two looks (it rises and settles), laid at a berth from the stern's point at the water. Their mooring lines run down behind the parapet, and the quay is laid again over them (`front`), so any boat fits any berth. The kinds are a white launch, the fisherman's tarred rowing boat, the border guard's grey patrol boat (no insignia), a sailing boat and an aluminium motorboat, and two of our own in the 1991 game's manner: a houseboat (a crooked red cottage on a tubby hull, washing on a line, a smoking stovepipe, a grey seal carved at the bow) and a stubby tarred galleon (a leaning stern castle with a carved sun, a banded mast, a furled patched sail). The galleon is the teacher's boat for now. Which boats lie there is `PORT_MOORED`, AX-3 provisional (below).
- **Under the water**: the water in five flat bands with shafts of light, a far reef's dark line and far fish. The quay's foundation is in the sea's blues on three round arches, with weed trailing from it. In front are three mounds of coral rock with fans, branching corals, tube sponges, brain corals, anemones, kelp up to the light, sea grass, a starfish, a crab, an urchin, an old anchor with bubbles, a school of silver fish, five bright fish, two jellyfish and a seahorse. Over the reef are the wonders (`portWonders.ts`), things no real sea has: the locked chest with gold light leaking from its lid, a crab walking off with its key, organ-pipe corals blowing bubbles in turn, candy-cane corals, gramophone-horn sponges, lantern corals that glow at dusk and night, an octopus in an amphora, a hermit crab in a teapot, a giant clam with a pearl, a fish that walks in boots, a shy one looking out from behind a pier, and a driftwood arrow pointing up, the way back.
- **In the game** (`sceneLife.ts`, `AdventureScene.ts`): `SceneLife.dive` gives a place a second view. A press on the near water pans the view down in 900 ms, and a press on the strip over the water up there, or Back, pans it up again. With reduced motion it switches at once.

## Open

- TODO(R3): moor the boat of each visitor who is here today (the teacher's galleon, the fisherman's rowing boat, the border guard's patrol boat), from presence (ft_1_25), and nothing at a berth nobody came to (`PORT_MOORED` in `port.ts`).
- NEEDS-HUMAN: the port's view may be moved to another place on the quay; its picture is not refined further until the maintainer decides where it looks from.
- TODO(painter, R3): a berth at the low landing for the small boats (the rowing boat, the motorboat), lying in the near water before the quay; the boats' pictures are made to lie behind it today, their waterlines hidden.
- TODO(painter, R2): the smooth sky and the grain kept to the things in the other outdoor scenes (the docks' sky is grained in strokes today), once the maintainer has seen it here.
- IDEA: underwater characters on the bed's two open patches (future underwater characters).
