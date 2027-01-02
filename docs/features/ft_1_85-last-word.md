---
id: "ft_1_85"
title: "The last word: a song sung by turns with the oak spirit, found line by line"
scope: "The oak spirit sings a line; among three cards the student finds the line that begins with the three notes the spirit ended on, by playing them from the staff, and plays it to its end; the spirit goes on from the student's last three notes, and after eight lines the whole song sounds. The song is made anew each time from what the student reads; the line to remember stays written, then goes, then is only heard"
effort: "medium"
status: "built: from the oak spirit's talk to the end of the song, six steps, songs that blind readers find well made on six keys and more, the birdwatcher's opening on a bird tune's call, and in every third song an ending the student makes up; left: lines of the student's own pieces; nobody has played it on the real keyboard"
completeness: 93
depends_on: ["ft_1_22", "ft_1_52", "core_22", "core_24"]
---
# ft_1_85: The last word

Release R2. Index: [FEATURES.md](FEATURES.md). One of the games that music traditions play ([program-concepts.md](../architect/program-concepts.md) section 9): only the rule is borrowed, a singer's last word taken up by the others and the cards that are found by their beginning.

AX-0: the student reads four times three beginnings to find a line, and plays every line found from the staff; what is compared is how a phrase begins, which is what reading ahead needs. AX-1: a wrong key costs the first try and a card, never the song. AX-2: at the end stands a whole song that was not there before.

## Rules

1. **The chain.** A song has eight lines of two bars (four in the shorter meters), the character's and the student's by turns. Every line begins with the last three notes, the **word**, of the line before it. No word is called twice in a song.
2. **The song is made for the student** each time (`src/core/lastword/song.ts`), a little in every frame while they still talk, so the picture never waits. The lines end on a plan of away and home, half way home at the fourth line and home at the last; the bars stand on chords; a figure of the first line comes back, and so does how the song began, notes and rhythm, in the sixth line, the student's; there is one high point, held or first in a bar; a line seldom stands still on three keys; what the readers of the blind boards called weak is a rule in `RULES`. **Its rhythm** (`rhythms.ts`): a song in eighths, dotted quarters or three beats has four kinds of line, one said, one that answers, one that runs on without a stop and one that comes to rest; no two lines running are alike in rhythm, and one of the two that run on is the student's; a song in quarters and halves keeps nearly one rhythm, which reads best on six keys. The steps the character's own tunes like (its voice pack, ft_1_70) count too.
3. **It suits the student** by the concept ladders (core_22): the white keys of the treble staff they read, C4 to A4 at least and E5 at most; the note values they know (quarters, a waltz, eighths, dotted); steps between notes no wider than they read, thirds at the least. Every other song, never the first, is **for the left hand** once the student plays with it and reads C3 to A3 on the bass staff: sung, written and played an octave lower, no higher than they read there, with the sign of a left hand beside the rings.
4. **The cards.** Three lines of the same rhythm, one begins with the word; the other two are as well made, and one begins on the same key, so no single key tells. The student plays the word: its notes turn green on every card they still fit, the cards that no longer fit stand back. **A wrong key crosses out the card it belongs to** and the word begins again; a wrong key of no card crosses out nothing. A press on the screen, a wrong key, or eight quiet seconds (then sixteen, and so on up to about a minute) sounds the word again.
5. **The line found** comes up large, its word played, and the student plays it to the end in Wait mode, with the marks of a lesson.
6. **The screen:** the character stays seen, notes rising from it while it sings; under it a table with the sheet, and the cards only while a line is looked for. A row of rings is the song so far, one a line in the ink of who sings it; a line found at the first try holds a coin. The three notes fly from the character's line to the beginning of every card, where a frame waits for each; an ear says that a press sounds the word again, large on the empty staff where the line is not read. A wrong key is marked in every step. While the student plays there is no sentence (d312). At the end the whole song sounds and the count is shown (`✓3/4`).
7. **Six steps,** kept as rounds in the log (core_24), never a level that locks: the line stays written, goes once it is sung, or is only heard; each first with beginnings that differ in two notes or more, then in one. Three lines of four found at the first try move on; no song moves back.
8. **Pay:** a note right at the first key pays as in a lesson, a song left early too; an unfinished song never counts for a step.
9. **Where:** the oak spirit offers it to everyone, from the talk where he tells what he knows and teaches, under "Let's play something!" from then on. So does the birdwatcher.
10. **The birdwatcher's songs** open on a call: the first notes of one of the bird tunes (`content/band/bird-calls.json`) that suits the student, for a beginner the cuckoo's falling thirds, an eagle's whistle or "À la claire fontaine". In the sixth line the call comes back, its first three notes the word whose card the student looks for, so how a tune begins is what they come to know. These songs are at home on C, in major, and move as the bird tunes do; the oak spirit's stand on D or A.
11. **An ending of one's own.** In every third song at most, never in the first two, one of the cards is an **empty sheet** with a pencil in two of the student's lines. In the first of them, their second or third line, a written card fits after all, so the sheet alone tells nothing; in the last line **none of the written cards fits**. The student plays the word as ever; it is written on the sheet as it is played, and a wrong key still crosses out a written card, never the sheet. The sheet then comes up large: the notes between are the student's own, any white key on the staff or one ledger line off it, each written where it is played; a frame with the note's length over it waits for every one to come, an arrow under the next. The last note, home, stands written under a small house, and only it ends the song: it is read, judged and paid as any other; what is made up pays nothing. A visit of Kiur's lets the student make the end up anew. Their line sounds in the whole song at the end.

`AX-3 provisional:` the numbers in `LAST_WORD_RULES` and `RULES`, the pay, eight seconds, how often an ending is made up.

## How good the songs are

Read blind as notes by reviewer agents, two to a song, new songs among real folk tunes:

| | Readings marked fine | Weak | Refused |
|---|---|---|---|
| Songs exactly as the game asks for them, all levels | 33 of 40 | 6 | 1 |
| The same after four rules were changed | 21 of 24 | 3 | 0 |
| A song with another card's line in the place of its own | 20 of 28 | 8 | 0 |
| Real folk tunes | 11 of 12 | 1 | 0 |
| The birdwatcher's songs as first made (one reader each) | 15 of 18 | 3 | 0 |
| The same with the whole call coming back | 8 of 9 | 1 | 0 |
| Some of them spoiled on purpose | 1 of 3 | 0 | 2 |
| Real tunes among them | 9 of 9 | 0 | 0 |
| Eighths and three beats, one rhythm on every line / four kinds of line (one reader each, from here on) | 6 of 18 / 12 of 12 | 12 / 0 | 0 |
| Quarters and halves, nearly one rhythm / other plans | 38 of 42 / 28 of 42 | 4 / 14 | 0 |
| All levels, on the same boards: as they were before / as they are now | 15 of 24 / 22 of 24 | 9 / 2 | 0 |

- The refused one leapt from F to B between two long notes; that step, a word that only turns round (E F E), and an opening that never returns weigh more since.
- About half of the weak ones are in quarters on six keys, right but dull; the others are waltzes that wander. On the first boards songs with eighths were the best liked; the first rough lines, made one at a time without a plan, were fine 0 times in 12.
- The birdwatcher's weak ones lacked a line that comes back, the last of them a waltz where the call came back in another rhythm; it keeps its rhythm since.
- What the later readers named most: one rhythm stamped on every line, an opening that never returns, a highest note only passed, going round on three keys. All four are measured now, and the last row was read after that; the two rows above it are trials, read before a fault in how the chords were weighed was mended. In quarters and halves they still call the rhythm plain.
- One song takes 300 to 400 ms on the cloud machine, spread over the frames of the talk.

## Slices

| Slice | What | Effort |
|---|---|---|
| 1 | (built) The song, the cards, the six steps, the screen, the way in from the talk | medium |
| 2 | (built) None of the cards fits: the student plays the word and makes the song's end up | medium |
| 3 | Lines cut from pieces the student has learned, where a chain of them can be found | medium |
| 4 | (built) A second character with other tunes in its ear: the birdwatcher | simple |
| 5 | (built) The numbers on System config | simple |
| 6 | (built) Songs for the left hand on the bass staff | medium |

- NEEDS-HUMAN: play one song on the EZ-220 and say whether finding the card by its first keys is clear without being told.

## Acceptance criteria

- **ft_1_85.AC1** Every line but the first begins with the last three notes of the one before; no word comes twice; the song stays in its keys and steps, ends on its home note, and one seed gives one song.
- **ft_1_85.AC2** The keys, note values and steps grow with the student's levels; a beginner gets quarters on C4 to A4 and steps up to a third.
- **ft_1_85.AC3** Exactly one card begins with the word, another begins on the same key, and on the steps with alike words the beginnings differ in one note.
- **ft_1_85.AC4** Three right keys find the line; a wrong key crosses out the card it belongs to, begins the word again and ends the first try.
- **ft_1_85.AC5** A finished song with three lines found at the first try moves on one step, never back; one left early is kept and does not count.
- **ft_1_85.AC6** No part of the screen covers another, the character is seen above, and a line sung or played stands larger than with the cards.
- **ft_1_85.AC7** From the menu, by the room, the map and the oak spirit's talk, the student gets to his song.
- **ft_1_85.AC8** A song is played to its end with a wrong card on the way: the card is crossed out, the found line is played, the whole song sounds, the round is kept with its count and pays.
- **ft_1_85.AC9** Escape leaves at any moment, what was found is kept, and the place is as before.
- **ft_1_85.AC10** Who plays with the left hand and reads C3 to A3 gets every other song for it, on the bass staff an octave lower; nobody else is asked for it.
- **ft_1_85.AC11** The birdwatcher's song opens on the call of a bird tune the student can read, a beginner too, calls it once more as a word to find past the half, and ends on C.
- **ft_1_85.AC12** From the menu, by the room, the map and the birdwatcher's talk, the student gets to such a song; it is offered to everyone.
- **ft_1_85.AC13** Nearly every song comes back in its second half to how it began, notes and rhythm, and lands on its highest note, held or first in a bar; few have a line that stands still on three keys. But for the plainest rhythm no two lines running have the same one, and the student has at least as many notes to play as in the plainest song.
- **ft_1_85.AC14** In a song whose end is made up an empty sheet lies among the cards twice: once a written card fits, and in the last line none does; the student then writes any white keys up to the home note, and only that ends it, on a piano with fewer keys too. Neither of the first two songs is such a one.
