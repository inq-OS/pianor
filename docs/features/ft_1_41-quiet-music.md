---
id: "ft_1_41"
title: "Quiet music: slow piano tunes for each time of day"
scope: "Minimal background music in the places: faint piano notes in a soft hall over a humming bass, three tunes for each time of day (dawn, day, dusk, night) shuffled, with quiet between two; played live by the game's own piano, so nothing is downloaded for it; silent while the student plays; one setting on the Sound page"
effort: "medium"
status: "built: the main menu, the knoll and the room; the maintainer's ear on the tunes and their loudness is open"
completeness: 80
depends_on: ["ft_0_07", "ft_1_14", "ft_1_40"]
---
# ft_1_41: Quiet music

Release R2. Index: [FEATURES.md](FEATURES.md). Like the light music of an open-world game's wilds, faint and far apart, so the island feels lived in (AX-2) and never stands in the way of a note the student plays (AX-0).

The tunes are data (`content/music/tunes.json`, made for the game, CC0): each is a few slow chords, the bass humming each chord's root while the piano picks a few of its notes, far apart. The rules (which tune is next, where each note falls, how loud) are in `src/core/sound/music.ts`, the player in `src/io/audio/music/MusicPlayer.ts`, which screen plays it in `src/game/placeSounds.ts`. The piano is the game's own samples (`public/audio/salamander/`), so the music adds nothing to the download.

## Acceptance criteria

The tunes, their lengths, the rests and the loudness are AX-3 provisional and wait for the maintainer's ear.

- **ft_1_41.AC1** Three tunes for each time of day, each a few chords played round twice (one to four minutes): the bass hums each chord's root, and the piano plays only notes of the chord, or one an octave below, a few at a time.
- **ft_1_41.AC2** The music plays where the place sounds play (the main menu, the knoll and the room): the tunes of the time of day now, shuffled, every one of them once before any again and never one twice running, with 20 to 60 seconds of quiet between two. A new hour lets the tune playing end, and the next is of the new hour. Leaving for a screen without music fades it out; moving between two screens with music lets it play on.
- **ft_1_41.AC3** It is silent while a tug or a teaching plays and while the student plays: any note on the piano silences it at once, and it comes back over three seconds once no note has been played for four, since a tune on the same piano would blur the notes the student hears.
- **ft_1_41.AC4** One setting on the settings book's Sound page, under the place sounds: a picture of a note with one to three sound arcs (struck out when off), starting at the quiet step; each press goes one step quieter and from off round to the loudest, like the place sounds; kept per player with no version bump (d069.3). Off, no tune starts and nothing is fetched for it.
- **ft_1_41.AC5** [human] The maintainer listens to the music in the game on the laptop and decides whether the tunes fit their time of day and whether the steps are loud enough.

## TODO

- TODO(R2): AX-3 provisional: the tunes' lengths and rests (`src/core/sound/music.ts`), the mix (`MusicPlayer.ts`) and the setting's picture; settle them once the maintainer has heard them in the game (AC5).
- NEEDS-HUMAN: listen to the music on the laptop (AC5); one-minute previews of the twelve tunes are in the project's files (`ambient-sounds/music-it2/`).
- IDEA: a press on the music or place sounds setting plays a moment of it at the new step, so the change is heard (ergonomics review).
- IDEA: a tune of its own for the main menu, heard as the game opens.
- IDEA: music on the map and the other places as they open, a tune of its own for a place.
