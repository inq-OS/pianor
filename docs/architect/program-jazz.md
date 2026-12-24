# Smooth jazz: jazz manouche and cool, plan and sources

The plan for jazz on the smooth side beside the beginner and classical material ([ft_1_58](../features/ft_1_58-smooth-jazz.md), [d365](../decisions/game.md#d365)): jazz manouche first, the romantic swing of the Paris guitar quintets, then the cool trumpet ballad. Both come in as **building blocks** (figures, rhythm cells, cadences, textures and harmony frames of the template repository, [core_21](../features/core_21-templates.md)) that the phrase generator, the templates and the concept characters draw on, and as **whole pieces** where the law lets them. Index: [FEATURES.md](../features/FEATURES.md).

AX-0: every idiom is played from the staff; a style is taught by the notes that make it, never by a story about it. AX-1: a swung or chromatic phrase is harder for the same reward, so it comes in where the student's levels already hold its notes. AX-3: what the maintainer has not chosen is marked `AX-3 provisional`, and what is left to do is a `TODO` tag in section 7.

## 1. Sources found (search before building)

| Source | What it holds | Licence | Use |
|---|---|---|---|
| Weimar Jazz Database, through the `jazzodata` R package (github.com/klausfrieler/jazzodata) | 456 hand-transcribed solos, 200,809 notes with onsets, beats, chords, phrases and scale degrees; 8 solos of the cool trumpeter (1954 to 1975), 54 solos of the cool style in all | MIT for the package; the solos themselves are improvisations on protected recordings | measure only, on the maintainer's computer under `private/`; the repository gets numbers and shapes of a few notes met across several players, never a solo or a phrase of one |
| Weimar Jazz Database site (jazzomat.hfm-weimar.de) | the same data as SQLite, with audio analysis | open access | not reachable from the cloud sessions' network; the package above holds the notes |
| Jazz manouche data | none open: no symbolic corpus of the quintet's solos or licks exists (searched: datasets, code hosts, music archives); the paid MIDI sets and tab books are protected | | the idioms are written by us from the style's common vocabulary (section 3) |
| The quintet guitarist's own tunes | about 130 titles credited to him alone; he died in 1953, so in the EU they are in the public domain since 2024 (life plus 70); in the US a tune published in or after 1931 stays protected 95 years from publication | EU public domain, US protected | private only (`private/pieces/`), never committed: the repository is public on a US host |
| Tunes he wrote with the violinist (Minor Swing, Djangology, Tears and about 20 more) and the tune credited to him but written by his brother | protected (the co-writers died long after) | protected | not used |
| Traditional tunes of the manouche jam (Dark Eyes, Two Guitars: in the game) and Monti's Csárdás (published 1904, its composer died in 1922: not yet written) | public domain everywhere | public domain | committed, our own arrangements; what a later arranger added to a print is left out |
| Standards of both repertoires published in or before 1930 whose writers, the lyricist too, all died over 70 years ago: Look for the Silver Lining, My Buddy, They Didn't Believe Me, Love Me or Leave Me, Rose Room (in the game); not yet written: Somebody Loves Me, My Blue Heaven, Makin' Whoopee, Avalon, Poor Butterfly, Do It Again, Indiana, Carolina in the Morning | public domain in the US and the EU | public domain | committed, melody and our own chords only, no lyrics |
| Standards of the same age with a writer who died later: Oh Lady Be Good, I Got Rhythm, But Not for Me, Embraceable You (Ira Gershwin, 1983), Honeysuckle Rose (Andy Razaf, 1973), Limehouse Blues (Douglas Furber, 1961) | in the EU a song whose words and music were written for each other is protected until 70 years after the last of its writers died (Directive 2011/77/EU), its tune too | public domain in the US only | not used |
| It Had to Be You, I'll See You in My Dreams (Isham Jones, 1956; Gus Kahn, 1941) | public domain in the US; in the EU from 2027 | | from 2027 |
| Standards public domain in the EU only (Summertime) | | EU public domain | private only |
| Just Friends (published 1931; its composer died in 1955, its lyricist Sam M. Lewis in 1959) | public domain in the US from 2027, in the EU from 2030 | | not used until 2030 |

Each piece's meta records `source` and `license` (CLAUDE.md); a private piece keeps `license: "NaN"` and its reason in its meta.

## 2. What the cool solos measure (Weimar data, 8 solos, 1,376 notes)

Against the whole database (444 solos, 193,213 notes): repeated note 6% (5%), semitone 25% (26%), whole tone 34% (28%), third 27% (26%), fourth to fifth 5% (10%), wider 1% (4%); range F3 to A5, middle G♯4; a phrase holds 14 notes at the median (13). So the cool line is **stepwise and narrow**: more whole tones, a third as many leaps of a fourth or more, one octave and a half. The chord tones 1, 3, 5 and 7 take half the notes; the fourth and the second take a fifth. Shapes of five notes met in three solos or more: the scale with a chromatic step on the way up (1, 2, 1, 2 semitones), the turn around a target (2, −2, 2, −2), descending scale runs with one chromatic step. AX-3 provisional: eight solos are few; the 54 solos of the cool style back each number.

## 3. The idioms, as building blocks

Written by us from the style's common vocabulary, each a short shape the repository can hold (a figure in steps, a cell, a cadence, a texture or a harmony frame), never a quoted phrase.

**Jazz manouche (romantic minor first)**

| Id | Idiom | Kind | Needs |
|---|---|---|---|
| M1 | The minor-sixth arpeggio: 1, ♭3, 5, 6 of a minor chord, up or down (A C E F♯ in A minor) | figure | a chromatic step (the raised sixth) |
| M2 | The diminished arpeggio over the dominant: 3, 5, 7, ♭9 (G♯ B D F over E7), falling into the minor home chord | figure | chromatic, harmonic minor |
| M3 | Approach from a half step below: the leading note into a chord tone | figure | chromatic |
| M4 | The enclosure: scale note above, half step below, target | figure | chromatic |
| M5 | The harmonic minor run, with its augmented second (F to G♯ in A minor) | figure, key | harmonic minor |
| M6 | A held line falling by half steps under the tune (C, B, B♭, A) | texture | chromatic, two voices |
| M7 | The eighth-triplet arpeggio, a sweep up the chord | figure | triplets (built, rule 16 of core_21) |
| M8 | The sweet ending on the sixth or the ninth of the major chord | cadence | none |
| M9 | The minor two-five-one frame (Bm7♭5, E7, Am6) and the turnaround through a diminished chord | harmony frame | chord symbols, harmonic minor |
| M10 | La pompe for the left hand: bass note on beats 1 and 3, a short chord on 2 and 4 | texture | left-hand chords |

**Cool (the trumpet ballad)**

| Id | Idiom | Kind | Needs |
|---|---|---|---|
| C1 | Stepwise line with one chromatic passing note | figure | chromatic |
| C2 | The turn around a target note | figure | none |
| C3 | Guide tones: the third of one chord moving to the seventh of the next | harmony frame | chord symbols |
| C4 | The late start: a phrase that begins after the beat, with a rest on beat 1 | rhythm cell | none (rest cells built) |
| C5 | The long last note and the space after it | rhythm cell, form | none |
| C6 | A narrow range: one octave and a half around the middle | company rule | none |
| C7 | Ballad and medium tempi (about 65 and 170 beats a minute in the solos) | tempo | swing feel |

Swing feel (learning catalogue C16): eighths written even and played long and short. Both styles need it.

## 4. What the engine lacks

Twenty short samples of the idioms and of lead-sheet writing were run through the game's own compiler and linter (`piece:lint`), one element each.

**Pieces: already read, drawn and played:** accidentals outside the key and courtesy naturals (chromatic approach, enclosure, harmonic minor), grace notes (optional for the student, d306), eighth and sixteenth triplets, ties across the bar line (the anticipation), a left hand of bass notes and chords (la pompe), two notes in the right hand (the falling inner line), first and second endings, a key change at a bar line, pick-up bars, slurs, trills, mordents and turns, dynamics, 12/8.

**Pieces: refused today**, in the order the styles need them:

1. **Swing feel:** no way to mark it; a tempo word (`Q:"Medium swing" 1/4=160`) is refused, and even eighths always sound even. Both styles need it (core_01, learning catalogue C16).
2. **Chord symbols** (`"Am6"`): refused. Every lead sheet has them; the harmony frames M9 and C3 need them shown (never judged at first).
3. **Staccato and accent** (`!staccato!`, `!accent!`, `.`, `>`): refused. La pompe's short chord on 2 and 4 and the swing accent on the off-beat need them.
4. **Fermata** (`!fermata!`): refused; the ballad's held last note.
5. **A tempo change inside a piece** (`Q:` mid-piece): refused; the ballad's slower ending. The importer's meter work is building the same kind of change for meters.
6. **Tuplets other than triplets** (`(5`): refused; the guitarist's fast runs. Beginner arrangements can do without them (AX-3 provisional: left out).
7. **Segno, coda, D.S. al coda**: refused; a lead sheet's road map. Can be written out in full (AX-3 provisional: written out).
8. **Slide** (`!slide!`): refused; a guitar and trumpet idiom with no piano key, left out.

**The generator** (core_21) is diatonic:

1. **Chromatic notes in made pairs:** a figure step that leaves the key by a half step, spelled by the key, for M1 to M6 and C1. The note's accidental is read on the reading ladder like any other.
2. **Harmonic minor:** a minor key with its raised seventh (rule 18 holds natural minor only).
3. **A style's weights:** a request may name a style; its templates are drawn likelier, and the company and tempo follow the style (C6, C7).
4. **Swing, chord symbols and left-hand chords** as for pieces; the hands ladder (core_22 rule 18) has levels for two and three notes at once, and the generator holds chords under the tune (core_21 rule 28).

## 5. Slices

| Slice | What | Depends on |
|---|---|---|
| 1 | This plan, the feature, the decision; the Weimar data and a measure report in `private/` on the maintainer's computer | none |
| 2 | Chromatic figure steps in the template repository and the generator (generator 1), with M1, M2, M3, M4, M5, M7, C1, C2 entered by hand, and the style named in a request (built) | core_21 |
| 3 | Harmonic minor as a key (generator 2): the raised seventh in cadences and runs, beyond M2 and M5 (built, manouche only) | slice 2 |
| 4 | Style weights (generator 3): a manouche and a cool pack drawn by the generator, swung, played as passages of First sight (built, ft_1_58 rules 4 and 4a), a by-ear board per style (read by agents, waits on ears) | slices 2, 3 |
| 5 | Swing feel (pieces 1), playback and judging; staccato, accent and fermata (pieces 3, 4) (built for pieces: core_09.AC79, AC80; made pairs of a style: slice 4) | core_01, core_09 |
| 5a | A tab reader: Guitar Pro files (built) and text tabs into notes, for the guitarist's tunes and solos found openly, kept and mined in `private/` | the importer's triplet work |
| 6 | Whole pieces (built: five standards, Dark Eyes and Two Guitars, each as a beginner's and a full version, and eight manouche studies of our own, [ft_1_58](../features/ft_1_58-smooth-jazz.md) rules 9 and 10): the public-domain tunes of section 1 as our own beginner arrangements (draft until approved, d262), the private ones in `private/pieces/`; a tempo change inside a piece (pieces 5) | slice 5; the importer's meter and triplet work |
| 7 | A manouche family of concept characters on Keri and a cool one (the border guard of cast-and-phrases is the jazz character already) | slice 4, the concept-character stages |
| 8 | Chord symbols (pieces 2), la pompe, guide tones | hands ladder |
| 9 | A style course each (ft_Y_22): manouche built (ft_1_58 rule 11), cool to come | slices 4 to 8 |

Every slice that adds or changes a musical element runs the auto-player sweep before its pull request (the `check-musical-element` skill).

## 6. Measures

- A style pack is in when its by-ear board passes (no more than four of twenty refused, core_21 rule 13) and a reviewer agent reading the pairs calls them of the style.
- The cool pack's made pairs match section 2 within a few points: whole tones above semitones, leaps of a fourth or more under one in ten, range within an octave and a half.

## 7. Open

- The guitarist's own ballads come first (Nuages, Manoir de mes rêves, Anouman), kept private; arranged once the importer's triplet work is in, from tabs or recordings so the melodies are exact.
- AX-3 provisional: swing ratio 2 to 1 for every tempo; real players swing less at speed ([core_09](../features/core_09-notation-growth.md) keeps the work).
- IDEA: the student plays the pump (bass note, then chord) under a character's tune, then the two swap, in the manouche style; the turns of an exchange shrink from four bars to two to one and end on the close played three times together.
