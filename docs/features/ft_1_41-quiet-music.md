---
id: "ft_1_41"
title: "Quiet music: slow piano tunes for each time of day"
scope: "Minimal background music in the places: faint piano notes in a soft hall over a humming bass, six tunes for each time of day (dawn, day, dusk, night) shuffled, with quiet between two; played live by the game's own piano, so nothing is downloaded for it; the characters present add a voice each; silent while the student plays; one setting on the Sound page"
effort: "medium"
status: "built: the main menu, the room, the map and every place of the island, with the fisherman's harmonica, the oak spirit's harp, the traveler's guitar and the accordion, clarinet, flute, fiddle and muted trumpet of five newcomers where they stand; open: the maintainer's ear on the loudness, voices for characters still to come"
completeness: 72
depends_on: ["ft_0_07", "ft_1_14", "ft_1_40"]
---
# ft_1_41: Quiet music

Release R2. Index: [FEATURES.md](FEATURES.md). Like the light music of an open-world game's wilds, faint and far apart, so the island feels lived in (AX-2) and never stands in the way of a note the student plays (AX-0).

The tunes are data (`content/music/tunes.json`, made for the game, CC0): each is eight slow chords, the bass humming each chord's root while the piano picks a few of its notes, far apart. The rules (which tune is next, where each note falls, how loud) are in `src/core/sound/music.ts`, the player in `src/io/audio/music/MusicPlayer.ts`, which screen plays it in `src/game/placeSounds.ts`. The piano is the game's own samples (`public/audio/salamander/`), so the music itself adds nothing to the download; the characters' voices are planned in `src/core/sound/sceneVoices.ts` and played by `src/io/audio/music/ScenePlayers.ts`.

## Acceptance criteria

The tunes, their lengths, the rests and the loudness are AX-3 provisional and wait for the maintainer's ear.

- **ft_1_41.AC1** Six tunes for each time of day, none another one in a different key, each two parts of four chords, the second one leaving the first and leading back to it, played through once, or more often where a character plays over them and the chords are shorter (one to four minutes): the bass hums each chord's root, one note giving way to the next without a dip, and the piano plays only notes of the chord, or one an octave below, a few at a time.
- **ft_1_41.AC2** The music plays where the place sounds play (the main menu, the room, the map and every scene of the island): the tunes of the time of day now, shuffled, every one of them once before any again and never one twice running, with 20 to 60 seconds of quiet between two. A new hour lets the tune playing end, and the next is of the new hour. Leaving for a screen without music fades it out; moving between two screens with music lets it play on, so a tune goes along over the map while the voices of the place left behind fade. Where somebody with a voice stands no quiet and no slow chord keeps the student waiting: they are heard within some twelve seconds, if need be over another tune.
- **ft_1_41.AC3** It is silent while an exchange or a teaching plays and while the student plays: any note on the piano silences it at once, and it comes back over three seconds once no note has been played for four, since a tune on the same piano would blur the notes the student hears.
- **ft_1_41.AC4** One setting on the settings book's Sound and text page, under the place sounds: a picture of a note with one to three sound arcs (struck out when off), starting at the quiet step; each press goes one step quieter and from off round to the loudest, like the place sounds; kept per player with no version bump (d069.3). Off, no tune starts and nothing is fetched for it.
- **ft_1_41.AC5** [human] The maintainer listens to the music in the game on the laptop and decides whether the tunes fit their time of day and whether the steps are loud enough.
- **ft_1_41.AC6** Every character with a voice (`content/music/voices.json`) who stands in the scene plays its own phrases over the tune: the fisherman a harmonica, the oak spirit a harp, the traveler a nylon guitar (the backing band's recordings), the five newcomers of [band-cast.md](../architect/band-cast.md) an accordion, a clarinet, a flute, a fiddle and a muted trumpet. A blown or bowed note is played as its player would (`HELD` in `ScenePlayers.ts`): it bends out of the note before, swells, and gets a late vibrato where the instrument has one and its recording does not; one longer than its recording (about 4 seconds) goes round the recording's steady part (`holdOn.ts`), so it lasts as long as it is written. All share a soft hall but the accordion, which stands nearer (`NEAR_HALL`): in the long one its notes blurred into each other. A character with figures for it leads with longer ones when nobody else with a voice is there. They make their figures up from their own tunes ([ft_1_82](ft_1_82-characters-hum.md)); figures by hand are written as steps from a note of the chord sounding, so any voice fits any tune: every note is in the tune's scale, and a long one in its chord and never a half step from a note of it. Who stands there is what the scene shows, read as each chord begins: one who comes is heard from a coming chord on, one who leaves finishes its phrase.
- **ft_1_41.AC7** What the characters play runs on like one piece, never a bar and then a gap. While somebody with a voice is there each chord lasts about one phrase (`phraseSeconds`, 6 to 8 seconds), a phrase is played over every one, and the next begins within a breath of it. One plays the tune at a time; in company another takes over after two phrases, and often goes along softly with the last of them (ft_1_82.AC16). Only the tune's first chord is the piano's alone. More characters give more colours, not more sound: two at most play at once.
- **ft_1_41.AC9** Opening a piece from a place with music leads into its key: the tune gives way to two chords of the piece's own key, the one that wants home and home itself (`src/core/sound/leadIn.ts`), gone in about five seconds. The student waits for nothing, and their first key ends it at once. Only where the piece waits for its first note and nothing else sounds (no click, no band, nothing played to them first; what begins to sound later ends it), not in the intro and not before a check-up, once for each time the place is left, at the music's own loudness, never with it off; a piece that changes key, whose last low note is not its key's first, or whose thirds are of the other mode gets none.
- **ft_1_41.AC8** The voices are silent when the music is (AC3, AC4) and while somebody talks in the scene. An instrument is fetched the first time its character is there while the music is on (0.2 to 0.5 MB each).

## TODO

- AX-3 provisional: the tunes' lengths and rests (`src/core/sound/music.ts`), the mix (`MusicPlayer.ts`) and the setting's picture.
- NEEDS-HUMAN: listen to the music on the laptop (AC5); one-minute previews of the first twelve of the 24 tunes are in the project's files (`ambient-sounds/music-it2/`).
- IDEA: a press on the music or place sounds setting plays a moment of it at the new step, so the change is heard (ergonomics review).
- IDEA: the same before a lesson, an exchange and a game over a scene, which begin at once today, and in Tempo mode before the count-in.
- IDEA: a tune of its own for the main menu, heard as the game opens.
- IDEA: a tune of its own for a place.
- TODO(R2): a voice for each character who comes to the island, all of the instruments tried so far, which the maintainer wants: the border guard's tenor saxophone waits for him to come to the island ([ft_1_82](ft_1_82-characters-hum.md) rule 18); left is a group of cellos (who plays them: [band-cast.md](../architect/band-cast.md)). An instrument's recordings are added with its character, never before. How to play them (scoops, slurs, breath) is in the project's files (`sax-trial/source/`), the recordings in [tools-tried.md](../knowledge/tools-tried.md).

## How the soundtrack grows

What the maintainer wants: the soundtrack comes from who is in a scene, so it develops with the game as characters come and go. Scenes to reach, examples of the direction and no spec:

- IDEA: **the lonely traveller**, in rain cover under the rock by the docks, plays slow guitar ballads. Built: the traveler plays on through old ballads ([ft_1_82](ft_1_82-characters-hum.md)), more when alone, where the music plays. To come: a place under the rock the traveler likes in the rain, the piano stepping back.
- IDEA: **the fair in the plaza** bustles with music. Needs a tune with a beat: the quiet tunes have chords and no beat, so voices can only take turns. The musicians the student has won play together where two of them meet, on the plaza too (ft_1_82 rule 17), and the band thins out as they leave; to come: a day on which all of them do. Heard as a sketch and liked (`sax-trial/` in the project's files). The band is the student's own, won musician by musician: [ft_1_83](ft_1_83-students-band.md), d380. Who plays which instrument: [band-cast.md](../architect/band-cast.md).
- **The jolly evening by the bonfire**, three characters round the fire in good weather, and smoked fish. Built: [ft_1_82](ft_1_82-characters-hum.md) rule 22.

The background has many variants, each tied to a situation, and it goes both ways: the hour, the weather, the place and who is there choose the music, and the music may choose what happens on the island (which evening it is, who comes, where).
