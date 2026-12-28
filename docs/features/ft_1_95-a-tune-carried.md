---
id: "ft_1_95"
title: "A tune carried to a friend: characters send each other their tunes by the student"
scope: "A character asks the student to take one of its tunes, which the student has made their own, to another character who has never heard it. The student goes there and plays it from the staff; heard with every note right, it is that one's too: it hums it, the first one knows, and the phrase book shows who has the tune"
effort: "done (preliminary)"
status: "built: all nine characters who teach a tune, from the asking to the humming, and the two who share a tune playing it together; a later character brings its own four lines; nobody has played it on the real keyboard, listened to the two or read the Estonian lines"
completeness: 100
depends_on: ["ft_1_22", "ft_1_25", "ft_1_82"]
---
# ft_1_95: A tune carried to a friend

Release R2. Index: [FEATURES.md](FEATURES.md). The characters know where another stands ([ft_1_22](ft_1_22-conversations-and-phrase-book.md) AC15) and notice each other ([ft_1_24](ft_1_24-scene-runtime-and-map-walkers.md) AC12); here something passes between them, and only the student can bring it. AX-0: a tune learned once is read and played again, whole and for somebody, just when it begins to be forgotten. AX-1: only a play with every note right first try brings it. AX-2: what comes of it is heard and seen on the island, no points and no prize.

Why this and not talk between characters: students work harder for a character than for themselves, and most of all those who find it hard (research library, "Characters that seem alive"), and belief in characters hangs on their knowing of each other.

## Rules

`AX-3 provisional:` all of it; the numbers are `CARRY_RULES` (`src/core/island/carriedTunes.ts`), on the System config page.

1. **Who asks for what:** a character asks with a tune it taught that is the student's own (*mine* in the phrase book), the one longest not played whole. It goes to somebody who stands on the island at that moment, whom the student knows by name, who neither teaches the tune nor has it; the one with the fewest tunes first, else by the day's draw.
2. **One at a time:** one tune is on its way, whoever sent it; one is asked for a day, and after one was heard two days go by. A no costs nothing. The asking comes after being unwell and after the character's own tune missed (ft_1_22.AC17), and before the band.
3. **It says where the friend stands** once the student agrees, and whenever they meet while the tune is on its way. Nothing hurries: the friend waits as many days as it takes. A tune whose friend the teacher switches off, or whose piece is turned off, is on its way to nobody, and another may be asked for.
4. **The one who waits shows it:** a note in a thought over its head, in its place and from afar. Pressed, it asks for the tune, as long as the note is there; what else it has to ask takes turns with it (ft_1_22.AC21).
5. **Played from the staff,** once through in wait mode, as a tune asked for again. With a wrong key it says how many notes were right and offers to hear it again at once.
6. **Heard whole, it has the tune:** it says so, hums it from then on beside its own as it does the student's ([ft_1_82](ft_1_82-characters-hum.md) rule 13, the same share for all of them), and says whose it is when pressed. The one who sent it speaks of it first at the next meeting.
7. **The phrase book** shows small faces beside a taught tune: who has it, and pale who waits for it.
8. **Where the two meet, they play it together** (both of the level to stand in one place, ft_1_25.AC13), at the quiet times when the music asks for a tune of several ([ft_1_82](ft_1_82-characters-hum.md) rule 17): the sender has it alone first, then the friend takes it over with the sender under it, then the other way round, so the student hears the tune they carried three times on two instruments: plain at first, as they brought it, then with each player's habits (ft_1_82 rule 20). A tune written for two hands gives each a hand, as written, from the start. One written for one hand gets a second voice of its written chords: a note held to each chord, in thirds and sixths under the tune, moving little (what a habit adds may go over the tune); the note under the home note rises home; it ends with the tune. The two need not be of the student's band; where the band is there too they take turns, the two first, and a jolly evening, a storm and the fair go first. Pressed, the friend says whose tune it is, the sender that it is in the book. `SHARED_RULES` in `src/core/band/sharedTune.ts`.

Kept in the world: `carried`, who sent which tune to whom, when asked and when heard. `tunesKnownTo` reads from it what a character has from the student.

## Left

| Slice | What | Effort |
|---|---|---|
| 1 | (built) The asking, the playing, the sign, the humming, the phrase book, in nine talks | medium |
| 2 | (built) Two who share a carried tune strike it up together in a scene | medium |

A later character brings its own four lines with it.

- IDEA: a tune that has reached everybody is the island's own, and is played at the plaza's fair.
- IDEA: one who has heard a tune asks for it slower, softer or in its own mood, so the second play is another task than the first.
- NEEDS-HUMAN: read the Estonian lines (`talk.*.carry.*`, `talk.*.recall.carried`).

## Acceptance criteria

- **ft_1_95.AC1** A character asks only with a tune that is the student's own, to one they know by name who is on the island and has not got it: the longest unplayed first, to the friend with the fewest; some days after the last, and never when a grown-up turned it off.
- **ft_1_95.AC2** From the menu the student is asked, told where the friend stands (the yes counts once the character answers it), sees who waits, and plays the tune there from the staff. Every character that teaches has its lines, with the names in both languages, each on two pages at most.
- **ft_1_95.AC3** Every note right first try brings the tune; with a wrong key the friend says how many were right and hears it again at once, or another day. One tune is on its way at a time.
- **ft_1_95.AC4** The one who sent it speaks of it first at the next meeting, once.
- **ft_1_95.AC5** The friend hums the tune from then on as its sender's and says so when pressed; no other character hums it so, though all pick up the student's newest tunes (ft_1_82 rule 13).
- **ft_1_95.AC6** The phrase book shows who has each taught tune, and who still waits for it.
- **ft_1_95.AC7** Where a tune's sender and the friend who has it stand in one place they play it together: the sender alone, then each with the tune over the other, or each a hand of a tune for two. Every tune a character sends, by any two of the characters on their own instruments, stays in their reach with the written second under the tune and no rub on a long note; two friends with the same tune play it turn about; one a grown-up turned off is not played; pressed, each says what it was.
