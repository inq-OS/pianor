---
id: "core_15"
title: "Spaced recall: bring back what was learned before it is forgotten"
scope: "Pure core: recall cards per topic answered on the keys, scheduled by FSRS (ts-fsrs); the rating derived from the first try and the answer time, never asked of the student; credit flowing down the encompassing links so a played piece or an advanced lesson pushes back the reviews it covers; a due queue of a few cards a day"
effort: "medium"
status: "slice 1 built: cards from the three written lessons, the schedule on ts-fsrs, the derived rating, the daily queue and the review log; no screen asks the cards yet, and credit down the graph is next"
completeness: 35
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

## Slice 1 as built

- The schedule (`src/core/recall/fsrs.ts`, the one file that imports `ts-fsrs` 5.4.2, a test keeps that): FSRS's default parameters without learning steps or fuzz, so a card is asked at most once a day and the same answers give the same days; a card never reviewed is New, every reviewed one is in Review. `retrievability` gives core_14's recall strength.
- Cards (`src/core/recall/cards.ts`): a lesson's medal makes one card from its check items, id `<lesson>#check`, the lesson's topic, the check's generator (`step` with its semitones and direction, or `majorScale`) and args; `recallItem` draws one item from a seed. `AX-3 provisional:` a check item is a `name` card. The lesson screen adds them in the medal's own write, raised (`ProfileService.keepLessonMedal`); a card held already keeps its schedule.
- The numbers (`content/curriculum/recall.json`, version 1): `dailyCards` 6, retention 0.9, a lesson's cards first due one day after the medal (the first of ft_1_39's old fixed reviews), hard past twice the median, easy under half. `AX-3 provisional:` all of them.
- Rating and review (`src/core/recall/recall.ts`): `rateAnswer` by rule 3, against the player's median answer time of right answers on cards of the same kind in the log (none yet: right is good); `reviewCard` reschedules the card, keeps the review and writes one `recall` evidence record (the card's topic, one item, a first try only when right at once without a hint, the answer time) through `addEvidence`, with core_14's `raise` passed in so a rung a review reaches is kept before its records fold. `AX-3 provisional:` a right answer after a hint is not a first try in the evidence.
- The queue (`dailyQueue`): cards due on or before the player's day, most overdue first, never one topic twice in a row while another is due, at most `dailyCards` less the cards answered that day.
- The document: `cards` and `reviews` are optional fields of the `knowledge` document version 1 (d069.3; fixture `tests/fixtures/saves/documents/knowledge.v1.recall.json`); a document without them reads as before. `AX-3 provisional:` the log keeps the last 2000 reviews (`REVIEW_LOG_CAP`); the evidence of a dropped review stays counted in core_14's summaries.

## Acceptance criteria

- **core_15.AC1** A card's next due day follows FSRS from its rating and the days since its last review (a test against `ts-fsrs` with fixed inputs).
- **core_15.AC2** The rating is derived from the first try, hints and answer time by the content's rules; the student is never asked to rate.
- **core_15.AC3** A review of a topic credits the topics it encompasses by weight, pushes their due days back and never forward.
- **core_15.AC4** The daily queue holds at most `dailyCards`, most overdue first, never the same topic twice in a row when another topic is due.
- **core_15.AC5** A missed card loses nothing earned: no XP, medal or ladder step is lowered.

## TODO

- TODO(builder, R3): slice 2, test first: credit down the encompassing links (core_15.AC3).
- TODO(builder, R3): slice 3, the teacher's cards, with the studio (ft_1_43); slice 4, fitting FSRS to the player's own review log once it holds a few hundred reviews.
- TODO(architect, R3): set the rating factors, `dailyCards`, the first review's delay and the log's cap from the first players' review logs.
