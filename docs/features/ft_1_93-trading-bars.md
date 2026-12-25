---
id: "ft_1_93"
title: "Trading bars with a character: four of theirs, four of yours"
scope: "A character (the Tartu student, the accordionist, the fisherman) plays four bars of a tune over piano and bass, and the student answers with four bars of their own, by turns, four answers in all. The notes of the chords stand on the student's empty bars to be read and played with, what the student plays is written there as they play it, and the character's next phrase takes up its rhythm. Nothing is judged"
effort: "medium"
status: "built: the Tartu student, the accordionist and the fisherman, from the talk to the last chord; left: the later characters, the numbers on System config; nobody has played it on the real keyboard"
completeness: 65
depends_on: ["ft_1_22", "ft_1_81", "ft_1_82", "ft_1_83"]
---
# ft_1_93: Trading bars with a character

Release R2. Index: [FEATURES.md](FEATURES.md). Musicians who meet trade fours: one plays four bars, the other answers. The backing tracks have this already, with the computer as the partner ([ft_1_81](ft_1_81-backing-tracks.md) rule 10); here the partner is somebody of the island, plays its own instrument by its own nature ([ft_1_82](ft_1_82-characters-hum.md)), and begins with its own tune from the student's band ([ft_1_83](ft_1_83-students-band.md)). AX-0: the student makes up music from notes they read, and reads what they made.

## Rules

`AX-3 provisional:` all numbers (`TRADING` in `src/core/trading`).

1. **Asked in the talk.** The Tartu student's and the accordionist's "Let's play something!" leads to the games there are: taking turns, trading bars and the boat round (ft_1_86). The fisherman has many games in that list already, so he offers it as a musician of the student's band, once his evening has been played ([ft_1_83](ft_1_83-students-band.md); with learning switched off there is no band, so no trade with him either).
2. **The page first, with no hurry:** the character's opening on the upper line, the chords' names over both lines, the notes of the first four chords on the student's. Any key, or a press, begins; one bar is counted in.
3. **Four bars each, four times,** over piano and bass that go on without a gap, at four fifths of the tune's tempo. The character plays the tune's opening, then a phrase that takes up the rhythm the student has just played, then the tune again, then a phrase once more. After an answer that was silence it makes a phrase of its own.
4. **The chords' notes stand pale on the student's bars** until they play: root, third and fifth from middle C up, where the right hand lies. They come two bars before the turn, so there is time to read them. A bar begun by the student shows only what is played, and the pale notes go on from the next beat. A light line shows where they are in their bars, and so which chord sounds.
5. **What the student plays is written as it is played,** and stays for two bars while the character takes it up.
6. **Nothing is judged and nothing is paid,** but for the border guard, who asks for the form (slice 4). Every key is an answer, so is silence, and playing wildly is never taken for bashing. A ring for each answer fills once something was played in it. No sentence is shown (d312): the turn is seen by who plays, the count is a number over the student's line.
7. **It ends at home:** the chord the tune begins on, its home also in an old mode (the fisherman's), held by all, then the page lies there with the last answer to be read; once the chord is over a sign shows that a press goes on, as does a key after a second without playing, or the page goes by itself after 12 s; who plays on keeps it. Esc and the door leave at any moment.

## Left

| Slice | What | Effort |
|---|---|---|
| 1 | (built) The Tartu student, the screen, the way in | medium |
| 2 | (built) The accordionist, in three beats; the fisherman, in an old mode | simple |
| 3 | The birdwatcher, the fiddler and the lamp technician, whose tunes can be traded over already: their words and the way in | simple |
| 4 | (built) The border guard's saxophone with its riffs (`riffTrade.ts`), over a tune in swing; with him the student is asked to keep the form, which wins him for the band ([ft_1_83](ft_1_83-students-band.md), "The ninth musician, as built") | medium |
| 5 | The numbers on System config; turns of two bars for a beginner and of eight later | simple |

- IDEA: the student begins, and the character answers.
- IDEA: an answer the student likes is kept in the phrase book.
- NEEDS-HUMAN: trade once on the EZ-220 and say whether four bars are long enough to find an answer in, and whether the pale notes help.

## Acceptance criteria

- **ft_1_93.AC1** The character plays the tune's opening and a phrase of its own by turns, on notes its instrument has; the music ends with the last bar.
- **ft_1_93.AC2** The chords' notes stand on the student's bars two bars ahead at least, give way to what is played, and an answer stays while it is taken up.
- **ft_1_93.AC3** Every musician's tune has written chords to trade over, slower than it is played, and the trade comes out even with it.
- **ft_1_93.AC4** From the menu, by the talk, the student gets to the trade and through it to the last chord; what they play is written, and no XP changes.
- **ft_1_93.AC5** The character is seen above the sheet, both lines are as tall, and the rings stand clear of them.
- **ft_1_93.AC6** Escape leaves at any moment, and wild playing stops nothing.
