---
id: "ft_1_80"
title: "Versions of one song"
scope: "A song with several arrangements (a beginner's, the full one) is one entry of the piece book; the practice screen switches between them, each keeping its own records; the player joins and separates versions by hand where the title cannot tell"
effort: "medium"
status: "slice 1 built: pieces of one title are one card in the book, the button beside the title in practice and learning switches between them, the song opens at the version used last, and a workset and a pin hold the song. Open: joining and separating by hand, the drawers of all pieces, the teacher's lists and the drafts, a switch from the details screen. Not verified: with the maintainer's own arrangements, and on a tablet"
completeness: 50
depends_on: ["ft_1_12", "ft_0_09", "ft_1_65"]
---
# ft_1_80: Versions of one song

Index: [FEATURES.md](FEATURES.md). Decision: [d378](../decisions/game.md#d378).

A song may be here as a beginner arrangement, one with eighth notes and the full score. In the book they are one song. AX-0: the student meets the harder version of a tune they already know one press away; AX-1: harder versions stand in sight beside the one played. A version is the same music at another difficulty; the parts of a song ([ft_1_36](ft_1_36-songs.md)) are different bars of one work, and never versions.

## Rules

1. **One card.** Pieces with the same title are versions of one song (`versionGroups`, `src/core/piece/versions.ts`): case, accents, punctuation and a version's word in brackets ("(beginner)") do not count, and versions never name two different composers. The book shows the song once, with a sign of stacked sheets (two or three) before its other signs; the card's difficulty, prizes and level are those of the version it opens at. The piece maker's list and the Drafts bookmark still list every piece, as each is edited or approved on its own.
2. **Which version opens:** the teacher's unfinished one, so homework is what is played; else the one the player switched to last; else the one played last; else the easiest. Under a bookmark of single pieces (the teacher's, the characters', own) and in Kiur's tug only versions listed there count.
3. **Kept per player** (`settings.pieces.versions`, one id a song; optional, no version bump, d069.3). A version is a piece of its own: its stars, XP, level, learning, records, start tempo and notes to practice stay its own, and nothing kept before versions existed changes.
4. **The switch** stands beside the title in practice and learning: the difficulty insignia of the version played and an arrow down. A press opens the versions, easiest first, the one played lit; each shows its insignia, its shortest note and its number of bars between two barlines, and, when two would look the same, its number of notes; the words only in the tooltip (d312). A piano key closes it, as it closes the bubble. No level locks one. It is not there when somebody asked for this piece (the check-up, a character, a helper, a mission, the intro) or when it was opened from a song page.
5. **Switching during play** opens the other version from its first bar at its own tempo; learning goes on in that version's own learning. Whole passes were saved as they ended; the unfinished one is dropped, as the space bar drops it. The score screen then counts the passes of the version left last.
6. **Worksets and pins hold the song:** a card in a workset or a pinned card shows the version the song opens at, whichever was put in; taking it out takes every version out. The tidy card offers a song only when none of its versions is in use, and the score screen does not offer a song a workset holds.
7. A version the player turned off (ft_1_02c) is not offered; with one left the song is a plain piece.

## Slices

| Slice | What | Effort |
|---|---|---|
| 1 | One card, the switch, the version kept, worksets and pins (built) | medium |
| 2 | Join a piece to a song and separate it by hand, for versions with different titles and different songs with one title | medium |
| 3 | The drawers of all pieces, the teacher's lists and the drafts tell versions apart by their signs; the details screen turns between versions | medium |

## Acceptance criteria

- **ft_1_80.AC1** Pieces of one title (rule 1) are one card in the book, at the place of the first; two composers' pieces of one title stay two songs.
- **ft_1_80.AC2** A song opens at the teacher's unfinished version, else the one switched to last, else the one played last, else the easiest.
- **ft_1_80.AC3** The version switched to is kept per player, one for each song; a save without it reads as before.
- **ft_1_80.AC4** The button beside the title lists the versions easiest first with the one played lit, and is not there for a piece with one version.
- **ft_1_80.AC5** A press on another version opens it from its first bar, and the book's card then opens that one.
- **ft_1_80.AC6** A workset or pin holding any version shows the song once at the version it opens at, and one press takes the song out.
- **ft_1_80.AC7** Does the student find the other versions, and does the stack of sheets say there are some? [human]

## TODO

- TODO(R2): slice 2: join and separate by hand. The game's editor refuses a title another piece has, so an own piece joins a song today only by a version's word in brackets.
- TODO(R2): slice 3; two versions stand under one name in the drawers of all pieces and in the teacher's lists until then.
- TODO(R2): from the ergonomics review: a key for the versions with arrows and Enter (practice has no keyboard walk to the button); the sheets' sign on the practice button too, so book and button are seen to be one thing; watch whether the stars are read as a grade.
- TODO(painter, R2): the stack of sheets (`versionSign`, `src/game/ui/sharp/versionShapes.ts`) is a plain sketch.
