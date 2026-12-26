---
id: "ft_1_16"
title: "Report a bug from the game"
scope: "A small beetle on every screen, or F8, keeps a report on this computer in seconds: the picture, the screen, piece, bar and version, the last events, marks on the picture and a few words; opened as a GitHub issue when a person chooses"
effort: "done"
status: "built; a try at the real piano and on the maintainer's own computer waits on the board (Human)"
completeness: 100
depends_on: ["ft_0_13", "ft_1_90", "ft_Y_15"]
---
# ft_1_16: Report a bug from the game

Index: [FEATURES.md](FEATURES.md).

A bug noticed while the student plays is kept in seconds, with the facts a developer needs, also with the hands on the piano. Fixing what the student trips over keeps them reading and playing (AX-0). Constraints: the game runs on the player's own machine, never hosted (d068); no secret (a GitHub token) ships in the page; the repository and its issues are public, so nothing of a player goes there unseen.

## Rules

1. **One press, from anywhere.** A beetle stands left of the gear on every screen, and left of the piano's status and the backpack where they stand there (on a crowded bar without a gear, in the gear's place), faint until it is pointed at and apart from the gear, and F8 does the same; the arrow keys go past it. The staff alone on the screen (ft_0_09) has no beetle, only F8. On a whole screen it has the last of the piano's notes (ft_1_90); a small question over a screen keeps to its answers, and a chosen line of a form to its buttons. Drawn once, in the shared frame (`PixelScene.drawReportButton`), so a new screen has it by itself.
2. **Kept before anything is asked.** The press writes the report at once; every change after it is written as it is made, words half a second after the last letter. So every way out keeps the report, and only the bin deletes it (a second press, after a moment; any other change lets go of the bin). What the server did not take says so and goes along with the next change.
3. **Where.** The game's own server (dev server, `npm run start:local`) writes `logs/reports/<day-time-screen>/`, gitignored: `report.md` to read, `report.json`, `picture.png`, `marked.png` (with the marks) and `log.txt`. It answers only the game's own page on this computer (`tools/vite-reports.ts`). Reports are never pruned: they are somebody's notes.
4. **What it holds:** the screen and those under it, the piece, section and bar played, version, page address, language, window, browser, piano, the last error, the screen's buttons with their places, and the debug log's last events (ft_Y_15).
5. **The report screen** lies over the screen it is about. The picture of that screen: a drag draws a red frame round what is wrong, a press on one of its buttons picks that by name (a yellow frame), and undo takes the last one back. At the right four signs for what is wrong (notes, sound, how it looks, stuck), a press each. Below, a field for up to 800 letters, open at once for the laptop's keys, closed when the report was opened from the piano. Go on, Esc or Ctrl+Enter return.
6. **The screen beneath stands still:** play stops as under the piano's notes, all sound and song time stop mid-note, no key reaches it, and it goes on from there (`src/io/audio/freeze.ts`); a practice pass in Tempo mode begins again with its count-in, and an exchange asks its question again.
7. **Older reports:** the beetle on the settings screen's bottom row opens those kept, the newest first, to read, add to, send or delete.
8. **GitHub** opens the new-issue page filled in with the words, marks and facts, labelled `bug`. The game sends nothing: the person reads all of it there and submits it, signed in to GitHub in that browser. A picture goes along only when the person adds it by hand.
9. **Nothing of a player.** In the picture every player's name, also one being typed or cut short, is covered by a solid block before it is saved. A button is named by its string key, one with other words on it only `button`. The issue has `(player)` for a name in the words, no title of an own piece, the browser as name and major version only, and never the log or a time. The log masks typed text (ft_Y_15 rule 3). Other facts of a screen (such as XP) can be seen in a picture; it stays on this computer.
10. **A release build** (`tools/release/pack.sh`) has none of this: no beetle, no F8, no report code and no address of the repository from here.

AX-3 provisional: how faint the beetle is, the four signs, the length of the words.

## Acceptance criteria

- **ft_1_16.AC1** GitHub's new-issue page opens with a title from the words (or the screen and piece), the `bug` label and the facts; the longest report fits the link.
- **ft_1_16.AC2** No player's name is in the picture, the buttons' names or the issue; only the piece and section are taken from a screen's data; the server answers only the game's own page.
- **ft_1_16.AC4** A release build leaves out the beetle, the report screen and the code that writes the link.
- **ft_1_16.AC5** A press keeps the report on the disk before a word is written; each change follows; a failed save says so and is made good with the next change.
- **ft_1_16.AC6** The beetle is on every kind of screen beside the gear, and a report is made from the pointer, F8 and the piano's keys alone.
- **ft_1_16.AC7** A drag marks an area and a press picks a button of the picture, both kept with the report.
- **ft_1_16.AC8** Under a report the play, sound and song time stand still and go on where they were.
- **ft_1_16.AC9** The reports kept are read again, added to and deleted from the settings screen.

Not verified by an agent: how Edge or Chrome in app mode opens GitHub's window, the GitHub sign-in in that profile, and the feel of it at the real piano.

- NEEDS-HUMAN: a bug report at the real piano: is the beetle quick to reach and out of the student's way?
- TODO(painter, R2): the beetle of the top row (`REPORT_BEETLE`, `src/game/ui/pixel/cornerArt.ts`) is drawn by the builder; paint one that reads as a beetle at its small size on wood, parchment and sky.
- TODO(R3): a release build still carries the repository's address in the admin's device request (`DEVICE_SUPPORT_URL`).
- TODO(R2): ergonomics sweep: after a report a running bar of the rhythm trainer or of a lesson goes on in the middle, with no count-in, before the hands are back on the keys (`RhythmScene`, `LessonScene`); ask the bar again from its count-in, as practice does.
- TODO(R2): ergonomics sweep: on the settings screen the top row's beetle (a new report) and the bottom row's (the reports kept) are told apart by place and tooltip only; give the bottom one a sign of a list, from the free packs or the icons there are.
