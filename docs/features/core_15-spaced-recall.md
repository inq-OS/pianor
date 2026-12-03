---
id: "core_15"
title: "Spaced recall: bring back what was learned before it is forgotten"
scope: "Pure core: recall cards per topic answered on the keys, scheduled by FSRS (ts-fsrs); the rating derived from the first try and the answer time, never asked of the student; credit flowing down the encompassing links so a played piece or an advanced lesson pushes back the reviews it covers; a due queue of a few cards a day"
effort: "medium"
status: "planned: designed in the curriculum programme; nothing built"
completeness: 0
depends_on: ["core_14", "ft_1_39"]
---
# core_15: Spaced recall

Stage 1 of the [curriculum programme](../architect/program-curriculum.md) ([d327](../decisions/play.md#d327)). Index: [FEATURES.md](FEATURES.md). It replaces ft_1_39's fixed reviews after 1, 3, 7 and 21 days with a schedule that fits each student and each topic. Kiur asks the due cards on the shoulder ([ft_1_46](ft_1_46-kiur-asks-on-the-shoulder.md)); the trainers and the lesson book show them too.

AX-0: every card is answered on the keys from the staff or by ear. AX-1: a forgotten card comes back sooner, so the weak topic gets more repetitions; nothing is taken away. AX-2: the student sees a count of due cards, never a streak to lose.

## Rules

1. **Cards.** A finished lesson makes its cards (from the lesson's check items and its short form, core_17); a teacher can add cards to any topic. A card asks one thing on the keys: `name` (play the note, interval or chord named by a symbol), `play` (play what the staff shows), `hear` (play back what was heard), `spot` (press the note the mark points at).
2. **Schedule.** FSRS through `ts-fsrs` (MIT): each card keeps stability, difficulty, due day, reps and lapses; the target recall is 90 percent. `AX-3 provisional:` FSRS's default parameters; fitting them to the player's own review log is a later slice.
3. **Rating** from what was played, never a button: wrong first try is again (1); right after a hint or slower than twice the player's median for that kind is hard (2); right is good (3); right and faster than half the median is easy (4). `AX-3 provisional:` the factors, in a new content/curriculum/recall.json.
4. **Credit down the graph.** Evidence on a topic gives each topic it encompasses a part of a review (its weight times the share right), which pushes back that card's due day but never brings it forward; a card reviewed long before it was due gets little credit (the idea of fractional implicit repetition). So a student who plays seventh chords is not asked for triads.
5. **The daily queue.** At most `dailyCards` due cards a day, most overdue first, mixed across topics (interleaved: never one topic twice in a row while another is due). `AX-3 provisional:` 6. A card not asked today stays due; nothing piles into a debt the student sees.
6. **Pieces stay on the evaluator.** A piece is never a recall card; its level and trend are core_12's. Its play gives credit to its topics (rule 4).
7. **The log.** Each review is kept in the knowledge document (core_14) with day, rating and answer time, so the parameters can be fitted later and the teacher can read it.

## Slices

| Slice | What | Effort |
|---|---|---|
| 1 | Cards from the three written lessons, the schedule on `ts-fsrs`, the rating from first try and time, the queue, the review log | medium |
| 2 | Credit down the encompassing links | simple |
| 3 | Cards the teacher writes (with the studio, ft_1_43) | simple |
| 4 | Fitting the parameters to the player's own log, once a player has a few hundred reviews | medium |

## Acceptance criteria

- **core_15.AC1** A card's next due day follows FSRS from its rating and the days since its last review (a test against `ts-fsrs` with fixed inputs).
- **core_15.AC2** The rating is derived from the first try, hints and answer time by the content's rules; the student is never asked to rate.
- **core_15.AC3** A review of a topic credits the topics it encompasses by weight, pushes their due days back and never forward.
- **core_15.AC4** The daily queue holds at most `dailyCards`, most overdue first, never the same topic twice in a row when another topic is due.
- **core_15.AC5** A missed card loses nothing earned: no XP, medal or ladder step is lowered.

## TODO

- TODO(builder, R3): slice 1 after core_14 slice 1, test first; add `ts-fsrs` to `docs/dependencies.md`.
