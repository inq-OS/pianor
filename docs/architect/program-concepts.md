# Concept characters and the exchange: plan, parts and contracts

The plan for the world of concept characters ([d351](../decisions/game.md#d351), [d352](../decisions/game.md#d352), [d353](../decisions/game.md#d353)): the student's learned pieces are the vocabulary; talking with a character is an exchange of question and answer phrases cut from them; each character, or family of characters, stands for one musical concept and asks the student's phrases changed by it, harder with each level; the world grows through who arrives and what they ask, never through new painted places. The teacher's layer stays as it is and gains helpers the teacher sends. Its parts are named by their features and taken in the order of section 6. Index: [FEATURES.md](../features/FEATURES.md).

AX-0: every exchange is reading and playing; at least half of its questions come from the piece the student is working on, and every note played counts as practice. AX-1: a wrong key never ends a phrase, only cracks a token; more right answers win more, and nothing earned is taken away. AX-2: the token, the count and the staff say what happened, never praise. AX-3: what the maintainer has not answered is marked `AX-3 provisional` with a `TODO` tag in section 8.

## 1. What the system does

| For the student | For the teacher and the parent |
|---|---|
| A visitor plays a question phrase from the student's own pieces; the student reads the answer from the staff and plays it; first to three tokens | Pairs are found in every piece by rule; a printed sheet per piece shows them on the staff, and one line in the piece's file overrules a wrong cut |
| A phrase book of pairs, heard and mine, opened from the backpack; any pair played like a short piece | Half the questions come from the week's piece, so exchange time is school time |
| Concept characters that ask known pairs changed their own way, over a ladder of ten to fifty or more small levels (d355), each opened by what was played | A page of the concepts found in each bar of each piece, and the list of concept packages a piece on the plan still lacks |
| Visitors that come as things fall due, allies that join, a guest book and sails on the map | Helpers the teacher sends with two taps, each asking for a few bars of a plan piece |

## 2. Parts

| Feature | What | Stage |
|---|---|---|
| [core_18](../features/core_18-phrases-pairs-and-concepts.md) | Phrases and pairs: every piece cut into phrases, question and answer pairs, equal phrases marked, a confidence per finding, an override in the piece's file, a printed sheet; later the concept map | 1 (pairs), 2 (concepts) |
| [ft_1_22](../features/ft_1_22-conversations-and-phrase-book.md) | The phrase book gains pairs: heard and mine, the student's learned pieces already in it, the book in the backpack | 1 |
| [ft_1_21](../features/ft_1_21-challenges-with-characters.md) | The exchange: its rules as pure core, the question picker, the exchange screen with one visitor; the tug is deleted once the exchange passes the home trial | 1 |
| [core_19](../features/core_19-variation-engine.md) | Variation engine: a known phrase changed by one rule (an octave, a widened step, another key or position, a dotted rhythm, a held left hand, a slip), or refused with its reason by the gate; recipes, never pieces; a sample board per change and band | 2 |
| [ft_1_52](../features/ft_1_52-concept-character.md) | Concept character: one ladder, its level the student's; questions from the book and made at that level; the warm-up; the prize rung; available for Kiur's window; switched per player | 2 |

Reserved ids, no file yet; each file is written by the slice that starts it:

- **ft_1_53 Visitors** (stage 3): families as data on the template figure, two places filled a day after a few minutes of practice (need first, then pleasure), at most three callers a day, a visitor held back while the book is too thin, the guest book, a sail per family on the map. <!-- docs:ignore: reserved ids -->
- **ft_1_54 Allies and parties** (stage 4): an ally plays its layer under the student and asks one question with its change; two characters combine their changes, written out, into a variation kept as a recipe. <!-- docs:ignore: reserved ids -->
- **ft_1_55 The teacher's helpers** (side track A; written by the helpers' thread): a helper asks for chosen bars of a plan piece, a number of clean plays, by a day; it extends the wanderer the teacher can already send ([ft_1_37](../features/ft_1_37-teacher-runs-the-cast.md)). <!-- docs:ignore: reserved ids -->
- **core_20 Rhythm without a clock** (side track B): long and short judged from the ratio of the student's own notes in Wait mode; research first, section 7. <!-- docs:ignore: reserved ids -->
- **core_21 Generator to a target** (side track C): candidates generated under hard rules and scored by the difficulty estimator (core_08); research first, section 7. <!-- docs:ignore: reserved ids -->
- **ft_1_56 Improvised form** (side track C, after stage 2): the student plays an answer of their own under a character's rules shown as symbols, written on the staff as played, judged by the concept rules. <!-- docs:ignore: reserved ids -->
- **ft_Y_29 onward: concept packages**, one file each, written when a package is ordered (section 5). <!-- docs:ignore: reserved ids -->

### What changes in what exists

- **The tug** (ft_1_21): stays for the oak spirit until the exchange passes the home trial (gate 1); then slice 1.6 deletes its rules, screen, tests and its ledger entries' tug parts (d100, d129, d132, d135, d278) in one change, each rewrite on the maintainer's word at gate 1. Kiur's practice tug goes with it.
- **Teaching** (ft_1_22.AC3, `core/exchange/teach.ts`): stays; a taught phrase still enters the book as heard. In stage 2 a new pair taught inside an exchange uses the same echo.
- **The shared exchange shape** (`TurnPlan`, `ExchangeResult` in `core/exchange/exchange.ts`, contract A.10): the exchange is one more `ExchangeKind`; the tug's kinds leave in 1.6.
- **Presence** ([ft_1_25](../features/ft_1_25-world-state-and-presence.md)) and the teacher's cast (ft_1_37, ft_1_50): decide who stands where today, unchanged in stage 1; visitors (ft_1_53) add to the draw in stage 3. <!-- docs:ignore: reserved ids -->
- **Evidence and recall** (core_14, core_15, ft_1_51): notes answered in an exchange write evidence, problem notes and recall credit like any other play.
- **The prize ladders** ([cast-and-phrases.md](cast-and-phrases.md) section 1): stay; a won exchange gives the rung the won tug gave.

## 3. The exchange in stage 1

Three rules, all a student holds in the first week. Kiur shows each rule once, playing both sides.

1. **It plays, I answer from the staff.** The visitor plays the question; it shows on the staff in the visitor's colour. The answer then shows in the student's colour, and the student reads and plays it. Every key sounds at once and the game waits for the right key, as Learn does; rhythm is not judged in stage 1.
2. **Two wrong keys and the token goes to the visitor.** A token sits by the cursor. The first wrong key cracks it; the second sends it to the visitor. An answer with no wrong key, or one, gives the token to the student (cracked if one). The answer is always played to its end.
3. **First to three tokens.** At most five turns, about a minute; no question twice in one exchange.

Kept on a loss: every pair heard, the XP of ft_1_21.AC28, and no wait before trying again: no practice gate, no cool-down. Nothing is taken away. At least half the questions come from the week's piece. Feedback is the token, the cursor and a count ("3/4"), never a sentence (d312).

**The screen** (the maintainer chose the sketched look at gate 0): the scene above and the parchment staff below, as teaching draws it today. The question's notes are in the visitor's colour with a box of that colour on the note it plays; the answer's bars stay empty until the student's turn. The answer's notes are blue; a note right the first time turns green and a wrong key shows faint red with its name, as in Learn; the cursor and its blue arrow are Learn's. The token is a pixel coin over the cursor box, whole, then cracked. The tally stands on a strip along the parchment's top that holds no note, on the right: three rings in the visitor's colour, then three blue rings, a won token as a coin in its ring. A visitor's note colour on the staff is never green, red, orange or blue, which already mean right, wrong, right after a wrong key and the student. AX-3 provisional: violet for a visitor with no ink of its own; sizes and places, until the home trial.

Rules that come later, one at a time with a character (ft_1_21 TODO tags): the lead after a clean answer, a new pair taught for free, two answers to choose from (picked by the first two notes), the fork at the cadence, an accent from a concept already won.

## 4. Phrases and pairs

- A piece is cut into phrases of two or four bars (a pick-up joined to the first, d120). A cut falls at a marked part (a song's part, ft_1_36), a rest, or a long note; never inside a tie.
- Two consecutive phrases of equal length form a pair only where the first ends away from the home note and the second ends on it. Phrases that do not pair are left out.
- Equal phrases (the same pitches and lengths) share a letter, and a pair repeated in a piece counts once.
- Every pair carries a confidence: sure or unsure. An unsure pair is never used in play; it only shows on the sheet.
- The piece's own meta file may overrule the rule with an optional `pairs` field (the pairs given, or an empty list for none); found pairs are then ignored for that piece.
- Which pairs exist is worked out from the piece each time, like a cache rebuilt at start-up (keyed by the piece's version, as `PieceTopicCache` is); nothing about a piece's pairs is saved.
- A printed sheet per piece shows each pair on the staff with its letters and confidence, for the maintainer or the teacher to look over (d286).

## 5. Contracts

Pure types in `src/core/` (no Phaser, DOM, Web MIDI or Web Audio), each content and save format with `schemaVersion` and a zod schema. Names and meanings bind; file paths and helpers are free to choose. A contract changes only through a `TODO` tag.

```ts
// core_18: phrases and pairs (derived, never saved)
type BarSpan = { from: number; to: number };   // chart bars, a pick-up is bar 0 (d120), inclusive
type Phrase = { piece: PieceId; bars: BarSpan; letter: string; endsHome: boolean };   // equal phrases share a letter
type Confidence = 'sure' | 'unsure';
type Pair = { id: string; piece: PieceId; question: Phrase; answer: Phrase; confidence: Confidence; because: readonly CutReason[] };
type CutReason = 'part' | 'rest' | 'longNote' | 'override';
type PairOverride = { question: BarSpan; answer: BarSpan };   // in a piece's meta: `pairs?: PairOverride[]`, optional (no version step, d069.3)

// ft_1_22: the book of pairs (derived from the world, the learning record and exchange records)
type PairState = 'heard' | 'mine';
type BookPair = { pair: string; state: PairState; heardOn: DayString; mineOn?: DayString };

// ft_1_21: the exchange
type ExchangeRules = { tokensToWin: number; wrongToLose: number; weekShare: number; minPairs: number };   // EXCHANGE_RULES, tunables on System config (ft_1_63)
type Token = 'whole' | 'cracked';
type ExchangeTurn = { pair: string; wrong: number; firstTry: number; notes: number; token: 'student' | 'visitor'; cracked: boolean };
type ExchangeState = { visitor: string; seed: string; questions: readonly string[]; turns: readonly ExchangeTurn[]; student: number; visitorTokens: number; done?: 'won' | 'lost' | 'left' };
type ExchangeRecord = { at: string; visitor: string; outcome: 'won' | 'lost'; turns: readonly ExchangeTurn[]; xp: number };   // profile: `exchanges?`, optional
```

Save documents (core_11): no version step in stage 1. The `world` document gains an optional record of the days each pair was heard and answered clean (beside `MetRecord.taughtOn`); the profile gains optional `exchanges` beside the tug records (d069.3). A pair of a piece the student has learned (ft_1_32's `learning` record) is mine from the day it was learned, so a save of today starts with its learned pieces in the book and needs no migration.

The numbers of section 8 are tunables on the System config page (the exchange group), so the home trial can try others with no build. Content: stage 2 adds one file per concept, stage 3 one file per visitor family; each is checked when loaded, and a contract test in CI rejects a file that breaks the package rules.

**A concept package** (ft_Y_29 onward) is one data file, one finding rule and at most one change rule; it may not touch the judge, the staff, the exchange or a scene. Its **N half** (so the piece can be learned): what the staff must draw and the judge must judge, the finding rule with bars where it must and must not fire, tester runs. Its **C half** (the character): the change rule with every refusal case, its levels and forms, the family that carries it, what it does as an ally, the lesson and trainer it leans on, a sample board per level, a check that each level yields enough playable pairs, and an end-to-end test that reaches it from the menu, loses once, learns an answer and wins. <!-- docs:ignore: reserved ids -->

## 6. Stages and gates

Each slice is one thread and one pull request; each leaves the game working. Sizes: S under a day of an agent's work, M a day or two, L several days in two or three pull requests. Models and effort per d340.

| Stage | Slices | The student can at the end | Gate |
|---|---|---|---|
| 0 Paper | 0.1 this plan and the stage 1 feature files; 0.2 three sketches of the exchange screen | nothing new | gate 0, passed: the maintainer chose the sketched look (section 3) |
| 1 First exchange | 1.1 phrases and pairs with sheets (core_18, S); 1.2 owned pairs (ft_1_22, S); 1.3 exchange rules and picker (ft_1_21, M); 1.4 exchange screen with one visitor (ft_1_21, L); 1.5 the book in the backpack (ft_1_22, M); after gate 1, 1.6 the tug goes (M) | exchange phrases of their own learned pieces with one visitor; the tug is gone | gate 1: the home trial, three exchanges with nobody explaining |
| 2 First concept character | 2.1 the trial readout (ft_1_21.AC36); 2.2 the piece in hand first and the exchange's numbers on System config; 2.3 variation engine (core_19 slice 1); 2.4 concept character's rules (ft_1_52 slice 1); 2.5 its screen on the oak spirit (ft_1_52 slice 2); 2.6 its warm-up (core_19 slice 2, ft_1_52 slice 3); 2.7 the mistake spots asked first (ft_1_52 slice 4, after ft_1_67 slice 4); later the lead and a new pair taught, the concept map (core_18) | meet a character that asks new music at their level on one concept, beside their own pairs, rising as they play | gate 2: each change's and each band's sample board passed by the board-reviewer agent (d262); the concept form on from its build (the maintainer's word), off per player by the teacher |
| 3 The world fills | 3.1 visitors (ft_1_53); 3.2 guest book and sails; 3.3 two answers and the fork; 3.4 a third concept | meet different visitors on different days | names for the families (KERI-TODO) <!-- docs:ignore: reserved ids --> |
| 4 Depth | allies, parties, the sign form (ft_1_54); concept packages on order | win with an ally, face a pair | packages ordered <!-- docs:ignore: reserved ids --> |

Slices 1.1 to 1.3 are pure logic; 1.4 and 1.5 follow them on the look of section 3. Side tracks run beside the main track, one at a time: **A** the teacher's helpers (ft_1_55; A.3 needs stage 1), **B** rhythm without a clock (core_20), **C** the generator (core_21) and the improvised form (ft_1_56, after stage 2). <!-- docs:ignore: reserved ids -->

## 7. Checks, spikes and stop conditions

A slice is done when every check that applies has passed and the student reaches it from the menu (d339).

| Check | Applies to |
|---|---|
| Unit tests written before the code | every rule in the core |
| Contract test over content files | every concept and visitor file |
| The four simulated players | exchange rules, every concept level |
| An end-to-end test from the menu, and screenshot comparison | every screen |
| Ergonomics review by a fresh reviewer (d293) | every change to controls |
| Tester runs over the likely play scenarios | everything that changes what is played or judged |
| Playtest by a simulated young non-reader, against what failed in the tug | 1.4, 2.4, each new exchange rule |
| Sample board | every change and level |

The simulated players, as fixed tests: the perfect player always wins three to nothing; the player who slips on the first note of every answer cracks its tokens, never loses a whole phrase, and always finishes; the player who echoes the visitor's question loses, is never stuck, and leaves with XP for every right note and every pair heard; the random player cannot make an exchange run forever or crash it. The echoing player is the lasting regression test for the tug's failure.

**Spike B.1, rhythm without a clock.** Judge dotted pairs, even pairs and triplets from the ratio between the student's own consecutive notes. The measure is built: Pulse judges each onset against the student's own pace ([ft_1_64](../features/ft_1_64-learn-pulse.md)), and the note-values ladder sorts a gap among its rivals by the gaps beside it (core_22 rule 21); the spike runs that code on synthetic plays (labelled `synthetic`), then the maintainer's from the timing lab. Pass: a dotted pair told from an even pair in nine plays of ten, for a careful player and an uneven beginner. If it fails: rhythm concepts use Learn's following clock in place of waiting on each key, and no other concept is affected. **Result (synthetic plays, `src/core/trainer/rhythmMeasure.test.ts`, 1000 plays a cell, a phrase of half notes around the target bar, pace 60 to 110 bpm; right plays accepted, wrong plays refused, of 100): PASS over three places of a run, for the player whose wobble grows with the gap.** Four players: careful and uneven, each once with the same jitter on every onset (3% and 12% of a beat) and once with a wobble that grows with the gap (4% and 12% of it), the uneven ones with a pace drift of up to 10% and a dotted pair squared to 2.4 to 1. Careful, at a single place: 94 to 100 accepted and 96 to 100 refused for the dotted pair, the even pair, the triplet and two eighths. Uneven by the gap: 76, 97, 91 and 82 accepted at one place, 94, 100, 99 and 98 over three, with 99 to 100 wrong plays refused. A dotted pair played with the dot left out (a quarter and an eighth) is the nearest rival: the careful player's is refused 99 to 100, the uneven one's 74 over three places, 7 accepted, the rest unsure. The shipped pieces, every gap off by 12% of itself: 14 of 5,192 answers wrong. Uneven by the onset, over three places: the dotted pair 82 accepted and 6 refused (the rest unsure), the even pair 98, but the triplet 69 and two eighths 28: a wobble of an eighth of a beat hides a swung pair, whatever the rule. The rule before it (each gap within a quarter of the run's pace) accepted 33, 77, 43 and 63 of the uneven by the gap over three places. Pulse's bands stay as they were (a careful player 94 to 99 accepted, but a swung pair passes about half the time; the uneven ones 13 to 33 accepted). So a rhythm concept may judge by rule 21 over a run or an exchange that asks its value at three places, once the player model is fitted to real hands (the NEEDS-HUMAN line in core_22).

**Spike C.1, the generator to a target.** Learn note-to-note habits from the shipped public-domain pieces, generate two hundred phrases at three target profiles, score them with core_08, print a sample board of the best. Pass, as [program-difficulty.md](program-difficulty.md) section 4.6 sets it: half of what is drawn has the asked demand exactly and its load inside the level's band, and on a by-ear board of twenty no more than four are refused. If it fails: questions keep coming from the variation engine and first sight keeps its composer; the improvised form does not need it.

## 8. Choices made under the axioms

Each is `AX-3 provisional` until the maintainer or the home trial says otherwise.

1. **The word.** "Exchange" in the repo; the characters call it whatever their line says, through string keys.
2. **The numbers** (`EXCHANGE_RULES`, System config's exchange group): `tokensToWin` 3, `wrongToLose` 2, `weekShare` 0.5, `minPairs` 3 (d362: an exchange is at most five turns; with fewer pairs a pair comes back at most once, never twice in a row, so a visitor waits for at least half its turns in pairs, `pairsNeeded`). Held against play as `exchange.won` ([core_24](../features/core_24-real-play.md)).
3. **The week's piece** is the piece in hand (ft_1_62), else the assigned piece with the nearest due day (core_16), else the piece learned or practised most recently.
4. **The stage 1 visitor** (the maintainer's choice): Puuvaim on the knoll, from his talk: his menu offers the exchange in place of the tug once the student's book holds `minPairs` askable pairs; the tug stays for a smaller book until slice 1.6.
5. **First concepts:** steps and leaps first, carried by the oak spirit, the only character in an open scene when it was chosen: it has a ladder of fifteen levels, a level the student already earns from played pieces, and made pairs at every level; register (no ladder, needs core_19 first) and note values (the fisherman's, choice 6) after it. The maintainer chose it, switched on as soon as it is built, without waiting for the home trial.
6. **The cast:** the oak spirit steps and leaps first (choice 5) and then register, the fisherman note values, the border guard syncopation, the teacher scales and evenness, Kiur none (he shows every change first and plays the other side), every other concept a family. The oak spirit's steps and leaps and the fisherman's note values are built. `AX-3 provisional:` the fisherman's went in without the maintainer's own word; removing `content/concepts/note-values.json` takes it back.
7. **Approving variations** follows d262: one sample board of twenty per change and band of ten levels (two phrases a level) is marked by the board-reviewer agent, after which that band's variations and made pairs show without a per-item yes; the maintainer may still refuse by ear.
8. **Helpers and errands:** one mechanism underneath, two faces: helpers for music, errands for chores, never sharing a carrier.
9. **Family names and homes:** none invented. KERI-TODO: a family shows its concept's symbol until the maintainer names it.
10. **The tug** stays until the exchange passes the home trial, then goes in one change (slice 1.6).
11. **Hands:** an answer is asked in the hands the student last learned that piece in (ft_1_32), both when unknown.
12. **How many levels.** A ladder of ten to fifty or more levels per concept, one new thing a level, shared with the trainers (d355, [pillars.md](pillars.md) section 5). A sample board covers a band of ten levels, two phrases a level (choice 7 still waits on the maintainer).

## 9. Ideas from musical games

Not planned. Games that music traditions already play share one shape, a frame that does not move and one plain rule inside it, which is the template rule of [program-difficulty.md](program-difficulty.md) section 4.6 (d358). Each idea here is a boxed minigame of about five minutes or a puzzle the adventure's story can place; none needs a new place. Only the rule is borrowed, never a people's songs or dress, and the character says truthfully where the rule comes from. Sources: [research-library.md](../knowledge/research-library.md), "Games that music traditions play". In rank order:

- IDEA: **the last word** (the oak spirit). It sings a line; the next line must begin with the three notes the spirit ended on. Three or four lines lie on cards, the student finds the right one by reading and picks it by playing it, a wrong start crosses out the card it belongs to, and the lines grow into a whole song played back at the end. Harder: the line is only heard; the cards differ by one note; none of them fits. From regilaul, where the others take up the leader's last word, and the cards of uta-garuta. New for the engine: the phrase generator asked for a line that begins with given notes, beside lines cut from the student's pieces.
- IDEA: **the boat round** (the fisherman). A round: both play one tune from one page, the fisherman two bars behind. First a clock that stands still at the student's next note until it is played, the count being how often the boat waited; then the strict clock; then the student enters second; then a third voice. Every bar is played by the student. Weak: few tunes work as rounds (Brother John is in the game), so more must be written. New for the engine: that waiting clock with a second part running on it, which one-hand practice and the two halves below could use too.
- IDEA: **pass the ember** (whoever is at the bonfire). A tune goes round the circle, a bar each, and the student's bar moves every round; a clean bar makes the next round faster, a missed one dims the ember, and the last bar is played three times by all together. From stone-passing games of Ghana, panpipe pairs of the Andes and the threefold ending of Indian concert music. Weak against AX-0: with four in the circle the student plays one bar in four, so two or three play better.
- IDEA: **a tune in two halves** (a puzzle or mission). Two islanders each know every other bar; the student learns one half from each and then plays with both, so the tune is whole. From Andean panpipe pairs and the interlocking parts of Balinese music.
- IDEA: **the torn dance** (a puzzle). A dance torn into scraps of one bar: some can only begin, some only end; the student plays the scraps, lays them in an order that works, many do, and plays the dance. From the dice games of the eighteenth century, where every bar of one place does the same job. Weak against AX-0: more sorting than playing.
- IDEA: **tunes that fit.** Two phrases the student knows, found by reflection to share a harmony plan, played at once, one per hand or one each (partner songs, a new tune on old chords): what the boat round grows into.
- IDEA: **sit in or sit out.** When a visitor calls a tune the student has not learned, the student chooses: listen, accompany quietly, or take the tune (the manners of a swing jam). A choice on top of another game, not a game.

Covered elsewhere: a hard rhythm tapped first is the rhythm trainer ([ft_1_78](../features/ft_1_78-rhythm-trainer.md)); a style as a pack of templates is the characters' voices ([ft_1_70](../features/ft_1_70-character-voices.md)) and the jazz figures ([ft_1_58](../features/ft_1_58-smooth-jazz.md)). Trading improvised bars and accompanying, then swapping, belong to the backing tracks.

## 10. What Learn and the world give the programme

Parts built beside the programme that it reads, and how:

- **The piece in hand** ([ft_1_62](../features/ft_1_62-piece-map.md)) is the clearest sign of the student's piece: the exchange's week's piece is the piece in hand first (choice 3, built).
- **The mistake spots** ([ft_1_67](../features/ft_1_67-learn-performance.md) rule 9): one record per piece of the bars the student keeps getting wrong, with their cause. An exchange is played as Wait mode is, so it trains the Notes cause: a character asks a pair holding a Notes spot of the piece in hand first, and a clean answer there counts as a right play of the spot (ft_1_52 slice 4). The exchange keeps no record of its own.
- **Pulse and the note-values ladder** judge rhythm at the student's own pace, which is spike B.1's measure (section 7).
- **"Ear, spot the slip"** and **"Home"** ([ft_1_68](../features/ft_1_68-learn-side-quests.md) ideas) share parts with this programme: spot the slip is a variation (core_19 slice 3), and Home and the improvised form (ft_1_56) judge by one set of concept rules (core_21's TODO on concepts as named parts). <!-- docs:ignore: reserved ids -->
- **System config** ([ft_1_63](../features/ft_1_63-system-config.md)): the exchange's numbers are tunables (built), and so is the concept form's switch, so they can be tried at the home trial without a build.
- **Kiur's window** ([ft_1_66](../features/ft_1_66-kiur-alive.md)): a concept character with an exchange ready counts as available.
- **Reviewer agents approve tunes** (d262): made pairs and variations are approved per board by the board-reviewer agent, so stage 2 does not wait on the maintainer's ear.

