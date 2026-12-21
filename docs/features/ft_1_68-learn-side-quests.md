---
id: "ft_1_68"
title: "Learn side quests: First sight and Touch"
scope: "Small quests that branch off a piece's map beside the stage they help, shown only on a piece that has what they need, never the lit next gate and never needed to win the piece: First sight passages in the piece's key, meter and rhythm cells; Touch, the piece's marked articulation or the touch the teacher asked for it, judged note by note"
effort: "medium"
status: "slice 1 built: LEARN_LAYERS stages and side quests, the First sight quest beside Notes on the piece map with its count, opening First sight on the piece, its win kept and its eye on the book card; Touch (slice 2) to build"
completeness: 55
depends_on: ["ft_1_49", "ft_1_60", "ft_1_62", "ft_1_67"]
---
# ft_1_68: Learn side quests: First sight and Touch

Release R2. Index: [FEATURES.md](FEATURES.md). Decision: [d373](../decisions/game.md#d373). The stages they branch from are on the piece map ([ft_1_62](ft_1_62-piece-map.md)); the last stage is Performance ([ft_1_67](ft_1_67-learn-performance.md)).

A stage puts a new measured demand on every piece; a side quest trains one skill around the piece, or one that only some pieces need. AX-0: each quest reads and plays more of what this piece needs. AX-2: each has one count and a small prize.

## Rules

1. **A side quest** is a layer of kind side quest in `LEARN_LAYERS` beside its stage, with a rule for when it appears (`sideQuestFits`). It is drawn off the map's path beside its stage (over a low stage's gate at its right, clear of the totem and the prize; under a high stage's words), smaller than a gate, with its count beside it, and only on a piece it fits whose stage has a gate. It is never the lit next gate, never needed for the piece's medals, and opens with one press; Back returns to the map. Ear and Home are listed in `LEARN_LAYERS` as not built.
2. **First sight** (beside Notes, every piece). It opens First sight (ft_1_49) with its focus on the piece being learned: passages in the piece's key, meter, range and rhythm cells, never its bars, each played once on the strict clock, the cover as the player sets it. Won with the latest `sightPassages` counted passages of the piece's focus whose median share right on time is at least the player's own First sight median at that level (their other counted passages there; `AX-3 provisional:` with none, the latest baseline at that level, else the staircase's step-up share). Once won it stays won, kept by its day in the learning progress (`quests.firstSight`). Prize: an eye sign on the piece's card, its outline once a passage of the piece was counted, inked with a blue iris once won. The piece's own first play as its true sight-read is ft_1_49 slice 3.
3. **Touch** (beside Pulse). It appears when the piece marks at least one note per bar on average (a dot under a slur portato, a dot staccato, a slur legato, the slur's last note not judged), or when a touch was chosen for the piece ("every note portato", as the teacher asked of one piece). A choice row as in practice's play-mode drop-down: as marked, every note portato, legato or staccato, saved per piece. Unmarked notes under "as marked" are not judged. Runs are the whole piece in Wait mode at the student's own pace (ft_1_60 rule 5); after `touchHelpAfter` runs that did not count, each chunk is offered on its own. A run counts with every key right first time and at least `touchCount` of the asked notes in band (a pause or slip counts as out); its medal by share: 90% bronze, 95% silver, every note gold. Won with the whole piece counted twice. Prize: the touch mark on the piece's card. A slur that crosses a repeat is split at the repeat into each pass's part (`unrollRepeats`, built).
4. `AX-3 provisional:` every number; `SIDE_QUEST_RULES` in the Learn group of the System config page: `sightPassages` 10, `touchCount` 0.9, `touchHelpAfter` 3.

## Slices

| Slice | What | Effort |
|---|---|---|
| 0 | This file (built, with ft_1_67) | small |
| 1 | `LEARN_LAYERS` kinds and appears-when rules; the map draws side quests off the path; the First sight quest, its count and prize (built) | medium |
| 2 | The Touch quest: asked touches from marks or the choice, the slur split at repeats, the runs, the count, the prize | medium |

- IDEA: **Ear, spot the slip** (beside Notes, every piece): the game plays a bar with one note or rhythm changed against the staff; the student finds the bar and plays it as written, so they learn to hear their own mistakes. Needs its own design.
- IDEA: **Home** (beside Tempo, a piece with a clear key): find the home note, then finish a stopped phrase under a rule shared with the improvised exchange. Needs its own design.
- IDEA: dynamics, once pieces mark loud and soft and loudness is unshelved.
- TODO(painter, R2): the side quests' marks and prizes are plain shapes until painted.
- IDEA: a slow glint on a side quest's seal so a young player sees it can be pressed (ergonomics review); add only if the student misses it.

## Acceptance criteria

- **ft_1_68.AC1** A side quest shows only on a piece it fits, beside its stage, and is never the lit next gate (slice 1).
- **ft_1_68.AC2** The First sight quest opens First sight on the piece's own focus and is won by the set number of counted passages at or above the player's median (slice 1).
- **ft_1_68.AC3** Touch asks marked notes their touch and leaves unmarked notes unjudged under "as marked"; "every note portato" asks it of every note; the slur's last note is not judged (slice 2).
- **ft_1_68.AC4** A Touch run counts at 90% of asked notes in band with every key right first time; a pause counts as out (slice 2).
