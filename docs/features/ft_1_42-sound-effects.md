---
id: "ft_1_42"
title: "Sound effects: short piano figures for what happens in the room"
scope: "A few short figures on the game's own piano: a knock when a carrier comes to the door, a sparkle when a prize is given, a ring when the telephone starts ringing, and a cash-in answered on the phone (paid or declined); never over the student's playing; one setting on the Sound page"
effort: "simple"
status: "built: the five figures the maintainer picked, in the room; open: key lights on the real keyboard, and the maintainer's ear in the game"
completeness: 80
depends_on: ["ft_0_07", "ft_1_34", "ft_Y_17", "ft_1_41"]
---
# ft_1_42: Sound effects

Release R2. Index: [FEATURES.md](FEATURES.md). Just enough sound to tell the student that something happened in the room (AX-2), on the same piano they play, and never over a note of theirs (AX-0).

The figures are data in `src/core/sound/effects.ts`, with the rule of which change of the errand book calls for one (`errandCues`); `src/game/soundEffects.ts` plays them on the piano; the room (`ProfileDashboardScene.ts`) calls them. They were picked by the maintainer from a round of previews (`ambient-sounds/effects-it1/` in the project's files).

## Acceptance criteria

The notes, their weights and the setting's picture are AX-3 provisional.

- **ft_1_42.AC1** Each effect is a short figure of a few piano notes, under two seconds, on keys the EZ-220 has: a knock (two taps, then a note), a sparkle up an arpeggio, a bell telephone's two short trills, a step up that comes to rest (paid), a soft fall (declined, no harsher: AX-2).
- **ft_1_42.AC2** In the room: the knock when a carrier comes to the door while the room is open (not on entering, when the carrier is already there); the sparkle when the carrier gives the prize; the ring once a visit, as the telephone starts ringing (ft_1_34); paid or declined when a cash-in the student asked for is answered on the phone.
- **ft_1_42.AC3** Nothing plays while the student plays, or while a tug or a teaching is on (in a place, or Kiur's and the intro's in the room): an effect then is let go, not kept for later.
- **ft_1_42.AC4** One setting on the settings book's Sound page, under the music: a bell with one to three sound arcs (struck out when off), starting at the middle step, stepping as the place sounds and the music do, a press playing the prize's sparkle at the new step so the step is heard; kept per player with no version bump (d069.3).
- **ft_1_42.AC5** [human] The maintainer hears the effects in the game on the laptop, and on the EZ-220 when the computer plays through the keyboard.

## TODO

- TODO(architect, R2): AX-3 provisional: the figures' notes and weights (`effects.ts`) and the setting's picture; settle them once the maintainer has heard them in the game (AC5).
- NEEDS-HUMAN: hear the effects in the game (AC5); with the keyboard's own sound, check that the EZ-220 does not send the effect's notes back as if the student played them.
- IDEA: light the effect's keys on the EZ-220 as it plays, once key lighting is verified on the real keyboard (`docs/hardware-notes.md`).
- IDEA: a soft sound when the carrier speaks or a list is handed over (previewed, not picked in the first round).
