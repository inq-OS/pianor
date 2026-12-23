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

- AX-3 provisional: the tunes' lengths and rests (`src/core/sound/music.ts`), the mix (`MusicPlayer.ts`) and the setting's picture.
- NEEDS-HUMAN: listen to the music on the laptop (AC5); one-minute previews of the twelve tunes are in the project's files (`ambient-sounds/music-it2/`).
- IDEA: a press on the music or place sounds setting plays a moment of it at the new step, so the change is heard (ergonomics review).
- IDEA: a tune of its own for the main menu, heard as the game opens.
- IDEA: music on the map and the other places as they open, a tune of its own for a place.

## Voices of those present (proposed, nothing built)

The maintainer's idea: every character present in a scene adds a voice of their own to its background music, so it grows with who is there. How it could work, all `AX-3 provisional:`

- **Shared:** the tune playing gives every voice its chord. The tunes have chords but no beat (the piano's notes fall at random gaps), so voices are free in time and only follow the chord; a tune with a beat would need a tempo in `content/music/tunes.json`.
- **Turns:** a pure planner beside `planTune` gives each chord to one or two of those present, in turn, with at least one chord in each round left to the piano alone. Two voices never begin together, and more characters means longer waits, never more sound at once.
- **Figures:** each character has a few short figures as steps from a chord note; long notes are moved onto the chord, so any voice fits any tune. Later their own tunes ([ft_1_70](ft_1_70-character-voices.md)) can give the figures.
- **Coming and going:** a character's voice enters at the next chord after they arrive and finishes its figure when they leave.
- **Silence:** the voices follow the music's own rule (AC3): silent at the student's first note, and during a tug, a teaching or a conversation.
- **Instruments, each a small download fetched when the character is first met:** the border guard a tenor saxophone, the fisherman a harmonica, the oak spirit a folk harp (near a kannel), Kiur an ocarina, the teacher the piano itself. Sources: [tools-tried.md](../knowledge/tools-tried.md).
- **The saxophone's playing** is what keeps it from sounding like an organ: slurs that slide from note to note, scoops, a late vibrato, brightness that follows loudness, a breath before a phrase. All of it is plain Web Audio nodes; the trial rendered well faster than it plays.

- IDEA: build the voices of those present as above, once the maintainer has heard the trial (`sax-trial/` in the project's files) and chosen the instruments.
