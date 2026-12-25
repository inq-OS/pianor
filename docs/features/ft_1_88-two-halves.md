---
id: "ft_1_88"
title: "A tune in two halves: every other note from one character, the rest from another"
scope: "Two characters each remember only half of one tune, note by note. The student learns the first one's half from the staff with its rests, carries it over the island to the other, and the two parts make the tune whole; then they change parts, and at last the student plays all of it. First the parts change at half bars, then at every beat, then the student sees only their own part; who plays in both hands gets a half for each, and at last plays both alone"
effort: "medium"
status: "built: from the talks of the oak spirit, the fisherman, the fiddler and the traveler to the tune made whole, four steps, the last with a half for each hand, the half carried a torn page in the backpack; left: later characters who know halves; nobody has played it on the real keyboard"
completeness: 95
depends_on: ["ft_1_22", "core_01", "core_22", "core_24", "ft_1_87"]
---
# ft_1_88: A tune in two halves

Release R2. Index: [FEATURES.md](FEATURES.md). One of the games that music traditions play ([program-concepts.md](../architect/program-concepts.md) section 9): two Andean players share one panpipe scale and one tune, each with every other note; the interlocking parts of Bali do the same.

AX-0: no other game asks for rests. A part with holes in it must be counted, and is only a tune when both come in on time; the student reads every note from the staff, first each half and then the whole. AX-1: the student plays both halves and the whole, not only a share. AX-2: the half carried is a reason to go and find somebody.

## Rules

1. **The tune** is one of the ember's ([ft_1_87](ft_1_87-pass-the-ember.md) rule 1), eight bars made for the student, whose notes two players can share fairly in every step. The round log keeps the tune itself, so the other character goes on with the same one, whatever the student has learned meanwhile.
2. **The halves:** every note belongs to one of them, eighths on one beat together; neither has less than a third of the notes.
3. **The first half** is learned with the character asked first, from a page of its own with its rests written: once with the character an octave lower, once alone with the click. Five coins of eight hold it; a half not held is there once more after the end, as in the boat round (ft_1_86 rule 7). Once it is held, the character says who has the other.
4. **The other character** then puts its half to it on the whole page: the student plays the half they carry, then the other one, then the whole tune with the character an octave lower (alone, where each hand has a half: rule 5). The half is carried until the tune was made whole with enough coins, past a game lost or left; the character who gave it plays it once more on asking.
5. **Four steps,** kept as rounds in the log (core_24), never a level that locks: the parts change **at half bars**; **at every beat** a note begins on; the same, but where the halves meet **only the student's own part** is written, with its rests; **a half for each hand**, once the student reads both staves and plays by turns in both: at half bars again, the first half the right hand's, the other the left's, an octave lower on the bass staff, each staff with all its rests, and the whole at the end is the student's alone. On to the next with eight coins of twelve.
6. **Time, pace, screen and pay** are the ember's ([ft_1_87](ft_1_87-pass-the-ember.md) rules 3, 4, 8 and 10) without the ember; a character who is a musician plays their own instrument as there (rule 2), where it lies, in place of the octave lower on the piano; their face stands at the start of the page, after the clef, in the rounds they play in, over no bar, for none is theirs alone: one machine plays both (`src/core/turns`, `turnsView.ts`). A coin is two bars with nothing amiss; the coins of a round stand together. The note looked for is lit one beat ahead only, so the rests before it are counted, not waited through.
7. **Where:** "Let's play something!" with the oak spirit or the fisherman, in either order; each says who has the other half. The fiddler and the traveler share tunes of their own: they walked together once, each with every other note, until their roads parted. A half goes only to the one it was shared with (`OTHER_HALF`), so the student may carry two halves at once, one from each two.
8. **In the backpack** (the room, the map and the scenes) a half carried lies as a page torn down its middle, and its tooltip says who knows the rest; the tunes made whole are one page with how many. Nothing more is kept for it: both are read from the round log (`backpack.ts`, `tunePageArt.ts`).

`AX-3 provisional:` the numbers in `HALVES_RULES`; the picture of the page; only these four characters know halves. The first two's list of games holds three, as a list of lines may, so leaving is in the list before it, or Esc.

## Slices

| Slice | What | Effort |
|---|---|---|
| 1 | (built) The halves, both talks, three steps on the ember's screen | medium |
| 2 | (built) The half carried shows in the backpack as half a page, and as a whole page after the second half | medium |
| 3 | (the fiddler and the traveler built) Later characters know halves too, and the character asked says where the other one stands now | medium |
| 4 | (built) The left hand has the other half: the student alone plays both parts | medium |
| 5 | (built) The numbers on System config | simple |

- NEEDS-HUMAN: play both halves on the EZ-220 and say whether it feels like one tune shared, and whether 60 beats a minute is slow enough for the rests.

## Acceptance criteria

- **ft_1_88.AC1** Each note is one half's, neither half has less than a third, and a half's page fills every bar with rests the staff can draw.
- **ft_1_88.AC2** The first half is played with the character and alone; then the student has the first half, the other one and the whole, the character always the rest or the octave under (a musician where their instrument lies).
- **ft_1_88.AC3** The half is met again with the other character as the same tune, until it was made whole; eight coins of twelve move on one step, never back.
- **ft_1_88.AC4** The oak spirit and the fisherman offer it to everyone, and say what fits: learn mine, mine is carried already, or here is the other one.
- **ft_1_88.AC5** From the menu, by the room, the map and the knoll, the student learns the oak spirit's half and finds it again with the fisherman, plays the tune whole, and both are kept and pay.
- **ft_1_88.AC6** Escape leaves at any moment, what was played is paid, and a half carried is still carried.
- **ft_1_88.AC7** Who reads both staves and plays by turns in both hands gets a fourth step: the first half for the right hand, the other for the left on the bass staff, and at last both alone; nobody else is asked for it.
- **ft_1_88.AC8** The fiddler and the traveler offer it to everyone, give a half and say who has the other; each has the other half to the other's and to nobody else's, and a half of theirs is carried beside one of the oak spirit's or the fisherman's.
- **ft_1_88.AC9** A half carried lies in the backpack until its tune is made whole and says who knows the rest; the tunes made whole lie there as one page with how many.
