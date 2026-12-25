---
id: "ft_1_90"
title: "Round the game from the piano's keys"
scope: "The two lowest keys of the piano together put a note on a small staff over everything that can be pressed; playing the note chooses it, so the student goes round the room, the map, the scenes and the talks without touching the mouse, and reads a note at every step; in the end every action of the game"
effort: "done"
status: "built: the room, the map, the scenes, talks and every menu screen, with key lights and signs; practice, the trainers, lessons, quests, tugs, trades, the phrase book and backing tracks, which wait while the notes are up; the bubble, the settings bar, the bars of a section, the piece book and the circle of fifths; the piece maker, the teacher's and the admin's forms, and the answers of the piano's setup; more staves to choose on as the student reads more, and the teacher's switch per player. Names and titles are written with two notes a letter, playing on from a bar, the hours of a week. Left: the check on a real piano"
completeness: 100
depends_on: ["ft_0_06", "ft_0_13", "ft_Y_06", "ft_1_89"]
---
# ft_1_90: Round the game from the piano's keys

Index: [FEATURES.md](FEATURES.md). The laptop's keys: [ft_Y_13](ft_Y_13-menu-by-keyboard.md).

The student sits at the piano, and reaching for the mouse breaks the sitting. So every action of the game must in the end be possible from the piano's own keys. AX-0: a thing is chosen by reading its note, so going round the game is reading practice as well. The mouse, the glass and the laptop's keys work as before.

All numbers are `AX-3 provisional:` (`PIANO_NAV_RULES`, on Admin > System config, group Input; `on` 0 switches it all off).

## Rules

1. **The two lowest white keys together call the notes up:** pressed within 0.25 s of each other and let go, with no third key and after 0.7 s with no other one played. Everything that can be pressed then carries a tag, a small staff with one note. The lowest key alone, in a piece or under the hand of a child who tries the keys, is music; so are the two in a run. (`callKeys` 1 on System config: the lowest key alone calls.)
2. **A key is a mouse button.** Down points at its thing: the ring and the name show, as with the pointer on it (d286). Up presses it. A second key while the first is down takes it back, and nothing is pressed.
3. **While they are up, the lowest key goes back,** as Esc does; in the room, where there is nowhere to go back to, the notes go away and the sign shows a cross. The corner's Back carries no tag where the lowest key does the same.
4. **The highest key turns to the next notes** when there are more things than notes, round to the first again; its sign shows a dot for each page.
5. **The notes** are up to 8 white keys from middle C up, fewer on a short keyboard. The things a screen names first come on the first page, and on a page the notes go up as the things go right. A page of four things or fewer uses C, E, G and C, easier to tell apart. A tag that does not stand on its thing has a tail to it. The choices of a talk stand on lines: each has its tag right after its words, the first on middle C.
6. **Playing goes nowhere.** Three keys that stand on nothing within a second of one another, 60 s with no key, a press of the mouse or the glass, or one of the laptop's moving keys puts the notes away. For 0.25 s after the notes appear or change no key chooses.
7. **The notes stay up on the way:** a screen opened from the piano comes with its notes up. The room is the exception: coming home keeps them away, since that is where a student plays freely.
8. **Found by playing:** once somebody has played and paused for 2 s, a sign of the two calling keys shows for 4 s, and they are lit.
9. **Key lights:** while the notes are up, all the keys that do something light alike. They tell where to play and never which thing a key is; that is read. They show only where the device lights keys (ft_Y_06 rule 8), need no switch of the student's since they give no answer away (as rule 11 there), and lie over what the screen lights itself, which shows again after them. `lights` 0 switches them off.
10. **A young player** ([ft_1_61](ft_1_61-young-player.md)) sees the note as a bubble in its colour, with its letter, as their teacher set it.
11. **On a screen that plays** (practice, the trainers, the lessons, the quests) the same call works, and the play stops under the notes as it does when Kiur points at the door ([ft_1_15](ft_1_15-kiur-at-the-door.md)): the picture is dimmed, no key is judged and no wait counts. The two calling keys are held back from the judge until it is clear that they call or play (a lone one at most 0.25 s; two that are held longer than 1.5 s are a resting hand; `CallHold`), and a calling key the piece asks for is music at once. In a rhythm bar that runs every key is a tap, so nothing is called until it is over. The lowest key goes on with the play, a chosen thing is pressed and the play goes on (after a step of the tempo the notes come up again, for the next one), and a menu opened by it carries notes too. Wait mode goes on where it stood, Tempo mode from the start of the pass; a passage at first sight that had begun gives way to another one, uncounted, since it is no longer a first sight. The screen's own clock (`playNow`) stands still as long as the screen does, also under Kiur's door, so neither the change of a chord pair nor the time to a key counts it. The way out takes its note twice in a row, the first time only showing it, since that note may be the piece's own: its tag carries two dots, one of them full after the first. The sign of the lowest key is a play triangle where a play waits, a cross where the notes only go away. On practice the first page holds the way out, Listen, Start again and the tempo's steps; the bars in sight come after all the buttons, and the play starts from the bar whose note is played, as it does from one pressed twice (core_03 rule 8). There is no sign of the calling keys while somebody reads, and the notes never go away by themselves.
12. **Over a scene** a tug (also Kiur's in the room), a taught tune, a trade, a round and a pair of the phrase book are played, so rule 11 holds there: only the way out has a note, and the lowest key begins the same turn again. A line or a count that waits at their end goes on by any key of the piano, once it has stood 1.2 s and the keys were quiet for 0.5 s (`goOnByKey.ts`), so neither the last note of the play nor a child who plays on skips it. After a lost exchange that key starts a new one (ft_1_21.AC28); the way out is its note. The open phrase book is a screen to choose on: its tunes, its pairs and its page corners have notes, and the lowest key closes it. A band that waits for nobody (the band's evening, backing tracks, bars traded with a character) plays on under the notes, which only take the keys. The choice at a gate and the box of an ear session hear every key themselves, so the call is held back from them too; the choice comes with its notes up when a note led to it, and the lowest key puts it away. In the box the notes to train are ticked by their own keys, the other things have notes, Start and Steps first; Esc alone leaves it unchanged. The first page of the backing tracks holds four things only: the way out, play, slower and faster.
13. **Where it is still off** (`pianoFree()`): a script that runs by itself, and the summary of a trainer, which any key closes. No screen has code of its own for the notes: they read the buttons a `PixelScene` already has, and a screen that shows some alone (a talk, the phrase book) says which.
14. **The bubble, the settings bar and the piece book:** More on the strip opens the bubble, and its options, their choices and the groups of the settings bar carry notes as any menu does. A section is marked on the staff: Section leaves small tags where the bars' numbers would stand, in the order they are played; a held key tints the part it would make, the first and then the last bar are chosen, and the lowest key gives the marking up. In the piece book the first page of notes holds seven pieces and the turn to the next page; the other pieces, its ribbons and worksets follow, the small tools of the rows last. On the circle of fifths a played key chooses a key, so the notes are called there as on a screen that plays: for the scale, the chords, the other ring, and Close.
15. **Which piano:** the two end keys come from the keyboard being played (`pianoEnds` of the context): 36 and 96 on the EZ-220, those found in its setup on any other ([ft_1_89](ft_1_89-any-piano-setup.md)). With the ends unknown, or the piano heard by a microphone, it is off.
16. **The piece maker** writes with every key, so the notes are called there as on a screen that plays, and what was being written is kept first. A step up and its step down stand on one page of notes. An end on another page of the staff is reached by the page buttons, which have notes then. The first page holds the way out, Listen, Undo, how playing writes, More and Save; then come the bars of the page shown, on small tags where their numbers stand, and the time signature, which opens the panel of time, key and tempo. A bar chosen gives its notes and its free places, the right hand's tags in a row over the staves and the left hand's under them: a note opens its options, a free place is where writing goes on. A tie, a slur or a repeat that asks for its end, the new piece's card and the question of the time are answered by notes as well, and the lowest key gives them up as Esc does.
17. **Forms and lists** (`core/layout/navLines.ts`): on the teacher's and the admin's pages, in the settings book and in the lesson book the lines stand so close that a full tag would cover the next ones, so their tags are small and stand on the line, beside its words. On a form (two or more close rows of boxes) a row of several things has one tag: it is chosen first, then a thing on it while the other lines are dimmed, and it stays chosen for one step after another until the lowest key goes back to the lines. A step that can go no further has no tag, but its key stays its own and does nothing, so the key of "less" never becomes the key of "more". The notes go down the page there; what the toolbar holds (Save) is the last on the page. A screen with only a word or a number turned keeps its page of notes. A press by a note keeps the teacher's 30 minutes going as one of the mouse does. Passwords are typed on the laptop, since every key would sound the word out; their pages have notes for the way out and Enter only. In the week of a character a day's note opens its hours, eight a page and those from 8 to 15 first, each switched by its own note; the whole day comes last.
18. **The piano's setup** asks for keys, so no key chooses there but at the questions that ask for none (its lights, the sound, the click, what was found). Once the end keys are known those have their notes up without the call, on the piano being set up, and no light is sent, since how it is lit is not known yet. The lowest key goes one question back. Where the setup hears the keys itself (the lit key, the taps) the two end keys alone answer, with their signs shown: the lowest goes back, the highest, whose sign stands beside that answer, says that no light is seen, or skips the taps. Kiur's spotlight goes on by any key, as rule 12 has it for a line at its end.
19. **Harder reading as the student grows** (`core/navigation/navStaves.ts`): the notes stand on one of four staves of eight white keys: up from middle C; from the C below it up to middle C in the bass clef; up from the G above middle C; from the low F of the bass. A beginner has the first alone. Each other one joins once the student reads half of the notes it adds to the ones before it: 5 asks of late in the note trainer or in pieces, at most a fifth of them missed, the middle time to the key within 4 s. They take turns, from one call or screen to the next and from one page of notes to the next, so a thing is not learned as a key by heart but read each time; a tempo stepped again and again keeps its key. A staff without room beside the end keys of a short keyboard is left out. The teacher sets on the player's Learn help page, under Menus from the piano, whether the student chooses by the piano at all (off, the two lowest keys are music everywhere but in the piano's setup; so too while the players are chosen, until another one is) and the staves: Grows, or the first 1 to 4. The keys light all alike there too (rule 9): no thing is awaited, so no single key is ever lit after a wait, for a young player either.
20. **Writing** (`core/navigation/pianoLetters.ts`, `PianoWriting`): while a text field has the typing (a player's name, the title of a piece or a song, a word to the teacher's calendar), the notes are its letters, on a board at the foot of the screen, or at its head when the field is low. A letter is two notes: its group of eight, then the letter. One letter back, a space and done are one note each, and are on the first page with the groups; digits and marks are there where the text may have them. The lowest key goes from the letters to the groups, then out of the field as Esc does. In the piece maker the title has a note of its own, and Save asks for a missing one with the board up.
21. **The signs of the two end keys** stand in the bottom corners, and as little over them as leaves a small thing there (a list's pager) in sight. `AX-3 provisional:` a thing counts as hidden from a third of it.

## Ways weighed

| Way | Why not, or why |
|---|---|
| The lowest and the highest key as the left and the right mouse button | They say press, never what: a pointer must still be moved. The two are an arm's reach apart for a child. Kept from it: the two end keys are the only fixed keys, since beginners' music leaves them alone |
| Two keys step to the next and the last thing, a third presses | Works, but many presses for a thing far off, and nothing is read. The arrow keys do it already |
| Hold a low key and play a note name | Two hands or a long stretch, and letters in place of a staff |
| The lowest key alone calls the notes up | A piece may use it, and a child who tries the keys starts at the ends. Two neighbours down there together are in no beginner's piece |
| **A note on everything** (built) | One key for any thing, the same rule on every screen, and each choice reads a note |

## Slices

| Slice | What | Effort |
|---|---|---|
| 1 | The room, the map, the scenes, talks, menu screens (built) | large |
| 2 | Practice, the trainers, lessons and quests: the same call; the judge hears nothing and the song waits while they are up (built) | large |
| 3 | The same in tugs, trades and the phrase book, the band's evening, backing tracks and the choices that hear keys (built) | medium |
| 4 | The right-click bubble and the settings bar, the bars of a section; the pages of the piece book; the circle of fifths (built) | medium |
| 5 | The piece maker, the teacher's and the admin's forms and lists, the answers of the piano's setup (built) | large |
| 6 | Harder reading as the student grows: the bass staff, notes further out; the switch per player on the teacher's page (built) | medium |

## Acceptance criteria

- **ft_1_90.AC1** From the room the student goes by the door to the map, into a place, through a talk and back with the piano's keys alone.
- **ft_1_90.AC2** A held key shows its thing, and a second key takes it back with nothing pressed.
- **ft_1_90.AC3** The highest key turns to the notes of the other things, and every thing that can be pressed is on some page.
- **ft_1_90.AC4** The lowest key alone, a run up from it, chords and a tune go nowhere and press nothing.
- **ft_1_90.AC5** On a page the notes go up as the things go right.
- **ft_1_90.AC6** The tags cover neither each other nor the signs, on every size of screen.
- **ft_1_90.AC7** The mouse and the laptop's moving keys put the notes away and do what they did before.
- **ft_1_90.AC8** While the notes are up, the keys that do something are lit, and no others.
- **ft_1_90.AC10** On a screen that plays, neither the call nor a choice is judged, the play waits, and a lone low key is still heard.
- **ft_1_90.AC11** From practice and from a trainer the student switches a tool and leaves with the piano's keys alone.
- **ft_1_90.AC12** A tug stops under the notes and goes on with the same turn, a line at its end goes on by any key but not by one pressed at once, and the phrase book is opened, used and closed by the piano.
- **ft_1_90.AC13** The choice at a gate is made and put away by the piano, and the backing tracks' band plays on while things are chosen.
- **ft_1_90.AC14** In the piece book the pieces and the turn of the page have their notes first, and a piece is opened from any page by the piano.
- **ft_1_90.AC15** From the bubble a section is marked bar by bar, and the circle of fifths is opened, used and closed, by the piano.
- **ft_1_90.AC16** In the piece maker a tune is written, one of its notes is chosen by bar and note and made sharp, a repeat is given its end, and writing goes on at a chosen place, by the piano.
- **ft_1_90.AC17** On a form a line is chosen, then a thing on it again and again, and Save; the lines of a list have their notes down the page; a tag of its own on each line.
- **ft_1_90.AC18** The answers of the piano's setup that ask for no key stand on notes without the call, none of its lights is touched, and at the others the two end keys go back and skip.
- **ft_1_90.AC19** A beginner chooses on the notes up from middle C only; the bass and the notes further out join as the student reads them, and the staves take turns.
- **ft_1_90.AC20** The teacher switches the way round by the piano off for a player, or sets how many staves it stands on.
- **ft_1_90.AC21** A name and a title are written, mended and ended by the piano's keys alone.
- **ft_1_90.AC22** The play starts from a bar chosen by its note.
- **ft_1_90.AC23** An hour of a character's week is switched by its day's note and its own.
- **ft_1_90.AC24** The time under the notes is in no time a trainer measures, and a passage at first sight that ran does not count.
- **ft_1_90.AC25** The sign of an end key leaves a small thing in its corner in sight.
- **ft_1_90.AC9** On a real EZ-220 with a beginner: are the two lowest keys found and pressed together with no help, and do nine lights at once show well? Are the small tags of forms and of the piece maker read from the piano's bench? [human]

## TODO

- IDEA: a key that stands on nothing shows for a moment as a hollow note by the signs, so the right letter in the wrong octave is seen.
- IDEA: a quick tap only points and a second one presses, if children press wrong things often.
- NEEDS-HUMAN: AC9 on the real EZ-220.
