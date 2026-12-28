# The base curriculum: a three-year beginner course

The first shipped plan of [core_16](../features/core_16-curriculum-plans.md) ([d325](../decisions/game.md#d325)), the MVP goal of the curriculum programme ([program-curriculum.md](program-curriculum.md)). The order and kinds of skill follow a public music-school piano curriculum; the words, the pieces and the tests are ours. A syllabus is a list of topics and their order; we copy no text, no chart and no repertoire list. Pieces in every node are our own or public domain and pass `piece:lint`; a reviewer agent approves one after the checks (d262).

**The frame of reference.** The course is how the whole curriculum feature is judged: it must run in the game end to end, from the teacher's editing to the student's recall, and each part is built for what the course needs of it. A part the course never uses is questioned (AX-0, d151).

| Part | What the course asks of it |
|---|---|
| core_14 knowledge | every strand above is a topic, and every play and answer counts toward one |
| core_15 recall | scales, chords and note reading come back by spaced cards |
| core_16 plans | the course is the plan: years as groups, tests on links, a milestone per year, assignments |
| core_17 lessons | the lessons of the strands, a master and a variant for a young child and for an adult |
| ft_1_43 studio | the teacher can open the course, change it and assign it |
| ft_1_44 marks | fingering and chord marks in the scale and chord lessons |
| ft_1_45 road | the student sees the three years as a road on the wall |
| ft_1_46 shoulder | Kiur asks the due cards |
| ft_1_47 skill chart | the strands feed the six axes |
| ft_Y_22 courses | a later course is a second plan of the same kind |

AX-0: each year ends in playing and reading more. AX-1: a year's test asks for more correct repetitions, never punishes. Nothing is locked ([d305](../decisions/game.md#d305)).

## 1. Source

- A published piano curriculum of a public Estonian arts school: two stages (younger, middle), an individual lesson one to four times a week, 35 weeks a year, ongoing spoken feedback, and one concert appearance with two pieces to finish the younger stage.
- The order of its strands is checked against exam boards, method books and studies in [beginner-course-order.md](../knowledge/beginner-course-order.md).
- TODO(R3): check it against the current national framework curriculum for hobby schools, and against the school plan the maintainer's family follows, if the maintainer names one.
- Open licences were searched: no CC BY multi-year piano course exists; open theory texts (CC BY-SA, CC BY-NC-SA) are not copied.

## 2. The skeleton (year 1 = the MVP)

| Strand | Younger stage, first years | Middle stage, later years | What exists today |
|---|---|---|---|
| Posture and touch | sitting, relaxed hands, no tension | technique carried on | Kiur's first lesson card (to write) |
| Note reading | notes on the staff, both hands | fluent reading | trainer: note names (ft_0_17), ft_1_39 lessons |
| Rhythm and meter | pulse, beat, note lengths, meter | wider rhythms | beat lanes, Tempo play |
| Dynamics, tempo, phrase, articulation | the first signs, played and heard | expression | ft_1_39 catalog areas, gaps to list |
| Scales | C, G, D, F major; A, E, D minor; hands apart, then together, over several octaves | all keys up to three accidentals; apart and together | ft_1_29 (planned), ft_1_28 |
| Chords | short triads, hands apart then together, block and staccato, with the pedal | three and four note chords, a short arpeggio | chord trainer |
| Chromatic scale | up and down over several octaves | up and down | ft_1_29 |
| Repertoire | one or two studies of different technique, at least three pieces of different character a year | at least two studies, two pieces, two ensemble pieces a year | piece book |
| Analysis | form and harmony of a piece, simply | the same, deeper | ft_1_39 |
| Playing by ear and making music | a rhythm tapped back, a short tune copied, an ending of one's own; every exam board read gives the ear about a tenth of its marks | the same, longer; a tune in another key | ear trainer (ft_1_10), Mend (ft_1_68), endings (ft_1_75), major and minor (ft_1_76), exchange (ft_1_21), piece maker (ft_1_02); a rhythm tapped back (the rhythm trainer, ft_1_78) |
| Hearing and self-assessment | listen to one's own playing, say what to change | the same | results screen, symbols (d312) |
| Performing | play two pieces for others to end the stage | solo outside the school; ensemble | TODO(R3): a showcase node (ft_1_21 exchange) |
| Chord symbols and accompaniment | | introduced | ft_1_29 |

## 3. Working steps

1. TODO(R3): map every row to a topic id of the catalog and mark each gap (a lesson, a piece, a test) in `docs/features/ft_1_39-theory-lessons.md`.
2. Year 1 as a plan file in the curricula folder of core_16 (`content/curricula/`, built in core_16 slice 1), once step 1 is done (a TODO in core_16); years 2 and 3 are the same file extended.
3. Pieces: the number needed per node is listed; they are written as drafts, by hand or in the piece maker, and approved by d262.

## 4. Reading fluency: how fast the course gets there

The level table (`content/curriculum/levels.json`) and the shipped pieces, checked against six marks of a fluent reader. The table sets what a piece may ask; it locks nothing (d305), so a teacher may go faster.

| Mark | Where the course reaches it | What exists today | Gap and where it is planned |
|---|---|---|---|
| Both staves at once | level 2 reads the bass clef alone, level 4 both hands on the grand staff (year 1) | grand staff and two hands (ft_0_15), hands apart in learning (ft_1_32 rule 13) | eight approved two-hand pieces at level 4 and five at level 5; first sight's both-staves focus (ft_1_49 rule 6) |
| Intervals, not note names | steps (levels 1, 2), thirds (level 3), leaps to a fifth (level 5) | the note trainer names single notes only (ft_0_17); interval lessons F1 to F3 are drawable, none written; recall cards for intervals are planned (core_15) | first sight's interval focus with a lit first note and the "shape read" measure (ft_1_49 rules 6, 7) |
| Reading ahead | not trained | the learning view shows the bars ahead faintly (ft_1_32 rule 20) | first sight's cover (ft_1_49 rule 5) |
| Rhythm patterns | note values grow by level; eighths at level 5 | beat lanes (core_13), Tempo mode (core_01); rhythm drills not built (ft_0_12) | first sight's rhythm-cell focus (ft_1_49 rule 6) |
| Unfamiliar keys and accidentals | the scale strand: C, G, D, F major and A, E, D minor in year 1 | every key is allowed at every level; the circle of fifths (ft_1_28); scales and chords (ft_1_29, planned) | of the 53 approved pieces of levels 1 to 5 seventeen are in G major, F major and A minor, two in D minor, two in E minor and the rest in C major; first sight's key focus (ft_1_49 rule 6) |
| Unfamiliar music without stopping | not trained | every piece is learned before it is practised (ft_1_32); the strict clock of Tempo mode never waits (core_01) | first sight (ft_1_49) |

**Learning and fluency are two skills.** Learning a piece bar by bar and Wait mode take a piece in without rehearsing a mistake, and stay as they are (AX-0). Reading new music without stopping is trained apart, in first sight, where the music never waits. Reading serves playing, never the other way round (d335).

- TODO(R3): waits on core_16 "the base course's year 1 as a plan": a round of five first-sight passages on every practice day, its focus following the strand being taught that week (a key with its scale, a note value with its rhythm).
- The target and its areas: [piece-book-1000.md](piece-book-1000.md).
- TODO(R2): more easy tunes, each checked and read as d262 says. What is still thin: tunes with eighths for both hands at 8 to 13 points in 2/4, 3/4 and 6/8, and more for the left hand alone at 15 to 18, while the old books hold dozens at that stage. For the left hand alone stand `irish-washerwoman`, `rakes-of-mallow`, `mountain-king` and `girls-and-boys` at 12 to 15, `sailors-hornpipe`, `unfinished-symphony` and `handel-country-dance` at 15 to 18, and six pieces of Bach's cello suites at 18 to 22. For both hands at 12 to 21 stand `oh-susanna`, `little-brown-jug`, `keel-row`, `john-peel` and `chizhik-pyzhik` in 2/4, `endearing-young-charms`, `blow-the-wind-southerly`, `amazing-grace`, `daisy-bell`, `oranges-and-lemons`, `ye-banks-and-braes`, `hole-in-my-bucket`, `streets-of-laredo`, `la-cucaracha`, `kommt-ein-vogel`, `spanish-ladies` and `stenka-razin` in 3/4 and `mulberry-bush`, `what-can-the-matter-be`, `off-she-goes`, `glory-hallelujah`, `hickory-dickory-dock`, `jolly-good-fellow`, `hey-diddle-diddle` and `humpty-dumpty` in 6/8. Between 17 and 31 points stand twenty-six short classics as written, for both hands: eight of Türk's Handstücke (`turk-little-run-in-d`, `turk-little-piece-in-e-minor`, `turk-little-piece-in-b-flat`, `turk-allegretto-in-c`, `turk-allegretto-in-d`, `turk-larghetto-in-f`, `turk-poco-adagio-in-g`, `turk-poco-adagio-in-a-minor`), ten of Schumann's Op. 68 (`schumann-melody`, `schumann-little-piece`, `schumann-soldiers-march`, `schumann-wild-horseman`, `schumann-little-study`, `schumann-sicilian-dance`, `schumann-poor-orphan`, `schumann-first-loss`, `schumann-hunting-song`, `schumann-happy-farmer`), `burgmuller-pastorale` beside the six other numbers of Burgmüller's Op. 100, three of Gurlitt's Op. 82 (`gurlitt-weathercock`, `gurlitt-gondola`, `gurlitt-moth`), `minuet-in-g-minor-petzold`, `fur-elise-opening`, `old-french-song` and `tchaikovsky-wooden-soldiers`, beside `windmill`, three jazz songs for beginners and sixteen tunes known by ear with our own or an easier left hand (`happy-birthday`, `blue-danube`, `silent-night`; in 6/8 `skye-boat-song`, `bear-over-the-mountain`, `heath-rose`, `moldau`, `old-castle`, `beethoven-shepherds-song`; in 2/4 `habanera`, `neapolitan-dance`, `beethoven-seventh-allegretto`; in 4/4 and 2/2 `vivaldi-spring`, `moon-has-risen`, `great-gate`; in 3/8 `libiamo`); still thin there are tunes in 4/4 with eighths. Between 24 and 40 points stand twenty-one more classics for both hands, read from the public-domain files of the Mutopia Project: `fur-elise` (whole), `gymnopedie-1`, three of Chopin's preludes (`chopin-prelude-in-a`, `chopin-prelude-in-e-minor`, `chopin-prelude-in-b-minor`), Clementi's first sonatina (`clementi-sonatina-1` to `-3`), `kuhlau-andante`, `mozart-sonata-theme`, `bach-musette-in-d`, `minuet-in-b-flat`, `minuet-in-c-minor`, `czerny-melodic-study-in-g`, `tchaikovsky-morning-prayer` and six more numbers of Burgmüller's Op. 100; two voices in one hand at 20 to 25 points stand in `beyer-the-echo`, `beyer-two-little-flutes`, `gurlitt-morning-song`, `gurlitt-the-low-bell` and `czerny-waltz-in-f`, and at 28 `burgmuller-gentle-complaint`. Between 36 and 50 points stand nine more: `mozart-turkish-march`, `schubert-moment-musical-3`, `bach-invention-13-bwv784`, `bach-invention-14-bwv785`, `bach-little-prelude-in-f-bwv928`, `bach-prelude-in-d-minor-bwv851`, `beethoven-minuet-op49-no2`, `czerny-melodic-study-in-e-minor` and `burgmuller-op100-07-le-courant-limpide`; the heatmap shows no gap left, and thinnest is what lies above 45 points. Among the easy tunes slurs stand in nine (`schumann-melody`, `schumann-little-piece`, `brahms-lullaby`, `swan-lake-theme`, `owl-in-the-barn`, `paper-swallows`, `cellar-steps`, `whale-song`, `morning-mood`). Many of ours are one shape, four phrases in one hand position with the first strain back at the end: a new tune of our own needs another, and the corpus (core_08 rule 19) is searched before one is written. A loud and a soft place is marked in every newer easy tune; `twinkle-twinkle`, `both-hands`, `winter-lamp` and the others written before them have none (all five method books seen bring the marks in the first book): before adding marks to an approved tune, check that a new `contentVersion` takes no earned star away. `hot-cross-buns` passed its review but stays a draft: as a second piece with no new note it keeps the reading exercises (core_26 rule 9) from starting, and the reading falls behind; approve it once the suggestion passes over a second piece that teaches nothing new to read. See [beginner-course-order.md](../knowledge/beginner-course-order.md).
- What the approved pieces cover, and where they are thin against the old books: `npm run piece:coverage` (a heatmap of kinds of music by difficulty). Choose new tunes from its gaps.
- Pieces written for the keys of the scale strand (approved, d262): G major at level 3 (`fern-path`, `lantern-waltz`), level 4 (`gentle-tide`) and level 5 (`breeze-run`); D minor at level 2 for the left hand (`bear-in-the-den`) and level 3 (`rainy-window`); F major at level 4 (`warm-hearth`), level 5 (`maple-dance`) and level 6 (`ode-to-joy-in-f`); A minor at level 4 (`evening-bell`) and level 5 (`winter-lamp`). Both hands at level 4: `gentle-tide`, `warm-hearth`, `evening-bell`. F major and A minor have no level 3 piece, since the level's right-hand range (C4 to G4) holds no B flat and no A.
