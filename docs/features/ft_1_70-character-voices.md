---
id: "ft_1_70"
title: "Character voices: the traits of a set of pieces given to a character"
scope: "A character's voice: the musical traits a set of pieces shares (its own tunes and the pieces that fit it), found by six analysers, kept as a voice pack and drawn by the phrase generator, so each character's made phrases sound like its music inside the student's levels and its concept; a phrase now and then quotes a voice's piece and the character names it; asked how it plays, the character tells its traits and the history and artists of its pieces; one real player's style is the same engine on that player's pieces"
effort: "large"
status: "planned: this file and the plan (program-voices.md); the motif measure and layer it stands on are core_21 rule 29"
completeness: 2
depends_on: ["core_21", "ft_1_22", "ft_1_50", "ft_1_58"]
---
# ft_1_70: Character voices

Release R2. Index: [FEATURES.md](FEATURES.md). Decision: [d375](../decisions/game.md#d375). Method, sources and measures: [program-voices.md](../architect/program-voices.md). The cast and the character rules: [cast-and-phrases.md](../architect/cast-and-phrases.md); the concepts each character carries: [program-concepts.md](../architect/program-concepts.md) section 8.

AX-0: a voice changes how a character's phrases sound, never what they ask; the student reads and plays the same demand, and meets real music through it. AX-1: a voice never raises a level. AX-3: every number below is provisional.

## Rules

1. **A voice comes from a set of pieces:** the character's own tunes and the pieces the maintainer adds that fit it, each following the character rules (public domain or CC0, its source named). The one exception is one player's style (rule 8): a set with pieces protected outside the EU stays private (d365). The first sets: the fisherman's sea songs and regilaul lines, the oak spirit's old folk tunes, the border guard's public-domain jazz tunes with the hand-entered manouche figures of ft_1_58.
2. **The concept says what a phrase asks, the voice how it sounds.** The concept and the student's levels set the demand as now (core_21 rule 26); the voice sets the weights, motifs, signatures and endings inside it. A character with no voice draws the same phrases as before.
3. **The voice pack** (`content/voices/<id>.json`, with a `schemaVersion`) holds what the analysers found, never the music: traits, profile targets, figures, cells and endings with their support, signatures, motif moves and model counts. The character file names it in an optional `voice` field (additive, d069.3). A set with protected pieces (one player's tabs, d365) builds a private pack under `private/`; its public pack holds no notes of a piece longer than a shape of at most `VOICE_RULES.publicShapeNotes` notes (AX-3 provisional 5) met in at least three pieces, beside its traits, targets and counts.
4. **Its traits set it apart:** a character's set is compared with the books and with every other character's set, so its traits are what distinguishes it. The readable classifier names the right character for most of its made phrases.
5. **Quotes are welcome:** now and then (`VOICE_RULES.quoteShare`, AX-3 provisional 1 phrase in 8) a made phrase quotes a short, recognisable bit of one of its voice's pieces (`VOICE_RULES.quoteNotes`, at most 6 notes), so the student meets the real tune; the phrase records the piece it quotes. Outside a quote no made phrase repeats more of a voice's piece than the copy length (`VOICE_RULES.copyNotes`, MaxOrder, AX-3 provisional 6 notes, never below `quoteNotes`). A quote from a private piece stays on the player's computer.
6. **The character tells about it when asked:** a "How do you play?" choice in its talk names its voice's traits in words a young student reads, and the history and the artists behind its pieces; after a quote, "What was that?" names the piece and who made it. The lines follow the character rules (true, no praise, no quiz) and go through string keys.
7. **Customisable:** the admin's character dashboard (ft_1_50) shows a character's voice (its pieces, its traits and a board of sample phrases); adding or removing a piece previews the new phrases before it is saved (d286). A teacher can turn a character's voice off per player, and the quote share is on the System config page.
8. **One player's style** is the same engine on one player's pieces (the guitarist's tabs of ft_1_58): a private voice built on the maintainer's computer, given to the border guard or kept for a style course (ft_Y_22).

## Slices

The motif measure and the motif layer every voice stands on are core_21 rule 29 (built; its open TODO there).

| Slice | What | Effort |
|---|---|---|
| 0 | This file and the plan (built) | small |
| 1 | Units, the profile and the distinctive-pattern miner, the books and the other characters as anticorpus; the miner finds the hand-entered manouche figures again | medium |
| 2 | The voice pack format, its public-tier test, signatures and the character's `voice` field | small |
| 3 | The prediction model and the mixing weight by leaving pieces out, kept low for small sets | medium |
| 4 | The generator draws a character's phrases in its voice: mixed weights, signatures in place, its motif moves, quotes and the copy guard | medium |
| 5 | The readable classifier, each voice's traits, the which-character measure | small |
| 6 | The first voices: fisherman, oak spirit, border guard; a by-ear board each | small |
| 7 | "How do you play?" and "What was that?" in each character's talk | small |
| 8 | The voice on the character dashboard, with the preview and the teacher's switch (ergonomics review) | medium |
| 9 | One player's style: the guitarist's private voice from the tabs | small |

- TODO(R2): regilaul and old folk-tune sets for the fisherman and the oak spirit: search public-domain archives first (`search-before-building`), each piece's source and licence recorded.
- IDEA: two voices in one phrase when characters stand together as a party.

## Acceptance criteria

- **ft_1_70.AC1** A character's made phrases keep its concept and the student's levels, and their profile is nearer its voice's set than plain made phrases are (slice 4).
- **ft_1_70.AC2** A character with no voice draws the same phrases as before (slice 4).
- **ft_1_70.AC3** The readable classifier names the right character for at least 7 in 10 made phrases at the same levels (AX-3 provisional; slice 5).
- **ft_1_70.AC4** Over a sample of made phrases the share that quote is within 5 points of `quoteShare`, each quote is at most `quoteNotes` notes of a voice's piece and names it, and no other phrase repeats more than `copyNotes` notes of any piece of its set (slice 4).
- **ft_1_70.AC5** The public pack of a set with protected pieces holds no shape longer than `publicShapeNotes` notes or met in fewer than three pieces, and the private pack and set stay under `private/` (slice 2).
- **ft_1_70.AC6** Asked "How do you play?", a character with a voice names its traits and the history and artists of its pieces; after a quote, "What was that?" names the piece (slice 7).
- **ft_1_70.AC8** Adding or removing a piece of a voice on the character dashboard shows the new voice's sample phrases before it is saved, and a teacher's off switch makes that player's character draw plain phrases (slice 8).
- **ft_1_70.AC7** The by-ear board of each voice passes, and a listener tells the characters apart [human] (slice 6).
