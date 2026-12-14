---
id: "ft_1_61"
title: "The young player: colour notes and a key light that waits"
scope: "A teacher's switch per player for a student who plays before staff reading is trained: the awaited key lights after a wait that grows as the student gets faster, the time to the right key is kept per note, notes are coloured bubbles with their letter on a tinted staff that fade note by note into the plain staff, and rhythm comes as a pulse and then lengths shown as paint"
effort: "large"
status: "slices 1, 2 and 2b built (the switch on the teacher's page, the key light after a wait in every practice run, the time to the right key kept per note, the wait growing as the student beats it, the run's numbers and lamps on the score screen, the ring while the light waits, the keepsake, the teacher's switch for each help); next the colour row"
completeness: 26
depends_on: ["ft_Y_06", "ft_1_51", "ft_1_26", "core_22"]
---
# ft_1_61: The young player

Index: [FEATURES.md](FEATURES.md). Decision: [d366](../decisions/game.md#d366). The game's student reads the staff from the first note; a younger student who wants to play but does not train reading needs a gentler way in. The teacher marks such a student young, and the game then helps more and takes the help away by what the student played.

AX-0: every help fades by evidence and ends on the plain staff; colour alone helps motivation more than reading (studies of colour-coded notation), so colour never stays. AX-1: the light waits, and wrong keys never bring it sooner, so guessing is no shortcut; a lit key still costs as a late light (ft_Y_06 rule 3). AX-2: the student sees symbols and a row of lamps, never sentences; the teacher sees the seconds.

## Rules

1. **The switch.** The teacher (or the superuser) marks a player young on the teacher's Young player page, a line for young or not and one for the seconds before the key lights (3, 5, 8, 10 or 15; 5 to start; only where the device lights keys, ft_Y_06 rule 8). Kept as the optional field `young` of the player's curriculum document (`{ lightAfterS }`, d069.3, no version step). It changes how notes are shown and how much help comes, and locks nothing (levels never lock): any piece opens, Wait mode is the play mode.
2. **The light waits.** A young player's awaited key lights once it has waited `lightAfterS` seconds (ft_Y_06 rule 12), in every run of the practice screen: a piece the student picks, learning bar by bar, the check-up, the intro. Wrong presses never light it sooner (`lightSettingsFor`). A young player's teaching runs offer the light with no policy of the teacher; her characters, level limit and pieces still narrow it, so a piece she denied stays dark (`youngLightPolicy`). Saving a player newly marked young switches their light on once; the student can still switch it off, and that stays final (ft_Y_06 rule 7).
3. **Time to the right key.** In a Wait-mode run, the time from each awaited note to its right key is kept in the practice record under its own kind `reach` (`reach:60`), apart from the note trainer's reading times, so the note drill is untouched: a right key at once keeps its time, a wrong key first makes the note a miss with no time; chords and notes shown with their names are not kept (`PieceReachTally`). `AX-3 provisional:` a chord's keys come one by one, so chords keep no time. A time kept after the key lit includes the light; the growing wait (rule 4) counts a note as beating the light only when its key came before the wait was over.
4. **The wait grows.** Each awaited single note of a young player's run that offered the light (on, seen, and offered by the teacher's gate) counts: it beats the light when its right key came at once and before the wait was over. `AX-3 provisional:` once 32 of the last 40 counted notes beat it, the wait grows by a second; below 24 of 40 it comes back a second, never below the teacher's start; past 10 s (or past the teacher's start when she set it higher) the light goes off, and a slow spell with it off brings it back at that top wait. Counting starts afresh after each change (`recordWaitNote`). The wait as it grew is kept on the profile (`lightWait`, optional, no version step, d069) and starts again when the teacher changes her start.
5. **The run's numbers.** After a young player's run that counted notes, the score screen shows the middle time to the key of the notes played right at once, how many of the run's notes needed the light, and the wait before and after the run (`runLightSummary`).
6. **The ring, the lamps and the keepsake, each the teacher's to switch.** While a young player's light waits, a ring by the awaited note's arrow fills with the wait and goes once the key lights (`lightWaitFraction`, `setWaitRing`). The score screen's row of lamps runs from the teacher's start a second at a time to the top wait and "off", lit up to the wait now (`lampRow`). When the wait goes off the student gets a keepsake once, a little lamp in the backpack (`key-lamp`). The teacher's Young player page switches the wait's growing, the ring, and the lamps with the keepsake on or off per player (`grows`, `ring`, `prizes` in `young`, `false` when off, absent on; d069.3). With the growing off the wait stays at her start, the notes still count for the score screen's numbers, and no lamps show.

## Planned

The proposal with sketches (in the project files, `youngster-sketches/`) sets two tracks that move apart, each step by what the student played, never by XP:

- **The colour row (the very youngest, about 2 to 3 years, a stage of its own the teacher can start with):** no staff, a row of coloured dots to play left to right, with or without their letters (the teacher's switch), each length a bubble that fills while its key is held; tunes of two or three colours and a few notes; matching the colour on screen to a sticker of the same colour on the key, one finger, any hand. The teacher moves the student on to the colour staff. `AX-3 provisional:` the colour-blind set gives each colour a shape of its own, which matters most with the letters off; sessions stay short.
- **Reading:** coloured bubbles with their letter on a big treble staff whose lines and spaces are tinted by note, from the student's very first note unless the teacher starts the student on the colour row; then each note fades on its own once it is read fast and right with the light far off: its tint, its letter, then its colour; then the bass staff the same way.
- **Rhythm:** a pulse first (one note on each click, on the beat lane, core_13), then lengths shown as a stripe of paint as long as the note (the maintainer's choice over a filled disc), the bar filling as each key is held (the judge must judge how long a key is held), then real heads with stems.
- **Every help is the teacher's to set (the maintainer's rule):** each help of this feature (colours, letters, shapes, tinted lines, the light, its wait and how the wait grows, the stripes, the fading, the lamps and the keepsake) can be switched on or off and tuned per player on the teacher's Young player page, with the plan's choices as defaults; the stage a student starts on is hers too.
- **One help less at a time:** the light's wait grows first; a note's colour fades only after.
- Colours: the classroom rainbow (C red, D orange, E yellow, F green, G teal, A indigo, B violet); a colour-blind set (Okabe-Ito colours in the same order) keeps the letters to the plain staff. In colour stages a tick, a cross and a ring mark right, wrong and late (d312), as colour names the note.

## Slices

| Slice | What | Effort |
|---|---|---|
| 1 | **Built.** The young switch on the teacher's page, the light after a wait (ft_Y_06 rule 12) with wrong keys never bringing it sooner, a young player's teaching runs offering it, the light switched on when the player is marked young, the time to the right key kept per note | medium |
| 2 | **Built.** The wait grows when the student beats the light (rule 4) and the run's numbers on the score screen (rule 5) | medium |
| 2b | **Built.** The ring while the light waits, the row of lamps, the keepsake, and the teacher's switch for each (rule 6); left: the growing rule's numbers on the admin's system settings once that page is built | medium |
| 3 | The colour row for the very youngest: coloured dots (letters a switch) and filling bubbles, shapes in the colour-blind set, the teacher's choice of the starting stage and the step on to the colour staff; it brings the judging of how long a key is held, which slice 5 reuses | medium |
| 4 | The colour staff: tinted lines and spaces, bubbles with letters, ticks and crosses, coloured on-screen keys, the colour-blind set | large |
| 5 | Pulse, then lengths as a stripe as long as the note, the filling bar | large |
| 6 | Real heads in colour and the fading note by note by evidence | medium |
| 7 | The light in the note trainer, scales and chords and the reading turns of a character's tug (never the ear trainer, by-ear boards or first sight); per-note times on the teacher's page | medium |
| 8 | Tiny tunes of three to five notes in the C position for the first weeks | medium |
| 9 | A way from the room to a tune by pictures only | medium |
| 10 | The bass staff the same way | medium |

## Acceptance criteria

- **ft_1_61.AC1** The teacher's Young player page marks a player young (5 s to start) and steps the wait through 3, 5, 8, 10 and 15 s; every press shows, Save keeps it in the player's curriculum and switches a newly young player's key light on, Back with anything not saved says so first; a young player's light comes after the wait alone, never sooner for wrong presses.
- **ft_1_61.AC2** A young player's teaching runs offer the key light with no policy of the teacher; a piece she denied, and her level and character limits, still keep it dark.
- **ft_1_61.AC3** In a Wait-mode run each awaited single note keeps the time from being awaited to its right key as `reach:<midi>` in the practice record; a wrong key first makes it a miss with no time; chords and named notes keep nothing.
- **ft_1_61.AC4** A young player's wait grows by a second once 32 of the last 40 counted notes beat the light, comes back a second below 24 (never below the teacher's start), goes off past the top wait and comes back at it after a slow spell; a wrong key first, or a key after the light, does not beat it; the wait is kept on the profile and starts again when the teacher changes her start.
- **ft_1_61.AC5** After a young player's run that counted notes, the score screen shows the middle time to the key, the notes that needed the light out of all, and the wait before and after.
- **ft_1_61.AC6** While a young player's light waits a ring by the awaited note fills with the wait and goes once the key lights; the score screen shows lamps from the teacher's start to "off", lit up to the wait now; the light going off gives a little lamp once; the teacher's page switches the growing, the ring and the lamps with the keepsake on or off, each kept per player.

## TODO

- TODO(painter, R2): the ring's gold, the lamps of the score screen and the little lamp's picture (`key-lamp` has none: the backpack shows the bundle).
- TODO(R2): `AX-3 provisional:` the 5 s start and the 3 to 15 s steps; the growing rule's numbers (32 and 24 of 40, a second a step, 10 s top) as defaults tuned on the admin's system settings (slice 2b); the run's numbers count only the last visit to the practice screen; the teacher's page icon (a small figure, TODO(painter, R2)).
