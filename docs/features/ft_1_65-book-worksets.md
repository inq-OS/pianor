---
id: "ft_1_65"
title: "Worksets in the piece book"
scope: "Three numbered worksets per player on ribbons on the book's right page, each a short list of the pieces the player works on; the book opens at the one used last; a piece is put in from its card under All and taken out of a workset with one press, while taking a piece out of the whole book is left to the drawers of All pieces; later a song's single part in a workset, the score screen's offer to add a piece played from outside, and a tidy card when a workset grows long"
effort: "medium"
status: "slices 1 to 4 built: the worksets in the save, the three ribbons, a card's workset choices on their slip and its one-press take-out, the book opening at the workset used last, the first fill from what was played, a song's single part put into a workset from its song page, the score screen's one-press add, the tidy card with its numbers on System config and the teacher's switch. Not verified: AC6 on the laptop and the tablet with the student"
completeness: 90
depends_on: ["ft_1_12", "ft_1_02c", "ft_1_36"]
---
# ft_1_65: Worksets in the piece book

Release R2. Index: [FEATURES.md](FEATURES.md). Decision: [d370](../decisions/game.md#d370). The book is [ft_1_12](ft_1_12-training-piano.md) rule 10; turning a piece off is [ft_1_02c](ft_1_02c-pieces-on-and-off.md).

The book holds every piece that is on, many pages of them. A workset is the player's own short list: what they work on now, one page turn long.

## Rules

1. **Three worksets** per player, kept in the save (`settings.pieces.worksets`, three lists of piece ids in the order put in; optional, no version bump, d069.3). They hang as cream ribbons numbered 1, 2 and 3 in the book's old numerals in the right page's outer margin, the left page's bookmarks mirrored; the open one reaches over the margin, and the closed ribbon of an empty workset hangs faint. A workset holds only what this player (or the first fill) put there, so a piece another player adds never shows in it; All still lists every piece that is on. A workset lists its pieces in the order put in, under every order and composer of the tools bookmark.
2. **Where the book opens:** at the workset opened last (`settings.pieces.workset`), when it holds pieces; else at All. A press on a ribbon opens that workset and keeps it; a press on a left bookmark leaves the worksets. A page turn keeps where the book is.
3. **First fill:** the book's first open for a player makes the worksets once: workset 1 gets the pinned pieces, then the teacher's unfinished pieces, then those played within `WORKSET_RULES.firstFillDays` (14), latest first, each once, and the book opens there; with none, the worksets start empty and the book opens at All (`firstFill`, `src/core/progression/worksets.ts`).
4. **Putting a piece in:** outside a workset, the button at a card's outer end (a ribbon with a plus, lit when the piece is in any workset) opens the choices 1, 2 and 3 on a slip of their own over the card (the bubble's paper, so they never read as the card's other buttons), each lit where the piece is; a press puts it in or takes it out, and the slip stays open; a press on the button again, Esc, another bookmark or a page turn closes it.
5. **Taking a piece out:** in a workset, the same place holds the ribbon with a minus: one press takes the piece out of that workset (it stays in the book and in the other worksets). The book itself has no way to take a piece out of the whole book: the drawers of All pieces (ft_1_02c) turn a piece off.
6. **A song's single part:** on a song page opened from the songs, a part row that is a piece of its own (not a group or a phrase of bars) has the workset button left of its play button, set apart from it as the name is; a press opens the choices 1, 2 and 3 to its left on a slip over the row's name, as on a card; the name keeps its room. A piece put in is a card in that workset, played as itself; under the book's other bookmarks a song's pieces still stand behind the song (ft_1_36 rule 13). Not in Kiur's book, and not on a lone piece's own parts page, whose piece is in the book already. AX-3 provisional: a phrase of bars cannot be put in (it is not a piece of its own).

7. **Played from outside every workset:** after a session of a book piece that is in no workset (not the auto-player's), the score screen shows under the stars the ribbon with a plus and the numeral of the workset opened last (1 when none was); one press puts the piece in, the numeral then drawn solid; a second press takes it out again. No pop-up: the score screen already is the pause between pieces.

8. **The tidy card:** at most once a day (`tidyShownOn`), on the book's visit, when the open workset holds more than `TIDY_RULES.overPieces` (20) pieces, a card over the book offers the pieces that rest, at most `TIDY_RULES.rows` (6), the longest idle first (`tidyCandidates`, `src/core/progression/worksets.ts`): a gold-clef piece not played for `masteredDays` (7), any piece not played for `idleDays` (14), and a piece never played and put in more than `unplayedDays` (14) ago (`worksetAdded` keeps when each piece was put in). Never offered: the teacher's pieces (curriculum is the teacher's job) and a piece half learned (its recall check is due, AX-0). Wordless (d312): at its head the ribbon with a minus and the workset's numeral; a row a piece, its reason in symbols (the gold clef; the play sign and 0 for never played), a clock and the days, its title and the ribbon with a minus that takes it out; at its foot two ribbons with a minus that take out every piece listed, and a tick that keeps the rest. A tap outside does nothing; Esc closes it. Its numbers and the first fill's days are on Admin > System config (group book); the teacher switches the card off per player on the teacher's Learn help page, the page of a player's aids (`tidyCard` in the learning settings, absent reads as on). Not while picking for Kiur or while a clef flies in.

## Acceptance criteria

- **ft_1_65.AC1** A piece is put into a workset and taken out of it, and the other worksets keep theirs; with real clicks, a piece put into workset 2 from All is the one piece listed when its ribbon is pressed.
- **ft_1_65.AC2** The first fill takes the pinned pieces, the teacher's and those played within the days, latest first, each once, once per player; the book then opens at workset 1, or at All when it is empty.
- **ft_1_65.AC3** The book opens at the workset opened last when it holds pieces, on the next visit and after a reload, and at All when that workset is empty.
- **ft_1_65.AC4** A card's small buttons read P and the pin on both pages, and the workset button stands apart at the card's outer end.
- **ft_1_65.AC7** On a song page a part row that is a piece of its own has the workset button left of its play button; a choice puts that piece into the workset, where it is a card of its own, while the book's other bookmarks still list the song and not its pieces.
- **ft_1_65.AC5** In a workset the card's ribbon with a minus takes the piece out of that workset with one press; the piece stays under All.
- **ft_1_65.AC8** After a session of a piece in no workset, the score screen's button puts it into the workset opened last with one real click and takes it out with a second; after a session of a piece in a workset the screen shows no such button.
- **ft_1_65.AC9** A workset past the limit offers its resting pieces once a day with their reasons and days, never the teacher's or a half-learned piece; with real clicks a row's button takes one piece out and the card keeps the others, all takes out every piece it lists and closes it; the same day it does not come again.
- **ft_1_65.AC10** The teacher's switch for a player turns the tidy card off; an on leaves it out of the save.
- **ft_1_65.AC6** [human] On the laptop and the tablet the ribbons, the choices and the take-out button are easy to find and press, and a young player finds their pieces.

## Slices

- Slice 1 (built): rules 1 to 5.
- Slice 2 (built): rule 6.
- Slice 3 (built): rule 7.
- Slice 4 (built): rule 8.
- TODO(R2): AX-3 provisional: the first fill's 14 days, the cream silk for all three ribbons, the choices' slip staying open after a press; the tidy card's numbers (20 pieces, 7, 14 and 14 days, 6 rows) and its switch kept with the Learn aids. Confirm with the maintainer after a look on the laptop.
- TODO(R2): ergonomics review: after the ribbon with a minus takes a piece out, keep its card faint for a moment with an undo; tie the choices 1 2 3 to their ribbons (a ring on the ribbon when a piece goes in or out).
- TODO(R2): ergonomics review of rule 6: a song's part as a card in a workset shows nothing of its song but its title; the open choices' slip covers the row's name, so which part they belong to is read only from the row.
- TODO(R2): ergonomics review of rule 7: the score screen's button could move its ribbon when pressed, so the press reads as put in.
- TODO(R2): ergonomics review of rule 8: the card's head could say why it came (the workset's count over the limit); the bare days beside a clock read only to grown-ups; each note on the teacher's aids page could stand under its own line.
- TODO(painter, R2): the ribbon with a plus and the small numerals on the choices are plain ink sketches; paint them finer.
- NEEDS-HUMAN: AC6 on the laptop and the tablet.
