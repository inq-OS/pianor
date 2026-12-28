# Character voices: plan, method and measures

The plan for [ft_1_70](../features/ft_1_70-character-voices.md) ([d375](../decisions/game.md#d375)): a set of pieces is read, the musical traits it shares are found, and they are given to a character as its voice, which the phrase generator ([core_21](../features/core_21-templates.md)) draws its phrases in. One real player's style ([ft_1_58](../features/ft_1_58-smooth-jazz.md)) is the same engine on that player's pieces. Index: [FEATURES.md](../features/FEATURES.md).

The outside review measured why this is needed: made pairs at the exact demand of book pairs fit the key as well as the books (0.61 both) but kept no motif, and a simple classifier told them apart 97 times in 100; manouche pairs were plain pairs with one figure. The motif measure and the motif layer are core_21 rule 29; a voice builds on them.

**Built** (`src/core/voices/`, `tools/voices/`): the first two sets, their packs of counts, lifts, degree moves and colours, the mixed draw, and measures M3 and M4 by `npm run voices:measure`. What it taught:

- Counts alone barely tell two characters apart. The **moves from degree to degree** do most of the work; choosing the likeliest moves also makes a phrase step more and leap less than its tunes do.
- A voice drags the load of a level along (folk tunes are plainer than the books), so the pairs are held to the usual load of plain ones.
- A voice's share of repeated rhythms in neighbouring bars is lower than the books', so motif shares are left to the motif moves (A4).
- With five notes from C to G in quarters, little is left to tell characters apart but the home note, so other home notes come before finer analysis.

## 1. Representation

Every analyser reads the music through the same **viewpoints** (Conklin and Witten's multiple-viewpoint models): interval, scale degree (chromatic notes marked), chord degree where chords are known, duration and the ratio to the previous gap, place in the bar, place in the phrase, and linked pairs of these (interval with duration is a figure). Phrases are cut by core_18; each phrase is then split into **units** after Frieler and Pfleiderer's midlevel analysis (line, lick, melody, rhythm, quote, expressive, void) by a few rules on length, step share, range and repeated notes. Any chart enters: a piece, an import, a tab.

## 2. The six analysers

Each reads the voice's set and its anticorpus: the teaching books plus every other character's set, so the traits are what sets this character apart (a player's style also takes the Weimar solos, for what sets the player apart from jazz in general).

| Analyser | Finds | Rests on |
|---|---|---|
| A1 Profile | Shares per viewpoint (steps, leaps, chromatic notes, chord tones on beats, lengths, range, unit kinds), set against the anticorpus | program-jazz section 2 did this for the cool style |
| A2 Distinctive patterns | Patterns of 3 to 6 notes met in at least 3 pieces of the set and clearly more frequent there than in the anticorpus; only the most general one of a family kept | Conklin 2010 |
| A3 Signatures | Families of near-equal distinctive patterns tied to a place in the phrase (the last bar, the pick-up), with their allowed change | Cope, Experiments in Musical Intelligence |
| A4 Motif moves | How a figure returns inside a phrase (exactly, a step higher or lower, same rhythm with new notes, inverted, new ending), the gaps between returns, which move follows which | Norgaard 2014 (82.6% of Parker's notes begin a four-interval pattern of his); Givan 2009 on Reinhardt's formulas |
| A5 Readable classifier | A small tree and rule list that tell the set from the anticorpus; its best rules are the voice's named traits, which the character tells when asked | Herremans, Martens and Sörensen 2016 |
| A6 Prediction model | Variable-order prediction over the viewpoints; bits per note of a phrase in this voice; sets the mixing weight | Conklin and Witten 1995; Pearce's IDyOM (built small in TypeScript, as chain.ts was) |

## 3. The voice pack

One JSON file per voice, `content/voices/<id>.json`, with a `schemaVersion`: traits (A5), profile targets (A1), figures, cells and endings with support, ratio and stated demand (A2, core_21 rule 26), signatures (A3), motif moves (A4), model counts and the mixing weight (A6), and provenance as counts only. The jazz cells written by hand (ft_1_58 rule 1) enter with "entered by hand" as their source. A set with protected pieces builds a private pack under `private/`; its public pack holds only shapes of a few notes met in at least three pieces, held by a test (d365).

## 4. Generation: plan, then fill

The constrained chain stays the engine (Pachet, Roy and Barbieri 2011: exact sampling under constraints), so every voice rule is a weight or a constraint:

1. Plan the form and the motif: core_21 rule 29's motif, with the voice's motif moves in place of the books'.
2. Place the voice's signatures at their usual place, as fixed bars, and now and then a quote (ft_1_70 rule 5).
3. Fill with mixed weights: (1 − w) × books + w × voice, backing off to the books where the voice has seen too little; w is one guessed share for every voice now (`VOICE_RULES.share`), later the value from 0.1 to 0.9 that best predicts each piece of the set left out in turn (A6), so a small set weighs little.
4. Check as now: the student's levels, the concept, keyboard and hand, cadences, the dull-tune rules, and the copy guard (no run longer than the copy length from any piece of the set outside a quote; Papadopoulos, Roy and Pachet 2014, MaxOrder).

## 5. Measures

| # | Check | Passes when |
|---|---|---|
| M1 | Pattern recall | At least 10 of the 14 riffs over a minor sixth chord in `content/solo/manouche-cells.json` are among A2's top patterns on the border guard's set |
| M2 | Prediction | The voice model predicts each left-out piece of its set better than the books' model |
| M3 | Profile | A character's made phrases are nearer its set than plain made phrases, on every viewpoint its traits name |
| M4 | Which character | The readable classifier names the right character for most made phrases at the same levels |
| M5 | Quotes and copying | Quotes come at about their share and name their piece; nothing else passes the copy length |
| M6 | By ear | A by-ear board per voice (core_21 rule 13); once, a teacher tells the characters apart blind (needs a person) |

The board-reviewer agent counts only with core_21's hidden controls: blind, it told made from book phrases 7 times in 20.

## 6. Sources

- Conklin 2010, discovery of distinctive patterns in music (Intelligent Data Analysis 14(5)), doi 10.3233/IDA-2010-0438.
- Conklin and Witten 1995, multiple viewpoint systems for music prediction (Journal of New Music Research).
- Pearce, IDyOM: code.soundsoftware.ac.uk/projects/idyom-project.
- Cope, Experiments in Musical Intelligence.
- Frieler, Pfleiderer, Zaddach and Abeßer 2016, midlevel analysis of monophonic jazz solos (Musicae Scientiae 20(2)).
- Norgaard 2014, how jazz musicians improvise (Music Perception 31(3)).
- Givan 2009, The Music of Django Reinhardt.
- Herremans, Martens and Sörensen 2016, composer classification models for music-theory building (Computational Music Analysis).
- Pachet, Roy and Barbieri 2011, finite-length Markov processes with constraints (IJCAI).
- Papadopoulos, Roy and Pachet 2014, avoiding plagiarism in Markov sequence generation (AAAI).
