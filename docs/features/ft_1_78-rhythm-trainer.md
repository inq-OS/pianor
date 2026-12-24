---
id: "ft_1_78"
title: "The rhythm trainer: a bar heard, read, tapped, then played"
scope: "A five-minute trainer of rhythm on its own: a short made bar is heard and tapped back on any key, the next bar is read and tapped with nothing heard first, and a last one is played with its notes on the staff; the click keeps going, each press is drawn where it came and as long as it was held, and the note values grow along the values ladder (core_22)"
effort: "large"
status: "slices 1 to 5 of 6 built: the rules (src/core/rhythm), the screen from the stand (src/game/RhythmScene.ts) with the teacher's switches, the simulated players that go through every bar and level, rhythms of two and four bars in 4/4, 3/4, 2/4 and 6/8, and both hands at once; not yet played on the real keyboard"
completeness: 82
depends_on: ["core_01", "core_21", "core_22", "ft_0_10", "ft_1_49"]
---
# ft_1_78: The rhythm trainer

Release R2. Index: [FEATURES.md](FEATURES.md). The clock and its windows: [core_01](core_01-tempo-mode.md). The studies and what exam boards ask: [beginner-course-order.md](../knowledge/beginner-course-order.md) sections 1 and 3.

No screen asks for a rhythm without its keys, so a student who stops at a bar cannot tell whether the keys or the lengths stopped them. Training rhythm apart is the best supported help to reading there is. AX-0: the student comes to know a rhythm at sight as one shape, and every round ends in playing. AX-1: a missed bar comes back. AX-2.1: the student sees where each press came and how long it lasted.

## Rules

1. **Three steps, one round.** A round is six rhythms of a bar or more (rule 12; "bar" below is the whole rhythm asked), two of each step, in this order (the pictures at the top show which):
   - **hear** (an ear): the bar stands written while the game plays it once on one key; in the next bar the student taps it back;
   - **read** (an eye): a new bar stands written, a bar of clicks goes by, and the student taps it; nothing is heard first;
   - **play** (a note on a staff): a new bar on the full staff, in the student's own five-finger place, played with its notes after a bar of clicks.
   A new rhythm is seen while it is heard, since pupils kept rhythms better that way (Shehan 1987).
2. **The bars** are made: the rhythms the old books use (core_21's cells), with the note values up to the student's level on the values ladder (core_22) and the level's own value in every bar. The books' bars are few, so parts of them are put together anew too, the middle tied or not, and drawn less often. A level with fewer than three bars of its own is not asked alone (a whole note fills just one bar): its bars come along in the next. Where a level is short of bars, `read` gets its own first and bars of the levels below fill in. The step `play` keeps to steps and repeated notes, so its rhythm is what is hard. No bar is tapped twice in a round but a missed one; a played bar may take the rhythm of a tapped one, its notes new.
3. **The click never stops** within a bar: Tempo mode on the strict clock (core_01 rules 3 and 9). A bar of clicks comes first, two in a meter of two beats. Between bars the student may wait: any key starts the next one, and that key is no tap; taps along with the count are free.
4. **Any key is a tap** in `hear` and `read`; the key sounds as itself, and two keys at once are one tap (closer than a third of the bar's shortest gap, so quick notes tapped unevenly stay two). Which hand is asked follows the hand button: right, left, by turns, or both at once (rule 13). One hand alone is shown, never judged: the keyboard cannot tell it. In `play` the keys count as everywhere.
5. **What is judged:** when each tap comes and how long it is held, by core_01's windows; only one on time counts. A note longer than a beat is short when let go more than half a beat too soon, so a half note let go after a beat is short; a shorter one may be let go at will. A key held on over a rest left the rest out: no more than half the rest, and never more than half a beat, counted from when the note was struck, as is a note let go too soon. A beat is the meter's, a dotted quarter in 6/8. A tap where nothing stands is one too many. Pitch in `play` is judged as in Tempo mode.
6. **What is seen** (d312: symbols and numbers only). The rhythm stands on one line, the notes of `play` on the staff. Under it runs the student's own lane: an empty dashed box where each note should sound, a filled one from the press to the release. Green is in time, amber early or late with an arrow, red missed or one too many; the written note takes the same colour. In `hear` the lane above it shows what the game played. Nothing hangs on colour alone: a cross stands in a box missed and on a press too many. A ring around the keys' sign asks for a key, before a bar and after a round. How a bar went stands a moment, longer after a miss and after more bars, and a key pressed late does not wipe it.
7. **Counting.** The numbers of the beats stand under the notes, `1 2 + 3 4`, for the student to say aloud: on by themselves while the level's value is new, and off once two rounds were right without a miss; a button shows or hides them, until another level is asked. Each bar begins at 1 again; 6/8 counts its two beats, `1 · · 2 · ·`, a dot for each eighth between, as its lesson does. While they stand by themselves the strip also holds the level's lesson (ft_1_39), and leaving the lesson leads back; not out of a round begun, which a stray press would lose. Counting aloud helps the less experienced most (Salzberg and Wang 1989).
8. **A bar counts** when every note was tapped in its window and held, and nothing was tapped where nothing stands. A bar that does not count comes back once at the round's end, in its own step. A box at the top holds each bar: green at the first try, amber on its return; one missed again stays marked.
9. **Growing.** The level on the values ladder rises as for the ladder's other questions (core_22: enough answers of its own, nine in ten right); only `read` and `play` count for it, since `hear` can be done by ear alone. Misses on an old value take it one level back at a time. The tempo is the student's, in beats of the meter, 60 to start with.
10. **XP and what is kept:** a round pays once, as an answer to its level, whose XP levels off like every exercise's (ft_0_10): it is right when every bar counted in the end and at most one had to come back, a bar that counted at the first try is worth a whole bar, one on its return a half, a round with none still half a bar, and nothing is taken away. Each round leaves its record in the round log (core_24 rule 6), a bar's lengths and each press's time and hold in it.
11. **Where it is met:** a boxed trainer on the stand with a technical symbol, no character or story; a teacher can switch it off per player on the Learn help page, or only the beats' numbers. The strip holds the level, the tempo, how many bars and which meter, this bar again (while nothing of it was tapped) and a new round; the settings bar the hand, the numbers and the click. It is a game of its own and never a warm-up put before each bar of a piece: tapping a bar just before playing it made its rhythm worse (Russell 2019).
12. **Longer rhythms and other meters.** A round is in one meter: half of them in 4/4, the others in 3/4, 2/4 or 6/8 where the level's own value stands in enough of that meter's bars, 6/8 only from the dotted quarter on. The first rhythm of a step is one bar, so what is new comes alone (two in 2/4 and 6/8); the second is two bars from the quarter rest on and four from the eighth on. A bar with what is new stands beside an easier one of its meter, or in four bars twice (new, easy, new, easy), and the end is a sound of a beat or longer; only in 6/8, whose dotted quarter is itself new at first, may two bars hold it. Once ties are known a sound may be tied over the bar line. Values shorter than an eighth keep to two bars, so the notes stay big on the one line. The student may ask for one, two or four bars, or for a meter, on the strip, where the choice stands lit; the stairs give it back to the level.
13. **Both hands at once.** Each hand has a line of its own, the right one above, and a lane of its own, judged as one hand is; the rhythm counts when both are right. The keyboard is split by a list of key zones (`TAP_ZONES`: up to B3 the left hand, from middle C the right; a drum pad's map fits the same list), so any key on a side is that hand's tap, and the sign before each lane has that half of the keys gold; in `play` the split lies half way between the two hands' notes, which stand on the same letters. In `hear` the game plays on the same two lanes, one key for each hand, before the student does. How the hands go together grows, two counted rounds for each way: both the same rhythm; one keeps the beat beside the other's rhythm; each a rhythm of its own. The first rhythm of a step keeps the way before, and the hand that leads changes from one to the next. Boards ask a rhythm of two hands a grade or two after one hand's, so the level is the one below the student's: its values are known and only the hands are new. A miss does not tell which of the two was hard, so nothing is told to the values ladder; the round pays as an exercise of its own.

Beside its neighbours: a trainer of the steady beat keeps an even pace over known tunes; First sight (ft_1_49) reads new music with everything in it. Here the rhythm is new and alone.

`AX-3 provisional:` how long a result stands (`RhythmScene.ts`), six bars a round and two of each step, rule 9's use of the two steps, how the bars are drawn (`src/core/rhythm/bars.ts`), how they are joined and from which level each meter comes (`phrase.ts`, `bars.ts`), and the numbers of `RHYTHM_TRAINER` on the System config page: the start at 60, when the beats' numbers go away, what two keys at once are, how long a note must be held, from which levels rhythms grow longer, how often another meter comes, how many counted rounds bring the hands' next way; and that both hands stay one level below (`src/core/rhythm/hands.ts`).

**Simulated players** (`npx tsx tools/analysis/rhythm-trial-cli.ts`): every bar is tapped in the likely ways of doing it right (all early or late, uneven, on one key, two keys at once, keys sent twice, legato, along with the count) and wrong (a sound left out, rests tapped, long notes cut or struck again, a rush); each right way counts and no mistake does. Learners who learn and forget (ft_1_71) are asked, after 40 days, one to two levels below the first value they do not know, seldom above, and meet nine sounds in ten right all along. With one-bar rhythms alone they were asked about the same level but knew less: the longer rhythms teach faster than the ladder's nine in ten lets them rise.

**It was wrong if**, after a month, the first Pulse runs of new pieces have as many uneven gaps as before.

## Slices

| Slice | What | Effort |
|---|---|---|
| 1 | The core, test first: a round's bars by level, any key as a tap, the count, the level's rise, the record | medium |
| 2 | The screen from the stand: the one-line staff, the lanes, the numbers, the teacher's switch, Estonian; an ergonomics review | medium |
| 3 | The auto-player and the simulated learners play it | small |
| 4 | Two and four bars; 3/4, 2/4 and 6/8 | small |
| 5 | Both hands: a line and a lane for each, the keyboard split by a list of key zones | medium |
| 6 | The rhythm of the piece in hand as rounds of its own | small |

- TODO(R2): slice 6.
- IDEA: a whole bar of rest inside a rhythm of four bars: the whole rest is the one value below the eighth no round asks.
- TODO(R2): the notes read in `play` are not kept as answers of the note ladders; keep them if they prove worth it.
- TODO(painter, R2): the picture on the stand (`heldTaps`), the row of the three steps and the lanes' signs are plain shapes of ours.
- NEEDS-HUMAN: the maintainer looks at the screen, built plainly after its pictures, and says what to change.

## Acceptance criteria

- **ft_1_78.AC1** The same seed and level give the same round: two bars of each step, only values up to the level, the level's own value in every bar where it has bars enough, no bar tapped twice (slice 1).
- **ft_1_78.AC2** Any key is a tap, two at once are one; a tap out of its window, one let go too soon, one held over a rest and one where nothing stands each keep the bar from counting (slice 1).
- **ft_1_78.AC3** A bar that does not count comes back once at the end of the round, and the round then ends (slice 1).
- **ft_1_78.AC4** The level rises on the answers of `read` and `play` alone (slice 1).
- **ft_1_78.AC5** A round pays once, by its level and the bars that counted, one with none too, and leaves one record in the round log (slices 1 and 2).
- **ft_1_78.AC6** From the menu a student opens the trainer on the stand, hears a bar and taps it back, reads and taps one, plays one with its notes, and sees each press on the lane and the round's count (slice 2).
- **ft_1_78.AC7** The teacher switches the trainer off for a player, and it is gone from the stand (slice 2).
- **ft_1_78.AC8** The auto-player plays every level's rounds to their end with no finding (slice 3).
- **ft_1_78.AC9** [human] The student plays a few rounds on the real keyboard, and the lanes agree with what the maintainer hears.
- **ft_1_78.AC10** A round is in 4/4, 3/4, 2/4 or 6/8 and its rhythms are one, two or four bars long, by the level or as the student chose on the strip; clicks, numbers, holds and tempo follow the meter's beat, and every such rhythm is tapped to its end (slice 4).
- **ft_1_78.AC11** While a level's value is new its lesson is one press away on the strip, and leaving it leads back to the trainer (slice 4).
- **ft_1_78.AC12** With both hands each has a line and a lane; a key on a side of the keyboard is that hand's; one hand alone never counts; the ways the hands go together grow with the rounds that counted, one level below the student's own, and the values ladder is told nothing (slice 5).
