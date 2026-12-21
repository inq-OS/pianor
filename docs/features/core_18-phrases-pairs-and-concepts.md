---
id: "core_18"
title: "Phrases, pairs and concepts: what a piece says, phrase by phrase and bar by bar"
scope: "Pure core: every piece cut into phrases of two or four bars at marked parts, rests and long notes; consecutive phrases paired as question and answer where the first ends away from the home note and the second on it; equal phrases marked by a letter; a confidence per finding, unsure ones never used in play; an override in the piece's own meta file; a printed sheet of each piece's pairs. Later the concept map: the concepts found in each bar, the list from a concept to its bars, a plain page for grown-ups and the list of concept packages wanted"
effort: "medium"
status: "partly built: phrases and pairs on the grid with their two kinds (d362), letters and confidence in src/core/phrases (AC1 to AC4, AC6) and the pair sheet (AC7, tools/analysis/pair-sheet-cli.ts); the override in the meta (AC5, `pairs` in piece.meta.json, compiled into the chart); the maintainer's look is open; the concept map is stage 2 (slice 2.2)"
completeness: 40
depends_on: ["core_14", "ft_1_36", "ft_0_02"]
---
# core_18: Phrases, pairs and concepts

Stage 1 of the [concepts programme](../architect/program-concepts.md) ([d352](../decisions/game.md#d352)). Index: [FEATURES.md](FEATURES.md). The exchange ([ft_1_21](ft_1_21-challenges-with-characters.md)) asks the student's own pieces as questions and answers; this feature finds them. A piece is read the way a teacher reads it: where it breathes, which phrase asks and which one answers, which phrases are the same.

## Rules

1. **Phrases** (d362). A piece is counted in even steps of two bars, and of four, from its start; a pick-up bar is joined to the first step (d120) and bars left over at the end are left out. A step size is supported when no tie crosses a step end and either at least half of its inner step ends breathe (a rest, a long note, a marked part) or at least half of its pairs of steps begin alike (the first bar's rhythm and the direction of its steps). In a piece of one figure throughout (most of its bars begin the same way, as a run of broken chords) likeness does not count and a marked part is no breath. The phrases are the steps of two bars when supported, else of four. The melody is the right hand's play track (else the first play track); in a bar where it rests throughout and another play track plays, the melody is that track (the hands take turns). AX-3 provisional: a long note is at least two beats of the meter; a rest counts when it is at least one beat; half of the ends or of the pairs; one figure is 60% of the bars.
2. **Pairs** (d362). Pairs sit only on the grid: phrases one and two, three and four, never two and three. A pair whose first phrase ends away from the home note and whose second ends on it is a *question and answer*; any other is *how it goes on*. Two-bar questions and answers come first, then a four-bar question and answer where no pair holds its bars yet, then the pairs that go on (two bars, else four where two are not supported). Both kinds are asked in the exchange; only a question and answer serves the fork and the generator's templates. The home note is the key's tonic (the key signature and mode); a phrase's last note is the top note of its last onset. Pair ids are the piece and the bars, so a saved pair whose bars no longer form a pair is dropped quietly; one that still does keeps its days.
3. **Letters.** Equal phrases (the same pitches and lengths) share a letter (A, B, ...), first come first lettered; a pair repeated in a piece counts once.
4. **Confidence.** A pair on a supported step size is sure; on an unsupported one it is unsure, listed on the sheet only (its questions and answers, where neither size is supported). An unsure pair is never used in play. A long note off the strong beat is no breath; a strong beat is the bar's first, or its middle in a meter of four beats.
5. **Override.** A piece's meta file may carry an optional `pairs` list (question and answer bar spans); then found pairs are ignored for that piece and the listed pairs count as sure. An empty list says the piece has none. Optional, so the meta format keeps its version (d069.3).
6. **Derived, never saved.** Pairs are worked out from the chart each time, cached per piece version as `PieceTopicCache` does; no save holds them.
7. **The sheet** (d286): a tool prints each piece's pairs on the staff, with each phrase's letter, the reason of each cut and the confidence, for the maintainer or the teacher to look over.

AX-0: the pairs are the student's own repertoire, so every question asks reading what they have learned. AX-2: a wrong cut makes a wrong question, so an unsure pair stays off.

## Acceptance criteria

- **core_18.AC1** A pure core function counts a chart into phrases by rule 1: a step size supported by breaths or by likeness and not across a tie, a pick-up joined to the first phrase, and one figure throughout (the C major prelude) supporting none.
- **core_18.AC2** A pure core function pairs phrases by rule 2 on the grid (d362): never the second and third phrases; each pair marked a question and answer or how it goes on; tested on synthetic tunes and over the shipped pieces (fisherman-3 and evening-chords no longer pair bars 3 to 4 with 5 to 6), with a ratchet on how many shipped pieces give pairs.
- **core_18.AC3** Equal phrases share a letter, and a pair repeated in a piece is listed once (rule 3).
- **core_18.AC4** Every pair carries `sure` or `unsure` and the reasons of its cuts (rule 4); a function that lists the pairs for play returns sure pairs only.
- **core_18.AC5** (built: `checkPairs` in src/core/piece/compile.ts, the override in `pairsOf`; tests in src/core/phrases/phrases.test.ts) A piece meta `pairs` field overrides the found pairs (rule 5), checked by the meta schema; an override that names bars outside the piece fails `piece:lint`.
- **core_18.AC6** Every shipped piece is cut without error, in a unit test over `content/`.
- **core_18.AC7** The sheet tool prints every pair of a piece on the staff with letters, reasons and confidence (rule 7), listed in `docs/commands.md`.
- **core_18.AC8** [human] The maintainer looks over the sheets of the pieces the student knows; the sure pairs are used, the unsure ones not.

## TODO

- TODO(R2): the rest of slice 1.1: the maintainer's look at the sheets (AC8).
- TODO(R2): the sheet cannot draw a phrase with a triplet yet (the ABC writer of the importer refuses tuplets); it shows the reason in its place.
- TODO(R3): the concept map is the reflection of [program-difficulty.md](../architect/program-difficulty.md) section 4.6 (a bar matched to templates and arguments); slice 2.2 is planned on that repository, not beside it.
- TODO(R3): slice 2.2, the concept map: finer concept rules per bar (a triad, a broken chord, a scale run, a sequence, the chord a melody implies) beside the facts core_14 already finds per bar (`PIECE_FACTS`), each with a confidence; the list from a concept to every bar that holds it; a plain page for grown-ups by piece and by concept; the list of concept packages a piece on the plan lacks, with the line to order each.
