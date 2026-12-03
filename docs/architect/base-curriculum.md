# The base curriculum: a three-year beginner course

The first shipped plan of [core_16](../features/core_16-curriculum-plans.md) ([d330](../decisions/game.md#d330)), the MVP goal of the curriculum programme ([program-curriculum.md](program-curriculum.md)). The order and kinds of skill follow a public music-school piano curriculum; the words, the pieces and the tests are ours. A syllabus is a list of topics and their order; we copy no text, no chart and no repertoire list. Pieces in every node are our own or public domain and pass `piece:lint`; only the maintainer approves one.

AX-0: each year ends in playing and reading more. AX-1: a year's test asks for more correct repetitions, never punishes. Nothing is locked ([d305](../decisions/game.md#d305)).

## 1. Source

- A published piano curriculum of a public Estonian arts school: two stages (younger, middle), an individual lesson one to four times a week, 35 weeks a year, ongoing spoken feedback, and one concert appearance with two pieces to finish the younger stage.
- `TODO(architect, R3)`: check it against the current national framework curriculum for hobby schools, and against the school plan the maintainer's family follows, if the maintainer names one.
- Open licences were searched: no CC BY multi-year piano course exists; open theory texts (CC BY-SA, CC BY-NC-SA) are not copied.

## 2. The skeleton (year 1 = the MVP)

| Strand | Younger stage, first years | Middle stage, later years | What exists today |
|---|---|---|---|
| Posture and touch | sitting, relaxed hands, no tension | technique carried on | Kiur's first lesson card (to write) |
| Note reading | notes on the staff, both hands | fluent reading | trainer: note names (ft_0_17), ft_1_39 lessons |
| Rhythm and meter | pulse, beat, note lengths, meter | wider rhythms | beat lanes, Tempo play |
| Dynamics, tempo, phrase, articulation | the first signs, played and heard | expression | ft_1_39 catalog areas, gaps to list |
| Scales | C, G, D, F major; A, E, D minor; hands apart, then together, over several octaves | all keys up to three accidentals; apart and together | ft_1_29 (planned), ft_1_28 |
| Chords | short triads, hands apart then together, block and staccato, with the pedal | three and four note chords, a short arpeggio | chord trainer |
| Chromatic scale | up and down over several octaves | up and down | ft_1_29 |
| Repertoire | one or two studies of different technique, at least three pieces of different character a year | at least two studies, two pieces, two ensemble pieces a year | piece book |
| Analysis | form and harmony of a piece, simply | the same, deeper | ft_1_39 |
| Hearing and self-assessment | listen to one's own playing, say what to change | the same | results screen, symbols (d312) |
| Performing | play two pieces for others to end the stage | solo outside the school; ensemble | `TODO(architect, R3)`: a showcase node (ft_1_21 tug) |
| Chord symbols and accompaniment | | introduced | ft_1_29 |

## 3. Working steps

1. `TODO(architect, R3)`: map every row to a topic id of the catalog and mark each gap (a lesson, a piece, a test) in `docs/features/ft_1_39-theory-lessons.md`.
2. Year 1 as a plan file in the curricula folder of core_16 with core_16 slice 1; years 2 and 3 are the same file extended.
3. Pieces: the architect lists the number needed per node; the builder or the piece maker writes them as drafts; the maintainer approves.
