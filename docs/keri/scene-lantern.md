---
title: "Scene: the lantern over the open sea (the main menu): notes, what was noticed, improvement tips"
---
# Scene: the lantern over the open sea (the main menu): notes, what was noticed, improvement tips

These notes are what the painter saw on two reference photographs of the lighthouse from the air. They may be wrong, and nobody has confirmed them. The pictures stay out of the repository ([docs/keri.md](../keri.md) section 6).

## What it is

The picture of the main menu, the first screen ([ft_1_07](../features/ft_1_07-profile-selection-and-room.md)): the tip of the lighthouse with nothing round it but water, rocks and sky, the game's name in the sky and the players on a scroll.

The viewer hangs in the air six metres north-east of the lantern, a little over its glass (34 m over the sea), and looks south-west past it (bearing 217). The picture fills the whole screen (640 x 360 fine pixels, with no lower section). The lantern stands in its right from its gallery to the cap on its dome; the sheet of names hangs over its left, and the title runs from the corner's door to the dome. The plan is `src/core/layout/lantern.ts`, the painter `src/game/ui/pixel/keri/lanternPicture.ts`.

## Direction for the picture

- No coast at all, only water and rocks, and the rocks in the manner of Monkey Island. Round grey boulders were turned down.
- The lamp house is the real one, as on the photograph; the solar panel and the antenna on it are left out.
- The lighthouse is painted grand, as in every scene; the lantern takes nearly the picture's whole height. The horizon is straight.
- No heading asking who plays (picking a player is implied). No "new player" button: up to the maximum number of players, the next empty slot shows as the outline of a button with "+". Credits (autorid) and admin (haldus) live in the settings (the gear). A button showing a keyboard opens the list of own pieces (only with the editor flag).
- All eight players a device keeps fit the scroll, all written at one size; so what is no player's stands off the scroll, in the top right corner.
- The corners' door and question mark are bare painted things here, with no plate ([ft_1_20](../features/ft_1_20-action-and-inventory-strip.md) rule 3).
- The title is grand, and the line under it lavish.

## How it is made

- **The lamp house** is placed in fine pixels after the photograph, everything as shares of the glass's half width (`LANTERN_SHAPE`): ten tall panes that stand on the gallery's floor with no wall under them, a cornice of ten corners, a dark ribbed dome with rust in it, a vent pipe with a pointed cap, three wide hoops on a few thin posts as the railing. Through the glass: the lens, a small pear of brass rings, on a red drum with a white rim, the low white balustrade, a stool, the spare lamp in the roof. It is drawn a little by hand, never with a ruler (art-direction rule 3).
- **The light turns with the form.** The lamp's glow falls only on what faces it (`Facing`): the inner sides of the bars, the roof's underside, the floor. The outside stays dark at night.
- **Rocks** (`src/game/ui/pixel/keri/seaRock.ts`, for any sea): leaning wedges built of dipping beds, more than half of each nearly black, a pale lip of a bed only on the lit side, the wedges of a group leaning one way, a pale shoal and broken foam at the foot. Where they lie is ours, not Keri's.
- **The clouds** are the shared brush (`kit/clouds.ts`, shapes in `kit/cloudShapes.ts`): smooth eggs along the wind with long streamers, each its own picture that drifts.
- **From the kit** ([d124](../decisions/art.md#d124)): the shared sea (`water/sea`), the lamp's warm light (`lights/lamp`). The palette is Keri's shared one with runs of its own for the lantern's iron and plaster.
- **Hours:** by day the sun glints on the brass; at dusk the lamp burns under a red sky; at night the moon, the stars and the beam: one flat wedge out over the sea that only pales what is under it, in flat steps, so the horizon shows through it. The moon stands clear of the title.
- **What moves:** the sea's looks in one gust's loop, the clouds drifting, the light in the lens flickering.

## The screen round it

- **The title** ([d321](../decisions/art.md#d321), `src/game/ui/lettering/title.ts`): the game's name in bold gilded capitals chiselled to a ridge, lit from the upper left in flat bands, the P with a treble clef's bowl; under it a scrollwork flourish of the same gold with a red stone in its middle. It is drawn over the picture, never painted into it.
- **The scroll** is the parchment every menu shares (`paintParchmentScroll` in `src/game/ui/pixel/paint/parchmentScroll.ts`, laid out by `src/core/layout/mainMenu.ts`), its form matched to the island-name scrolls of the 1991 game's concept art (d320): a fat roll slanted across its head, its open end at the left showing the paper's turn; the sheet bellied at both sides with a nick on the right; its foot curled toward the eye, torn in teeth; a see-through shadow to the lower left. Only the players are written on it, one under the other, the active one with a red star in the margin; under the pointer a name turns red with a line under it. The next free line is marked out in a broken line with a "+". It is always as long as the most players a device keeps, and its colours are the interface's, the same at every hour, so the names read at night.
- **The top right corner** holds the gear (Credits and Admin under it, written on a scrap of the same parchment), under it the keyboard (the own pieces) and the academic hat (the teacher's screen), in the open sky beside the dome. They stay put whatever the number of players. Each is a bare thing (`PixelButtonOptions.thing`): lighter under the pointer, a fine pixel lower while pressed.
- The screen has no toolbar and no band: it paints every row itself (`wholeScreen`).

## Where it departs from the real Keri

- The rocks in the water are ours; whatever land shows from the tower toward the south-west is left out.
- The solar panel and the antenna are left out, and the beam at night is one flat wedge, as the 1991 game would paint it.

## Improvement tips (not done)

- TODO(painter, R2): open sea and sky hold few colours, so the gauge against the 1991 rooms stays low by day; a dark wing near the viewer, as the 1991 game frames its days, is not painted.
- IDEA: gulls round the dome and a boat far out, as the docks have them.
- The gear's choices are two words written on a scrap of the same parchment (`openMenu` with `paper`); what Settings shows before a player is picked is still to be decided (AX-3 provisional, d126).
