---
id: "core_19"
title: "Variation engine: a known phrase changed by one rule, or refused with its reason"
scope: "Pure core: a change is a small rule that takes a phrase the student knows (a pair's answer, or any bars of a chart) and returns the changed phrase with its derivation, or a refusal with the reason; a gate that refuses what the keyboard, the student's level range, a small hand, the staff or the asked difficulty cannot take; the first changes (up or down an octave, one step widened to a leap); a variation kept only as its recipe, never as a piece; a sample board per change and band of levels, approved by the board-reviewer agent (d262)"
effort: "medium"
status: "planned: the file and its rules; slice 1 (the contract, the gate, the octave and the widened step, the board) is next"
completeness: 0
depends_on: ["core_18", "core_21", "core_22", "core_08"]
---
# core_19: Variation engine

Stage 2 of the [concepts programme](../architect/program-concepts.md) ([d352](../decisions/game.md#d352)). Index: [FEATURES.md](FEATURES.md). A concept character asks what the student knows, changed its own way; the side quest "Ear, spot the slip" ([ft_1_68](ft_1_68-learn-side-quests.md)) plays a bar with one thing changed; a concept character's warm-up plays a pair plain, then changed ([ft_1_52](ft_1_52-concept-character.md)). All three are one operation: change one thing in a known phrase and check that it still plays. This feature is that operation.

AX-0: a variation is read from the staff like any phrase, so it trains reading what the concept adds. AX-2: a change that cannot be played well is refused before anyone sees it, with its reason.

## Rules

1. **A change** is a pure rule in a variation folder of the core (its one door an index): a phrase in (a chart and its bars), an argument and a seed; out, either the changed phrase as a chart of the same bars with its derivation (the change, its argument, the seed and the notes it moved), or a refusal with the reason. The same phrase, argument and seed give the same answer.
2. **The gate** (`playable`), run on every changed phrase, refuses with the first reason that holds: a note outside the keyboard (MIDI 36 to 96, the EZ-220); a note outside the student's level range (ft_0_04) when one is given; a leap within a hand wider than an octave; notes sounding together in one hand wider than a small hand's span (`SMALL_HAND`); more ledger lines than the staff of the level draws (`MAX_LEDGER`); a demand on any ladder (core_22 `profileOf`) above the one asked; the changed phrase failing the piece checks (`checkPiece`).
3. **First changes.** `octave`: every note of one hand an octave up or down (the register concept). `widen`: one step of the melody (an interval of a second between two notes of one hand) widened to a third or more by moving its second note away within the key, never the phrase's first or last note, so the cadence stays (the steps and leaps concept). Each change names the ladder it serves; its argument is the size (the octave's direction; the widened interval).
4. **Recipes, never pieces.** A variation is kept only as its recipe (the pair or bars, the change, its argument, the seed) and rebuilt from it; it never enters the song list or the piece book, and nothing about it is saved but the recipe.
5. **The sample board** (a board tool beside the made-pair sheet): for a change and a band of ten ladder levels, twenty variations (two a level) of pairs from the shipped pieces, each written plain and changed, for the board-reviewer agent to mark FINE, WEAK or REFUSE (d262). A band is shown to a student only after its board passed (at most four of twenty refused); a refusal pattern becomes a rule of the gate or of the change, as rule 15 of core_21 did.

`AX-3 provisional:` `SMALL_HAND` (an octave), `MAX_LEDGER` (three), the board's pass line (as core_21 rule 13). TODO(R2): settle each when a board or a student first meets it.

## Slices

| Slice | What | Effort |
|---|---|---|
| 1 | The contract, the gate, `octave` and `widen`, unit tests for each refusal, the sample board and its first pass by the reviewer agent | medium |
| 2 | The concept character's warm-up reads it ([ft_1_52](ft_1_52-concept-character.md)) | small |
| 3 | `slip`: one note moved to a neighbour key, for "Ear, spot the slip" (ft_1_68, when that quest is designed) | small |

- TODO(R2): the sample board (rule 5) takes core_21's hidden controls (three plain phrases that should pass, three broken changes that should be refused); a board counts only when they are marked right.

## Acceptance criteria

- **core_19.AC1** A change returns the changed phrase with its derivation, or a refusal with its reason; the same phrase, argument and seed give the same answer (rule 1).
- **core_19.AC2** The gate refuses each case of rule 2 with its own reason, each in a unit test.
- **core_19.AC3** `octave` moves every note of one hand twelve semitones and is refused at the keyboard's edge and past the staff's ledger lines (rule 3).
- **core_19.AC4** `widen` turns exactly one second into a third or more within the key, never the first or last note, and its changed phrase's steps-and-leaps demand rises to the widened interval's level (rule 3).
- **core_19.AC5** The board tool prints twenty variations of a change and band, plain and changed (rule 5), listed in `docs/commands.md`.
- **core_19.AC6** The first board of each change passed the board-reviewer agent; its marks are named in the pull request (rule 5, d262).
