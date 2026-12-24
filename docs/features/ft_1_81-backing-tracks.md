---
id: "ft_1_81"
title: "Backing tracks: a song's chords, and tracks of the player's own to play along with"
scope: "Every song shows its key, sections and chords, read from its notes with a mark where the reading is a guess, and one press plays them round and round by a guitar and a double bass, or a piano, with the tune over them or without; the player changes key, tempo, chords and way of playing, or makes tracks of their own of several sections from common progressions; the staff shows the notes that fit the chord sounding now, for making up a tune; the game and the player trade four bars, and the answer is written on the staff; nothing played along is judged or paid"
effort: "large"
status: "built: reading a song's chords, sections and key; the band (sampled guitar, double bass and piano), five ways of playing, swing; the screen from the stand and from a song's practice tools; own tracks and changed songs kept with the player; trading four bars, with the game's phrases made over the chords and the player's answer on the staff; a saxophone that improvises over a swing track, which nobody has heard on real speakers yet; written chords for 18 well-known songs and five jazz standards in two versions each; left: a song's tune played in Tempo over its backing, accompany and swap, small extras; checked on the virtual device only, nobody has played along on a real keyboard"
completeness: 70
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
5. **The band** is a guitar and a double bass, or a piano and the double bass; all recorded, played from the computer whatever sounds the student's own keys. There are three guitars to choose from (`GUITARS`): nylon strings, which a track has until another is picked, a jazz guitar heard through its pickup, and a steel-string one before a microphone; each is fetched when it is first asked for, and what played before plays on until it can be heard. A chord is held as a guitarist's hand holds it (`guitarShapes.ts`): one note to a string, the root lowest, over four frets. The guitar is played by a hand (`src/core/backing/strum.ts`): the pick crosses the strings one after another, the pump's second and fourth beat stop sooner, no two strokes are alike, a soft one is darker (the steel strings have recordings of soft, middle and hard strokes, the nylon ones are made duller), the hand is heard stopping the steel strings, and a plucked string rings until it is plucked again or the chord changes; guitar and bass stand a little apart in a small room. One round of the form repeats with no gap on the audio clock after a bar of clicks. A change made while it plays is heard from the next bar, and undo takes back every change of the visit, one by one: chords, sections, a whole track taken out.
6. **The notes that fit** stand on the staff: the scale of the key as heads without stems, for they are a choice and no tune, the notes of the chord sounding now dark and the others faint; a chord from outside the key brings its own sharps and flats. A key held rings its note, in whatever octave: it shows what is played and says nothing about right or wrong.
7. **A song's chords are the ones written with it**, for the well-known songs: names as a song book has them, bar by bar, in the `chords` of its meta file ([au01](../authoring/au01-piece-files.md)), all sure; a reviewer agent has judged each, and a test holds it to the tune, or to the arrangement's own left hand where a jazz tune rests on the notes above its chord. A song the player kept before it had them takes them too, in their key and tempo, unless they set a chord themselves. **Every other song's are read from its notes.** Where both hands spell a chord, that is it; elsewhere the tune's notes and the habits of songs choose it. Phrases become the sections, equal ones by one letter. Every chord knows how sure it is, and one under `SURE_FROM` has a `?`; a person sets it right by pressing it, and what a person set stays. The tune plays over its backing until the form no longer has the song's bars. Measured against chords written by people: from the tune alone 66% the same chord and 73% sharing two notes or more, from both hands 71% (85% where the two ways of reading agree, 57% where they do not). A song whose meter changes has no backing.
8. **The screen** is of the application layer: the form on top, the open section's bars four to a row with chord and degree, the chord that sounds lit (nothing is while the clicks count in), the staff under them. A long section turns over with the bar that plays. The strip has what is heard: key, tempo, way of playing, swing, what plays the chords, tune, play.
9. **Kept with the player** (`backings` in the profile): up to twelve tracks of their own, and each song's track once somebody changed it; the first choice of its progressions brings back the song as read.
10. **Ways in:** the guitar in the stand's panel opens the player's own tracks; "Chords and backing track" among a song's practice tools opens the song's, and Back is the song as it was being practised.
11. **Never judged, never paid.** Playing along earns no XP and is written to no record, so an endless round is no way to a rank.
12. **Trading four bars** is a switch on the strip: the game plays four bars over the band, the player answers with four, and so on round the form, whatever its length (`src/core/backing/trade.ts`). Other chords, another key or a jump to another section begin the trade again, the game first; another tempo, way of playing or sound does not.
13. **The game's four bars** are the song's own tune while it is switched on (not where it has notes between the sixteenths, a triplet: the line could not show them as they sound), else a phrase made for the chords (`phrase.ts`): rhythms and moves as often as the books have them (core_21, its exact chain), at the student's own levels; a note on a strong beat or a long one is the chord's, a note off the chord is a step between two others, and the end rests on a chord note that is not home, so it asks. It takes up the rhythm the player's last answer began with. The voice is the piano over the guitar, the guitar over the piano. A reviewer agent read twelve such phrases among two spoiled ones: eleven fine, one weak (a scale without a turn, now held back by `LONGEST_RUN`), both spoiled ones refused.
14. **The player's four bars are written as they play them**, in eighths (in sixteenths once they read them; swung eighths as even ones), a key let go a little early as a note held, a black key by the letter of the chord it is played over. No score, no colour for right or wrong: the last word may be the player's. The answer stays to be read until they are counted in again.
15. **The screen of a trade:** the game's line over the player's, an ear and a hand for whose they are, the one that plays on gold with its bar lit and the other faint; in the bar before theirs a number on the player's first bar counts them in, and the row of fitting notes with the chord's name already shows the chord they begin on. Only the line of bars that plays is shown, by its chords' names.
16. **A saxophone over the band** is a switch on the strip, off until it is pressed and offered only where the track swings in four beats: the border guard's tenor, making up a chorus, then another, while the student keeps the chords or listens. It joins short phrases of ours over whatever chords the track has (`src/core/solo/`, 285 of them in `content/solo/jazz-cells.json`; how, and how readers found it, is in [joined-solos.md](../knowledge/joined-solos.md)), says a riff, takes it up again changed, and breathes between phrases. While a song's tune is switched on it plays the tune and then a round of its own, in turn. In a trade it is only the voice of the game's four bars, which stay the ones the student can read (rule 13). Its solo is heard and not written on the staff. Switched off, it ends within a bar and the band goes on.

`AX-3 provisional:` the saxophone's manner (`MANNER`), loudness and place; how the guitar's hand moves (`HAND`), the room round it and which stroke a loudness takes, set on one swing track; a written chord's bass after a slash is not played; `SURE_FROM` (0.7), the loudness of the parts, where bass and chords lie, twelve own tracks, three rows of bars, the way of playing a song starts with, the four chords a first track has; the weights, the range and the closing rhythms of a phrase, both hands' staves only once an answer goes under the G below middle C.

## Slices

| Slice | What | Effort |
|---|---|---|
| 1 | (built) Chords by degree, sections, ways of playing, the band, reading a song's chords, the screen, both ways in, keeping | large |
| 2 | (built) Trading: the game plays four bars over the backing, the player answers with four of their own, and the answer is written on the staff as it was played | large |
| 3 | A song in Tempo mode over its backing, judged and paid as Tempo is; the chords over practice's staff | medium |
| 4 | (built) Written chords for the well-known songs, which rank before the ones read | medium |
| 5 | Longer and shorter sections by hand, more borrowed chords in the chooser, a teacher's switch | small |
| 6 | Two pieces of one song side by side: accompany, then swap | medium |
| 7 | (built) A saxophone that makes up choruses over a swing track, and says the game's bars in a trade | large |

- TODO(R2): written chords for the classics (Ständchen, the Fantaisie-Impromptu's song, Burgmüller), whose harmony is read wrong where a hand leaves notes out; a whole song (`songChart`) then joins its parts' chords.
- TODO(R2): `piece:import --beginner --chords` keeps the chords it is given in the new piece's `chords`.
- IDEA: a chord's bass after a slash (F/A) played by the double bass, and suspended chords (G7sus4).
- TODO(painter, R2): the guitar on the stand (`guitar` in `ui/pixel/standArt.ts`) and in the tools (`TOOL_ICONS.guitar`) painted.
- NEEDS-HUMAN: listen to the saxophone over a swing track and say whether it pleases, and whether it is too loud or too busy beside the student's own playing.
- IDEA: the saxophone's riffs, of four to seven notes, as the bars it trades, written at the student's levels.
- TODO(painter, R2): the saxophone on the strip (`saxophone` in `TOOL_ICONS`) painted.
- NEEDS-HUMAN: how the guitar, the bass and their loudness against the EZ-220's own sound seem while playing along.
- IDEA: a manouche guitar (Selmer), once somebody records one for the game: no free recording was found, and the paid ones may not be passed on.
- IDEA: the backing sent to the keyboard's own sounds over MIDI, so everything comes from one speaker.
- IDEA: an answer kept as a piece of the player's own, in the piece maker.
- IDEA: a character of the island as the partner who trades bars.

## Acceptance criteria

- **ft_1_81.AC1** A chord by degree becomes the right notes in any key, bars as text read and write back the same, and a wrong chord or a bar that does not divide is refused.
- **ft_1_81.AC2** Every way of playing gives a bass and chords inside their ranges, in time with every meter, that play as a chart; swing changes only meters that have it.
- **ft_1_81.AC3** A form of several sections plays them in their order, and the screen shows every box of it apart, for the shortest and the longest.
- **ft_1_81.AC4** Key, chords, sections, tempo and way of playing change without spoiling the rest of the track, and a change of mode keeps each chord's job.
- **ft_1_81.AC5** The round repeats with no gap and no missing note, a change is heard from the next bar, and every guitar, the piano and the bass each sound from their own recordings, fetched only when asked for.
- **ft_1_81.AC6** The staff's row has the scale of the key with the chord's own notes marked and spelled right, for chords outside the key too.
- **ft_1_81.AC7** A song's key, sections, chords and tune are read from its notes, each chord with how sure it is, and every shipped piece in one meter gives a track that plays.
- **ft_1_81.AC8** Own tracks and a song's changed chords are there again after leaving; a song's go back to the ones read when asked, and undo takes back each change.
- **ft_1_81.AC9** From the menu a student opens their own tracks from the stand, and a song's from its practice screen, plays them and comes back; no XP is paid.
- **ft_1_81.AC10** While bars are traded the game plays four bars that fit their chords and end open, or the song's own tune, then leaves four free; it takes up the player's rhythm, and begins again when the chords change.
- **ft_1_81.AC11** What the player plays in their bars, and only that, stands on the staff as it was played, spelled by its chord, stays there through the game's next bars, and pays nothing.
- **ft_1_81.AC12** A song's written chords stand over the ones read, all sure, whatever key they are spelled in; a bar that is no chord, or bars that do not fit the song, fail its build; no written chord leaves the tune outside it where the key's own I, IV or V7 would hold it, unless the left hand plays that chord.
- **ft_1_81.AC13** The guitar's strings are crossed one after another, down from the lowest and up from the highest, no two strokes of a round are alike, the pump's strokes stop before the next, and a soft stroke is darker than a hard one.
- **ft_1_81.AC14** Every chord of every key has a guitar shape one hand can hold, with the notes that make the chord what it is and none besides, and the hand goes to a shape near the one before.
- **ft_1_81.AC16** The saxophone is off until pressed and offered only over swing in four; it plays one note at a time in a tenor's range over any chords and key, goes on through changed chords, plays a song's tune before its own rounds, says the game's bars in a trade, and is gone within a bar when switched off.
