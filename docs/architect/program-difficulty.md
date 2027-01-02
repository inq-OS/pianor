# Difficulty, ladders and the phrase bank: research and plan

How the game knows how hard a phrase or a piece is, how it makes phrases for every level of every concept ladder ([d355](../decisions/game.md#d355)), and how both are trusted when nobody on the project grades music by eye or ear. It joins the difficulty estimator ([core_08](../features/core_08-difficulty-estimator.md)), the evaluation of plays ([core_12](../features/core_12-evaluation-and-curriculum.md)), phrases and the concept map ([core_18](../features/core_18-phrases-pairs-and-concepts.md)), the generators ([ft_0_12](../features/ft_0_12-generators.md), [ft_1_49](../features/ft_1_49-first-sight.md)) and the concept characters ([program-concepts.md](program-concepts.md), [pillars.md](pillars.md) section 5). What is built of it, and where the build differs from this plan, is in section 6.1; the measurement of section 2 is the bench (core_08 rule 16). Index: [README.md](README.md).

AX-0: a grade exists so the student reads and plays the right next thing. AX-1: where a number is unsure, the harder reading is served and the reward stays the careful one. AX-2: a grade is a measured fact or it is marked provisional; no grade is shown as a fact on a guess. AX-3: every number below is `AX-3 provisional` until its check in section 5 has run.

## 1. The findings in short

1. **No published grader works at the beginner end.** The best models name the right one of nine publisher levels for about four pieces in ten, and within one level for almost nine in ten; on short fragments they fall to two in ten. None was tested on first-year music or on phrases of two to four bars. There is nothing to borrow; the game needs its own evidence.
2. **Today's estimator orders a whole method book well and its first book poorly.** Against the composer's own order of a graded collection it ranks 86 pairs in 100 right over all six books, the same as counting notes. In the first book it ranks 64 in 100 right, below counting notes. Refitting only the weights of the features it already has lifts that to 81 in 100 on pieces held out (section 2).
3. **Its heaviest weight points the wrong way at the start.** The share of notes played with both hands sounding is weighted highest, and in the first book of that collection it falls as the pieces get harder: both hands in unison is where that method begins. What makes hands hard is how they move against each other, not that both sound.
4. **Difficulty is two questions.** What must the student know to read and play this (which notes, values, keys, hand shapes), and how hard is it once all of that is known (speed, leaps, shifts, coordination, length). The first is a fact found by rule and needs no weights; the second is a number that needs fitting. The ladders of d355 already are the scale for the first.
5. **A level is true by construction.** A phrase for level 12 of a ladder holds only what the ladder allows up to 12 and shows the thing level 12 adds. No scorer decides that, so fifty levels stay consistent without anyone grading fifty levels.
6. **The labels that exist for free are the page order of old teaching books.** Over six hundred pieces by teachers of the nineteenth century, all in the public domain, each book ordered from easy to hard by its author (section 3.2). They can be shipped, fitted on and cut into phrases, so one transcription pays four times: labels, real phrases for the characters, material for the generator, and the measure of what real beginner music looks like.
7. **Generating to rules and scoring is what works.** The learned generators in print label their own output with a classifier and check the result with the same classifier; shipped sight-reading products describe plain parameters per level. The plan of the generator spike holds, with the level set by hard rules and only the load scored, and the maintainer's rule gives it its shape (4.6): a repository of templates, concepts that constrain them, and reflection that reads written music back into them.
8. **Play data from one home cannot grade items.** Rating an item from answers needs about a hundred players. One student's log can test whether the grades predict where mistakes fall, and it drives that student's own levels.
9. **The scale is pinned by anchor pieces** (section 5.4, the maintainer's rule): at every major step a few well-known pieces whose difficulty is established outside the game must be graded where that knowledge puts them, and whatever lands far from its label is looked at one by one. The books give order inside a book; the anchors tie every book to one scale.
10. **Some things only a trained person can check** (section 5.3): the order of a ladder where the books disagree, fingering for a small hand, and whether a made tune is worth practising.

## 2. Today's estimator, measured

The Rules model of core_08 (`difficultyOf`, the weights as they are) scored the 147 pieces of an open research set of a progressive collection in six books whose composer numbered them from easiest to hardest. The scores stay private: the music is still in copyright in some countries, so no file of it is committed and no model fitted on it ships. The table says how often the harder of two pieces, by the composer's number, also got the higher value (0.50 is a coin).

| Pieces | Today's score | Notes counted | Bars counted | Today's features, weights refitted, on pieces held out |
|---|---|---|---|---|
| all six books (147) | 0.86 | 0.86 | 0.79 | not run |
| books 1 to 3 (91) | 0.82 | 0.80 | 0.68 | 0.86 |
| books 1 and 2 (62) | 0.77 | 0.77 | 0.66 | 0.85 |
| book 1 (36) | 0.64 | 0.67 | 0.65 | 0.81 |

- Over the whole range the rank correlation is 0.90, in line with the 0.86 the set's authors report for a neural model on fingering features. Counting notes reaches 0.89, so the features add almost nothing there: length carries a whole method.
- In the first book the score does no better than counting notes. The single features that order it are rhythm (0.74 alone) and leaps (0.69). The hands-together share is at 0.30, far below a coin: it runs backwards. Range and position shifts carry nothing there.
- Refitted by the method of section 4.4, on four folds and tested on the fifth, the same features reach 0.81 in book 1. The fit puts position shifts and the hands-together share at or near zero and raises rhythm, leaps, accidentals and chord notes.
- The first pieces of the collection (eight bars, both hands in unison, five notes) are proposed at 11 to 18 of the Beginner grade's 20 points, steps 6 to 9 of d138. The bottom of the scale is too high for music with both hands.
- Limits of this measurement: one composer with a style of its own; scores read by a machine from print, and the importer simplified something in 83 of the 147; a composer's order groups pieces by topic and is not strict; one run, one split. It is a first number, not a verdict, and the refit is not accepted from it.

- The bench prints this table, every feature's own column and the outliers again: `npx tsx tools/analysis/bench-cli.ts --mikrokosmos <folder>` on the set's folder in `private/` (core_08 rule 16). Its numbers differ from the first run's by a hundredth or two (ties now count half). Its first outliers are pieces of the last books that change meter often: the structure part, not a fault of reading.
- The hands-together share is replaced by how the hands move (section 4.4, core_08 rule 2), weighted by the order of 4.4 and not fitted. On the same set the score's pairwise accuracy rises to 0.72 in book 1 (counting notes 0.67), 0.82 in books 1 and 2, 0.87 over all six books. In book 1 the parallel share runs backwards as the old one did (0.26: unison is where that method starts, so it is weighted least); over a held note, contrary and two rhythms each run forwards (0.72, 0.68, 0.71). The weights stay `AX-3 provisional` until the fit of phase 2.

### 2.1 Above the Beginner grade

The same Rules model scored the 652 works of the publisher-graded research set (nine levels; core_08 rules 13 and 15), on the maintainer's machine, where its files stay. A work of several movements counts by its hardest. Two works are not read: a grace note on the pitch of its main note breaks a chart rule.

| Works | Today's score: rank correlation, pairs right | Notes counted |
|---|---|---|
| all nine levels (650) | 0.75, 0.83 | 0.74, 0.82 |
| levels 1 to 3 (109) | 0.51, 0.77 | 0.49, 0.76 |

| Publisher's level | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 |
|---|---|---|---|---|---|---|---|---|---|
| Works | 15 | 42 | 52 | 94 | 129 | 147 | 98 | 44 | 29 |
| Points, mean | 22 | 33 | 39 | 50 | 56 | 64 | 71 | 76 | 85 |
| Points, spread (one deviation) | 5 | 9 | 10 | 12 | 11 | 13 | 13 | 15 | 14 |

- Here too the score orders the set about as well as counting notes. The means rise level by level without a break, so the scale's shape holds; a single work lands a deviation of 5 to 15 points from its level's mean, and 60 in 100 land in the right grade. These numbers are with the `tail` of 40.6 fitted on this set (mean error 10.7 points).
- A plain learned model on the prior's features (rule 12), with whole composers held out, is within one level for 85 works in 100 and exact for 38, close to what the neural models of 3.1 report on this set (their splits differ, so the two are not the same test). The features hold more than the hand-set weights use, as in section 2. That model is private and stays so.
- The outliers fall into kinds that name the missing features. Scored far too hard: slow music in broken chords that repeat one figure, in keys of many flats or sharps, and long sets of variations (Bach's Prelude in C major BWV 846; Debussy's Rêverie, Clair de lune and first Arabesque; Ravel's Pavane). Scored far too easy: fast music that looks plain on the page, wide broken chords across the keyboard, and fugues (Chopin's Prelude op. 28 no. 24, Etude op. 10 no. 1 and Waltz op. 64 no. 1). So: how much a passage repeats, the hand's cost of a stretch and a fast change of position (ft_1_30), and the independence of voices are the features to add, and the tempo a file carries must be checked before speed is trusted. These were found while each change of meter, key and tempo still counted in full, which was over half the score of 31 works; they now count by their doublings (core_08 rule 24).
- Limits: one publisher's levels; scores engraved by many hands; the set holds one work twice; nothing below the top of the Beginner grade.

- TODO(R3): the outlier kinds above as features tried in the fit of section 4.4: repetition, the hand's cost of stretches and fast changes of position, the independence of voices.

### 2.2 Reading the old books: by machine or by hand

Slice 2.1 put the first ten numbers of Beyer Op. 101 (the pupil's part, Edition Peters) and of Czerny Op. 599 (Schirmer) through both ways, 638 bars as played. The twenty pieces are in `content/pieces/` as drafts (`beyer-op101-01` ... `czerny-op599-10`; Beyer Nos. 1 and 2 are a theme with variations and run past the 64-bar limit, so each has a `-part2`). The book and number are in `generator.params`.

| | Typed by an agent from the scan | Read by Audiveris 5.11, then the game's importer |
|---|---|---|
| Where it runs | the cloud | the maintainer's PC (Audiveris cannot be fetched into the cloud) |
| Time | 16 minutes for all twenty, about 50 seconds a piece | about 45 seconds a page, 8 minutes for ten pages, then correction |
| Taken whole | all 20 | 16 of 24 parts; 8 refused: a meter change inside a part (the variations in another meter, once a false one) and a bar longer than its meter (a misread note value) |
| Bars right untouched | about 594 of 638 (93 %) | about 272 of 424 printed bars (64 %); Czerny 58 %, Beyer 68 % |
| Faults | 42 wrong pitches in about 30 bars (notes on ledger lines, chord notes), a repeat typed twice (16 bars), 4 wrong fingers | of 152 wrong bars: 52 a wrong pitch with a wrong value, 46 only note values (halves and wholes read as quarters or eighths, the bar padded with rests), 38 notes missing or extra (a whole note read as a whole-bar rest, a dotted note as a two-note chord), 15 a staff lost, 1 an octave; parts cut in the wrong place; no fingering read |
| Correcting | a second agent read every bar against the scan | an agent corrected the 12 pieces the importer took in about 4 minutes (20 seconds a piece, fingering left out) to 326 of 326 bars right |

- **Decision (technical, ours): the books of 2.2 are typed by agents.** Correcting a machine reading is quick per bar, but the machine way needs the maintainer's PC for every page, refuses a third of the parts outright (those are typed anyway), reads no fingering, and the PDF run has the bug below. Typing runs in the cloud with no one's machine and keeps the printed fingering.
- **One read is not enough either way.** A second read caught most of the typist's wrong bars, but it also moved two right bars and missed two wrong ones (each played twice); all of them showed up where the two ways disagreed and were settled by eye on the scan. So 2.2 types each piece once, has a second agent check and correct it bar by bar, compares the two charts, and looks at the scan only where they differ. Cost measured here: about 15 thousand tokens a piece to type and 13 thousand to check (Sonnet, medium effort), so roughly 12 million for the 430 pieces of 2.2.
- **How 2.2 types** ([core_08](../features/core_08-difficulty-estimator.md) rule 19): a typist, a checker who corrects a copy without the typist's notes, a comparison of the two charts, and a judge who looks at the print only in the bars that differ. Every printed bar is typed once (repeats are named in the meta, not played out), the printed fingers are kept, and the Handstücke are two books of sixty numbers (the first and the second part of the first print). In the first quarters of the books the checker's reading was the right one in nearly every differing bar; most differences are fingers (a printed 1 against a 4).
- What the game cannot hold yet decides the shape of the corpus: a variation in another meter is left out (Beyer No. 1 Var. 3 and 8, No. 2 Var. 3, 4, 5 and 8); a printed finger the level's hand position refuses is dropped (Czerny Nos. 3, 6, 8: 27 fingers). IDEA(Later): each such variation as a piece of its own, numbered after its theme, if importing opens again (core_08).
- Machine reading is worth a second trial now: the importer keeps a bar it cannot take as a bar to fill instead of refusing the whole part (ft_Y_04.AC33), and reads the chosen pages of a PDF whole, every movement kept ([ft_Y_04](../features/ft_Y_04-piece-import.md)). Measured on the importer's test set: about 4 bars in 5 right on clean typeset pages, 2 in 5 on old scans.


## 3. Research

Read at the source unless marked `unread` (section 3.7). Links are in section 8.

### 3.1 Graders in print

| Work | Labels | Result | For the game |
|---|---|---|---|
| Ramoneda and others, the CIPI set (652 pieces) | one publisher's levels 1 to 9, by one editor | exact level 39.5 %, within one level 87.3 %; on fragments of 256 notes 15 to 23 % | too coarse and too high; fragments carry the piece's label and fail |
| The same group, an explainable model (RubricNet) | the same | 41.4 %; six descriptors per hand: pitch entropy, pitch range, average pitch, how far the hand is displaced, time between onsets, and how little the pitch sets repeat | repetition and pitch entropy are its strongest descriptors and the game has neither; rhythm added nothing at concert level |
| The same group, fingering features on a graded collection | three levels by book | 78 % on three classes; rank correlation with the composer's order 0.86 | the bar section 2 compares with; fingering helped across six books, untested inside five-finger music |
| The same group, sheet images | the publisher's 9 levels, a piano site's 9, a score site's 5 | 40 % exact on the publisher's levels, 36 % on the piano site's | a picture of the page does as well as the notes; crowd labels are no finer |
| The same group, audio (a syllabus set of 7,901 pieces) | a site's 0 to 10 scale built from exam boards | 37 % exact; boards agree with each other at rank correlation 0.81 on average; of pieces listed by two boards or more, 57 % sit within one level | exam boards differ by two levels or more on four such pieces in ten: one level of nine or eleven is finer than the labels themselves |
| Sébastien and others (Score Analyzer) | none | seven criteria, each a mark from 1 to 4 by bounds a teacher set | the same shape as core_08; never validated beyond 50 pieces |
| Nakamura and Yoshii | none | difficulty as surprise per second under a model of notes and fingering; predicts errors weakly | supports speed and rarity as load |
| Difficulty-aware generation and simplification, the same group | a classifier on the six descriptors, three classes | the output matches the asked class up to 93 %, judged by the same classifier; five and ten pianists as a spot check | control is checked in a circle; the design here must not do the same |

What it adds up to: every published scale is coarse (three to eleven steps), sits above the first year, is built on whole pieces, and is validated against labels that disagree with each other. Ordinal training beats classes in every paper, and whole pieces beat fragments, so short phrases need labels of their own kind.

### 3.2 Labels and scores

| Source | Size | Grain | Rights | Use |
|---|---|---|---|---|
| Beyer, elementary method Op. 101 | 106 studies | page order | public domain | ship, fit, cut |
| Czerny, first instructor Op. 599 | 100 exercises | page order | public domain | ship, fit, cut |
| Gurlitt, first steps Op. 82 | 100 pieces in 4 books | page order | public domain | ship, fit, cut |
| Türk, pieces for beginning players | 120 pieces in 2 books | page order | public domain | ship, fit, cut |
| Czerny Op. 823, Gurlitt Op. 117, Köhler Op. 190, Berens Op. 70, Kunz Op. 14 | about 73, 34, 36, 50 and 200 | page order | public domain | later |
| Mathews, a graded course in ten grades | 10 volumes | grade and page | public domain | later; the only old source with stated grades |
| Burgmüller Op. 100 | 25, some in the game | page order, loose | public domain | in the game already |
| Bartók, Mikrokosmos | 153 in 6 books; an open research set holds 147 as files | the composer's order | public domain in the European Union, in copyright in the United States for some years yet | private test only, never fitted, never committed |
| The syllabus set of 3.1 | 7,901 titles with a level, 2,186 at the four lowest | 11 levels | research use only; no scores in it | private look-up of a title's level |
| CIPI | 652 | 9 levels | on request, research only | private, as core_08 rule 13 says |
| Lemoine Op. 37, Duvernoy Op. 176, Schumann Op. 68, Czerny Op. 821, Burgmüller Op. 100, as open score files of PDMX; Burgmüller Op. 100, Czerny Op. 821 and Op. 840 from the Mutopia Project's LilyPond files | 35 of 50, 16 of 25, 19 of 43, 19 of 160, 18 of 25, 10 of 50 | page order | given away by their encoders | in the corpus as the charts read from them ([core_08](../features/core_08-difficulty-estimator.md) rule 20); fit, cut |
| A large set of public-domain scores from a score-sharing site (PDMX) | about 250,000 | none that is trusted (its own complexity mark is one value for nearly every rated file) | stated free to use, one file in eight flagged as doubtful and left out | searched before anything is typed; of the four first-year books it holds nine numbers |
| A large set of folk songs (Essen) | 8,473 | none | unclear, permission given to one project only | not used |

- The four first-year books exist as scans only: the open collections (PDMX, Mutopia, the typeset files on IMSLP) hold a handful of their numbers as score files. Printed-score reading is built ([ft_Y_04](../features/ft_Y_04-piece-import.md)); on these engravings it read about two bars in three right (section 2.2), so their first halves were typed. The books that follow the first year are open as score files for a third to two thirds of their numbers and are taken as they are, so the rule is: search first, take what is given away, type only what a measurement asks for and nobody has encoded ([core_08](../features/core_08-difficulty-estimator.md) rule 20). A volunteer's files with no licence, or of an edition still in copyright somewhere, are measured with in `private/` and never committed.
- The typed pieces span 8 to 37 points on today's weights and the open books 10 to 72, so the two meet with no gap between them. Held out one book at a time on the ten books (241 pieces), the fit passes the acceptance of 4.4 on two (Czerny Op. 821 and Lemoine) and on none of the first-year books; today's weights order the pages better than the note count in six of the ten. On the reading ladder every first-year book's first typed piece stands at level 31 of 54, and the ladder follows the page order closely in Czerny Op. 599 only: the ladder's one line outward from middle C is the fault to mend before more music is added (section 6.1).
- A book's order is a teacher's judgement of what comes next, which mixes what is new with how hard it is, and books differ in school and century. That is why several books are used, each only against itself, and why the fit is tested on a book it never saw.
- The lists of an exam board are its own; a single piece's grade is a fact and may be looked up, a copied list may not be committed.

### 3.3 What makes beginner music hard

- **Evidence is thin for the first years.** Studies of sight-reading are of adults and students of conservatoires (`unread`, from summaries): there the player (speed of the fingers, years of reading) explains more than the score, and the weight of each skill shifts with the task's difficulty. The one study of second-year students found errors rise with the left hand's complexity and with notes sounding together; its numbers were `unread`.
- **Rhythm** (`unread`, from summaries): patterns are reproduced best with division in two, two different lengths and long notes on strong beats (adults and young students alike); division in two is easier than in three for the youngest. Measures of syncopation exist, but the reachable studies tie them to hearing and liking, none to learners' mistakes.
- **The order differs by school.** One exam board's sight-reading goes: a four-note stepwise tune per hand; a tune shared between the hands; four bars in C, G, F and A minor; beyond five fingers; hands together only at its third level. The graded collection of section 2 starts with both hands in unison, has dotted notes as its seventh piece and syncopation as its ninth, and triplets in its second book. Method schools that teach rhythm by ear start from quarter and eighth notes and hold whole notes back; most piano methods start from quarters, halves and wholes. Another exam board puts syncopation at its fifth grade (`unread`).
- **Keys agree:** C first, then G and F with A minor, then D, D minor and E minor, then B flat.
- **Fingering:** the classic model sums twelve rule costs over finger pairs with fixed span limits its authors call ad hoc; an open program uses speed of the fingers divided by their strength, with a hand-size factor. Neither was checked on small hands, and no measured hand spans of young students were found. Inside a five-finger position both models cost nothing, so fingering can only matter from the first shift on. The game's own search ([ft_1_30](../features/ft_1_30-auto-fingering.md)) already gives a hand cost per note.
- **Mistakes of learners:** the open sets are tiny and of adults (the largest names 161 mistakes); wrong notes outnumber added and missed ones. No model of a young beginner's mistakes exists in print.

### 3.4 Generating

- **Sampling under rules.** A note-to-note model with rules that bind single positions, or runs of positions, can be sampled exactly: one pass backwards marks what can still reach a legal end, one pass forwards draws. For phrases of a few bars this is small code and has no retries. Rules that tie far positions together are hard in general; a phrase gets its shape from a template instead (the opening repeated, a cadence), as the strongest rule-based composers in print do.
- **Question and answer.** A period is an opening phrase that ends open, most often on the fifth or second degree, and an answer that starts like it and ends on the home note. That is the pair of core_18 rule 2, so a generator can make pairs directly.
- **Copying.** A model's order limits what it learns from, not what it repeats; the remedy in print caps the longest run shared with the material. The game's existing refusal of any eight notes in a row from a written piece is that rule.
- **Quality.** A simple model of tunes (notes stay in a narrow range, move by small steps, fit the key) told a wrong note from a right one 88 times in 100. Surprise measured by a learned model tracks how complex a tune seems, and liking is highest in the middle (`unread`, from summaries), so a gate is a band, never a maximum. Nothing in print shows that any such measure, at any threshold, tells a good beginner tune from a dull one.
- **Learned generators** (their model pages `unread`, from summaries). The ones that write notation need a graphics card, give no hard rules and were trained on material of unknown rights; their difficulty control is three classes. Not for the game.
- **Easier versions of one phrase.** A product team trained a model on thousands of phrase pairs its teachers wrote at three levels; its easiest level means few positions and shifts, a small range, few chords, no ties, no sixteenths. That list is a ladder in other words.

### 3.5 Calibrating from answers

- **Rating items from play** (the chess-rating family) is simple and holds up against heavier models, and its author asks for about a hundred students per item. A new item starts from a guess with a wide margin and settles as answers come.
- **Difficulty as a sum over an item's features** is an old model of test theory and, by a magazine's account (`unread`), what a large language-learning product uses to rate exercises nobody has answered yet. In one study of generated items it explained 69 % of the measured difficulty. This is core_08's shape; the fit is what was missing.
- **From orders alone:** a score that is a weighted sum can be fitted from pairs (this one is harder than that one) with a logistic loss. Pairs are taken inside one book, so books need not agree on a scale.
- **Mastery rules:** a plain count in a row or a moving average does about as well as modelling knowledge; the threshold matters more than the method. Higher counts predict later success better.
- **The best share of errors:** the known 85 % figure is derived for learning machines, shifts between 75 % and 85 % with the noise assumed, and was not tested on people. A practice system for young students aims at 75 % and reports more work done at higher shares (`unread`, from summaries).
- **Language models as judges of difficulty** reach middling agreement with measured difficulty on school items, better when asked which of two is harder than when asked for a number. Nothing exists for notation. One more noisy opinion at most.

### 3.6 Shipped systems

- **Rhythm games** rate a chart from local strain: strain per moment decays with time, the chart is cut into short sections, each keeps its peak, and peaks are summed from the highest down with shrinking weights, so the hard spots set the rating and length adds only slowly. Skills (speed, reading, accuracy) are rated apart and joined so that an easy skill cannot hide a hard one. The constants are tuned by hand; their code says so.
- **Their reward** grows steeply with difficulty and far more steeply with accuracy, counts a player's best plays with shrinking weights, and pays length only by its logarithm. A lower pay for an easy thing played perfectly is the design, not a side effect.
- **A sight-reading test** in a piano product has 18 levels of 5 steps each and picks each excerpt by how the last one went. A sight-reading generator describes its levels as wider range, larger leaps, more rhythms and more accidentals (`unread`, from summaries). No shipped product found is finer than 90 steps on one scale.
- **Puzzle ratings** treat every try as a game between the solver and the puzzle, start a new puzzle with a wide margin and damp each update.

### 3.7 Not verified

- `unread`: one exam board's sight-reading table by grade (its site refuses programs; what is quoted in 3.3 comes from summaries of an older copy); a publisher's own description of its levels; the measured difficulty of rhythm and tone patterns from the pattern-teaching school; the numbers of the study of second-year students; the definitions of the syncopation measures at their source; the paper on evolving sight-reading exercises; how well bots predict players' pass rates in a puzzle game.
- Not found at all: hand spans of young students by age, the order in which students master rhythm patterns, any trial of reading approaches beyond one small thesis, any validated automatic judge of a beginner tune.
- IDEA(Later): the exam board's table and the publisher's levels read by hand from a printed copy and added to section 3.3, if the ladders' order is ever doubted: both sites refuse programs.

## 4. Design

### 4.1 Demand and load

A passage (a phrase, a part, a piece) gets a **profile** in place of one number:

- **Demand:** for each ladder, the highest level whose new thing the passage holds. It says what the student must already know. It is found by the ladder's finding rule, is a whole number, and is right or wrong the way a linter is.
- **Load:** how hard the passage is for a student who knows everything in it: core_08's dimensions, fitted (section 4.4).

Why split: the two fail differently. A wrong demand is a bug with a failing test; a wrong load is a number off by a margin that can be measured. Rewards that need certainty (the bonus for playing above one's level) read the demand; rewards that scale read the load. A character asks at a level by demand and picks among phrases of that level by load.

### 4.2 Contracts

Pure types in `src/core/`; names and meanings bind, paths are free.

```ts
type LadderId = string;                                   // 'reading', 'values', 'intervals', 'keys', 'hands', ...
type LadderLevel = { level: number; adds: string; rule: unknown };   // one new thing; `rule` is the finding rule's data for it
type Ladder = { schemaVersion: 1; id: LadderId; sources: string[]; levels: LadderLevel[] };   // content, one file per ladder
type Demand = Readonly<Record<LadderId, number>>;         // 0: nothing of that ladder; a thing beyond the ladder's top is reported, never guessed
type Profile = { demand: Demand; load: DimensionParts; score: number; points: number; fitted: boolean };
// profileOf(chart, ladders, ranges?) -> Profile            the estimator's new entry (built, core_22); difficultyOf stays underneath
// stretch(demand, levels) -> { ladder: LadderId; by: number }[]   where a passage is above a student's levels
// poolFor(ladder, level, company) -> phrases                 section 4.5
```

- A ladder's **company** is what a phrase of level N may use from the other ladders when no student is known (reading level 3 keeps to one hand and the first note values). At run time the student's own levels widen it.
- A new level is data. A new kind of thing to find is a finding rule, which is a concept package's N half (program-concepts section 5).
- The ladders' own feature is [core_22](../features/core_22-concept-ladders.md) (slice 1.1 built: the content contract and the reading ladder); this plan adds the finding rules and `profileOf` to it. A ladder's `sources` are entries (id, name, what of it is followed) and a level may carry `contested`.

### 4.3 Where a ladder's order comes from

1. The order is drafted from printed teaching, each level naming its sources: an exam board's tables, the order of the old books, the pattern and song schools. Where they agree (the keys, one hand before two, steps before leaps) the order is taken.
2. Where they differ (section 3.3: when dotted notes and syncopation come, whether whole notes come first, whether both hands start in unison or by turns) the draft takes the order of the piano methods, marks the level `contested`, and prints both orders on the ladder's sheet.
3. A ladder's sheet is one page: every level, what it adds, one example phrase on the staff, the sources, the contested marks. It is the thing a teacher is asked to read (section 5.3). A teacher may reorder a ladder for a student; nothing locks (d355).
4. A check holds every ladder: each level's rule fires on its example and on no example of a lower level, and the levels' rules never contradict the level table of [ft_0_04](../features/ft_0_04-piece-linter.md), which becomes a view of the ladders.

### 4.4 The load model

- **Shape:** as today, a weighted sum of features per bar, each further one of a kind adding less (core_08 rule 24), joined to a passage, plus the passage's own terms. Weights are never negative, so a harder bar never scores lower.
- **Features kept:** onsets per second, rhythm kinds, leaps, accidentals, chord notes, voices, graces, key signature, length.
- **Features changed:** the hands-together share becomes how the hands move: in unison or parallel with one rhythm, in contrary motion with one rhythm, by turns, one moving over a held note, two different rhythms. Position shifts become the hand cost of [ft_1_30](../features/ft_1_30-auto-fingering.md) (zero inside a position).
- **Features tried** and kept only if the fit and the held-out book agree: how little the bar repeats what came before (the strongest descriptor in print), pitch entropy, notes off the strong beats weighted by the beat's level (a syncopation measure), ledger lines and clef changes for the reading dimension.
- **Fit:** pairs of pieces inside one book, the later one harder, pairs fewer than three places apart left out; logistic loss on the difference of scores; weights at zero or above; pulled towards today's weights so a thin book cannot throw them. One fit over all books, each book's scale free.
- **Joining bars to a passage** (decided: the plain mean, held-out pooled 0.84 against 0.83 and 0.82): the mean plus half the gap to the hardest bar, against the peaks-with-shrinking-weights of the rhythm games, against the plain mean; whichever orders held-out books best. Nothing in print decides it.
- **Acceptance** (`AX-3 provisional`): on every book left out of the fit, pairwise accuracy at or above 0.75 in its first half, at least 0.05 above counting notes and not clearly below today's weights on that book, luck aside; on the private collection of section 2, never fitted, better than today over the whole collection with luck set aside and no stretch clearly lost (core_08 rule 18); every property test of section 5.1 green. A book whose first half grows by the amount of music alone, which the other books refuse as a feature, is held only to today's weights, with its reason in `ACCEPT_WAIVED` (`tools/analysis/fitAcceptance.ts`; Beyer Op. 101, revisited when another first-year book long enough to decide arrives). A fit that fails keeps today's weights and the report says which book failed.
- **The scale.** The points of d157 and the steps of d138 keep their meaning. The cut-offs are refitted with the weights. The anchors of d138 are restated as demand (step 4 is a second hand over a held note, step 5 the first accidental and shift) and held by a test: a passage whose demand sits in a step's row is never proposed more than one step away.
- Above the Beginner grade nothing changes: core_08 rules 12, 13 and 15 stand, private and provisional.

### 4.5 The phrase bank

Every level of every ladder needs phrases that show its new thing, use nothing above the student, and sit in a band of load. They come from three places, taken in this order:

1. **Found.** Phrases cut by core_18 from the student's own pieces and from the books of section 3.2, each with its profile. Real music by people who taught beginners; the profile is computed, never guessed. A found phrase from the student's own pieces is vocabulary; one from the books is new reading.
2. **Varied.** A known phrase changed by a concept's change rule (another octave, another key, a dotted version, a held note added below), each change with its refusals, as the variation engine plans. <!-- docs:ignore: reserved ids --> The profile is computed again after the change.
3. **Made.** Fresh instances of the templates (section 4.6), for levels where music is too scarce: the first levels of every ladder hold two or three notes, and nobody wrote tunes for them.

In the terms of section 4.6 the three are one thing: a found phrase is an instance read back by reflection (or kept as written where nothing matches), a varied one is an instance made again with an argument changed, a made one is a new instance.

- The bank is built at build time by a tool, from seeds, into content, with a sample sheet per ladder band (d286); the same pure code fills a gap at run time, as First sight composes today.
- **Enough:** a level needs at least twenty phrases after doubles are removed (the level-rise rule asks twenty answers), at least a third of them showing the new thing first. The tool's report lists every level below that and where its phrases came from.
- **The band of load** for a level is taken from the found phrases of the same demand: between their tenth and ninetieth percentile. A made phrase outside it is dropped. So the generator cannot reach a level by odd means: it must look like the real music of that level in every dimension.
- A phrase that pairs (core_18) is kept as a pair, so the exchange asks made and found phrases the same way.

### 4.6 Templates, concepts and reflection

The maintainer's rule ([d358](../decisions/game.md#d358)): phrases, drills and pieces are not written one by one and not drawn from nothing. They are instances of a repository of patterns that can be combined, constrained and changed, in the manner of generic programming: templates with parameters, concepts that constrain their arguments, and reflection that reads existing music back into the same patterns. One repository serves every use: the exchange, the trainers, First sight, the variation engine, a lesson's examples, a whole made piece. <!-- docs:ignore: reserved ids -->

1. **Concepts** are named yes-or-no properties of a passage: only steps, inside one five-finger position, holds a dotted quarter, ends on the home note, both hands in unison. They are the finding rules of 4.1, written once in `src/core` as small parts that combine (and, or, not, at least so many, at a position). A ladder level is a concept; so is a rule of an improvised answer. One concept has three uses: it constrains a template, it finds the demand of written music, and it judges what a student plays freely.
2. **Templates** are patterns with parameters, held as content (one schema per kind). The kinds: a rhythm cell (one beat or bar of lengths); a figure (a shape in scale steps from its first note: a run, a neighbour, a skip and a step back, a broken chord); a cadence; a texture (how a second hand joins: the same notes an octave lower, a held note, a broken fifth, chords on the strong beats, the hands by turns); a harmony plan by bar; a form (a question and its answer, the opening repeated at the answer's start, a figure repeated a step lower). A template's parameters are plain values (key, meter, register, first degree, direction, length, hand) and other templates: a form takes figures, a figure takes rhythm cells.
3. **Requirements.** A template states its role in a form (opening, answer, close), the concepts its arguments must meet and the demand it adds for given arguments (a skip and a step back is a level of the intervals ladder; the same figure in a key with one sharp adds a level of the keys ladder). What cannot be known before the notes exist (which notes are read, the hand's cost) is found on the instance.
4. **Instantiation.** A request names the use: the ladder and level to show, the levels of its company, the form, the length, the hands. Templates whose requirements cannot hold under those levels drop out; one of the rest is drawn; the places a template leaves free are filled note to note from counts taken over the books of section 3.2 and the game's own pieces, by the exact two-pass method of section 3.4, rhythm first and pitches second, under the rules of each position: the notes the levels allow, the largest leap, the new thing present early, the question ending on the second or fifth degree, the answer on the home note on a strong beat. A second hand is always a texture template, never drawn freely.
5. **The instance is checked,** in this order: `checkPiece`; the profile found on the notes equals the demand its templates stated and the request asked, with the load in the band; no eight notes in a row from any written piece and no double in the bank; the tune checks (no leap after a leap the same way, core_21 rule 29; no note more than three times in a row; one high point and a floor for the plain model of 3.4 are not checked: core_21, what was tried); a fingering exists at the hand's size. A template whose stated demand differs from the demand found is a failing test of the repository, not a dropped phrase.
6. **Derivation.** An instance keeps its templates, its arguments and its seed. So it is made again byte for byte (ft_0_12.AC1), it can say what it is made of and which part is the new thing, and it can be made again with one argument changed: another key, another rhythm cell, the next level. The variation engine is that last use.
7. **Reflection** is the repository read backwards: a written passage is matched to templates and arguments. Rhythm cells and figures match exactly and come first; textures next; harmony and form coarsely and last. It gives the concept map of every bar ([core_18](../features/core_18-phrases-pairs-and-concepts.md)), turns a found phrase into one that can be varied, and finds new templates: a pattern met in several books becomes a candidate, and the place it first appears in each book is evidence for its level (4.3). What matches nothing stays a found phrase, used as written; the share matched is printed for each book.

**A worked example.** The first four bars of Au clair de la lune in C, four quarters to the bar: C C C D, then E and D as halves, then C E D D, then C as a whole note.

| Bar | Rhythm cell | Figure, in degrees of the scale | Role |
|---|---|---|---|
| 1 | four quarters | a note three times and a step up (1 1 1 2) | opening |
| 2 | two halves | a step up and a step back (3 2) | the question's end, on the second degree |
| 3 | four quarters | a skip up, a step back, the note again (1 3 2 2) | answer |
| 4 | a whole | the home note (1) | close |

Read by reflection it is the form question and answer with these four pairs of cell and figure, and the arguments C major, four quarters, right hand, one position. Found on the notes: three notes to read, three note values, steps and one skip of a third, one hand. Made again with one argument changed, each change moving one ladder and no other:

- the key G: G G G A, B A, G B A A, G. The notes read and the key change; values, intervals and hands stay.
- bar 3's figure for one of steps only (1 2 2 2): the skip is gone, a version one level lower on the intervals ladder.
- bar 1's cell for a dotted quarter, an eighth and two quarters: the dotted quarter is added on the values ladder.
- a texture added, the left hand holding the home note under each bar: the hands ladder gains the held note.

- **Where it lives:** section 4.9; the feature is [core_21](../features/core_21-templates.md). None of the five kinds of ft_0_12 is replaced at once; their phrase kind moves first.
- **Smallest first** (`AX-3 provisional`): rhythm cells, figures and the question-and-answer form, for three ladders; every other kind when a ladder level needs it. A template enters only with a place in real music it was read from, or a ladder level it exists to show, so the repository cannot fill with patterns nobody plays.
- **Against sameness:** templates come from real music, free places are filled from real counts, the band of 4.5 holds every instance to the music of its level, and the by-ear board refuses what sounds made by rule.
- The pass mark of spike C.1 in program-concepts: the asked demand exactly and the load inside the band, for half of what is drawn; by ear, on a board of twenty, no more than four refused.
- What the checks can promise: no wrong notes, a clear key, a closed form, playable in position, not a copy. What they cannot: that a tune is worth playing twice. That is a listener's call (section 5.3).
- **Done by hand before** (read in summaries, section 8; the books themselves are `unread`). Pupils of the eighteenth-century conservatories learned a stock of named phrases and joined them over a given bass, an opening phrase answered by a replying one: so a figure carries a role (opening, answer, close), and a form asks for roles, not for any figure. The dice games of the same century printed a table of ready bars for every position of a short dance, any bar of a position fitting any bar of the next, sixteen positions of eleven bars giving about 8 × 10^14 dances; what made them work was the form behind the table, not the dice. A program of the last century that cut analysed works into units and joined them again wrote well from bar to bar and poorly over a whole piece: so the form is always a template from the top, never what is left over when units are chained.

### 4.7 Reward

For the work on XP ([d343](../decisions/game.md#d343)):

- Pay by the passage's points times steadiness, the points known before the first play and the same for every student (core_08 rule 14).
- The bonus for playing above one's level reads `stretch`: the count of ladders, and levels, by which the passage's demand is above the student's. It is exact, so a load that is still provisional cannot misplace it.
- Until the load is fitted and accepted, the factor from points keeps a narrow range (0.75 to 1.5 as rule 14 has it), so a wrong grade mispays by a factor of two at most. It widens when section 5.2 passes.
- From the rhythm games: steadiness should weigh more than difficulty near a clean play, and a repeat of the same easy passage should pay less each time on a day. Both are the XP work's to decide.

### 4.8 The student's level

- The rule of pillars.md section 5.2 (twenty answers on the level, a third on its new thing, nine in ten right at first try) is a count rule of the kind that holds up (3.5). Its pass rates on twenty answers, by the student's true share right: 0.75 passes 9 times in 100, 0.85 passes 40, 0.90 passes 68, 0.95 passes 93. So it rarely lets a level through by luck and often holds back a student who is ready.
- The rule as built ([core_22](../features/core_22-concept-ladders.md) rule 14) reads the latest answers at any moment instead of a fixed twenty, so a ready student passes sooner, and asks more of them.
- **What is served:** phrases whose demand is at the student's level on the asked ladder and at or below it elsewhere, load in the level's band. The share right at first try is logged against the band; the aim is three in four to five in six (`AX-3 provisional`, the harder end by AX-1). No source gives a tested optimum for people.

### 4.9 Where the code lives

Three folders in `src/core`, each pure and with one `index.ts` that is its only door, and a one-way order between them that `tools/lint/boundaries.test.ts` holds: `concepts` imports none of the three, `difficulty` imports `concepts`, `templates` imports both.

| Where | Holds |
|---|---|
| `src/core/concepts/` (planned) | the concepts of 4.6 as parts that combine, the ladders' reader, the finding rules and the demand of a passage |
| `src/core/difficulty/` | the estimator (`estimator.ts`: the features of a bar and the score; `weights.ts`: its numbers; `scale.ts`: the scale of d157 and d138; `passage.ts`: bar ranges of a chart), `profileOf`, `stretch`, and the model fitted to a graded set (`learnedModel.ts`, read by the dev pages and the tools only, so not behind the door) |
| `src/core/templates/` (planned) | the template kinds and their schemas, instantiation, the sampler, the checks of an instance, its derivation, and the matching half of reflection (the game reads a piece written at home, so matching cannot be a tool); `src/core/generate/` keeps its five kinds until each moves |
| `content/ladders/`, `content/templates/`, `content/anchors/`, `content/corpus/` | one file per ladder; templates by kind; anchors with band and sources; the old books with their order, a folder for each book, typed or as open score files ([core_08](../features/core_08-difficulty-estimator.md) rules 19 and 20; the twenty of slice 2.1 still sit in `content/pieces` as drafts and move there, so the sweeps over every piece of the game do not grow by four books) |
| `content/difficulty/` (planned) | the fitted weights as a file with a `schemaVersion`, written by the fit and changed only by a pull request that carries the acceptance report; `DIFFICULTY_WEIGHTS` in code stays the fallback and the prior the fit is pulled towards |
| `tools/analysis/` | the bench: manifests, the fit, the anchor check, the outlier report, the search for new templates, the bank's builder; never built into the game |
| `private/` | restricted collections, the models and reports made from them |

- Consumers (the exchange, First sight, the trainers, progression, `piece:lint`) import the three doors and nothing behind them.
- The estimator moved into `src/core/difficulty/estimator.ts` in a pull request of its own with no change of behaviour; its tests stay in `src/core/piece/difficulty.test.ts` and `difficulty.properties.test.ts`, where the ledger's checks name them.
- Why three and not one: the exchange judges a free answer with a concept and must not need the scorer for it; the scorer must not need the templates.

## 5. Trust without a grader

The checks, each with what it can and cannot show. Only those of 5.3 need a trained person.

### 5.1 Built into the tests

| Check | What it shows |
|---|---|
| Properties of the load: adding an accidental, a leap, a second moving hand, a faster tempo or a shorter note value never lowers a bar's (a shorter value that brings the hands into one rhythm may: that is easier); moving a passage to another octave or key inside the range changes only the reading part; a passage's parts add up | the scorer cannot run backwards (section 2 found one feature that does) |
| Made ladders: a row of tiny passages, each with one thing more, scores strictly upwards in demand and never downwards in load | the rules find what they claim |
| Ladder files: each level's rule fires on its example and on none below | a level means what its line says |
| The bank's report: every level has enough phrases, each inside its band, none a copy | the levels are filled the same way everywhere |
| Simulated students (labelled `synthetic`): players with set levels and set slip rates play served phrases; their levels must settle where they were set, the share right must sit in the aim, and the easiest phrases must not out-earn moving on | the loop of serving, levelling and paying is sound. It shows nothing about real difficulty: no model of a young beginner exists (3.3) |

### 5.2 Against outside orders and real play

| Check | What it shows | Limit |
|---|---|---|
| Each old book left out in turn: pairwise accuracy of the load against its page order, beside counting notes | the scorer agrees with teachers it was not fitted on | a book's order mixes new things with difficulty; old schools differ from today's |
| The private graded collection, never fitted | no drift from the first measurement | one composer |
| The publisher-graded research set (core_08 rules 13 and 15), private; first run in section 2.1 | above the Beginner grade the points rise with the publisher's nine levels; its outliers; a shortlist for the anchors of 5.4 | research licence: a check and a fit of the scale above Beginner, its files and models never committed; nothing below the top of Beginner |
| Titles the game holds that an exam board grades, looked up one by one | the points rise with the grade | coarse; a handful of pieces |
| The student's log: do demand above the level and load predict which bars are missed at first try, better than the bar's note count | the grades mean something for this student | one player; shown with its margin, never used to change weights by itself (the tool is built and proved on simulated students, core_08 rule 23; real plays: needs human) |
| Served phrases: predicted against measured share right, per level | the bands are placed right | needs weeks of play |
| Exported logs of other homes (the calibration tool of core_08 rule 11) | the first real fit of weights from play | needs players; about a hundred per item for item ratings |

A change of weights is accepted by these checks, not by a person's judgement: the acceptance line of section 4.4, written into the report the tool prints (d286). This replaces the step where a person accepts weights by reading them.

### 5.3 What only a person can check

| Question | Who | How little is asked |
|---|---|---|
| Is this ladder's order right, above all at its `contested` marks | a piano teacher | one sheet per ladder |
| Can a small hand play this band's phrases as fingered | a piano teacher | a board of twenty per band |
| Is a made tune fit to practise, not only free of faults | anyone by ear can refuse an ugly one on a pick board (d262); only a musician can say it teaches | a board of twenty per band |
| Does a both-hands passage feel as hard as its points say | a player at that level, or a teacher | a few pairs, which is harder |
| Phrasing, touch, pedal and what a piece asks musically | a teacher | not modelled; the game does not claim it |

Until a teacher has read a ladder, it is marked as drafted from books, and its `contested` levels say so on the teacher's page.

### 5.4 Anchor pieces and outliers

The maintainer's rule ([d359](../decisions/game.md#d359)): the scale is pinned by anchor pieces. At every tenth point of d157 (the middle and the top of each grade), and at every step of d138 inside the Beginner grade, a few well-known pieces whose difficulty is established outside the game must be graded where that knowledge puts them. If the anchors land, the pieces between them most likely follow; the ones that do not are found and looked at one by one.

- **What an anchor is:** a public-domain piece, its score in content, an expected band in points, and the sources of that band. Above the Beginner grade a band needs two published graders (exam boards, a publisher's levels) that agree within one of their own grades, mapped as d157 maps them; a piece the graders dispute is never an anchor (3.2: boards agree within one level on little more than half of the pieces they share). Inside the Beginner grade, where boards print little, a band comes from the piece's demand restated as the steps of d138 and from its place in an old book.
- **Spread:** two to four per point, chosen to be hard in different ways (one fast in one hand, one slow in two voices, one in a far key), so the scale is pinned along every dimension and not along one.
- **What they add to the books:** a book's page order fixes the order inside that book and leaves each book's scale free (4.4). Anchors tie the books to one scale and the scale to points: the books give the shape between anchors, the anchors give the fixed points.
- **The check:** in the Beginner grade an anchor outside its band is a failing test. Above it, where today's rules are known to order poorly (d157), the count of anchors inside their bands is printed and held by a ratchet: no change may lower it.
- **Outliers:** over every labelled piece (anchors, books, the private collection) the tool prints how far each lands from where its label puts it, in robust deviations, and for the farthest which dimension differs from its neighbours'. An outlier is one of three things, and the report asks which: a feature the scorer lacks, a wrong or disputed label, a fault in reading the score. The first becomes a tagged item on core_08, the second leaves the set, the third is fixed.
- **Limit:** a few dozen anchors prove the scale's fixed points, not every piece between them; and they prove agreement with graders, who judge for an exam and a grown hand. In the Beginner grade the student's own play (5.2) stays the last word.
- **Built** (core_08 rule 17): 38 entries. Counted: thirteen in the Beginner grade (steps 1 to 6, all inside their bands) and eleven above it (five of Schumann's Op. 68, his Op. 15 No. 1, Bach's Polonaise in G minor Anh. 119 and Invention No. 8, the first movement of Clementi's Op. 36 No. 1, Schubert's Impromptus D 899 No. 4 and D 935 No. 2), each from two graders that agree within a step of the coarser (the RCM syllabus, Henle's levels, and the ABRSM grade Henle prints beside about 60 piano works); the ratchet holds 11. Candidates, not checked: thirteen that landed outside their band (six at steps 7, 8 and 9; seven above Beginner, six of them under it: the scorer runs low there, tagged on core_08), each with its outlier line, and Burgmuller's Arabesque (its two graders disagree). Where the graders spread (Henle level 4 against RCM Level 7 for Invention No. 8) the band is the hull of the sources; where they disagree by more than a step (most pieces from 45 points up: Fur Elise, the Sinfonias, the Op. 49 sonatas, the Notebook minuets at Level 4) the piece is not an anchor. The game's own copies of some tunes were not taken where the d138 reading is in doubt: Twinkle (whether its reach from C up to A is a stretch or a position shift) and Greensleeves (a pick-up is listed at step 7, in a tune that holds nothing else of it).
- **Where it lives:** section 4.9; the bench and its labelled pieces sit behind their own contracts, so they can later be lifted into a repository of their own.

## 6. Phases

Each slice is one thread and one pull request and leaves the game working. Models and effort per d340.

| Phase | Slices | Gives | Gate |
|---|---|---|---|
| 0 Ground | 0.1 the property tests of 5.1 on today's estimator; 0.2 the bench: the measurement of section 2 as a tool with manifests, the private collection as its first, and the outlier report of 5.4; 0.3 how the hands move as features, replacing the hands-together share; 0.4 the first anchors: a dozen in the Beginner grade from pieces the game holds, a dozen above it by lookup, each with its sources | a scorer that cannot run backwards, its number, and fixed points to hold it to | none |
| 1 Demand | 1.1 the ladders' feature file and content contract; 1.2 the concepts of 4.6 as finding rules, and `profileOf`, with three ladders: reading notes, note values and rests, steps and leaps; 1.3 the ladder sheets; 1.4 `stretch` for the XP work; 1.5 the student's level on a ladder (core_22.AC14, reading first) and the gap rule that reads it (ft_0_10.AC12) | levels that are true by construction; the bonus for playing above one's level | none; the first sheet of 1.3 is shown to the maintainer (section 7) |
| 2 Books | 2.1 a trial of twenty pieces from two books through the score reader, checked against the scans by a tester (built, section 2.2); 2.2 the four books of 3.2 as a corpus in content with their order; 2.3 the fit, the choice of joining, the acceptance report (the fit with a book held out is built, core_08 rule 18; on the 22 pieces of 2.1 it orders Beyer 0.85 and Czerny 0.80 held out, today's weights 0.82 and 0.82, too few pieces to decide anything); 2.4 the scale's cut-offs set on the anchors of 5.4, with the d138 anchors as a test | fitted weights with a held-out number, or a report saying why not | 2.1 done: the books are typed by agents and checked by a second (section 2.2); 2.2 holds what the fit needs for now: the first halves of the four first-year books typed (155 pieces) and six later books from open score files (86 pieces) in `content/corpus`; the corpus is now closed (core_08), Czerny Op. 599 and Gurlitt Op. 82 complete and Beyer Op. 101 complete (25 of its numbers from open score files); more only if a measurement or the books in the game ([ft_1_59](../features/ft_1_59-books-in-the-game.md)) ask for it |
| 3 Bank | 3.1 (built on the game's pieces, [core_21](../features/core_21-templates.md): rhythm cells, figures of a whole bar and of one beat, question-and-answer forms and cadences read from the pairs of [core_18](../features/core_18-phrases-pairs-and-concepts.md), and reflection with the share matched; the books' corpus comes with 2.2) found phrases with profiles from the corpus and the game's pieces, the bank tool and its report, and the first templates (rhythm cells, figures, the question-and-answer form) read from them by reflection, with the share matched; 3.2 instantiation: requirements, the two-pass sampler and the checks (first form built, core_21 rules 8 to 18: five major keys and their natural minors, one hand or a left hand holding the home note, moving to the fifth, breaking it or answering in turn, rhythm cells entered by hand, ties and triplets, 85 of 86 levels served); 3.3 sample sheets (the made-pair sheet is built) and the by-ear board; 3.4 an instance made again with one argument changed, as the first change rule | every level of three ladders filled from one repository of templates; a character can ask at any of them | the by-ear board of 4.6 |
| 4 Loop | 4.1 simulated students on the loop (built: ft_1_57 rule 11); 4.2 served-phrase logging and the share-right report, with each bar's and each ladder item's first play of a day marked cold and a cold report (accuracy, tempo, time to the key) against which every AX-3 gate of the engines and of Learn is checked: a gate is right when what passed it stays right when played cold later (built: the ladder items, core_22 rule 20; each bar for Learn's gates and the level of each made question, rule 22); 4.3 the log check of 5.2 on the student's exports; 4.4 more ladders, each a package; 4.5 the load fitted on the student's own notes: the chance of a wrong or slow key at each note from its bar's load features and the student's levels (a linear logistic test model: a few weights, so one home's notes suffice where rating each phrase would need a hundred players), the books' fit as its prior, printed as predicted against actual wrong keys per bar, and phrases served where the predicted first-try success sits on AX-1's calibration line | the grades checked against play | weeks of play |

### 6.1 The build against this plan

Read from the code and measured with its own tools; each fault is a tagged item in its feature's file.

| Phase | Built | Differs or is missing |
|---|---|---|
| 0 Ground | the property tests, the bench with its outliers, how the hands move, the anchor check | two properties still fail (rhythm, range); position shifts are not yet the hand's cost of ft_1_30; 38 anchor entries, 27 counted: Beginner steps 1 to 6 and fourteen from 20 to 82 points on two graders (5.4), the rest outliers with their lines: above Beginner the scorer runs low |
| 1 Demand | five ladders (reading notes, note values, steps and leaps, the hands, the ear), the finding rules, `profileOf`, `stretch` with its reader in the XP bonus, the sheets, the student's level on every ladder but the hands | the reading ladder is eight branches, one a hand position (d374, core_22 rule 19); no student level on the hands ladder yet ([core_22](../features/core_22-concept-ladders.md)) |
| 2 Books | the trial of twenty pieces, the fit with a book held out | the corpus is in and checked as the game plays it (ft_1_59 slice 1); the acceptance is built and the fit, on first halves with Beyer's floor waived, passes the books; its weights and refitted cut-offs are in the game (all thirteen Beginner anchors in their bands); the tail is fitted on CIPI; on the private collection the weights order all 147 pieces about as before the fit (0.863 to 0.859, the first book 0.70 to 0.65), and four other sets of weights no better, so the next gain is a missing feature, not weights; its check, fair to a better score only since core_08 rule 18, has to be run again (core_08 TODO) |
| 3 Bank | templates mined from the game's pieces, reflection of shapes, made pairs at 100 of the 101 levels of the reading, value, interval and hands ladders, the made-pair sheet and the by-ear board, motifs and a made phrase's remakes | the band of load from the books' found phrases holds made pairs where they reach (core_21 rule 25), a level's own band elsewhere (rule 27); no bank of found phrases for the characters, who draw made ones; one level has no made pair: intervals 1, which cannot be ([core_21](../features/core_21-templates.md)) |
| 4 Loop | the auto-player on the loop of serving, levelling and paying (4.1, ft_1_57 rule 11), first plays marked cold and the cold report (4.2, core_22 rules 20 and 22), a simulated learner whose memory is known ([ft_1_71](../features/ft_1_71-simulated-learner.md)) | a student's own exports (4.3) and the load fitted on them (4.5): weeks of real play |

- **What is left, in order** (the engines plan, all without a student): concepts that combine (core_22 rule 17, built); templates stating requirements and demand (built); the band held by default (built); a hands ladder and left-hand chords (built: core_22 rule 18, core_21 rule 28); an instance made again with one argument changed (built: core_21 rule 30); the reading ladder as branches (built: core_22 rule 19); the anchors to about two dozen; the private checks of 4.4 and of the tail; simulated students on the loop (4.1, built: ft_1_57 rule 11); served-phrase logging (4.2, built: core_22 rules 20 and 22); one composer for First sight and the bank (built: ft_1_49 rule 1).
- **The order changed:** the generator was built before the books were read, so its templates and weights come from the game's own pieces.
- **On the first numbers of the two books** the estimator orders the pages far better than counting notes (0.82 and 0.82 against 0.55 and 0.52, pairs three apart), the opposite of the first book of section 2; twenty-two pieces decide nothing.
- **Where the load is read today:** a played piece pays the player one XP a point ([ft_0_10](../features/ft_0_10-progression.md) AC9, d356), wider than the narrow factor of 4.7; the demand is read by the gap rule only.

First: phase 0, then 1.1 to 1.4. Phase 0 is days and changes no screen; phase 1 unblocks the XP work and the first concept character. Phase 2 can start beside phase 1 with slice 2.1.

## 7. Choices made under the axioms

Each is `AX-3 provisional` until the maintainer or a check says otherwise.

1. **Who confirms a grade** (d138, d262): the checks of section 5 confirm it, never a person reading the music. The maintainer's part is the pick board, by ear: a draft that sounds ugly or broken is refused there, and the pick says nothing about difficulty. A teacher may overrule any grade by writing it. Until the weights have passed the checks, a proposal stays marked `proposed`.
2. **A teacher's reading:** the first ladder sheet (reading notes) goes to the maintainer when slice 1.3 has made it, and the maintainer chose not to ask a teacher for now (core_22.AC12): the ladders ship marked as drafted from books, their contested levels flagged, and phase 2 checks their order against the old books' order instead. A teacher may still read a sheet later; then the ladder is marked read.
3. **Found phrases from the old books** are asked by the characters whom the old books suit (a historian, an archaeologist, a player of the classics), beside the made phrases ([ft_1_59](../features/ft_1_59-books-in-the-game.md), slice 6).
4. **The books' music in the game:** the corpus is content for fitting and for phrases; a whole piece of it enters the song list only through the usual approval.
5. **Contested orders** follow the piano methods until a teacher says otherwise (section 4.3).
6. **Anchors are picked by lookup,** not by taste: a piece enters with its sources and leaves when they turn out to disagree (5.4).
7. **Numbers:** twenty phrases a level, the tenth to ninetieth percentile band, pairs three places apart, the acceptance line of 4.4, the aim of 4.8.

## 8. Sources

- Graders: [CIPI](https://arxiv.org/abs/2306.08480), [the explainable model](https://arxiv.org/abs/2408.00473), [fingering features and the graded collection](https://arxiv.org/abs/2203.13010), [sheet images](https://arxiv.org/abs/2309.16287), [the syllabus set](https://arxiv.org/abs/2403.03947), [Score Analyzer](https://archives.ismir.net/ismir2012/paper/000571.pdf), [Nakamura and Yoshii](https://arxiv.org/abs/1808.05006), [difficulty-aware generation](https://arxiv.org/abs/2509.16913), [simplification](https://arxiv.org/abs/2511.16228).
- Data: [the graded collection as files](https://zenodo.org/records/6092709), [the syllabus set](https://zenodo.org/records/14794592), [PDMX](https://arxiv.org/abs/2409.10831); the old books on IMSLP: [Beyer](https://imslp.org/wiki/Vorschule_im_Klavierspiel,_Op.101_(Beyer,_Ferdinand)), [Czerny](https://imslp.org/wiki/Erster_Wiener_Lehrmeister_im_Pianoforte-Spiel,_Op.599_(Czerny,_Carl)), [Gurlitt](https://imslp.org/wiki/Die_ersten_Schritte_des_jungen_Klavierspielers,_Op.82_(Gurlitt,_Cornelius)), [Türk](https://imslp.org/wiki/120_Handst%C3%BCcke_f%C3%BCr_angehende_Klavierspieler_(T%C3%BCrk,_Daniel_Gottlob)), [Mathews](https://imslp.org/wiki/Standard_Graded_Course_of_Studies_for_the_Pianoforte_(Mathews,_William_Smythe_Babcock)).
- Teaching orders: [an exam board's syllabus](https://teacherportal.rcmusic.com/getattachment/57f3734d-97e5-4777-b67e-4b1111ee31a3/piano-syllabus-2022-edition.pdf), [the graded collection's titles](https://en.wikipedia.org/wiki/Mikrokosmos_(Bart%C3%B3k)), the pattern school on [rhythm](https://giml.org/mlt/lsa-rhythmcontent/) and [tone](https://giml.org/mlt/lsa-tonalcontent/), [the song school](https://en.wikipedia.org/wiki/Kod%C3%A1ly_method).
- The player: [the fingering model](https://static.uni-graz.at/fileadmin/_Persoenliche_Webseite/parncutt_richard/Pdfs/PaSlClRaDe97_FingeringModel.pdf), [an open fingering program](https://github.com/marcomusy/pianoplayer), [a set of beginners' mistakes](https://arxiv.org/abs/2510.08580).
- Generating: [a model of melody](https://archives.ismir.net/ismir2006/paper/000030.pdf), [the period](https://en.wikipedia.org/wiki/Period_(music)), [phrase pairs at three levels](https://archives.ismir.net/ismir2022/paper/000003.pdf). Patterns joined by hand: [the stock phrases](https://en.wikipedia.org/wiki/Galant_Schemata), [the conservatories' exercises](https://en.wikipedia.org/wiki/Partimento), [the dice games](https://en.wikipedia.org/wiki/Musikalisches_W%C3%BCrfelspiel), [recombining analysed works](https://esf.ccarh.org/cope/experiments.htm).
- Calibrating: [rating in practice systems](https://www.fi.muni.cz/~xpelanek/publications/CAE-elo.pdf), [the error share for learning machines](https://pmc.ncbi.nlm.nih.gov/articles/PMC6831579/), [language models judging difficulty](https://arxiv.org/abs/2605.18562).
- Shipped systems: [a rhythm game's rating and reward code](https://github.com/ppy/osu), [another's](https://github.com/etternagame/etterna), [a sight-reading test](https://pianomarvel.com/feature/sasr).
