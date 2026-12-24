---
id: "ft_1_70"
title: "Character voices: the traits of a set of pieces given to a character"
scope: "A character's voice: the musical traits a set of pieces shares (its own tunes and the pieces that fit it), found by six analysers, kept as a voice pack and drawn by the phrase generator, so each character's made phrases sound like its music inside the student's levels and its concept; a phrase now and then quotes a voice's piece and the character names it; asked how it plays, the character tells its traits and the history and artists of its pieces; one real player's style is the same engine on that player's pieces"
effort: "large"
status: "two voices built from tunes to game: packs mined from 25 sea songs and 27 old folk tunes, the generator mixing them with the books, a program naming the right character about nine times in ten from eighth notes on; the oak spirit and the fisherman each ask in their own; home notes other than C and A, motif moves, quotes, the talk, the dashboard and the border guard not built; nobody has listened yet"
completeness: 38
depends_on: ["core_21", "ft_1_22", "ft_1_50", "ft_1_58"]
---
# ft_1_70: Character voices

Release R2. Index: [FEATURES.md](FEATURES.md). Decision: [d375](../decisions/game.md#d375). Method, sources and measures: [program-voices.md](../architect/program-voices.md). The cast and the character rules: [cast-and-phrases.md](../architect/cast-and-phrases.md); the concepts each character carries: [program-concepts.md](../architect/program-concepts.md) section 8. What a character hums in the background, from the same tunes: [ft_1_82](ft_1_82-characters-hum.md).

AX-0: a voice changes how a character's phrases sound, never what they ask; the student reads and plays the same demand, and meets real music through it. AX-1: a voice never raises a level. AX-3: every number below is provisional.

## Rules

1. **A voice comes from a set of pieces:** the character's own tunes and the pieces the maintainer adds that fit it, each following the character rules (public domain or CC0, its source named). The one exception is one player's style (rule 8): a set with pieces protected outside the EU stays private (d365). The first sets: the fisherman's sea songs and regilaul lines, the oak spirit's old folk tunes, the border guard's public-domain jazz tunes with the hand-entered manouche figures of ft_1_58. A set is a tunebook, `content/voices/<id>/tunes.abc`: per tune its id, its source, its licence and the key it stands in; `npm run voices:build` reads it into the pack, and a test holds the two together. One song under two names is refused, by its runs of eight notes.
2. **The concept says what a phrase asks, the voice how it sounds.** The concept and the student's levels set the demand as now (core_21 rule 26); the voice sets the weights, motifs, signatures and endings inside it. A character with no voice draws the same phrases as before.
   - **How it is drawn** (`voicedPool`, `src/core/voices/`; core_21 rule 37): each template's chance is mixed, `VOICE_RULES.share` of the voice's to the rest of the books'; a shape the voice plays more than the books and the other voices gains by that much; among 48 tunes the one whose moves between degrees the voice likes is likelier; minor keys come as often as the set has them; a phrase ends on a note on the beat.
   - **The load stays:** the pairs kept are those nearest the usual load of plain pairs at the same request.
   - `VOICE_RULES.share` is 0.75 (AX-3 provisional, on the System config page). The played question it waits for: does the student take a character's phrases right first time as often as plain ones at the same level, and can they say who asked with the picture hidden?
   - A made question says its voice and share, and the saved exchange turn keeps both (`made.voice`, `made.voiceShare`), so play can be compared by voice.
3. **The voice pack** (`content/voices/<id>.json`, with a `schemaVersion`) holds what the analysers found, never the music. Now: cells, figures, forms and cadences with the tunes they are met in and their lift over the books and the other voices, the moves from degree to degree, and the colours, how many tunes stand on each of the seven modes from Lydian to Locrian (never a major or minor flag, so a mood can move along them). Planned: traits in words, signatures, motif moves and model counts. The character file names it in an optional `voice` field (additive, d069.3). A set with protected pieces (one player's tabs, d365) builds a private pack under `private/`; its public pack holds no notes of a piece longer than a shape of at most `VOICE_RULES.publicShapeNotes` notes (AX-3 provisional 5) met in at least three pieces, beside its traits, targets and counts.
4. **Its traits set it apart:** a character's set is compared with the books and with every other character's set, so its traits are what distinguishes it (`npm run voices:measure` prints them and how often the right character is named). The readable classifier names the right character for most of its made phrases.
5. **Quotes are welcome:** now and then (`VOICE_RULES.quoteShare`, AX-3 provisional 1 phrase in 8) a made phrase quotes a short, recognisable bit of one of its voice's pieces (`VOICE_RULES.quoteNotes`, at most 6 notes), so the student meets the real tune; the phrase records the piece it quotes. Outside a quote no made phrase repeats more of a voice's piece than the copy length (`VOICE_RULES.copyNotes`, MaxOrder, AX-3 provisional 7 notes, never below `quoteNotes`; at 6, up to a third of simple phrases share a run with some tune, plain ones as often). A test holds the shipped voices below 8 notes; the guard while drawing is not built. A quote from a private piece stays on the player's computer.
6. **The character tells about it when asked:** a "How do you play?" choice in its talk names its voice's traits in words a young student reads, and the history and the artists behind its pieces; a tune it was humming it names when pressed (built, [ft_1_82](ft_1_82-characters-hum.md) rule 10), and after a quote in its question it names the piece and who made it. The lines follow the character rules (true, no praise, no quiz) and go through string keys.
7. **Customisable:** the admin's character dashboard (ft_1_50) shows a character's voice (its pieces, its traits and a board of sample phrases); adding or removing a piece previews the new phrases before it is saved (d286). A teacher can turn a character's voice off per player, and the quote share is on the System config page.
8. **One player's style** is the same engine on one player's pieces (the guitarist's tabs of ft_1_58): a private voice built on the maintainer's computer, given to the border guard or kept for a style course (ft_Y_22).

## Slices

Each slice puts something in the game that can be heard, and the analysers come where a slice needs them. The motif measure and the motif layer every voice stands on are core_21 rule 29.

| Slice | What | State |
|---|---|---|
| 1 | Two characters who sound different: two sets of tunes, the packs, the mixed draw, the measure of who is who, the oak spirit asking in its voice | built |
| 2 | Home notes other than C and A: a phrase on D, F or G with the white keys (Dorian, Lydian, Mixolydian), so the first levels, where only C major fits the hand, can tell the characters apart, and a mood can move along the colours (ft_1_73) | next, large |
| 3 | The second character asks: the fisherman, met round the island (d376), asks note values (`content/concepts/note-values.json`, ft_1_52) in his sea songs' voice | built |
| 4 | Motif moves and signatures: how a voice brings a figure back, and its own endings in place | medium |
| 5 | Quotes with their piece's name, and the copy guard while drawing | medium |
| 6 | "How do you play?" and "What was that?" in each character's talk | small |
| 7 | The voice on the character dashboard, with the preview and the teacher's switch (ergonomics review) | medium |
| 8 | The border guard: the pattern miner, checked by finding the hand-entered manouche figures again | medium |
| 9 | The prediction model and each voice's own share by leaving tunes out | medium |
| 10 | One player's style: the guitarist's private voice from the tabs, with the public pack's test | small |

- **How the first two sound** (`voices:measure`, 576 phrases over four seeds): a program taught only the tunes names the right character for 92 in 100 phrases with eighth or dotted notes and 72 in 100 at the first notes, where chance is 50. The phrases are about as good as plain ones, not better: two reviewer agents, blind and from the notes only, gave voiced phrases 3.5 of 5 and plain ones 3.5 (24 and 18 phrases). A third, on an earlier draw, named the right character for 16 of 24, with 6 undecided. Nobody has listened yet.
- **The fisherman's questions** were made and held to their band at all 17 levels of the note values (three seeds a level, for no known student and for a young one; 0.2 to 2.7 s each on the cloud machine), and two reviewer agents, half of the board each, refused none of its one question a level and called four weak (`made-pair-sheet-cli values --board --voice fisherman`, seed `sea-values-1`): notes read, nothing heard.
- NEEDS-HUMAN: listen to the oak spirit's exchange on the knoll and say whether it sounds like old folk music (AC7).
- TODO(R2): a voiced question takes three to four times as long to make as a plain one (0.2 s at the first notes, 0.8 with eighths, 2.4 with dotted notes on the cloud machine); they are made ahead and the book's pairs stand in until then. Share the plain draws of `voicedPool` between the questions of one visit.
- TODO(R2): the oak spirit's nine Dorian tunes are drawn in natural minor until slice 2.
- NEEDS-HUMAN: regilaul lines for the fisherman wait for permission: no melodies free to use were found ([the research library](../knowledge/research-library.md)). A letter to the Estonian Folklore Archives could ask for some twenty old song lines with their notes.
- IDEA: two voices in one phrase when characters stand together as a party.

## Acceptance criteria

- **ft_1_70.AC1** A character's made phrases keep its concept and the student's levels, and their profile is nearer its voice's set than plain made phrases are (built).
- **ft_1_70.AC2** A character with no voice draws the same phrases as before (built).
- **ft_1_70.AC3** The readable classifier names the right character for at least 7 in 10 made phrases at the same levels (AX-3 provisional; built for note values from eighths on, first notes wait for slice 2).
- **ft_1_70.AC4** Over a sample of made phrases the share that quote is within 5 points of `quoteShare`, each quote is at most `quoteNotes` notes of a voice's piece and names it, and no other phrase repeats more than `copyNotes` notes of any piece of its set (slice 5).
- **ft_1_70.AC5** The public pack of a set with protected pieces holds no shape longer than `publicShapeNotes` notes or met in fewer than three pieces, and the private pack and set stay under `private/` (slice 10).
- **ft_1_70.AC6** Asked "How do you play?", a character with a voice names its traits and the history and artists of its pieces; after a quote, "What was that?" names the piece (slice 6).
- **ft_1_70.AC8** Adding or removing a piece of a voice on the character dashboard shows the new voice's sample phrases before it is saved, and a teacher's off switch makes that player's character draw plain phrases (slice 7).
- **ft_1_70.AC9** (built, `tests/e2e/exchange.spec.ts`) A student who knows the fisherman reaches his exchange from the menu; two of its questions are made in his voice at the student's level of the note values and the next one, and a won one gives his prize.
- **ft_1_70.AC7** The by-ear board of each voice passes, and a listener tells the characters apart [human].
