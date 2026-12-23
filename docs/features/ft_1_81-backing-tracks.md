---
id: "ft_1_81"
title: "Backing tracks: a song's chords, and tracks of the player's own to play along with"
scope: "Every song shows its key, sections and chords, read from its notes with a mark where the reading is a guess, and one press plays them round and round by a guitar and a double bass, or a piano, with the tune over them or without; the player changes key, tempo, chords and way of playing, or makes tracks of their own of several sections from common progressions; the staff shows the notes that fit the chord sounding now, for making up a tune; nothing played along is judged or paid; later the game and the player trade four bars"
effort: "large"
status: "built: reading a song's chords, sections and key; the band (sampled guitar, double bass and piano), five ways of playing, swing; the screen from the stand and from a song's practice tools; own tracks and changed songs kept with the player; left: trading four bars, a song's tune played in Tempo over its backing, chords written by a person for the well-known songs, the notes played along written on the staff; checked on the virtual device only, nobody has played along on a real keyboard"
completeness: 45
depends_on: ["core_09", "ft_1_28"]
---
# ft_1_81: Backing tracks

Release R2. Index: [FEATURES.md](FEATURES.md). The same chords drive the styles of [ft_1_58](ft_1_58-smooth-jazz.md); the wheel that picks a key is [ft_1_28](ft_1_28-circle-of-fifths.md).

A song learned from the page is a tune; heard over its chords it is music, and a player who hears the chords go by starts to make up a tune of their own. AX-0: the student plays more, hears how a song is built, and reads the notes that fit from the staff. AX-1: a round without an end pays nothing. AX-2: a band that waits for nobody is a reason to come back.

## Rules

1. **A chord is a degree of the key** (I, V7, ii7, iiø7), never a note name, so a track sounds in any key: choosing another key moves every chord. A track that goes from major to minor, or back, keeps each chord's job (I becomes i, V stays V). Core: `src/core/backing/degree.ts`.
2. **Bars are text** a person can read and write, `I | IV | ii7 V7 | I`; the chords of one bar share its beats. The progressions offered are content (`content/backing/progressions.json`), from two chords to a swing in minor, sorted by `step`.
3. **The form is sections in an order**, A A B A: each section has its own bars, and the form may name one more than once. A section may be added, filled from a progression, changed chord by chord and taken out.
4. **Ways of playing** (`FEELS`): held chords, bass and chord in turn, broken chords, the pump of the swing guitars, a walking bass. Bass and chord hand are two parts written as a chart, so tempo and swing are the game's own. Swing is a switch; the pump and the walking bass turn it on by themselves; a meter in eighths has none. The chord hand moves as little as it can from chord to chord and stays under the student's right hand.
5. **The band** is a guitar and a double bass, or a piano and the double bass, by one switch; all recorded, played from the computer whatever sounds the student's own keys. One round of the form repeats with no gap on the audio clock after a bar of clicks. A change made while it plays is heard from the next bar, and undo takes back every change of the visit, one by one: chords, sections, a whole track taken out.
6. **The notes that fit** stand on the staff: the scale of the key as heads without stems, for they are a choice and no tune, the notes of the chord sounding now dark and the others faint; a chord from outside the key brings its own sharps and flats. A key held rings its note, in whatever octave: it shows what is played and says nothing about right or wrong.
7. **A song's chords are read from its notes.** Where both hands spell a chord, that is it; elsewhere the tune's notes and the habits of songs choose it. Phrases become the sections, equal ones by one letter. Every chord knows how sure it is, and one under `SURE_FROM` has a `?`; a person sets it right by pressing it, and what a person set stays. The tune plays over its backing until the form no longer has the song's bars. Measured against chords written by people: from the tune alone 66% the same chord and 73% sharing two notes or more, from both hands 71% (85% where the two ways of reading agree, 57% where they do not). A song whose meter changes has no backing.
8. **The screen** is of the application layer: the form on top, the open section's bars four to a row with chord and degree, the chord that sounds lit (nothing is while the clicks count in), the staff under them. A long section turns over with the bar that plays. The strip has what is heard: key, tempo, way of playing, swing, guitar or piano, tune, play.
9. **Kept with the player** (`backings` in the profile): up to twelve tracks of their own, and each song's track once somebody changed it; the first choice of its progressions brings back the song as read.
10. **Ways in:** the guitar in the stand's panel opens the player's own tracks; "Chords and backing track" among a song's practice tools opens the song's, and Back is the song as it was being practised.
11. **Never judged, never paid.** Playing along earns no XP and is written to no record, so an endless round is no way to a rank.

`AX-3 provisional:` `SURE_FROM` (0.7), the loudness of the parts, where bass and chords lie, twelve own tracks, three rows of bars, the way of playing a song starts with, the four chords a first track has.

## Slices

| Slice | What | Effort |
|---|---|---|
| 1 | (built) Chords by degree, sections, ways of playing, the band, reading a song's chords, the screen, both ways in, keeping | large |
| 2 | Trading: the game plays four bars over the backing, the player answers with four of their own, and the answer is written on the staff as it was played | large |
| 3 | A song in Tempo mode over its backing, judged and paid as Tempo is; the chords over practice's staff | medium |
| 4 | Written chords for the well-known songs (chord names in the piece's ABC), which rank before the ones read; two pieces of one song side by side: accompany, then swap | medium |
| 5 | Longer and shorter sections by hand, more borrowed chords in the chooser, a teacher's switch | small |

- TODO(R2): slice 2, with the game's phrases from the generator (core_21) held to the chord of each bar, and no score for the player's: the last word may be theirs.
- TODO(R2): chord names in ABC (`"Am"`), read into the chart and set for the most played songs by the piece reviewers, since a chord read from a tune alone is wrong one time in three.
- TODO(painter, R2): the guitar on the stand (`guitar` in `ui/pixel/standArt.ts`) and in the tools (`TOOL_ICONS.guitar`) painted.
- NEEDS-HUMAN: how the guitar, the bass and their loudness against the EZ-220's own sound seem while playing along.
- IDEA: the backing sent to the keyboard's own sounds over MIDI, so everything comes from one speaker.
- IDEA: a character of the island as the partner who trades bars.

## Acceptance criteria

- **ft_1_81.AC1** A chord by degree becomes the right notes in any key, bars as text read and write back the same, and a wrong chord or a bar that does not divide is refused.
- **ft_1_81.AC2** Every way of playing gives a bass and chords inside their ranges, in time with every meter, that play as a chart; swing changes only meters that have it.
- **ft_1_81.AC3** A form of several sections plays them in their order, and the screen shows every box of it apart, for the shortest and the longest.
- **ft_1_81.AC4** Key, chords, sections, tempo and way of playing change without spoiling the rest of the track, and a change of mode keeps each chord's job.
- **ft_1_81.AC5** The round repeats with no gap and no missing note, a change is heard from the next bar, and guitar, piano and bass each sound from their own recordings.
- **ft_1_81.AC6** The staff's row has the scale of the key with the chord's own notes marked and spelled right, for chords outside the key too.
- **ft_1_81.AC7** A song's key, sections, chords and tune are read from its notes, each chord with how sure it is, and every shipped piece in one meter gives a track that plays.
- **ft_1_81.AC8** Own tracks and a song's changed chords are there again after leaving; a song's go back to the ones read when asked, and undo takes back each change.
- **ft_1_81.AC9** From the menu a student opens their own tracks from the stand, and a song's from its practice screen, plays them and comes back; no XP is paid.
