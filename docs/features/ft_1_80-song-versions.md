---
id: "ft_1_80"
title: "Versions of one song"
scope: "A song with several arrangements (a beginner's, the full one) is one entry of the piece book; the practice screen switches between them, each keeping its own records; the player joins and separates versions by hand where the title cannot tell"
effort: "done"
status: "all three slices built: pieces of one title are one card in the book, the button beside the title in practice and learning switches between them, the song opens at the version used last, a workset and a pin hold the song, and the versions tab of the details screen turns between versions and lets a superuser join and separate them. The drawers of all pieces and the teacher's lists tell pieces of one title apart; Shift+V opens the versions in practice. Not verified: AC7, with the maintainer's own arrangements, and on a tablet"
completeness: 100
depends_on: ["ft_1_12", "ft_0_09", "ft_1_65"]
---
# ft_1_80: Versions of one song

Index: [FEATURES.md](FEATURES.md). Decision: [d378](../decisions/game.md#d378).

A song may be here as a beginner arrangement, one with eighth notes and the full score. In the book they are one song. AX-0: the student meets the harder version of a tune they already know one press away; AX-1: harder versions stand in sight beside the one played. A version is the same music at another difficulty; the parts of a song ([ft_1_36](ft_1_36-songs.md)) are different bars of one work, and never versions.

## Rules

1. **One card.** Pieces with the same title are versions of one song (`versionGroups`, `src/core/piece/versions.ts`): case, accents, punctuation and a version's word in brackets ("(beginner)") do not count, and versions never name two different composers. The book shows the song once, with a sign of stacked sheets of music (two or three, `versionSign`) before its other signs; the card's difficulty, prizes and level are those of the version it opens at. The Drafts bookmark still lists every piece, as each is approved on its own; the pencil on an own piece's card edits the version the card shows.
2. **Which version opens:** the teacher's unfinished one, so homework is what is played; else the one the player switched to last; else the one played last; else the easiest. Under a bookmark of single pieces (the teacher's, the characters', own) and in Kiur's questions only versions listed there count.
3. **Kept per player** (`settings.pieces.versions`, one id a song; optional, no version bump, d069.3). A version is a piece of its own: its stars, XP, level, learning, records, start tempo and notes to practice stay its own, and nothing kept before versions existed changes.
4. **The switch** stands beside the title in practice and learning: the sheets the song's card has in the book, the difficulty insignia of the version played and an arrow down. A press opens the versions, easiest first, the one played lit; each shows its insignia, its shortest note and its number of bars between two barlines, and, when two would look the same, its number of notes; the words only in the tooltip (d312), which stands beside the list so it covers no other version. **Shift+V** (V alone is a piano key) opens it with the keyboard on the version played, and closes it; the arrows walk it, Enter or Space picks, Esc closes. A piano key closes it, as it closes the bubble. No level locks one. It is not there when somebody asked for this piece (the check-up, a character, a helper, a mission, the intro) or when it was opened from a song page.
5. **Switching during play** opens the other version from its first bar at its own tempo; learning goes on in that version's own learning. Whole passes were saved as they ended; the unfinished one is dropped, as the space bar drops it. The score screen then counts the passes of the version left last.
6. **Worksets and pins hold the song:** a card in a workset or a pinned card shows the version the song opens at, whichever was put in; taking it out takes every version out. The tidy card offers a song only when none of its versions is in use, and the score screen does not offer a song a workset holds.
7. A version the player turned off (ft_1_02c) is not offered; with one left the song is a plain piece.
8. **The versions tab** of the details screen (ft_1_12 rule 7), a stack of sheets under the other two, lists the versions, easiest first, with rule 4's signs and their titles; a press on one turns the screen to it (the version's signs stand under the stars), and Play then makes the song open at it. Any player has it for a song of more than one version. A superuser has it for every piece but the parts of a song, and there **joins and separates**: the sheets with a plus list the other songs, the likeliest first (most words of the title in common, then the same composer, then by title), and a pick joins that song with all its versions; the scissors beside a version make it a song of its own. Each shows the versions as they will be, and is kept only at the tick (d286); an undo beside the plus takes the last change back in one press. The wheel, Page Up and Page Down turn the pages of a long list, round from the last to the first. Who may do it, as for deleting and approving a piece, is AX-3 provisional.
9. **Done by hand comes before the title** (`src/core/piece/versionsByHand.ts`): joined pieces are one song whatever their titles and composers, and a separated one is no version by its title until it is joined again. Kept for every player of the device (`pianor-admin/song-versions`, `schemaVersion` 1), as which pieces are one song is the same for all; no player's records change.
10. **Lists that name every piece** stay lists of pieces, as each is turned on, given or picked on its own: the drawers of all pieces, the teacher's lists and pickers (on the phone too) and the cast's (the admin's table of the cast has their points beside them). There pieces of one title, versions or not, carry after a comma what tells them apart (`twinNotes`, `src/core/text/twinNotes.ts`): the bars, else the grade, else the number of notes, the first that differs for all of them. A long title is cut before the note is. The Drafts bookmark's cards show the grade's insignia already.

## Slices

| Slice | What | Effort |
|---|---|---|
| 1 | One card, the switch, the version kept, worksets and pins (built) | medium |
| 2 | The versions tab of the details screen: turn between versions, join a piece to a song and separate it by hand (built) | medium |
| 3 | The drawers of all pieces and the teacher's lists tell pieces of one title apart (built) | medium |

## Acceptance criteria

- **ft_1_80.AC1** Pieces of one title (rule 1) are one card in the book, at the place of the first; two composers' pieces of one title stay two songs.
- **ft_1_80.AC2** A song opens at the teacher's unfinished version, else the one switched to last, else the one played last, else the easiest.
- **ft_1_80.AC3** The version switched to is kept per player, one for each song; a save without it reads as before.
- **ft_1_80.AC4** The button beside the title lists the versions easiest first with the one played lit, and is not there for a piece with one version.
- **ft_1_80.AC5** A press on another version opens it from its first bar, and the book's card then opens that one.
- **ft_1_80.AC6** A workset or pin holding any version shows the song once at the version it opens at, and one press takes the song out.
- **ft_1_80.AC8** Two pieces joined by hand are one song with all their versions; the songs offered come likeliest first.
- **ft_1_80.AC9** A piece separated by hand stands alone although its title is another's, the versions it leaves stay one song, and it can be joined again.
- **ft_1_80.AC10** The record of what was joined and separated is read back; a missing or broken one leaves the versions to the titles.
- **ft_1_80.AC11** The versions tab turns the details screen between versions; a player who is no superuser changes nothing there, and a piece with one version has no tab for them.
- **ft_1_80.AC12** In the drawers of all pieces and in the teacher's lists every piece of a shared title carries a note no twin has; a title only one piece has carries none.
- **ft_1_80.AC13** In practice and learning Shift+V opens and closes the versions, the arrows walk them, Enter picks one and Esc leaves the piece as it was; a version's name covers no other.
- **ft_1_80.AC7** Does the student find the other versions, and does the stack of sheets say there are some, and are the stars on the button read as the piece's difficulty, not a grade? [human]
