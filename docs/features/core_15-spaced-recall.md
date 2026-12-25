---
id: "core_15"
title: "Spaced recall: bring back what was learned before it is forgotten"
scope: "Pure core: recall cards per topic answered on the keys, scheduled by FSRS (ts-fsrs); the rating derived from the first try and the answer time, never asked of the student; credit flowing down the encompassing links so a played piece or an advanced lesson pushes back the reviews it covers; a due queue of a few cards a day"
effort: "medium"
status: "slices 1 to 4 built: cards from every written lesson but those on rhythm and touch, the schedule on ts-fsrs, the derived rating, the daily queue, the review log, credit down the encompassing links in the write that adds evidence, each topic's recall strength for the skill axes, the teacher's own cards, and the initial stabilities fitted to the player's own log, run in the write that keeps the answers; Kiur asks the cards on the shoulder (ft_1_46)"
completeness: 95
depends_on: ["core_14", "ft_1_39"]
---
# core_15: Spaced recall

Stage 1 of the [curriculum programme](../architect/program-curriculum.md) ([d327](../decisions/play.md#d327)). Index: [FEATURES.md](FEATURES.md). It replaces ft_1_39's fixed reviews after 1, 3, 7 and 21 days with a schedule that fits each student and each topic. Kiur asks the due cards on the shoulder ([ft_1_46](ft_1_46-kiur-asks-on-the-shoulder.md)); the trainers and the lesson book show them too.

AX-0: every card is answered on the keys from the staff or by ear. AX-1: a forgotten card comes back sooner, so the weak topic gets more repetitions; nothing is taken away. AX-2: the student sees a count of due cards, never a streak to lose.

## Rules

1. **Cards.** A finished lesson makes its cards (from the lesson's check items and its short form, core_17); a teacher can add cards to any topic. A card asks one thing on the keys: `name` (play the note, interval or chord named by a symbol), `play` (play what the staff shows), `hear` (play back what was heard), `spot` (press the note the mark points at).
2. **Schedule.** FSRS through `ts-fsrs` (MIT): each card keeps stability, difficulty, due day, reps and lapses; the target recall is 90 percent. `AX-3 provisional:` FSRS's default parameters, but for the four initial stabilities, fitted to the player's own review log once it holds enough reviews (slice 4).
3. **Rating** from what was played, never a button: wrong first try is again (1); right after a hint or slower than twice the player's median for that kind is hard (2); right is good (3); right and faster than half the median is easy (4). `AX-3 provisional:` the factors, in a new content/curriculum/recall.json.
4. **Credit down the graph.** Evidence on a topic gives each topic it encompasses a part of a review (its weight times the share right), which pushes back that card's due day but never brings it forward; a card reviewed long before it was due gets little credit (the idea of fractional implicit repetition). So a student who plays seventh chords is not asked for triads. A piece credits only while it is read: by heart it tells nothing of its topics, and a piece played every day would keep their cards away for good.
5. **The daily queue.** At most `dailyCards` due cards a day, most overdue first, mixed across topics (interleaved: never one topic twice in a row while another is due). `AX-3 provisional:` 6. A card not asked today stays due; nothing piles into a debt the student sees.
6. **Pieces stay on the evaluator.** A piece is never a recall card; its level and trend are core_12's. Its play gives credit to its topics (rule 4).
7. **The log.** Each review is kept in the knowledge document (core_14) with day, rating and answer time, so the parameters can be fitted later and the teacher can read it.

## Slices

| Slice | What | Effort |
|---|---|---|
| 1 | Cards from the written lessons, the schedule on `ts-fsrs`, the rating from first try and time, the queue, the review log | medium |
| 2 | Credit down the encompassing links | simple |
| 3 | Cards the teacher writes (built, on the teacher's Cards page) | simple |
| 4 | Fitting the parameters to the player's own log, once a player has a few hundred reviews | medium |

## Slice 1 as built

- The schedule (`src/core/recall/fsrs.ts`, the one file that imports `ts-fsrs` 5.4.2, a test keeps that): FSRS's default parameters without learning steps or fuzz, so a card is asked at most once a day and the same answers give the same days; a card never reviewed is New, every reviewed one is in Review. `retrievability` gives core_14's recall strength.
- Cards (`src/core/recall/cards.ts`): a lesson's medal makes one card from its check items, id `<lesson>#check`, the lesson's topic, the check's generator (`step` with its semitones and direction, or `majorScale`) and args; `recallItem` draws one item from a seed. A new lesson gets its card by itself; a test names every lesson without one (only those whose check is a bar in time or a touch may lack it, `src/game/lessonContent.test.ts`). A card asks what its lesson's check asks today, not what it asked when the medal was kept, and one no generator can draw any more is left out (`askableCards`). `AX-3 provisional:` a check item is a `name` card. The lesson screen adds them in the medal's own write, raised (`ProfileService.keepLessonMedal`); a card held already keeps its schedule.
- The numbers (`content/curriculum/recall.json`, version 1): `dailyCards` 6, retention 0.9, a lesson's cards first due one day after the medal (the first of ft_1_39's old fixed reviews), hard past twice the median, easy under half. `AX-3 provisional:` all of them. Cards a day, the recall target, the first delay (`RECALL_RULES`) and the cards of one visit (`SHOULDER_RULES`) are set on the System config page (ft_1_63).
- Rating and review (`src/core/recall/recall.ts`): `rateAnswer` by rule 3, against the player's median answer time of right answers on cards of the same kind in the log (none yet: right is good); `reviewCard` reschedules the card, keeps the review and writes one `recall` evidence record (the card's topic, one item, a first try only when right at once without a hint, the answer time) through `addEvidence`, with core_14's `raise` passed in so a rung a review reaches is kept before its records fold. `AX-3 provisional:` a right answer after a hint is not a first try in the evidence.
- The queue (`dailyQueue`): cards due on or before the player's day, most overdue first, never one topic twice in a row while another is due, at most `dailyCards` less the cards answered that day.
- The document: `cards` and `reviews` are optional fields of the `knowledge` document version 1 (d069.3; fixture `tests/fixtures/saves/documents/knowledge.v1.recall.json`); a document without them reads as before. `AX-3 provisional:` the log keeps the last 2000 reviews (`REVIEW_LOG_CAP`); the evidence of a dropped review stays counted in core_14's summaries.

## Slice 2 as built

- Credit (`src/core/recall/credit.ts`, `recallCredit`): each evidence record, from any source, gives every card whose topic its topics encompass `weight × share right` of a review. That part, scaled by the share of the card's interval already gone (to the power `earlyPower`), moves the card's due day and stability the same part of the way to what a good review then would give. The due day is pushed back, never forward, and the stability is never lowered. Difficulty, reps, lapses and the last review stay. A second credit the same day gives less, since less of the new interval has gone.
- Applied in the write that adds evidence: `addEvidence` takes the credit beside `raise` (`ProfileService.addEvidence` with `RECALL_CREDIT` from `src/game/lessonContent.ts`, built from the topic graph's links), so a lesson step, a trainer round or a piece play credits the cards it encompasses (`ProfileService.addPlayEvidence` passes it too, but of a play only the bars still read when it began count, `barsReadIn` with ft_1_51's `TIMES_READ`; the evidence kept is of the whole play). `reviewCard` takes it too, and then never credits the card it reviewed. No screen changed.
- The numbers: `credit` in `content/curriculum/recall.json` (version 1, an optional object, so a file without it still loads, and then no credit flows): `sameTopic` 1, `earlyPower` 1. `AX-3 provisional:` both.
- `AX-3 provisional:` the credit walks down the chain of links, the weights multiplied, the strongest path kept. A record on a card's own topic credits it by `sameTopic` (a played piece gives its own topics review credit, program-curriculum choice 3). A record on several topics credits a card once, by its strongest link. A card never reviewed takes no credit, so FSRS starts from a real answer. A full credit counts as a good review. A credit is not a review: it is not written to the review log, so the median answer time and slice 4's fitting read answers only, and it uses none of the day's room for cards.
- Recall strength (`src/core/recall/strength.ts`): `recallStrength` gives each topic's strength at a time, the mean retrievability of its reviewed cards; `currentSkills` gives the skill axes' current values weighted by it (core_14 rule 5). The best values are unchanged (core_14.AC5). `AX-3 provisional:` a topic with no reviewed card keeps full strength.
- Saves: no change of shape. A credit changes the values of a card's saved schedule.

## Slice 3 as built

- The format (`src/core/recall/teacherCards.ts`): a teacher card is `{ slug, topic, kind, ask }`, `kind` one of `name`, `play`, `hear`, `spot`, `ask` any generator the lessons' checks use, with its args. `teacherCards` validates it against the topic graph (an unknown topic, kind, generator or args, a bad or repeated slug throws, naming the card) and makes ordinary `RecallCard`s, so the schedule, queue and credit treat them like a lesson's. `AX-3 provisional:` first due the day they are added.
- Marked as the teacher's: the id is `teacher#<slug>` (`isTeacherCard`, `heldTeacherCards`), `AX-3 provisional:` so the saved shape does not change. `addTeacherCards` adds them as `addCards` does (a card held already keeps its schedule); `removeTeacherCards` removes only a teacher's card and leaves the review log, so nothing earned is lowered.
- `ProfileService.keepTeacherCards` and `removeTeacherCards` keep or remove them for any player (the active one by default), checked before any write, and say whether they saved. The teacher's Cards page calls them (below).
- Saves: no change of shape.

## Slice 4 as built

- The tools: `ts-fsrs` has no optimizer. Its optimizer is `@open-spaced-repetition/binding` (MIT, fsrs-rs through napi-rs and WASI), which is in public beta; `fsrs-browser` (BSD-3, fsrs-rs in WebAssembly) runs in a browser but follows fsrs-rs 6 and the FSRS-7 model. Neither is taken: both fit all of FSRS's weights, which fsrs-rs itself does only from a large log, while a player here has a few cards (one per lesson). fsrs-rs keeps every weight but the four initial stabilities at the default when its log is small, and fits those four by its "pretrain" step; that step is small and pure, so it is ported, not imported.
- The fit (`src/core/recall/fit.ts`, `fitRecall`): fsrs-rs's pretrain (crate `fsrs` 5.2, `parameter_initialization.rs`), the decay and defaults from `ts-fsrs` 5.4.2. Each card whose whole history the log holds (as many reviews as its `reps`) gives its first rating, the whole days to its second answer and whether that was recalled (hard or better); per first rating, a ternary search of the log loss of FSRS's forgetting curve with fsrs-rs's L1 pull to the default (divided by 16) and Laplace smoothing toward the log's average recall; then fsrs-rs's `smooth_and_fill`, a lower rating never above a higher one and a missing rating filled by FSRS's ratios, held to 0.001..100 days. Left out as fsrs-rs does: a second answer more than 100 days after the first (365 after easy). Not taken: fsrs-rs's outlier filter, which drops at least 20 answers per rating and would drop a small log whole; the L1 pull and the smoothing keep a small log near the defaults.
- Credits: the log holds answers only, so an interval a credit may have stretched is left out, read back from the evidence (`creditStretched`, `recallCredit`'s rule): a kept record after the first answer and up to the second, not the card's own, with a first try, on a topic that credits the card's; or a folded summary of such a topic with a first try whose span meets the interval. `AX-3 provisional:` left out, not replayed (a summary keeps no single times, so a replay could not be exact).
- Kept per player: `recallFit` (the four stabilities, the cards read, the newest review then) is an optional field of the `knowledge` document version 1 (d069.3; fixture `tests/fixtures/saves/documents/knowledge.v1.fit.json`). `reviewCard` passes it to the schedule (`nextSchedule`'s `initial`).
- What moves: the four initial stabilities act on a card's first review only. A card already reviewed keeps its saved stability and due day and its later reviews are the same as without a fit; a card already due stays due, and a card never reviewed takes the fitted stability at its first answer. Fitting moves no card.
- The number: `fit.minReviews` in `content/curriculum/recall.json` (an optional object; without it no fit): 300. `AX-3 provisional:` 300. Fewer reviews in the log, or no card with a usable first and second answer, leaves the document as it is.
- What runs it: `fitDue` in the write that keeps answers to the cards (`ProfileService.reviewRecall`), once the log holds `fit.minReviews` reviews and again after each further `REFIT_EVERY` (100) reviews after `recallFit.at`. `AX-3 provisional:` in that write rather than when the profile loads: the same reviews, and no write on a load. Not built: the rest of FSRS's weights stay the defaults.

## Acceptance criteria

- **core_15.AC1** A card's next due day follows FSRS from its rating and the days since its last review (a test against `ts-fsrs` with fixed inputs).
- **core_15.AC2** The rating is derived from the first try, hints and answer time by the content's rules; the student is never asked to rate.
- **core_15.AC3** A review of a topic credits the topics it encompasses by weight, pushes their due days back and never forward.
- **core_15.AC4** The daily queue holds at most `dailyCards`, most overdue first, never the same topic twice in a row when another topic is due.
- **core_15.AC5** A missed card loses nothing earned: no XP, medal or ladder step is lowered.
- **core_15.AC6** Once the review log holds `fit.minReviews` reviews, the initial stabilities are fitted to the player's own first and second answers (a synthetic log gives back the stabilities it was made from), an interval a credit may have stretched left out; fewer reviews change nothing, and no card already reviewed moves.

## TODO

- The teacher's Cards page (`TeacherCardsScene`, `teacherCards`, from the teacher's toolbar) lists a player's teacher cards, each a press that asks to remove it, and writes a new one (`src/game/teacher/cardForm.ts`): any topic whose lesson makes a card (‹ › one topic, « » one subject), the kind of answer and what it asks (what the topic's lesson asks; each step and the major scale one by one), its first item drawn on a staff before Add keeps it, due at once (`keepTeacherCards` and `removeTeacherCards` by player id). Kiur's line says what such a card asks as a lesson's does (`cardLine`), and a `hear` card sounds the notes to play too, lighting only those given.
- NEEDS-HUMAN: may Kiur also ask the lessons on rhythm (a bar tapped with the click) and on touch (a phrase)? Today a test keeps them out (ft_1_39), so they never come back by themselves.
- Measured with `tools/analysis/recall-trial-cli.ts` (simulated learners, three lessons a week for 90 days; directions only): 2 to 4 cards a day. Where a lesson is learned as one idea, the cards keep 2 to 12 points more right at the first try than none, by all three theories; where each of its questions is learned for itself, about 1 point. A daily piece counted as a review at every play left its topics no card at all in the last month; counted while it is read, about one a day, and 3 to 12 points more kept. Tried with no gain by the three: asking the question missed last or longest ago, copying the missed question instead of the short form, more cards a visit, a target of 85 or 95 percent.
- The numbers of the schedule, the fit and the credit stand as built: simulated learners ([ft_1_71](ft_1_71-simulated-learner.md)) keep as much with plain turn-taking, so another order or return would change little; how many cards a day asks is a choice of the student's time. Whether cards come back at the right time is held against play as `recall.due` ([core_24](core_24-real-play.md)).
