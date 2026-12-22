---
id: "ft_1_68"
title: "Learn side quests: First sight, Touch and Ear"
scope: "Small quests that branch off a piece's map beside the stage they help, shown only on a piece that has what they need, never the lit next gate and never needed to win the piece: First sight passages in the piece's key, meter and rhythm cells; Touch, the piece's marked articulation or the touch the teacher asked for it, judged note by note; Ear, four bars that sound with one wrong note, the bar found and played as written"
effort: "medium"
status: "slice 1 built: LEARN_LAYERS stages and side quests, the First sight quest beside Notes on the piece map with its count, opening First sight on the piece, its win kept and its eye on the book card; slice 2 built: the Touch quest beside Pulse on a piece that marks its touches or has one chosen in practice, its runs in Wait mode with the hold bars, its win and medal kept and its portato sign on the book card; slice 3 built: the Ear quest beside Tempo on a piece that serves two of its steps, its rounds, count, win and ear on the book card, the rounds read by a reviewer and heard by nobody yet; verified on the virtual device only"
completeness: 90
depends_on: ["core_19", "ft_1_49", "ft_1_60", "ft_1_62", "ft_1_67"]
---
# ft_1_68: Learn side quests: First sight, Touch and Ear

Release R2. Index: [FEATURES.md](FEATURES.md). Decision: [d373](../decisions/game.md#d373). The stages they branch from are on the piece map ([ft_1_62](ft_1_62-piece-map.md)); the last stage is Performance ([ft_1_67](ft_1_67-learn-performance.md)).

A stage puts a new measured demand on every piece; a side quest trains one skill around the piece, or one that only some pieces need. AX-0: each quest reads and plays more of what this piece needs. AX-2: each has one count and a small prize.

## Rules

1. **A side quest** is a layer of kind side quest in `LEARN_LAYERS` beside its stage, with a rule for when it appears (`sideQuestFits`). It is drawn off the map's path beside its stage (over a low stage's gate at its right, clear of the totem and the prize; at a high stage's gate's upper right, under the title's letters), smaller than a gate, its count under the seal or beside it, and only on a piece it fits whose stage has a gate. It is never the lit next gate, never needed for the piece's medals, and opens with one press; Back returns to the map. Home is listed in `LEARN_LAYERS` as not built.
2. **First sight** (beside Notes, every piece). It opens First sight (ft_1_49) with its focus on the piece being learned: passages in the piece's key, meter, range and rhythm cells, never its bars, each played once on the strict clock, the cover as the player sets it. Won with the latest `sightPassages` counted passages of the piece's focus whose median share right on time is at least the player's own First sight median at that level (their other counted passages there; `AX-3 provisional:` with none, the latest baseline at that level, else the staircase's step-up share). Once won it stays won, kept by its day in the learning progress (`quests.firstSight`). Prize: an eye sign on the piece's card, its outline once a passage of the piece was counted, inked with a blue iris once won. The piece's own first play as its true sight-read is ft_1_49 slice 3.
3. **Touch** (beside Pulse; `src/core/learn/touchQuest.ts`). It appears when the piece marks at least one note per bar on average (a dot under a slur portato, a dot staccato, a slur legato), or when a touch was chosen for the piece ("every note portato", as a teacher asks of one piece): in practice (ft_1_60 rule 5) or in the quest itself, whose strip has the same choice: as marked, every note portato, staccato or legato, saved per piece. Unmarked notes under "as marked" are not judged; nor are a slur's last note, a legato note before a rest or the same key again, a note under a fermata, or one that sounds past the run's last keys. Runs are the whole piece in Wait mode at the student's own pace with the hold bars of ft_1_60, no key lights; after `touchHelpAfter` runs that did not count, the chunks with a slip come one at a time, each until it counts once, then the whole piece again. A run counts with every key right first time and at least `touchCount` of the asked notes in band (a pause or slip counts as out); its medal by share: `touchCount` bronze, `touchSilver` silver, every note gold; the best is kept. Won with the whole piece counted `touchWins` times (`✓ 1/2` on the strip, on the map by the seal). After each run Kiur's bubble shows the notes in band and, after a whole one, the runs counted. Each touch keeps its own count, so trying another loses nothing; a win stays won. Prize: the portato sign on the piece's card in its medal. A slur that crosses a repeat is split at the repeat into each pass's part (`unrollRepeats`, built), and a repeated note is asked only what every pass asks of it.
4. **Ear, spot the slip** (beside Tempo: whoever holds the piece's pace knows how it should sound; `src/core/learn/slipQuest.ts`, `slipProgress.ts`, `SpotTheSlipScene`). The game plays four bars of the piece with one note wrong; the student follows the staff, which stands as written, finds the bar, and plays it as written. AX-0: hearing your own mistake is comparing the page with the sound, and the round ends in reading and playing.
   - **A round.** Listen: four bars from any bar of the piece, at its tempo, as often as the student asks. Find: once the first bar was heard each bar has a faint frame and a `?`, and a press on it answers; a wrong one gets a ✗ and the bars play again with the notes lit. Play: the found bar stands in full ink, the rest dim, with the key that was heard as the faint red head a wrong key always has, until its note is played; the student plays the bar in Wait mode until it has come out once with every key right, a loop over it when it is played again. A key or the strip's button brings the next round.
   - **What counts.** A round counts when the first press was the right bar. `slipRow` counted rounds in a row clear a step, so one bar in four guessed clears a step once in 64 tries; a wrong first press starts the row again, kept at once so that leaving changes nothing, and takes no step away. A bar pays as a line read does (ft_0_10.AC10).
   - **The steps**, one new thing each: 1, a key outside the key signature (a black key by the white one, or a sharp or flat forgotten), the melody's hand alone, the notes lit as they sound; 2, the same unlit, the eyes follow alone; 3, the same with both hands sounding (a piece for two hands); 4, a neighbour key of the scale that does not fit the harmony, everything sounding. A slip outside the key is heard years before one that only misses the harmony (Trainor and Trehub 1994), and one in the upper voice more easily than one inside (Menard, thesis), so they come in that order. A step the piece cannot serve (fewer than `slipChoices` different slips, or all in fewer than `slipChoices` of the four places) is left out; a piece with fewer than two steps, or fewer than four bars, has no Ear quest: 39 of the 86 shipped pieces of four bars or more have one.
   - **The slip** is core_19's (rule 7 there): never a note that would do as well. It is the one odd sound of its four bars: a phrase is left out when another of its bars has a key outside the piece's key, or no note to hear. The place is drawn first, evenly, so no bar is the likelier guess, and the note of the round before does not come twice running. A step that sounds one hand alone takes only a slip that is fair both by itself and with the other hand.
   - Its count on the map is the steps cleared, of the piece's steps; won with all of them, for good. Prize: an ear sign on the piece's card, its outline once a round was played.
5. `AX-3 provisional:` every number; `SIDE_QUEST_RULES` in the Learn group of the System config page: `sightPassages` 10, `touchCount` 0.9, `touchSilver` 0.95, `touchWins` 2, `touchHelpAfter` 3; `slipRow` 3, `slipChoices` 3, `slipLitSteps` 1 (the steps whose notes are lit; 0 switches the light off).
6. **Broken music** (planned; the maintainer's ideas): the piece reaches the student damaged, and the piano mends it. Each kind starts with damage nobody can miss and ends where only skill finds it; every round ends in playing the bars as they should be.
   - **The swapped interval** (Ear's last step): a leap sounds as another one, a fifth as a third or a seventh. Many a swap fits the harmony, so nothing but the page gives it away: the hardest step, not an early one. It takes the slips core_19 rule 7 refuses for that very reason.
   - **Notes fell off** (a quest of its own, Mend): the phrase sounds whole, and on the staff a note is missing, its place an empty ring. The student plays it; the right key writes it back. First one note with three fallen notes to choose from, then none to choose from, then two, then a whole bar: dictation in small steps.
   - **The bars mixed up** (Mend): four bars the student knows stand in the wrong order; the student plays them in the right one, and each bar played moves to its place. Only bars that all differ (81 of the 86 pieces of four bars or more have four such), and only an order the piece itself gives, never one of two good ones. Later the half bars, then the notes of one bar.
   - **The signature** (Ear): the piece sounds as if a sharp or flat of its signature were missing or one too many; the student finds which and plays the phrase with the right one. 45 of the 86 have a signature; `key` of core_19 gives one to most others.
   - **The chord** (Ear): a note missing from a chord, one too many, then the same notes in another order (an inversion, which almost sounds right). 8 of the 86 have three chords or more, so it waits for harder pieces.
   - IDEA: **the singer who lost the high notes**, a mode of its own: a character asks for a known piece lower or higher. First the new key stands written, then the old one with its first note given, then the old one alone: transposing. `key` and `shift` of core_19 make the phrases. Needs its own feature file, and the maintainer to say who sings.

## Slices

| Slice | What | Effort |
|---|---|---|
| 0 | This file (built, with ft_1_67) | small |
| 1 | `LEARN_LAYERS` kinds and appears-when rules; the map draws side quests off the path; the First sight quest, its count and prize (built) | medium |
| 2 | The Touch quest: asked touches from marks or the choice, the slur split at repeats, the runs, the count, the prize (built) | medium |
| 3 | The Ear quest: the slip's rule of core_19 with its board, the rounds, the steps, the count, the prize (built) | medium |
| 4 | Ear: the rhythm slip | small |
| 5 | Ear: the swapped interval (rule 6) | small |
| 6 | Mend: notes fell off (rule 6) | medium |
| 7 | Mend: the bars mixed up (rule 6) | medium |
| 8 | Ear: the signature, then the chord (rule 6) | medium |

- IDEA: Ear: a round with nothing wrong, answered by a sign of its own, so the student also hears when all is right; it cuts the pay of a guess further. After slice 4.
- IDEA: Ear: the bar found by playing it on the piano, with no press on the staff.
- TODO(R2): Ear slice 4, a rhythm slip (`dotted` of [core_19](core_19-variation-engine.md) rule 3 serves about a third of the pieces) as the last step of a piece that can take one.
- IDEA: **Home** (beside Tempo, a piece with a clear key): find the home note, then finish a stopped phrase under a rule shared with the improvised exchange. Needs its own design.
- IDEA: dynamics, once pieces mark loud and soft and loudness is unshelved.
- TODO(R2): from the ergonomics review: the card's portato sign could lie on the map's seal.
- NEEDS-HUMAN: a Touch run on the real EZ-220; a step of the Ear quest listened to and played.
- IDEA: Ear, from the ergonomics review: the row's next ring pulses after a round that did not count, so the student sees what it would have filled.
- IDEA: a slow glint on a side quest's seal so a young player sees it can be pressed (ergonomics review); add only if the student misses it.

## Acceptance criteria

- **ft_1_68.AC1** A side quest shows only on a piece it fits, beside its stage, and is never the lit next gate (slice 1).
- **ft_1_68.AC2** The First sight quest opens First sight on the piece's own focus and is won by the set number of counted passages at or above the player's median (slice 1).
- **ft_1_68.AC3** Touch asks marked notes their touch and leaves unmarked notes unjudged under "as marked"; "every note portato" asks it of every note; the slur's last note is not judged (slice 2).
- **ft_1_68.AC4** A Touch run counts at 90% of asked notes in band with every key right first time; a pause counts as out (slice 2).
- **ft_1_68.AC5** An Ear round plays four bars with exactly one note changed while the staff stands as written; it counts only when the first bar pressed is the slip's, and ends once that bar was played with every key right (slice 3).
- **ft_1_68.AC6** Three counted rounds in a row clear a step, a round not counted starts the row again and takes no step away, a step the piece cannot serve is left out, and the last step wins the quest, its ear on the map and the card (slice 3).
