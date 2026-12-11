---
id: "core_18"
title: "Phrases, pairs and concepts: what a piece says, phrase by phrase and bar by bar"
scope: "Pure core: every piece cut into phrases of two or four bars at marked parts, rests and long notes; consecutive phrases paired as question and answer where the first ends away from the home note and the second on it; equal phrases marked by a letter; a confidence per finding, unsure ones never used in play; an override in the piece's own meta file; a printed sheet of each piece's pairs. Later the concept map: the concepts found in each bar, the list from a concept to its bars, a plain page for grown-ups and the list of concept packages wanted"
effort: "medium"
status: "partly built: phrases, pairs, letters and confidence in src/core/phrases (AC1 to AC4, AC6) and the pair sheet (AC7, tools/analysis/pair-sheet-cli.ts); the override in the meta and the maintainer's look are open; the concept map is stage 2 (slice 2.2)"
completeness: 40
depends_on: ["core_14", "ft_1_36", "ft_0_02"]
---
# core_18: Phrases, pairs and concepts

Stage 1 of the [concepts programme](../architect/program-concepts.md) ([d352](../decisions/game.md#d352)). Index: [FEATURES.md](FEATURES.md). The exchange ([ft_1_21](ft_1_21-challenges-with-characters.md)) asks the student's own pieces as questions and answers; this feature finds them. A piece is read the way a teacher reads it: where it breathes, which phrase asks and which one answers, which phrases are the same.

## Rules

1. **Phrases.** A piece is cut into phrases of two or four bars; a pick-up bar is joined to the first (d120). A cut falls at a marked part (a song's part, [ft_1_36](ft_1_36-songs.md)), after a rest, or after a long note; never inside a tie. The melody is the right hand's play track (else the first play track); in a bar where it rests throughout and another play track plays, the melody is that track (the hands take turns). A stretch between cuts of one or three bars joins the next while it stays at four bars or fewer; a stretch that cannot make two or four bars is left out. AX-3 provisional: a long note is at least two beats of the meter; a rest counts when it is at least one beat. TODO(R2): settle on the printed sheets of the pieces the student knows.
2. **Pairs.** Two consecutive phrases of equal length form a pair only where the first ends away from the home note and the second ends on it. The home note is the key's tonic (the key signature and mode); a phrase's last note is the top note of its last onset. Phrases that do not pair are left out.
3. **Letters.** Equal phrases (the same pitches and lengths) share a letter (A, B, ...), first come first lettered; a pair repeated in a piece counts once.
4. **Confidence.** A pair is sure when both its cuts fall at a marked part or a rest, or at a long note on a strong beat; else it is unsure. An unsure pair is never used in play; it only shows on the sheet. A strong beat is the bar's first, or its middle in a meter of four beats. AX-3 provisional: the line between sure and unsure. TODO(R2): settle on the sheets.
5. **Override.** A piece's meta file may carry an optional `pairs` list (question and answer bar spans); then found pairs are ignored for that piece and the listed pairs count as sure. An empty list says the piece has none. Optional, so the meta format keeps its version (d069.3).
6. **Derived, never saved.** Pairs are worked out from the chart each time, cached per piece version as `PieceTopicCache` does; no save holds them.
7. **The sheet** (d286): a tool prints each piece's pairs on the staff, with each phrase's letter, the reason of each cut and the confidence, for the maintainer or the teacher to look over.

AX-0: the pairs are the student's own repertoire, so every question asks reading what they have learned. AX-2: a wrong cut makes a wrong question, so an unsure pair stays off.

## Acceptance criteria

- **core_18.AC1** A pure core function cuts a chart into phrases by rule 1: example bars where a cut must fall (a marked part, a rest, a long note) and must not (inside a tie, inside a two-bar phrase), a pick-up joined to the first phrase.
- **core_18.AC2** A pure core function pairs phrases by rule 2; a question ending on the tonic, or an answer ending off it, gives no pair; phrases of unequal length give no pair.
- **core_18.AC3** Equal phrases share a letter, and a pair repeated in a piece is listed once (rule 3).
- **core_18.AC4** Every pair carries `sure` or `unsure` and the reasons of its cuts (rule 4); a function that lists the pairs for play returns sure pairs only.
- **core_18.AC5** A piece meta `pairs` field overrides the found pairs (rule 5), checked by the meta schema; an override that names bars outside the piece fails `piece:lint`.
- **core_18.AC6** Every shipped piece is cut without error, in a unit test over `content/`.
- **core_18.AC7** The sheet tool prints every pair of a piece on the staff with letters, reasons and confidence (rule 7), listed in `docs/commands.md`.
- **core_18.AC8** [human] The maintainer looks over the sheets of the pieces the student knows; the sure pairs are used, the unsure ones not.

## TODO

- TODO(R2): the grid rule and the second kind of pair (d362), replacing rules 1, 2 and 4: phrases counted in even steps of two bars, and of four, from the start (after a pick-up); a step is supported when no tie crosses a step end and either half of the step ends have a breath (a rest, a long note, a marked part) or paired phrases begin alike; pairs only on the grid (phrases one and two, three and four); two-bar pairs first, a four-bar question and answer kept where no two-bar answer lies inside it; each pair marked question-and-answer or how-it-goes-on. Tests named for the behaviour on the two pieces that pair bars 3 to 4 with 5 to 6 today; the number of pieces that give pairs becomes a ratchet.
- TODO(R2): the rest of slice 1.1: the override in the meta (rule 5, AC5), then the maintainer's look at the sheets (AC8).
- TODO(R2): the sheet cannot draw a phrase with a triplet yet (the ABC writer of the importer refuses tuplets); it shows the reason in its place.
- TODO(R3): the concept map is the reflection of [program-difficulty.md](../architect/program-difficulty.md) section 4.6 (a bar matched to templates and arguments); slice 2.2 is planned on that repository, not beside it.
- TODO(R3): slice 2.2, the concept map: finer concept rules per bar (a triad, a broken chord, a scale run, a sequence, the chord a melody implies) beside the facts core_14 already finds per bar (`PIECE_FACTS`), each with a confidence; the list from a concept to every bar that holds it; a plain page for grown-ups by piece and by concept; the list of concept packages a piece on the plan lacks, with the line to order each.
