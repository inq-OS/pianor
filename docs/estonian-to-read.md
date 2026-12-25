# Estonian lines to read

Lines of the game no native reader has gone through yet, grouped by the screen they stand on (ft_0_18.AC3). `npm run human:board` takes the words themselves from `src/core/text/strings.et.ts` and shows them on the maintainer's board, where a line is corrected in place; the lines doubted here come first. The sitting at the keyboard is in [hardware-test-checklist.md](hardware-test-checklist.md).

**Keeping it in step.** New student-facing text joins its group here (often a pattern below takes it by itself). A group that was read leaves this file in the pull request that puts the corrections in, and the `NEEDS-HUMAN` tag named under `Covers` goes too (only a tag the group asks about whole; one that also wants a look at the screen keeps its own place on the board). Grown-ups' screens (teacher, home, piece maker, admin, test pages) are left out. A line without letters, and one that is the same in both languages, is left out by the tool.

Format: `### <id>: <title>`, then list items `Where`, `Keys` (string keys, `*` for any part), `Titles` (a content file whose `titles.et` are read), `Covers`, and `Doubt` (a key, the suggested line in quotes, and the reason).

### fisherman-band: The fisherman, his evening and the band

- Where: the jetty, and the band's page
- Keys: `talk.fisherman.band.*`, `talk.fisherman.evening.*`, `band.*`
- Covers: ft_1_83 "read the Estonian of what he says about the band"
- Doubt: `talk.fisherman.band.askBeat` "Mina hoian takti." "Löök" is one beat; the beat one keeps is "takt".
- Doubt: `talk.fisherman.band.haul` "Kahest klahvist piisab. Kuula enne, kuidas me tõmbame, kui keegi takti ei hoia. Siis mängi sina ühtlaselt." The same word.
- Doubt: `talk.fisherman.band.play` "Minu osa on nüüd ühe öö seisnud. Mängi see mulle ette, üks kord algusest lõpuni ja ühegi vale klahvita." "Settima" is what sediment does.
- Doubt: `talk.fisherman.evening.agreed` "Hästi. Bänd ei oota kadunud nooti: kui üks läheb mööda, tule järgmisel sisse." "Hea." alone, as an answer, reads as a translation.
- Doubt: `band.nobody` "mitte keegi" As a word standing alone in a list.

### accordionist: The accordionist

- Where: the village plaza
- Keys: `talk.accordionist.*`, `character.accordionist.*`
- Doubt: `talk.accordionist.band.resumes` "Hästi. Takt takti haaval: valsil pole kiiret." "Hea." alone, as above.
- Doubt: `talk.accordionist.band.practices` "Kõigepealt need taktid, kus sa komistad, igaüks eraldi. Siis kõik ühe hooga." The player stumbles, not the bar.
- Doubt: `talk.accordionist.band.askDance` "Mina mängin akorde." "Hoian akorde" follows the English.
- Doubt: `talk.accordionist.recall.dusk` "Päev on läbi. Nüüd hakatakse tantsima." "Päev on tehtud" follows the English.
- Doubt: `talk.accordionist.recall.answers` "Eelmine kord {right} {right|vastus|vastust} {total}-st. Lugesin kolme kaupa." With one right answer it says "1 vastust"; the same in the other characters' lines.

### scholar: The student from Tartu

- Where: the plaza and the crossroads
- Keys: `talk.scholar.*`, `character.scholar.*`
- Doubt: `talk.scholar.band.resumes` "Hästi. Takt takti haaval. Mul on pliiats, kui vaja." "Hea." alone, as above.
- Doubt: `talk.scholar.band.practices` "Kõigepealt need taktid, kus sa komistad, igaüks eraldi. Siis kõik ühe hooga." The player stumbles, not the bar.

### fiddler: The fiddler and the birdwatcher

- Where: the grassy knoll, the crossroads and the plaza
- Keys: `talk.fiddler.*`, `character.fiddler.*`, `talk.birdwatcher.*`, `character.birdwatcher.*`

### oak-spirit: The oak spirit, and the fire

- Where: the grassy knoll
- Keys: `talk.puuvaim.*`, `character.puuvaim.*`, `talk.fire.*`
- Covers: ft_1_22 "read Puuvaim's Estonian lines"
- Covers: cast-and-phrases "the maintainer reads the lines of section 5"
- Doubt: `talk.puuvaim.askHalves` "Kas sa tead lugu, mis on kahes pooles?" "Pooleks" is cut in half; the fisherman is asked the same.
- Doubt: `talk.puuvaim.pleasureHelp` "Hästi. Mängi mulle üht tuttavat laulu, aga teistel okstel kui need, kus ta kasvas. Mõni kord. Tuulel ei ole kiiret." "Hea." alone, as above.
- Doubt: `talk.puuvaim.sees.accordionist` "Keegi õpetas {place} kasti hingama. Kast laulab." The place reads better in the middle.

### fisherman: The fisherman's other lines

- Where: the jetty
- Keys: `talk.fisherman.*`, `character.fisherman.*`
- Covers: ft_1_22 "read the Estonian of the lines characters open with"
- Doubt: `talk.fisherman.keptCompany` "Hästi. See oli just selle mere laul. Kahekesi on hall päev lühem." "Hea." alone, as above.
- Doubt: `talk.fisherman.askHalves` "Kas sa tead lugu, mis on kahes pooles?" As the oak spirit's.

### others: Other people of the island, Kiur and the traveler

- Where: every place, and the room
- Keys: `talk.*`, `character.*`, `kiur.*`, `wanderer.*`, `tug.*`, `piece.*.about`
- Doubt: `kiur.headsUp.fisherman` "Kalamees seisab {place}. Kas keegi Pranglilt?" Everywhere else this person is "Kalamees".

### piano: Setting up a piano

- Where: "Seadista klaver"
- Keys: `pianoSetup.*`
- Doubt: `pianoSetup.hasLights` "Kas klahvidel on tuled?" Shorter and more natural.
- Doubt: `pianoSetup.lightsLoud` "Proovin tugevamini: klaver võib häält teha." "Helisema" is for a bell or a phone.

### games-page: Rhythm trainer, transposing, backing band

- Where: "Harjutused", and "Akordid ja saade"
- Keys: `rhythm.*`, `transpose.*`, `backing.*`, `steady.*`, `modes.*`, `mend.*`, `touch.*`
- Doubt: `backing.sax` "Saksofon mängib bändi saatel" "Bändi kohal" is above the band.
- Doubt: `backing.trade` "Neli takti kordamööda: arvuti mängib, sina vastad" "Mäng mängib" says it twice.
- Doubt: `backing.swing` "Mollis sving, 16 takti" "Minoor" is rare for "moll".

### learning: Learning a piece, and its numbers

- Where: the piece map, "Loo kaart", and the pages behind it
- Keys: `learnStats.*`, `learn.*`, `pieceMap.*`, `slip.*`, `mastery.*`, `grind.*`, `ending.*`
- Covers: core_01 "the Estonian wording of the learning, stats and following-clock texts"
- Doubt: `learnStats.focus.none` "Proove veel pole. Arvud tekivad esimese osa lõpuproovist." "Alustab arve" follows the English.
- Doubt: `learnStats.meaning.bpm` "Tempo: kiirus, mille mängija ise valis, lööki minutis, nootide tavalise vahe järgi. Püstjoon on selle proovi hajuvus, punane täpp ebaühtlane proov, punktiirjoon loo oma tempo. Siht: proovist proovi sama kõrgus." A "vurr" is a cat's.
- Doubt: `mastery.proficient` "vilunud" "Oskab" and "valdab" are verbs among adjectives.
- Doubt: `mastery.mastered` "omandatud" As above.
- Doubt: `grind.count` "Alusta ettelugemist" A count-in counts before the music; "sisselugemine" is reading in.

### analysis: Analysis, sight reading, ear

- Where: "Analüüs", first sight and the ear trainers
- Keys: `analyze.*`, `sight.*`, `ear.*`, `chords.*`
- Covers: core_10 "the maintainer reads the Estonian wording"
- Doubt: `sight.againTip` "Sama lõik uuesti: ei lähe arvesse" "Ei loe" can be read as "does not read".
- Doubt: `sight.focus.staves` "Mõlemad käed" As the rhythm trainer says it.

### beats: The beat dots

- Where: the staff's settings
- Keys: `lanes.*`, `settings.beatLanes*`
- Doubt: `lanes.hint` "Klõpsa noodireal, et lisada täpirida. Lohista rida, et seda liigutada. Paremklõpsa seda, et seadistada." One tunes a piano, not dots.
- Doubt: `lanes.next` "Seadista järgmist rida" As above.
- Doubt: `settings.beatLanesTune` "Seadista löögitäpid: millised täpid, laine ja kus need jooksevad" As above.

### intro: The first visit

- Where: the first start of a new player
- Keys: `intro.*`, `road.*`, `door.*`, `goodbye.*`

### young-songs: Names of the young players' songs

- Where: the shelf of songs in young player mode
- Titles: `content/young/songs.json`
- Keys: `young.*`

### lessons: Lesson topics

- Where: the list of lessons
- Keys: `lessons.topic.*`, `lessons.area.*`
- Doubt: `lessons.topic.C15` "Muud rütmi erijaotused" The usual school term.
- Doubt: `lessons.topic.C18` "Segataktimõõdud 5/4, 7/8" The usual school term.
- Doubt: `lessons.topic.B7` "Sammud ja hüpped" The marks in the lesson say "Samm".
- Doubt: `lessons.topic.H8` "Vahedominandid" Which term do Estonian music schools use?
- Doubt: `lessons.topic.P3` "Pöidla allapanek ja käe ülevõte" What a teacher says.

### small: Single words on many screens

- Where: the staff, the piece list, the cards
- Keys: `staff.*`, `feature.*`, `tag.*`, `card.*`, `room.*`, `homework.*`, `shapes.*`
- Doubt: `staff.legato` "LEGATO" The game itself writes "Legato" elsewhere.
- Doubt: `feature.keyChange` "Helistik muutub" "Võti" is the clef.
- Doubt: `feature.meterChange` "Taktimõõt muutub" A beat does not change, the meter does.
- Doubt: `feature.oddMeter` "Ebatavaline taktimõõt" As above.
- Doubt: `feature.fastest.thirtySecond` "Kiireim: kolmekümnekahendiknoodid" The usual term.
- Doubt: `tag.scale` "helirida" The screens say "helirida", "heliredel" and "gamma"; one word for all would be best.
- Doubt: `room.shapes` "Heliredelid ja akordid" As above.
- Doubt: `card.tugsWon` "Võite tegelaste üle" Counted with a number after it.
- Doubt: `homework.same` "Need taktid on juba kodutööks antud" "Koduseks tööks" is stiff.

### rest: Only if you have time: the older screens

- Where: the room, the menu, practice, songs, results, circle of fifths, settings, lessons
- Keys: `menu.*`, `map.*`, `scene.*`, `practice.*`, `song.*`, `songs.*`, `results.*`, `circle.*`, `settings.*`, `item.*`, `rundown.*`, `lessons.*`, `errands.*`, `stats.*`, `info.*`
