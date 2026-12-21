---
id: "ft_1_52"
title: "Concept character: a character that asks at the student's level on one concept ladder"
scope: "A character stands for one concept ladder (core_22) and its level is the student's level on it; its exchange asks pairs from the student's book and pairs made at that level (core_21), held inside the level's load band; a warm-up plays a known pair plain, then changed by the concept's change (core_19); a won exchange gives a rung of the character's prize ladder by the level it was won at; a character with an exchange ready counts as available for Kiur's window; the concept form is switched per player, on from its build; the package contract a concept is written to"
effort: "large"
status: "in progress: the rules in the core (slice 1) are built against two seams, `MadeSource` (the phrase generator's pool with its band and board drops in) and core_19's `Change`; the simulated players run over a stand-in source; the first concept file (steps and leaps on the oak spirit, the maintainer's choice, on from its build). The screen (slice 2) is next, its look chosen (rule 8)"
completeness: 20
depends_on: ["ft_1_21", "ft_1_22", "core_18", "core_19", "core_21", "core_22", "ft_1_66", "ft_1_62"]
---
# ft_1_52: Concept character

Stage 2 of the [concepts programme](../architect/program-concepts.md) ([d352](../decisions/game.md#d352), [d355](../decisions/game.md#d355)). Index: [FEATURES.md](FEATURES.md). The exchange of stage 1 ([ft_1_21](ft_1_21-challenges-with-characters.md)) asks the student's own pairs as they are written. A concept character asks in its own way: new music at the student's level on its concept, beside their own pairs.

AX-0: every question is read from the staff and played, and the made ones are new music at the edge of what the student reads. AX-1: the level rises only by what was played; a lost exchange keeps every note played and every pair heard. AX-2: the token, the count and the level's mark say what happened, never praise.

## Rules

1. **One ladder.** A concept character stands for one concept ladder (core_22); its level is the student's level on that ladder (`ladderLevels`), with no second count kept. Nothing locks: a student may exchange with it at any level, and the questions are at their level.
2. **Its questions.** An exchange keeps the rules of ft_1_21 (tokens, wrong keys, turns). Of its questions, `madeQuestions` are made by the phrase generator (core_21 `poolFor`) for the student's level on the ladder, one of them at the next level up while there is one; the rest come from the student's book as in stage 1 (the piece in hand first). A made pair is read at sight: it is not saved in the book, its notes count as practice, evidence and ladder answers like any played notes (core_22 rule 16).
3. **Held to the level.** A made pair is asked only when its load lies inside the band of its level (core_21 rule 25) and its band's sample board passed (d262); with none, that turn asks one more pair from the book.
4. **The warm-up** (slice 3): before the first question of the day, the character plays one pair of the book plain, then changed by its concept's change (core_19), and the student echoes the changed answer. It cannot be lost and pays the notes played.
5. **The prize.** A won exchange gives the rung of the character's prize ladder (ft_1_21.AC18) for the level it was won at, `levelsPerRung` levels a rung; the rung glows when no token was lost. Every rung stays (AX-1.1).
6. **Available.** A concept character whose exchange can be offered today (the book holds `minPairs`, and the scene and hours allow) counts as available for Kiur's window (ft_1_66 rule 1).
7. **Switched per player.** The concept form is on or off per player (System config's exchange group, overridden per player by the teacher); off, the character runs the stage 1 exchange. It is on from its build, without waiting for the home trial (the maintainer's word).
8. **How the level shows** (the maintainer chose the sketched look): over the exchange's parchment, top left, a plate in the visitor's colour with the concept's mark (for steps and leaps, a note, a step up and a leap up on a small staff), the student's level on its ladder as a number, and a dot per level of the ladder, the reached ones filled and the next one ringed; a made question carries an oak leaf over its first bar, with ▲ beside it when it is the next level's. No words (d312).
9. **A concept is data** (`content/concepts/<id>.json`, with a `schemaVersion`, checked by a contract test): the ladder, the change (core_19), the character that carries it, `madeQuestions`. A concept may not touch the judge, the staff, the exchange or a scene (program-concepts section 5).

`AX-3 provisional:` `madeQuestions` 2 of the exchange's 5, one at the next level up, `levelsPerRung` 3 (five rungs over a ladder of fifteen), the warm-up once a day. TODO(R2): settle with the first weeks of play.

## Slices

| Slice | What | Effort |
|---|---|---|
| 1 | The rules in the core: the questions mixed from the book and made at the level, the band, the prize rung, the availability, the switch; the four simulated players | medium |
| 2 | The screen: the oak spirit's exchange asking made questions (the exchange view already draws any pair with its chart), the level shown as rule 8 draws it, the switch on System config and the teacher's page | large |
| 3 | The warm-up, on core_19 | medium |
| 4 | The piece's mistake spots asked first (after ft_1_67 slice 4) | small |

## Acceptance criteria

Built (slice 1): `src/core/exchange/concept.ts` (`conceptQuestions`, `askedLevel`, `conceptRung`, `conceptPrize`, `conceptAvailable`, `conceptFormOn`, `parseConcept`, the `MadeSource` seam), its tests, `content/concepts/steps-and-leaps.json` and the contract test `tests/content/concepts.test.ts`; the simulated players in `tests/content/exchange.test.ts` over a stand-in that hands shipped pairs out as made ones. Made pairs take seeded turns after the first, the next level's last (AX-3 provisional). TODO(R2): the stand-in hands out shipped pairs, so AC3 proves the mixing keeps every player whole, not how made music plays; run the players over core_21's pool once it is wired. TODO(R2): wire `MadeSource` to core_21's `poolFor` with its band and board check once the engines settle them.

- **ft_1_52.AC1** (built, slice 1 core) The character's level is the student's level on its ladder; a rise on the ladder changes the made questions at once (rules 1, 2).
- **ft_1_52.AC2** (built, slice 1 core) An exchange asks `madeQuestions` made pairs at the student's level, one at the next level while there is one, and the rest from the book; a made pair outside its band, or of a band whose board has not passed, is replaced by a book pair (rules 2, 3).
- **ft_1_52.AC3** (built, slice 1 core) The four simulated players of program-concepts section 7 run over the concept exchange as over the stage 1 exchange.
- **ft_1_52.AC4** (built, slice 1 core) A won exchange gives the rung for its level, glowing with no token lost (rule 5).
- **ft_1_52.AC5** (core built; Kiur's window reads it in slice 2) A character with an exchange ready counts as available (rule 6).
- **ft_1_52.AC6** (core built; the scene and the switch on the pages in slice 2) With the switch off the character runs the stage 1 exchange; on, the concept exchange (rule 7).
- **ft_1_52.AC7** A student reaches the concept exchange from the menu, loses once, wins once, and sees the level's mark (slice 2, end-to-end).
- **ft_1_52.AC8** The warm-up plays a pair plain and changed and takes the echo of the changed answer (slice 3).
