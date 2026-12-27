---
title: "Decisions: Art"
---
# Decisions: Art

Pixel art, palette, sprites, painted pictures, canvas and the art rules. One entry per decision, oldest first. Index: [DECISIONS.md](DECISIONS.md).

## d084

**Free third-party assets are welcome and preferred over redrawing standard symbols.** Features: ft_0_13.

Look in free packs first (Kenney CC0, OpenGameArt per-file licence, game-icons.net CC BY 3.0, free pixel fonts): CC0 preferred, CC BY/BY-SA with credit on `CreditsScene` through a string key, SIL OFL for fonts; never NC, ND, "personal use only" or an unstated licence. Every asset gets a row in `docs/assets.md` before use, and only the files used are taken, with the pack's licence beside them (`public/assets/<pack>/LICENSE`). Pixel art is imported to text rows, mapped to the palette and black outline (style A), at 1x, never fractionally scaled, and mixed styles on one screen are a defect (painted pictures follow d111). Never another game's ripped pixels, never AI-generated images, nothing that shows what to play without reading.

Check: untestable: licence and taste of third-party assets, judged by the maintainer and by the use-free-art-packs skill

## d086

**Estonian text is drawn in small capitals, with Õ Ä Ö Ü Š Ž inside the capital height.** Features: ft_0_18.

Estonian keeps sentence case (`LetterCase` `smallCaps`, the Estonian default): a capital in the text is the full seven-row capital, every other letter a five-row small capital on the baseline, and Õ Ä Ö Ü Š Ž are always the small capital with the mark in the two rows above it, so no text reserves extra rows and every label has one height (the tilde of Õ is a plain line). The font maps small capitals to Private Use Area characters (`drawnText` in `src/game/ui/pixel/font.ts`); `displayText` leaves the text as written. A word-initial full capital with a mark is not drawn ("Üks" starts with a small Ü); lowercase Estonian letters are drawn only for a player who chose small letters (ft_0_18.AC8).

Check: `src/game/ui/pixel/estonianFont.test.ts` "an uppercase letter is a full capital"; `src/game/ui/pixel/estonianFont.test.ts` "each have a glyph with the mark inside the seven-row capital height"; `src/game/ui/pixel/estonianFont.test.ts` "is as tall as one without"

## d097

**The sky follows the sun over Keri, computed offline; looks are layers.** Features: ft_1_14, ft_Y_14.

The core computes the sun's elevation from the UTC instant at Keri's lighthouse (`KERI` in `src/core/sky/skyPhase.ts`) with the NOAA low-precision formulas, no dependency and no network: night below -6 degrees, dawn or dusk -6 to +3, day above +3 (options with these defaults). A phase swaps the sky, cloud, moon and halo palette slots (`skyLooks.ts`), is decided when the picture opens and never swapped while viewed, and the room's window follows it; nothing is saved. `sceneLook(instant, options)` returns `{ phase, season, weather, holidays }` in layers (base, phase, season, weather, holiday props at named anchors), season null and holidays empty until ft_Y_14 adds their data, weather `clear` or `rain` (d383).

Check: `src/core/sky/skyPhase.test.ts` "is night, dawn, day, dusk, night through 1998-11-01 on Keri"; `src/core/sky/skyPhase.test.ts` "returns the phase, the weather and no season or holidays yet"

## d107

**Private room art reaches the game only at build time; the repository ships only its own drawn picture.** Features: ft_1_08.

A private portrait (art of unknown licence, such as a picture traced from a photograph) lives only in the gitignored `private/room/portrait.json` (d026; rows of letters plus a legend of palette colour names, up to 66 x 80 fine pixels). The plugin that paints the room at build time (`tools/vite-keri.ts`, d111) lays it in when the file exists and is sound (within the wall's limit, known colours), otherwise the repository's own drawn portrait shows. Nothing imports `private/`, so a build elsewhere (CI, a clone) has no private picture, and if a build is ever given to others (against d068) `private/room/` must be empty first.

Check: `src/game/room/privatePortrait.test.ts` "no file, or a file that is not a sound picture, gives no portrait"; `src/game/ui/pixel/keri/roomPicture.test.ts` "the portrait is painted into the picture where the plan hangs it"

## d110

**The pixel kit is a 79-colour palette, a pixel font and pictures as rows of letters on a 640x360 fine grid, drawn at a whole-number zoom under layout cells of 2 x 2 fine pixels.** Features: ft_0_13, ft_1_08.

The kit in `src/game/ui/pixel/` (`docs/sprites.md` section 1) holds the palette, a pixel font (capitals 7 px, lowercase 5 px with real ascenders), Kiur, icons and frames; textures are made from raw RGBA data (canvas readback was 3 times slower), and eighth notes are drawn, pairs beamed, lone ones flagged. `ART_CANVAS` (`src/core/layout/frame.ts`) is 640 x 360 fine pixels, 3x on the target screen: the zoom is the largest whole number that keeps it, at most 4, a page up to 4 fine pixels short of a zoom keeps it, centred and trimmed (`TRIM_FINE`: an F11 full screen at 1920x1080 gives the page only 1910 x 1070), and the staff stays vector at full resolution. Layouts, hit areas and font count in cells of 2 x 2 fine pixels (`ART_DETAIL`, a tested layout area of 320 x 180 cells), and new art is drawn on the fine grid with `PixelScene.fineImage`. No label reaches past its button's two-pixel frame and no pixel-font text runs off the screen, in either language (`PixelButton.labelFit`; the end-to-end check walks every screen).

Check: `src/game/ui/pixel/font.test.ts` "cover every letter, digit and mark the game writes"; `src/core/layout/pixelView.test.ts` "picks the whole-number zoom"; `src/game/ui/pixel/art.test.ts` "has a colour for every index"; `src/core/layout/frame.test.ts` "draws the art canvas of 640 x 360 fine pixels at 3x on the target screen"; `src/core/layout/frame.test.ts` "counts a picture drawn on the fine grid in cells, rounded up"; `tests/e2e/button-fit.spec.ts` "every label fits inside its button on the menu, settings, pieces, credits, main menu, room, and editor screens"; `src/game/ui/pixel/art.test.ts` "puts a label past the frame by how far its letters reach over the two-pixel border"

## d111

**The room and the map of Keri are painted pictures made at build time; outdoor scenes are pixel art in shared flat-tone runs.** Features: ft_1_18, ft_1_19, ft_1_08, ft_1_09, ft_1_14.

The manner is Monkey Island 2 as first released in 1991, never the 2010 remake (The Curse of Monkey Island lends single ideas, the clouds most), matched as closely as a picture needs and painted by us (d320). Pictures are painted in Node at build time by `tools/vite-keri.ts` (`virtual:keri-pictures`), each brought down to its own palette of up to 256 colours, so the game only unpacks them and moving things are small frames over them; painting code (`paint/`, `keri/`, the plans in `src/core/layout/`) imports neither Phaser nor the DOM, and unit tests call the painters directly, never `virtual:keri-pictures` (a convention until the lint rule planned in `docs/architect/painter-project.md` section 6 exists). A place fills the main area (art-direction rule 2); the room is a ray-cast lit set with short banded runs (d128), the map (`keri/mapPicture.ts`) is full colour from the world model with houses and island larger than scale and a painted place with a button rectangle for each scene (d113), its painted name "Keri" the one text exempt from string keys, and outdoor scenes are flat tones in runs painted back to front from the shared `keri/keriPalette.ts`, the hour changing only the palette (d123). Every picture is listed in `tools/art/pictures.ts` and held to the measured rules of `docs/art-direction.md` section 2 by `tools/art/pictureRules.test.ts` and `npm run art:check` (`paint-a-scene` skill): among them no shadow or vignette over a picture, runs with no step over `MAX_STEP` = 8 L*, one-stroke curl clouds, ground alive, every thing found or worn, and a place composed as a stage set with no golden ratio and no rule of thirds, after studying ten or more real examples of what it shows.

Check: `tools/art/pictureRules.test.ts` "every picture the build paints is held to the rules, and no other"; `tools/art/pictureRules.test.ts` "no step of lightness over its rule"; `src/game/ui/pixel/keri/keriPalette.test.ts` "no step of lightness is over MAX_STEP at any hour"

## d114

**Kiur is a tree pipit drawn from one small model on the fine grid.** Features: ft_0_13, ft_1_15, ft_1_08, ft_1_18.

Kiur (Anthus trivialis) is brown and streaked above, with a pale eyebrow, a buff breast with dark drops, white below, a fine bill and pink legs, round and facing the player. He is one model of rounded parts (body, head, tail, folded wings, bill) seen from any side (`src/game/ui/pixel/kiur/kiurModel.ts`, poses in `kiurFrames.ts`), drawn on the fine grid at 48 x 40 fine pixels, each material three flat tones in bands (not a lit render), with marks placed by hand; his 16 colours (four ramps: umber, buff, down, leg) plus outline and streak colours are in the palette. He has an outline only in the interface (darker on the shade side); inside a painted place he is painted like everything else in it (d111). He never frowns (the cap's edge falls away toward the back of the head, tested); the cheer is singing with the bill open and two gold notes.

Check: `src/game/ui/pixel/kiur/kiurModel.test.ts` "never frowns"; `src/game/ui/pixel/kiur/kiurModel.test.ts` "is brown and streaked above"; `src/game/ui/pixel/kiur/kiurModel.test.ts` "paints the same pose to the same pixels every time"

## d118

**Every screen is warm wood; the cold tones stay in the palette as paints, and every ramp stands out from the ink, backdrop and wood.** Features: ft_1_20.

The interface colours (`night`, `panel`, `panelLight`, `panelDark`, `dim`, `lock`, `groove`, `panelLit`, `honey`, `honeyDark`) are warm browns, so every screen turns warm in one place; the cold tones stay as `dusk` (four shades: room portrait, room palette) and `silver` (two shades), no sprite or painted picture changes, and the staff keeps its paper, ink and blue pointer (AX-0). The strip is one board with plates and slots cut into it (`trayBitmap` in `src/game/ui/pixel/frames.ts`): a dark line all round and a lighter line inside the top-left of a plate or the bottom-right of a slot or pressed plate; hover and held items a tone lighter, a switched-on slot has gold corner marks, and a cell shows its picture tinted (`tinted`: pale honey, cream on hover, gold when on), or its word if it has no picture. The palette has 79 colours; every ramp lightens in order and its mid shade has a contrast of at least 3 against `ink` and an RGB distance of at least 60 from the backdrop, ground and screen wood, and a new colour is original and gets a row in `docs/assets.md` (`docs/sprites.md` section 3.1).

Check: `src/game/ui/pixel/frames.test.ts` "cuts a plate into the board"; `src/game/ui/pixel/frames.test.ts` "marks a switched-on slot with gold in its four corners"; `src/game/ui/pixel/art.test.ts` "has 79 colours"; `src/game/ui/pixel/art.test.ts` "lightens every ramp in order, dark to light"; `src/game/ui/pixel/art.test.ts` "sets every mid shade off from the ink outline, the stage backdrop and the ground, and from the wood of the screens"

## d122

**Painted pictures get an advisory art review by a fresh reviewer against the MI2 atlas, and a picture is done only after the maintainer has seen it; nothing blocks, and a near match to a reference is reported as a trace check.** Features: none.

The `art-reviewer` agent (`.claude/agents/art-reviewer.md`, started by the `art-review` skill before a pass is shown, on a painter pull request, or on request) scores the atlas gauge per picture and hour, writes a critique under five headings (MI2 manner; quirk, not realism; Keri kept; a young student can read it; the four hours), lists the material picks (d124) and any idea of `docs/art-direction.md` section 8 that came back (a turned-down idea is not tried again unless the maintainer asks), and gives one verdict: `ready to show`, `needs a pass` or `off direction`; it is one comment-type PR comment, never blocks a merge and is not run in CI. The trace check (dHash 10 or less to a reference picture) is reported to the maintainer beside the two pictures with how ours was painted, a close match painted by us being allowed (d320); a gauge score (`refcat.py gauge`, `art:check`) only measures and is never a reason to add something the eye did not ask for. A picture counts as done only after the maintainer has seen it at the laptop's screen size, at every hour it has, beside the picture it replaces, with the review, the beside-MI2 sheet and a few seconds of it moving next to it, all made as `docs/art-direction.md` section 5 and the `paint-a-scene` skill say; the sheets stay local (d223), and the verdict is written as a plain rule in the scene's file under `docs/keri/` and, when it changes a rule, in `docs/art-direction.md` (`docs/architect/painter-project.md` rule 2, d222).

Check: untestable: a review process for agents and the maintainer's look, advisory and human steps

## d123

**Hours move a material's lightness along a curve and tint it instead of multiplying, so the night keeps MI2's light range.** Features: ft_1_19.

In `lit()` (`src/game/ui/pixel/keri/keriPalette.ts`) an hour has `value` (`floor`, `top`, `curve`: lightness L shows as `floor + (top - floor) * (L/100) ** curve`), `keep` (share of the material's own colour) and `shade`/`sun` Lab shifts mixed by lightness. Day is unchanged; dawn is 3, 94, 1.08 keeping 82 %; dusk 2, 90, 1.15 keeping 85 %; night 2, 86, 1.8 keeping 60 % with ultramarine shade and pale cyan moonlight (AX-3 provisional), a run's night spread held above 65 % of its day spread. `scenePalette(own, use)` takes the materials a scene paints with so a night with more in-between colours stays within 256; a palette over 256 must name `use`.

Check: `src/game/ui/pixel/keri/keriPalette.test.ts` "the night keeps a run long, as the 1991 nights reach from near black to a moonlit plane"; `src/game/ui/pixel/keri/keriPalette.test.ts` "a scene that names the materials it paints with gets only those"

## d124

**Recurring things in Keri's pictures are painted by one shared kit of families, types and variants, each material after one model picture.** Features: ft_1_19.

The kit is `src/game/ui/pixel/keri/kit/`: a family (stones, grass, bushes, trees, paths, lights, water, wood) has types (`stones/boulder`) with options and named variants, each painting from the scene's shared palette by a seed (same seed, same thing) and naming its runs with no colour of its own. A scene places kit types and never paints its own stone, tuft or bush; a thing only one scene has stays custom there and is lifted into the kit when a second wants it. `npm run art:render -- kit [family] [hour]` is the sheet the maintainer picks from: a type is `picked` or `candidate`, becoming picked only on the maintainer's word, and refining a picked type changes every scene using it. Each material follows one model scene or MI2 picture (the table in `projects/painter/artists-notes/README.md`, recipes beside it, `artists-notes` skill), checked against the atlas in every art review (d122); sky, ink line and buildings have no model, and the room is judged for overall style only.

Check: `src/game/ui/pixel/keri/kit/kit.test.ts` "paints only from the runs it names, the foam and the ink: no private colour"; `src/game/ui/pixel/keri/kit/kit.test.ts` "is the same for the same seed and another thing for another: no two alike"; `src/game/ui/pixel/keri/kit/kit.test.ts` "paints something, inside the box it names, at every hour"

## d128

**The room stays a lit set but is drawn as the 1991 rooms are: a bent view, leaning things, light in pools, flat island in the windows.** Features: ft_1_18, ft_1_20, ft_1_08.

The ray caster's result is painted over harder, as `docs/art-direction.md` rule 26 says: light in flat pools with ragged borders, lines in the thing's own darkened violet colour, no grain, colour held calm so only what burns is strong. The view is bent (`BEND` in `src/core/layout/room.ts`; `projectPoint` and `lookThrough` stay inverses so buttons, sprites and hung pictures land where painted) and nothing stands plumb (`Lean`, button boxes follow); the windows show the island as flat pixel art from the shared palette with a fat lit lighthouse in the left window and a level horizon (`keri/roomView.ts`). Furniture follows the 1991 manner (a pot-bellied stove with a barred door, a departure in `docs/keri.md` section 9; a thick-topped piano with two candles, a spindle chair, ball-topped bedposts), the foreground holds stacks of the warden's music (`keri/roomPapers.ts`, a bar struck out in red), windows and door have fat dark frames, and a thing that never moves is painted into the set: `ROOM_OBJECTS` is the piano, the door and the easel (the stand opens the other trainers, ft_1_08.AC11), and the chest is no button (`docs/keri/scene-room.md`).

Check: `src/core/layout/room.test.ts` "the view is bent as a hand draws a room"; `src/core/layout/room.test.ts` "a button lies round its thing as the thing leans"; `src/game/ui/pixel/keri/roomView.test.ts` "the sea windows show sky over a level horizon and sea under it, at every hour"; `src/game/ui/pixel/keri/roomPapers.test.ts` "every page carries a bar that was struck out and written again in red ink"

## d130

**Screens that are not painted places lie on the warden's walnut desk, with parchment card, open book, card catalogue, scroll and door.** Features: ft_1_08, ft_1_02c, ft_1_07, ft_1_15, ft_1_10, core_06.

`PixelScene.sky()` paints the desk (`paint/desk.ts`), a screen that keeps the toolbar has it on a rafter (`paintBeam`), and a painted place paints over it. A scene that writes on paper sets `inkWriting` (labels through `inkOf`, buttons in the `ink` look); results, ear trainer and credits are on a parchment card (`paint/card.ts`), the songs list, a song's parts, the lesson book and settings in an open book (`paint/book.ts`, shows only pieces that are on). Turning pieces on and off is a card catalogue of drawers by first letter (`paint/cabinet.ts`, `core/layout/libraryDrawers.ts`, ft_1_02c.AC7; empty drawer: blank front, no tap), the name is typed on the menu scroll with the computer's keys too, and Kiur's door is a painted door ajar (`paint/door.ts`).

Check: `src/core/layout/libraryDrawers.test.ts` "puts every piece in exactly one drawer of at most five, the drawers in order"; `src/core/layout/libraryDrawers.test.ts` "puts every drawer front inside the cabinet without two touching"

## d142

**Figures are built on one template character, a layered body with states, assembled per character or generated from a feature set.** Features: ft_1_24, ft_1_22.

The painter makes one template character with states idle, talk, play, listen, walk in swappable layers (head and face, hair, clothes, held thing, palette ramps for skin, hair and clothes). A named character is the template with its own layers and new layers only where needed; a non-figure (the bonfire's voice) is off the template; walkers and passing visitors are generated from the feature set with the seeded daily random, and the map uses a small version. `ActorDef` takes either a `sheet` or a `template` with chosen features.

Check: `src/core/scene/actorRuntime.test.ts` "takes exactly one of a sheet and a template"; `src/game/ui/pixel/actors/figure.test.ts` "generates islanders from the feature set, never a ghost, a held thing or a pocket"

## d144

**The template character is cast on MI2's grid: 2 x 2 fine-pixel blocks, no outline, five-tone ramps, lit by the scene's hour.** Features: ft_1_24, ft_1_21.

A figure is a puppet of few shapes per layer posed by two-bone limbs and cast on blocks of 2 x 2 fine pixels (`FIGURE_GRID`, MI2's 320-wide grid), face by hand (one pixel per eye and mouth). No line round the figure, unlike the interface's sprites: each material is a five-tone ramp (deep, dark, mid, light, high) lit from the upper front, shaded edge in deep, with contact shadows. A person cast larger than life size, near the viewer, is flat as in the 1991 game: one tone a material, cloth with its folds drawn in a second and what lies under another thing in a third, no shaded rim and no line (`nearFigure.ts`). Body shape A (head 19, leg 36 fine pixels at size 1; the shoulders fall from the neck, from the side the near arm hangs over the body) is drawn at a standing place's size, never bitmap-scaled, and figures take the hour light through `lit` (keriPalette.ts); code in `src/game/ui/pixel/actors/`, `npm run art:render -- figures [hour]`.

Check: `src/game/ui/pixel/actors/figure.test.ts` "makes five tones round the mid, from deep to high"; `src/game/ui/pixel/actors/figure.test.ts` "takes the scene"; `src/game/ui/pixel/actors/figure.test.ts` "is drawn at a standing place"; `src/game/ui/pixel/actors/figure.test.ts` "is painted flat"

## d145

**The teacher's screens are plain application pages, and the academic hat is a painted mortarboard in the main menu's corner.** Features: ft_1_26, ft_1_07.

The teacher's screens, in the game and on the phone, are plain and compact: no painted book, cloth or desk, the whole main area used (`PixelScene.register`, `core/layout/register.ts`); a cream ground in two columns with straight faint table rules (`paint/register.ts`), the application layer's sharp text (d338); they keep the toolbar and have no band. Art and immersive views are for the children's screens only. The hat is a painted mortarboard (dark board, gold tassel, `hatPicture`) at `mainMenuLayout().hat`, in the top right corner under the gear and the keyboard.

Check: `src/core/layout/register.test.ts`; `src/game/ui/pixel/paint/register.test.ts` "rules its rows straight across both columns"; `src/game/ui/pixel/paint/register.test.ts` "is a dark mortarboard with a gold tassel"; `src/core/layout/mainMenu.test.ts` "ft_1_26.AC1 the gear is in the top right corner as on every screen, the keyboard and the academic hat under it"

## d154

**The student is drawn as a child in the proportions of the boy at the end of the 1991 game.** Features: ft_1_24, ft_1_22.

The feature `age: child` gives the player's body `BODY_CHILD` (head 19 like a grown-up's but a little rounder, torso 21, leg 24.5 fine pixels at size 1: about three and a half heads and four fifths of body A's height, the trunk as broad as the head) on the same grid, ramps, states and hour light as d144, and a child's face: a snub nose whatever `nose` says, the eye near the middle of the head under a thick fringe, never a beard or a stoop. The shaded hair is one deep tone of its own colour, the skin never takes its deepest tone and the face not its two deepest, so no near-black slab sits on a small round head. The student's actor is `content/actors/student.json`: a navy and off-white striped sailor shirt (`top: striped`: broad bands of the trim, half as broad again as the pale ones between them, round the body and across the sleeves, after the fisherman of the 1991 game) and a red knitted stocking cap whose tip flops back behind the head (`headwear: stocking`).

**Every student wears a striped shirt and a red hat; the colour of the stripes, the shape of the hat and the hair are the player's to choose. Every student has light skin.** The choices are in `src/core/character/studentLook.ts`, made on a page of the book the name is written on (ft_1_07.AC18). The hats (`src/game/ui/pixel/actors/hats.ts`) are all in the one red (`cherry`), each with an outline of its own; no hair shows over a hat.

Check: `src/game/ui/pixel/actors/figure.test.ts` "draws a child about four fifths of a grown-up"; `src/game/ui/pixel/actors/figure.test.ts` "gives a child a child"; `src/game/ui/pixel/actors/figure.test.ts` "draws a striped top in rows of its trim, sleeves too, and a stocking cap past the back of the head"; `src/game/ui/pixel/actors/hats.test.ts` "has every hat among the features, each with an outline of its own from the side"; `src/game/ui/pixel/actors/hats.test.ts` "shows no hair over the top of a hat, whatever the hair and from every side"; `src/game/ui/pixel/actors/hats.test.ts` "runs the stripes down the sleeves to the wrists"

## d156

**What is organic in a painted place moves live, seeded by the day, on one wind, and scenery moves smoothly, never stepped.** Features: ft_1_19, ft_1_18, ft_1_07.

Water, swimmers, flames, the beam, flocks and glowing motes are worked out from the time and the day's seed, never from dice at run time, and all read one wind whose gusts cross the picture (`windField.ts`), because painted loops visibly step and repeat, so motion follows natural laws with organic randomness. Painted things the wind or water moves are painted once and bent by the game, and every scene says what lives in it, kind by kind (`sceneLiving.ts`, checked by a test). Sky and sea move from one picture with no extra painted frames, so memory does not grow with each scene; the ground stays still, plants sway only a little, and a lamp's or oven's flicker changes without jumps. The modules and the rules are in `docs/art-direction.md` rule 17; how far the small living details may go is [d314](#d314).

Check: `src/game/adventure/sceneLiving.test.ts` "each list answers every kind: what moves there, or none and why"; `src/game/ui/pixel/windField.test.ts` "another day has its own gusts"; `src/game/ui/pixel/sway.test.ts` "every pixel of the thing is drawn at every moment, inside its box: it bends, it never tears or loses a part"; `src/game/ui/pixel/motes.test.ts` "sparks are sharp dots that leave the whole bed of coals and swirl and dance up, turning back and forth, never straight up"; `src/game/ui/pixel/windMotion.test.ts` "looks that dissolve into each other (the stepped scenery was choppy)"

## d172

**Every picture that shows the lighthouse draws it big and grand.** Features: ft_1_18, ft_1_19, ft_1_07.

The lighthouse is fatter and indomitable, and painted grand in every scene: a fat pale limestone drum, a rust-red iron column, a railed gallery and the lantern, larger than to scale wherever it is in view (the map draws it 3.3 times, d125). It is a departure listed in `docs/keri.md` section 9; a scene that does not face it need not show it.

Check: `src/game/ui/pixel/keri/mapPicture.test.ts` "the lighthouse stands up from its place, red iron over a pale stone foot, taller than any house"; `src/game/ui/pixel/keri/roomView.test.ts` "the lighthouse stands big in the left wall"

## d174

**Sky and background are butter smooth; grain and pixel-art crispness lie only on things.** Features: ft_1_19.

A grainy sky looks sore: as in MI2 the sky and background are smooth and the details and buildings pixel art. An outdoor sky is a long run of small steps (`scenePalette(own, use, { sky: 3 })`) in soft level strokes of near tones, with no dither and no grain, and the open water takes no grain; every scene shows the same sky (the docks hut's) and the same sea (the knoll's), art-direction rule 27; stone, wood and plants keep the grain of scanned paint (`paint/grain.ts`, art-direction rule 12). Because grain has more than one meaning here, when grain is asked for the painter first asks which is meant before changing a picture.

Check: `src/game/ui/pixel/keri/keriPalette.test.ts` "a scene may ask for a smoother sky: its run has no step of lightness over what was asked"; `tools/art/oneSkyOneSea.test.ts`

## d176

**The garden scene is paused: no passes or pushes on it until the maintainer reopens it.** Features: ft_1_19.

Its next round is a full rework that starts by asking the maintainer what to change, the earlier garden work being material to reuse, not a draft to refine. No path or stair leads from the terrace deck, the map's landmark before the house, down to the waterfront. The terrace and harbour scenes are shelved (`shelf/README.md`).

Check: `src/game/ui/pixel/keri/mapPicture.test.ts` "nothing leads from the terrace to the water: no planks on the sea before it"

## d177

**Meeting a character: the line floats over the speaker's head in their own colour, and Puuvaim is a burl face only there when available.** Features: ft_1_21, ft_1_22.

A conversation is in MI2's manner in the screens' warm colours: each line outlined in its speaker's colour with no box, the student's choices listed on a board along the screen's foot. Puuvaim is an old burl with a lichen beard on the knoll's tree, shown only when he is available, otherwise the tree is just a tree; the rules are in ft_1_22 (Look).

Check: `src/game/ui/pixel/talkArt.test.ts` "a spoken line is its colour inside a one-pixel ink outline, and nothing else (no box)"

## d178

**The circle of fifths is a ship's helm whose rim is the ring of counts.** Features: ft_1_28.

The rim is too thick to hold every element, so the counts stand on brass plates in the rim itself and add no girth; the piece's key has a shape as well as a colour (a red bow). The look is in ft_1_28.

Check: `src/game/ui/pixel/circleArt.test.ts` "ties a red rag on the rim at the piece"; `src/game/ui/pixel/circleArt.test.ts` "gilds the chosen cell, and only it"

## d223

**Reference pictures (photographs of Keri, screenshots of other games, review and comparison sheets) never go into git, a pull request or an issue; git keeps only words about them, and each is studied beyond what was asked.** Features: none.

They stay in the gitignored `private/painter/` folder on the machine that studies them, each batch with a note of where it came from; a game's picture may be matched as closely as needed, but its own pixels are never traced, downscaled or cropped into the game, and its names stay out (d320). Each is first checked for whether it was seen before, and what it teaches is written in words in the scene's file under `docs/keri/` or the painter's vocabulary: only what painting needs, with no faces, names, house numbers, number plates or anyone's home (`docs/art-direction.md` rule 15, `docs/architect/painter-project.md` rule 6, the `study-a-picture`, `art-review` and `paint-a-scene` skills, d122, d181).

Check: `tools/docs/privacy.test.ts` "fails a binary file outside the allowed kinds, and leaves allowed ones alone"

## d231

**Where a piece is read and played, no picture makes the notes harder to read: a frame may be painted round the staff, nothing over the notes, and the parchment under them stays pale and quiet.** Features: ft_0_05.

From AX-0 and `docs/art-direction.md` rule 18 and section 10: no mark, fold or stain that could read as a staff line, the dark rim and foxing at the edge only (d119).

Check: `src/game/ui/pixel/paint/parchment.test.ts` "keeps the skin pale where notes are written"; `src/core/layout/sheet.test.ts` "narrows a strip so the torn edge stays clear of the ink"

## d254

**No scene paints a woodpile, the knoll has no ledge face, and the north docks' lookout has no legs.** Features: ft_1_19.

No picture has a woodpile, and the knoll rises gently as a plateau (`docs/keri/scene-knoll.md`). The docks' lookout is a lookout, not a dwelling: it sits directly on the rock, its floor is the stone it stands on, and a later scene inside it keeps that floor (`docs/keri/scene-docks.md`).

Check: untestable: shapes in and things absent from a painted picture, judged by the art review

## d285

**Every choice the player picks from shows a picture, never a word; its words are in the tooltip.** Features: ft_1_32, ft_0_16.

A choice is a button among others that sets or picks something (a setting, a question with answers). Its picture shows the choice the way the student meets it in play, as the settings pictures do (`src/game/ui/pixel/settingArt.ts`); its name stays the button's tooltip and what tests read. Choices still drawn as words are changed when their screen is next worked on.

Check: `src/game/ui/pixel/settingArt.test.ts` "every choice of %s has a picture of the same size, and no two choices look alike"

## d314

**Two grades in one picture: the place is nostalgic 1991 pixel art, and its small living details are made to the highest grade the stack allows.** Features: ft_1_19, ft_1_18.

The painted place keeps the 1991 manner whole (d111). What lives in it at the size of a speck (embers, sparks, dust in a sunbeam, fireflies, moths, steam, spray, a glint) may use everything Phaser 4 and WebGL give (additive light, soft glows, depth, smooth paths, light on the picture round it, shaders) as long as the frame rate holds on the modest target laptop and the thing's heart still lands on a whole fine pixel; the small modern life brings the old picture alive without changing what it is (`docs/art-direction.md` section 1). Every such detail, and every new live-motion candidate (d156), is kept only after the maintainer has seen it on the machine the game is played on, not only in cloud recordings, and stays until then a tag in `projects/painter/artists-notes/living-things.md`; a picked verdict holds until the maintainer changes it. A fire's sparks are sharp dots with no glow that leave its whole bed and swirl and dance up on shared eddies, never straight up from one point, and the fire stays steady, with no sudden burst.

Check: `src/game/ui/pixel/motes.test.ts` "dust lights only inside its slanted beam, fades at the soft sides of the beam, and the near specks are bigger and quicker"; `src/game/ui/pixel/motes.test.ts` "a spark wavers more on the hot air the higher it has climbed"

## d320

**A picture may match its reference as closely as it needs, a single element up to about 95 of 100, and painted places stand at least at 70 of 100 on MI2's quirk, never realistic; only the reference files and their pixels stay out.** Features: ft_1_18, ft_1_19, ft_1_24.

The painter matches a reference's form, palette, perspective and proportions dead on, as close as the title allows, and never drifts from it for fear of a licence, because the core (AX-0) needs the look done and a distance kept in advance worked against it. The quirk dial goes as high as a picture needs (quirky is good): every scene keeps Keri's real layout (d108) but is pushed hard toward wonky, leaning, chunky shapes in flat bands, contours and slightly oversized things ([art-direction.md](../art-direction.md) section 1), and figures follow MI2's people as closely as possible, past the scenes' dial (d144). Two lines hold: reference pictures stay in the gitignored `private/`, never in git (d223), and every pixel the game ships is painted by us, never traced, downscaled or cropped from a specific picture, with another game's names and music out of the game. A takedown notice is dealt with case by case if one arrives, never ahead of time, and a painter who holds anything back tells the maintainer up front.

Check: untestable: likeness, quirk and painting by hand, judged by the maintainer, the art review and the trace check; `tools/docs/privacy.test.ts` "fails a binary file outside the allowed kinds, and leaves allowed ones alone" keeps reference files out of git

## d321

**A few names and titles are set in a display lettering of our own, smooth rather than pixel and painted with depth, in two sets of one broad-pen lettering; the game's name is drawn by hand.** Features: ft_1_07, ft_1_08, ft_1_20.

Our own pen strokes in the manner of the 1991 game's hand lettering (d320), drawn by the game at the screen's full resolution (`src/game/ui/lettering/`) with a cast shadow, a shaded and a lit side and grain: `front`, a round upright uncial in black ink as on its drawer labels (a and g kept as taught at school), for book titles; `angled`, a spiky italic as on its island scrolls (the line rising 8 degrees with the scroll's own lines, so nothing on the sheet breaks its perspective, the letters leaning 28 on it and spread apart), for the player names on the main menu's scroll. Either set can write in capitals: each word's first letter full height, the rest smaller capitals (`caps`). The game's name is not set in either: it is drawn by hand as its own picture. Every other text follows the two layers of look (d338); both sets cover A to Z, a to z, the figures, õ ä ö ü š ž and their capitals, and the marks a name or title needs. Why: a name on the scroll should look written on it, which a seven-row pixel font cannot do.

Check: `src/game/ui/lettering/lettering.test.ts` "draws every letter of both languages in both sets, Estonian ones with their mark above"; `src/game/ui/lettering/lettering.test.ts` "the angled set's line rises with the scroll's lines"; `src/game/ui/lettering/lettering.test.ts` "in capitals each word's first letter stands full height and the rest smaller, in both sets"

## d333

**The look and feel of the game rank with its teaching: art is never cut or parked as non-essential, and fine tuning a picture is worth the time it takes.** Features: ft_0_13, ft_1_18, ft_1_19.

The painted world is the reason the student comes back (AX-2): students practise to open new places and characters, so a proposal to trade art work for other work is answered with this rule; the barrel (roadmap) still keeps art level with the other areas rather than ahead of them.

Check: untestable: a priority, held by the roadmap and the reviews.

## d338

**Two layers decide the look of every text and symbol: the application layer is sharp, the adventure layer on top of it is pixel art.** Features: ft_1_48.

The application layer is all of Pianor's own interface (practice and learning, the trainers, gameplay screens, the piece maker, settings, administration, teacher, import, export and convert, the main menu's own entries, such as the piano that opens play with no adventure): normal text in `STAFF_FONT` and sharp symbols, so it is clear at once what is going on; its mouse bubbles, symbols and features are sharp too. The adventure layer is only what belongs to the story and sits on the application: character speech, the story's own symbols while played, the items in the backpack and the bubbles and coins of the adventure (the 1990s style); these stay pixel art. Pixel art on a technical screen serves no purpose (the preferences screen is the example). The same split holds for pictures: the grown-ups' screens (teacher, admin, the manager, the parent's phone page) are plain and compact, with no painted book, desk or scenery round them (d145); art and immersive views are for the children's screens. Exceptions: the display lettering (d321) for the main menu and the player names; a case this rule does not settle is asked of the maintainer, and stays as it is until answered.

Where the layers meet: rank, XP, level, star and heart pictures stay pixel art and the numbers by them are sharp; Kiur's sprite and his bubble's frame stay pixel on the practice screen and the symbols and numbers inside are sharp; the frames of the bubble, the strip and the backpack stay pixel, an application action in them (settings, back, analyse) has a sharp icon, and items and coins stay pixel; a screen painted as a picture (the piece drawers, the lesson book, the settings bubble) keeps the picture and writes sharp text on it, only the lesson book's title in the display lettering; the application's icons are one flat sharp set, and the symbols of play and the settings previews that show them change with it; mouse bubbles on application screens (the piece maker, practice) are sharp, the adventure's look is only in the adventure; the game's own notices and the on-screen keyboard use the shipped clear font, the separate web pages (the parent's phone page, the manager) keep their own; the display lettering is drawn for the main menu's player names and the book titles.

Check: untestable: a rule of look; `src/game/ui/staff/staffFont.test.ts` holds the shipped font (d288).

## d382

**A spot seen in more than one view of a place is one record in metres, and every view agrees with it.** Features: ft_1_19, ft_1_24.

A place has more than one view when scenes are `within` it (the docks: from the shore, from the sea, inside the hut). `SPOTS` in `tools/art/sharedSpots.ts` tells each spot once on the place's plan: where it is, the way one looks, the seat, and for every view which of the scene's places shows it, or that it is hidden. A view that shows none of its place's spots (the lighthouse's sides, for the plaza) has nobody in it and needs no entry. The scene files keep their pixel numbers; each is where the view's own camera sees the spot, within 2 fine pixels for the place and 10% for the size, facing and pose alike. A picture that bends its distances on purpose may move a spot by at most half a person, with the reason written beside it. Who is on a spot belongs to the spot: a character stands on the same one in every view, and in none that hides it. Why: numbers set by eye in each picture drift apart, and the same person sat in two places at once.

Check: `tools/art/sharedSpots.test.ts` "stand where every view sees them, at their size, facing their way and in their pose"; `tools/art/sharedSpots.test.ts` "are told in every view of their place, shown or hidden"; `tools/art/sharedSpots.test.ts` "keep each character on one spot in every view, and out of a view that hides it or shows none"

## d385

**The student has one book: every list the student opens in it is the piece book turned to other pages, with the same place on the screen, bookmarks, cards, rules between rows and page turning.** Features: ft_1_12, ft_1_36, ft_1_39.

The piece book is the pattern. The songs list is the same book with its songs' bookmark pulled out: a song's card is a piece's card (title, difficulty stars that open the details, its buttons in the same places) with small lines for what only a song has. Both draw through `BookScene` (`src/game/menu/BookScene.ts`), so neither can drift. The lesson book is written in the same open book, with its areas' letters in place of bookmarks. Three things differ on purpose: a song's page and the settings keep the strip at the foot, for what they do there; the drawers of all pieces are the card catalogue (d130); the teacher's lists are plain pages (d145).

Check: `tests/e2e/songs.spec.ts` "ft_1_36.AC6 the songs list is the piece book open at its songs: the same book in the same place with the same ribbons, and a ribbon goes back to the pieces at that ribbon"
