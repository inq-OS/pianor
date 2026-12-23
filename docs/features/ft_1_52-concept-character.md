---
id: "ft_1_52"
title: "Concept character: a character that asks at the student's level on one concept ladder"
scope: "A character stands for one concept ladder (core_22) and its level is the student's level on it; its exchange asks pairs from the student's book and pairs made at that level (core_21), held inside the level's load band; a warm-up plays a known pair plain, then changed by the concept's change (core_19); a won exchange gives a rung of the character's prize ladder by the level it was won at; a character with an exchange ready counts as available for Kiur's window; the concept form is switched per player, on from its build; the package contract a concept is written to"
effort: "large"
status: "in progress: the rules in the core (slice 1); the screen (slice 2): the oak spirit asks steps and leaps in the knoll, two of its five questions made by the phrase generator ahead of time in its worker, the level and the tally on a strip along the top of the parchment, the oak leaf on a made question, a won exchange kept with its level's rung, the switch per player on the teacher's Learn help page and for everyone on System config; the warm-up (slice 3); the wrong notes of the piece in hand asked first (slice 4); the fisherman asks note values the same way; left: the painted leaf, the prize's glow, the home trial; not tried on the EZ-220"
completeness: 90
depends_on: ["ft_1_21", "ft_1_22", "core_18", "core_19", "core_21", "core_22", "ft_1_66", "ft_1_62"]
---
# ft_1_52: Concept character

Stage 2 of the [concepts programme](../architect/program-concepts.md) ([d352](../decisions/game.md#d352), [d355](../decisions/game.md#d355)). Index: [FEATURES.md](FEATURES.md). The exchange of stage 1 ([ft_1_21](ft_1_21-challenges-with-characters.md)) asks the student's own pairs as they are written. A concept character asks in its own way: new music at the student's level on its concept, beside their own pairs.

AX-0: every question is read from the staff and played, and the made ones are new music at the edge of what the student reads. AX-1: the level rises only by what was played; a lost exchange keeps every note played and every pair heard. AX-2: the token, the count and the level's mark say what happened, never praise.

## Rules

1. **One ladder.** A concept character stands for one concept ladder (core_22); its level is the student's level on that ladder (`ladderLevels`), with no second count kept. Nothing locks: a student may exchange with it at any level, and the questions are at their level.
2. **Its questions.** An exchange keeps the rules of ft_1_21 (tokens, wrong keys, turns). Of its questions, `madeQuestions` are made by the phrase generator (core_21 `poolFor`) for the student's level on the ladder, one of them at the next level up while there is one; the rest come from the student's book as in stage 1 (the piece in hand first). A made pair is read at sight: it is not saved in the book, its notes count as practice, evidence and ladder answers like any played notes (core_22 rule 16).
3. **Held to the level.** A made pair is asked only when its load lies inside the band of its level (core_21 rule 25) and its band's sample board passed (d262); with none, that turn asks one more pair from the book. The generator needs from a tenth of a second to several seconds, so the questions are made in its worker as soon as the student comes to the place, and again after each exchange; an exchange opened before they are ready asks the book's pairs instead of waiting. The generator serves no pair for the ladder's first level alone, so there too the book asks.
4. **The warm-up**: before the first question of the day, the character plays one pair of the book plain, then changed by its concept's change (core_19) with the oak leaf over the changed note (the staff stands still between the two, and the leaf hops once as the note sounds), and the student echoes the half the change is in, in blue. The lit note breathes until the first key, there and at every answer. It cannot be lost: no token stands over the cursor, and the count of notes right first try is all it says; its notes are practice and pay as a lesson's do. The changed pair asks of no ladder more than the pair as written or the student's level, one level more on the concept's own. A pair whose change falls in a hand the student did not learn is passed over; with no pair that takes the change, the exchange starts at its first question. Once a day: until an exchange with the character got an answer that day, and not in the exchange Kiur shows (ft_1_21.AC27).
5. **The prize.** A won exchange gives the rung of the character's prize ladder (ft_1_21.AC18) for the level it was won at, `levelsPerRung` levels a rung; the rung glows when no token was lost. Every rung stays (AX-1.1).
6. **Available.** A concept character whose exchange can be offered today (the book holds `minPairs`, and the scene and hours allow) counts as available for Kiur's window. Nothing more is asked of it than of any character: ft_1_66 rule 1 counts whoever stands in an open scene, and `charactersAvailable` is the one rule for it.
7. **Switched per player.** The concept form is on or off per player (System config's exchange group, overridden per player by the teacher); off, the character runs the stage 1 exchange. It is on from its build, without waiting for the home trial (the maintainer's word).
8. **How the level shows** (the maintainer chose the sketched look): on a strip along the top of the exchange's parchment that holds no note, on the left, a plate in the visitor's colour with the concept's mark (for steps and leaps, a note, a step up and a leap up on a small staff; for note values, a whole, a half and a quarter note), the student's level on its ladder as a number, and a dot per level of the ladder, the reached ones filled and the next one ringed; a made question carries an oak leaf over its first bar, with ▲ beside it when it is the next level's. The tally's rings stand on the same strip, on the right, so nothing ever lies over a note. No words (d312).
9. **A concept is data** (`content/concepts/<id>.json`, with a `schemaVersion`, checked by a contract test): the ladder, the change (core_19), the character that carries it, `madeQuestions`. A concept may not touch the judge, the staff, the exchange or a scene (program-concepts section 5).
10. **The mistakes first.** An exchange is played as Wait mode is, so it trains the Notes cause of ft_1_67 rule 9: a pair whose answer holds Notes spots of the piece in hand is chosen before the piece's other pairs and asked first, the most mistakes before fewer, and a made question takes no such turn while there are others. A spot played right at the first key in the answer is cleared, as a Notes run clears it, in any piece; a wrong key adds none. An answer with one hand of a piece for two neither counts nor clears. The stage 1 exchange asks the same way. No mark says why a pair comes first (`AX-3 provisional:`), and a spot in a question's bars, which the student only hears, waits for the piece's own grind.

`AX-3 provisional:` `madeQuestions` 2 of the exchange's 5, one at the next level up, `levelsPerRung` 3 (five rungs over a ladder of fifteen), the warm-up once a day. The first tries on made questions are held against play as `exchange.made` ([core_24](core_24-real-play.md)).

## Slices

| Slice | What | Effort |
|---|---|---|
| 1 | (built) The rules in the core: the questions mixed from the book and made at the level, the band, the prize rung, the availability, the switch; the four simulated players | medium |
| 2 | (built) The screen: the oak spirit's exchange asking made questions (the exchange view already draws any pair with its chart), the level shown as rule 8 draws it, the switch on System config and the teacher's page | large |
| 3 | (built) The warm-up, on core_19 | medium |
| 4 | (built) The piece's mistake spots asked first (after ft_1_67 slice 4) | small |

## Acceptance criteria

Built (slice 1): `src/core/exchange/concept.ts` (`conceptQuestions`, `madeRequests`, `askedLevel`, `conceptRung`, `conceptPrize`, `conceptFormOn`, `parseConcept`), `content/concepts/steps-and-leaps.json`, the contract test `tests/content/concepts.test.ts`, and the simulated players over the generator's own questions in `tests/content/exchange.test.ts`. Made pairs take seeded turns after the first, the next level's last (AX-3 provisional).

Built (slice 2): `src/game/adventure/madeQuestions.ts` (the questions made ahead in the generator's worker), `src/core/layout/exchangeStrip.ts` (the strip: the level's plate, the tally, the made mark), drawn by `src/game/adventure/exchangeView.ts`. The numbers `CONCEPT_RULES` (`on`, `levelsPerRung`) are on System config's exchange group; the player's own switch is `conceptExchange` in the learning settings, absent reads as System config's.

Built (slice 3): `src/core/exchange/warmUp.ts` (`warmUpAsked` over core_19's `warmUpFor`, `warmUpDue`), played by the exchange's view before its first question; the number `CONCEPT_RULES.warmUp` switches it off on System config. The change is a widened step, which about one in four of the shipped pieces' pairs takes, mostly in the question's half: so the student echoes whichever half changed (AX-3 provisional).

Built (slice 4): `src/core/exchange/mistakeSpots.ts` (`notesMistakes`, `spotsAfterAnswer`), `mistakes` in `pickQuestions` and `conceptQuestions`; the spots stay ft_1_67's one record, with nothing new saved.

Built (the second concept): `content/concepts/note-values.json`, the fisherman's: the ladder of note values, two questions of five made, in his voice (ft_1_70 slice 3), and a warm-up that dots a pair of quarters or of halves. The exchange waits for each key, so a wrong length costs no token; the lengths played still count on the ladder, each gap read against its neighbours (core_22 rules 16 and 21). Few pairs take the dotted warm-up below the student's level 9 (6 of the shipped pieces' 155 at level 6, 53 from level 9), so before that his exchange mostly starts at its first question. The switch of rule 7 is one for both characters (`AX-3 provisional:`).

- TODO(R2): the warm-up marks notes that moved; a concept whose change adds notes instead (core_19's `held`) needs its leaf and its half to echo read from the added ones, before the first such concept is given to a character.
- TODO(painter, R2): the oak leaf over a made question is a plain shape; paint it.
- TODO(R2): a prize won with no token lost should glow (rule 5): `conceptPrize` says so, but the backpack keeps no such mark yet and has no look for it.

- **ft_1_52.AC1** (built, slice 1 core) The character's level is the student's level on its ladder; a rise on the ladder changes the made questions at once (rules 1, 2).
- **ft_1_52.AC2** (built, slice 1 core) An exchange asks `madeQuestions` made pairs at the student's level, one at the next level while there is one, and the rest from the book; a made pair outside its band, or of a band whose board has not passed, is replaced by a book pair (rules 2, 3).
- **ft_1_52.AC3** (built, slice 1 core) The four simulated players of program-concepts section 7 run over the concept exchange as over the stage 1 exchange.
- **ft_1_52.AC4** (built, slice 1 core) A won exchange gives the rung for its level, glowing with no token lost (rule 5).
- **ft_1_52.AC5** (built, through ft_1_66's `charactersAvailable`) A character with an exchange ready counts as available (rule 6).
- **ft_1_52.AC6** (built, `tests/e2e/exchange.spec.ts`) With the switch off the character runs the stage 1 exchange; on, the concept exchange (rule 7).
- **ft_1_52.AC7** (built, `tests/e2e/exchange.spec.ts`) A student reaches the concept exchange from the menu, loses once, wins once, and sees the level's mark.
- **ft_1_52.AC8** (built, `src/core/exchange/warmUp.test.ts`, `tests/e2e/exchange.spec.ts`) The warm-up plays a pair plain and changed and takes the echo of the changed half, once a day, with nothing won or lost.
- **ft_1_52.AC9** (built, `src/core/exchange/mistakeSpots.test.ts`, `picker.test.ts`, `tests/e2e/exchange.spec.ts`) The pair that holds the wrong notes of the piece in hand is asked first, and a clean answer clears them.
