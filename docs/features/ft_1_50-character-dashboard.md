---
id: "ft_1_50"
title: "The admin's character dashboard"
scope: "On the admin's pages, one table of every character and wanderer of the game with what it is set to for every player of this computer (whether it comes, its weekdays and hours, how often, the variance, the pieces it plays and how hard they are, its neediness); a name opens its settings, where the admin changes them, the piece by Pick or a step Easier or Harder by difficulty; the teacher's cast for a player goes over them"
effort: "medium"
status: "built: the device's defaults, the game playing them under the teacher's cast, the table, the settings with Easier and Harder, the week's hours with a variance, the teacher's page showing the defaults; not tried by the maintainer (AC7)"
completeness: 90
depends_on: ["ft_1_37", "ft_1_07", "core_08"]
---
# ft_1_50: The admin's character dashboard

The maintainer asked for a screen in the admin's pages that shows every character with its properties (its pieces, when it comes) and lets the admin change them, a piece harder or easier, its days. The teacher already sets the cast per player ([ft_1_37](ft_1_37-teacher-runs-the-cast.md)); this page sets the same things once for every player of the computer, under hers. Decision: [d342](../decisions/game.md#d342). Index: [FEATURES.md](FEATURES.md).

## Rules

- **Where it is.** Characters beside Players at the head of the admin menu (`AdminScene`, behind the admin password, ft_1_07.AC8) opens `AdminCastScene`, a plain page of the application layer (d145, d338). A power user (ft_Y_20, the parent: a player the admin marked who set their own password) opens the same page from Characters on their errand manager, from their desk in the room (no second password) or the main menu's gear (their password); Back returns to the errand manager. A player who is no power user never reaches it.
- **The table** (the page it opens on): one row per character, then per wanderer, in a smaller writing than the forms so the whole row fits: the name (an inked box, a press opens its settings; an ink dot after it while not saved), When (every day or the weekdays, then the hours when its days share them or "by day", "every day" left out before hours, then the variance; "off" for one switched off; "when sent" for a wanderer; cut to the column), How often, then on the right page the Piece (its own pieces level by level, or the one picked in their place, marked `*`, cut to the column), How hard (each piece's points 0 to 100, d157) and Neediness (with the shares a tug level needs, ft_1_37.AC8). A note under it says that the settings are for every player and that a teacher's setting for a player goes over them.
- **A character's settings**: headed by its name; where it stands and its own pieces by level with their points, then the teacher's lines (`CastPage`, shared with `TeacherCastScene`): Comes, When (its days out of 7, how often and the variance, with Hours), Piece (Pick, Own), How hard (Easier, Harder), Neediness. Easier and Harder give it the nearest piece below or above the one it plays now (its pick, else its own level 1 piece) in the order of the offered pieces by points (`castTable.ts`), greyed at either end. Pick lists the pieces easiest first with their points, opening on the page of the piece it plays now. A wanderer has Comes, Piece and Neediness; only the teacher sends one.
- **The week's hours** (Hours on the When line, on the teacher's page too): a grid of the seven weekdays, a row each, of 24 hour cells across both pages, an hour it comes filled. A press on an hour turns it on or off; a drag sets every hour it crosses as the first press did, a fast one too; a line under the grid says what a filled hour means and that a drag sets several; the variance's buttons are greyed at either end; a weekday's button turns its whole day on or off (its hours come back with it). A day with no hour on is not one of its days; a day with every hour on keeps no windows. Under the grid How often (the chance it comes on one of its days, ft_1_25) and the Variance: each window's start and end move by up to so many minutes (0, 15, 30, 60, 90, 120), drawn per character, day and window, so a day keeps its windows all day; an edge at the day's start or end stays there; a moved window stays inside the day and keeps half an hour (`core/island/castHours.ts`). The game puts a character picked for the day in its scene only while the player's local time is inside one of today's windows (`castToday`'s minute, from the sky's clock); while the student stays in the scene it looks again every 20 seconds, and a character comes or goes as its window opens or closes, never while something is open over the scene (AX-3 provisional: the 20 seconds). Back returns to the character's settings.
- AX-3 provisional: whole hours in the grid, the variance's steps and the half hour a moved window keeps.
- **Saving**: every press changes the draft and shows it (d286); "Not saved yet" on the right of the heading; Save on the toolbar keeps the whole draft in `pianor-admin/cast` (`core/admin/castDefaults.ts`, `io/admin/castDefaults.ts`) and stays. Back from a character's settings returns to the table; Back from the table with something not saved says so and leaves without saving on a second press (d293).
- **The game plays them** (`withCastDefaults`, read with the player's curriculum in `AdventureScene`): presence, the piece taught and tugged, and the neediness use the device's defaults with the teacher's cast for the player over them, field by field (`layeredCast`). Nothing of the merge is saved.
- **The teacher's page** shows the device's defaults as its values where she set nothing; a value she turns back to the default is dropped from her cast, so a later change of the default reaches the player. Own (Learned for a wanderer) takes her pick away, back to the piece under it (the admin's pick, else its own), and is greyed while she picked none.
- AX-3 provisional: one piece replaces the character's own at every level (level 1 its first half, ft_1_37.AC4), as the teacher's pick; a piece per level is ft_Y_26's.

## Acceptance criteria

- **ft_1_50.AC1** The admin menu opens a table of every character and wanderer with whether it comes, its days, how often, the pieces it plays with their points and its neediness.
- **ft_1_50.AC2** A press on a name opens its settings; every change shows before Save; Save keeps the device's defaults; Back with something not saved says so first.
- **ft_1_50.AC3** The game plays the defaults for every player: a character the admin switched off never stands in a scene for a player the teacher left alone; its piece and neediness are the admin's.
- **ft_1_50.AC4** A teacher's setting for a player goes over the admin's field by field; her page shows the admin's values where she set nothing.
- **ft_1_50.AC5** Easier and Harder step to the nearest piece in the difficulty order; Pick lists the pieces easiest first with their points.
- **ft_1_50.AC6** A missing, damaged or unknown record of defaults is none, and a player's export never carries it.
- **ft_1_50.AC8** Each weekday has its own hour windows, set on a grid of 7 by 24 hours by a press or a drag; a character picked for the day stands in its scene only inside its windows, also while the student stays there.
- **ft_1_50.AC9** A variance moves each window's edges by up to so many minutes, the same all day, never past the day's ends.
- **ft_1_50.AC10** A power user opens the dashboard from their errand manager (their desk in the room or the gear) on their own password, and Back returns there; a player who is no power user cannot open it that way.
- **ft_1_50.AC7** [human] The maintainer tries the dashboard and says whether the table shows what a parent needs.

## Parts

- IDEA: the table marks a character whose settings a teacher changed for some player (who and which field), so the admin sees why a default does not reach that player.
- IDEA(Later): where the admin picked a piece, the teacher gives one player the character's own pieces back by an own mark in the cast setting (AX-3 provisional: today she can Pick one of them).
- IDEA: previous and next character on a character's settings, once the cast is longer than a screen's table.
- Tests: `src/core/admin/castDefaults.test.ts`, `src/io/admin/castDefaults.test.ts`, `src/core/island/cast.test.ts`, `src/core/island/castHours.test.ts`, `src/core/island/castToday.test.ts`, `src/game/teacher/castForm.test.ts`, `src/game/teacher/castTable.test.ts`, `tests/e2e/player-screens.spec.ts` (AC1, AC2, AC4, AC8, AC9), `tests/e2e/button-fit.spec.ts`, `tests/e2e/errands-room.spec.ts` and `tests/e2e/errands-home.spec.ts` (AC10).
