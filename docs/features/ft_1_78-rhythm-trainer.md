---
id: "ft_1_78"
title: "The rhythm trainer: a bar heard, read, tapped, then played"
scope: "A five-minute trainer of rhythm on its own: a short made bar is heard and tapped back on any key, the next bar is read and tapped with nothing heard first, and a last one is played with its notes on the staff; the click keeps going, each press is drawn where it came and as long as it was held, and the note values grow along the values ladder (core_22)"
effort: "large"
status: "design: the rules and the screen's picture; nothing built"
completeness: 5
depends_on: ["core_01", "core_21", "core_22", "ft_1_49"]
---
# ft_1_78: The rhythm trainer

Release R2. Index: [FEATURES.md](FEATURES.md). The clock and its windows: [core_01](core_01-tempo-mode.md). The studies and what exam boards ask: [beginner-course-order.md](../knowledge/beginner-course-order.md) sections 1 and 3.

No screen asks for a rhythm without its keys, so a student who stops at a bar cannot tell whether the keys or the lengths stopped them. Training rhythm apart is the best supported help to reading there is. AX-0: the student comes to know a rhythm at sight as one shape, and every round ends in playing. AX-1: a missed bar comes back. AX-2.1: the student sees where each press came and how long it lasted.

## Rules

1. **Three steps, one round.** A round is six bars, two of each step, in this order (the pictures at the top show which):
   - **hear** (an ear): the bar stands written while the game plays it once on one key; in the next bar the student taps it back;
   - **read** (an eye): a new bar stands written, a bar of clicks goes by, and the student taps it; nothing is heard first;
   - **play** (a note on a staff): a new bar on the full staff, in the student's own five-finger place, played with its notes after a bar of clicks.
   A new rhythm is seen while it is heard, since pupils kept rhythms better that way (Shehan 1987).
2. **The bars** are made: the rhythms the old books use (core_21's cells), with the note values up to the student's level on the values ladder (core_22) and the level's own value in every bar. The step `play` keeps to steps and repeated notes, so its rhythm is what is hard. No bar comes twice in a round but a missed one.
3. **The click never stops** within a bar: Tempo mode on the strict clock (core_01 rules 3 and 9). Between bars the student may wait: any key starts the next one.
4. **Any key is a tap** in `hear` and `read`; the key sounds as itself, and two keys at once are one tap. Which hand is asked follows the hand button: right, left, or by turns. The hand is shown, never judged: the keyboard cannot tell it. In `play` the keys count as everywhere.
5. **What is judged:** when each tap comes and how long it is held, by core_01's windows. A half note let go after a beat is short. A tap where nothing stands is one too many. Pitch in `play` is judged as in Tempo mode.
6. **What is seen** (d312: symbols and numbers only). The rhythm stands on one line, the notes of `play` on the staff. Under it runs the student's own lane: an empty dashed box where each note should sound, a filled one from the press to the release. Green is in time, amber early or late with an arrow, red missed or one too many; the written note takes the same colour. In `hear` the lane above it shows what the game played.
7. **Counting.** The numbers of the beats stand under the notes, `1 2 + 3 4`, for the student to say aloud: on by themselves while the level's value is new, and off once two rounds were right without a miss; a button shows or hides them. Counting aloud helps the less experienced most (Salzberg and Wang 1989).
8. **A bar counts** when every note was tapped in its window and held, and nothing was tapped where nothing stands. A bar that does not count comes back once at the round's end, in its own step. A box at the top holds each bar: green at the first try, amber on its return.
9. **Growing.** The level on the values ladder rises as for the ladder's other questions (core_22: enough answers of its own, nine in ten right); only `read` and `play` count for it, since `hear` can be done by ear alone. The tempo is the student's, 60 to start with.
10. **XP and what is kept:** a round pays once, by its bars' difficulty and the share counted at the first try, at least 1, and nothing is taken away. Each round leaves its record in the round log (core_24 rule 6), a bar's lengths and each press's time and hold in it.
11. **Where it is met:** a boxed trainer on the stand with a technical symbol, no character or story; a teacher can switch it off per player on the Learn help page. It is a game of its own and never a warm-up put before each bar of a piece: tapping a bar just before playing it made its rhythm worse (Russell 2019).

Beside its neighbours: a trainer of the steady beat keeps an even pace over known tunes; First sight (ft_1_49) reads new music with everything in it. Here the rhythm is new and alone.

`AX-3 provisional:` six bars a round and two of each step, the start at 60, when the numbers go away, rule 9's use of the two steps.

**It was wrong if**, after a month, the first Pulse runs of new pieces have as many uneven gaps as before.

## Slices

| Slice | What | Effort |
|---|---|---|
| 1 | The core, test first: a round's bars by level, any key as a tap, the count, the level's rise, the record | medium |
| 2 | The screen from the stand: the one-line staff, the lanes, the numbers, the teacher's switch, Estonian; an ergonomics review | medium |
| 3 | The auto-player and the simulated learners play it | small |
| 4 | Two and four bars; 3/4, 2/4 and 6/8 | small |
| 5 | Both hands: a line for each, the keyboard split by a list of key zones (`[{ to: 59, voice: "LH" }, { from: 60, voice: "RH" }]`, so a drum pad's map fits later) | medium |
| 6 | The rhythm of the piece in hand as rounds of its own | small |

- TODO(R2): a bar heard and tapped back, read and tapped, and played: slices 1 and 2, then the rest in order.
- NEEDS-HUMAN: the maintainer has seen the picture of the screen and says what to change; slice 2 waits for it.

## Acceptance criteria

- **ft_1_78.AC1** The same seed and level give the same round: two bars of each step, only values up to the level, the level's own value in every bar, no bar twice (slice 1).
- **ft_1_78.AC2** Any key is a tap, two at once are one; a tap out of its window, one let go too soon and one where nothing stands each keep the bar from counting (slice 1).
- **ft_1_78.AC3** A bar that does not count comes back once at the end of the round, and the round then ends (slice 1).
- **ft_1_78.AC4** The level rises on the answers of `read` and `play` alone (slice 1).
- **ft_1_78.AC5** A round pays once, at least 1 XP, and leaves one record in the round log (slice 1).
- **ft_1_78.AC6** From the menu a student opens the trainer on the stand, hears a bar and taps it back, reads and taps one, plays one with its notes, and sees each press on the lane and the round's count (slice 2).
- **ft_1_78.AC7** The teacher switches the trainer off for a player, and it is gone from the stand (slice 2).
- **ft_1_78.AC8** The auto-player plays every level's rounds to their end with no finding (slice 3).
- **ft_1_78.AC9** [human] The student plays a few rounds on the real keyboard, and the lanes agree with what the maintainer hears.
