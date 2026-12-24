---
id: "ft_1_39"
title: "Theory lessons: a lesson book of everything there is to learn"
scope: "A lesson book under Practice theory that lists every topic of the learning catalog, written lessons as lessons and the rest as ghosted placeholders; each lesson runs the same six steps (Kiur shows with lit keys, the student copies, a pitfall card, tries whose help fades, a play-along in real music, a check played on the keys); a medal per lesson, reviews on later days, nothing locked"
effort: "large"
status: "slice 1 built: the catalog as data, the lesson format and runner, the lesson book on the stand and the lesson screen; slice 2 in progress: the medals kept and read back, the tree as a plan with its loop check and stages; slice 4 begun: 40 of the 173 topics have a lesson, with notes spelled as written, phrases read whole, intervals, finger numbers, chords, bars tapped in time and a keyboard under the staff; reviews and the teacher's lesson are next"
completeness: 50
depends_on: ["ft_0_17", "ft_1_10", "ft_1_28", "ft_1_29", "ft_1_31", "ft_1_32", "ft_Y_06", "core_09"]
---
# ft_1_39: Theory lessons

Release R2 (plan). Index: [FEATURES.md](FEATURES.md). A lesson book under Practice theory (the stand's panel in the room) teaches music theory and notation one idea at a time, with pictures, lit keys, the classic mistakes, play-alongs and a check on the keys. The trainers already built (note names, scales and chords, the circle of fifths, the ear trainer) become the lessons' practice and their review.

AX-0: every step ends with the student playing; no page is only read, and every check is answered on the keys from the staff. AX-1: a step is finished by a run of clean answers, not a total. AX-2.1: feedback says what was played; a medal comes from the check's first-try share.

## Rules

1. **The book lists everything** ([d303](../decisions/game.md#d303)). Every row of [the learning catalog](../knowledge/theory/learning-catalog.md) is in the book, by its area. A topic with a written lesson opens it; a topic without one is a ghosted placeholder showing its name only, not pressable. A new topic is a new catalog row, never deleted because it is not built.
2. **Nothing is locked.** Every written lesson is open at every level. The book marks a suggested next lesson, and the teacher can assign a lesson with a deadline in the curriculum (ft_1_26).
3. **Six steps, the same in every lesson** (content decides which steps a lesson has and their items):
   1. **Show.** Kiur plays the idea under the spotlight (ft_1_31) while the keys light on the on-screen keyboard and the EZ-220 (the light sounds there, wanted in a demonstration); the picture shows the same notes on the staff, with no line: the step is an ear icon (d312).
   2. **Copy.** The student plays back what Kiur showed, keys still lit; the step is the listen-and-repeat icon.
   3. **Pitfall.** A card shows the lesson's classic mistake as a picture (a few keys drawn small with the two notes lit, `keyPictogram` in `src/core/layout/`, and the step's sign ½ or 1; d312), then the student plays the tricky case. The card comes back by itself when a wrong note has that reason (`classifyWrongNote`) and the lesson asks steps or a scale.
   4. **Try.** New items of the idea with fading help: lit at once, then lit after two wrong presses (ft_Y_06's rule), then only after four. `AX-3 provisional:` five clean items in a row finish the step.
   5. **Play-along.** A short phrase in Wait mode with the idea marked on the staff: from an approved piece the player has that shows it (found by the piece analysis, core_05, core_08), else a generated exercise.
   6. **Check.** `AX-3 provisional:` eight questions answered only on the keys, from the staff, no lights. The first-try share gives the medal.
4. **Pictures.** One pure layout draws a staff beside a keyboard from the lesson's data (notes, lit keys, brackets, arrows, numbers), painted at build time like the other pictures; labels are string keys over it, never text in the art; each colour has one meaning in every lesson. A preview tool shows a lesson's pictures before they are committed (d286).
5. **Key lights.** Show and Copy light both keyboards. Try lights only the on-screen keyboard until the EZ-220 is known to light a key without sounding it (`docs/hardware-notes.md`). Colours exist only on the on-screen keyboard.
6. **Medal, review and XP.** A medal per lesson, gold, silver or bronze by the check's first-try share as in ft_1_32, raised and never lowered. A finished lesson's cards come back on the schedule of spaced recall ([core_15](core_15-spaced-recall.md), [d327](../decisions/play.md#d327)), asked by Kiur on the shoulder ([ft_1_46](ft_1_46-kiur-asks-on-the-shoulder.md)) and in the trainers' own screens; a missed review sends the lesson's Try step again, nothing taken away. A finished item earns XP once, by the difficulty of its notes read as a line, the steadiness of the reading, halved for each wrong key; read again it pays only what it is better by ([ft_0_10](ft_0_10-progression.md).AC10 and AC17, d356); Show earns none.
7. **Names** follow the B or H setting (H in Estonian), letter names only. Lesson text goes through string keys with Estonian (`write-ui-text`).
8. **A sign the staff cannot draw** has no lesson until core_09 draws it; its catalog row says `needs drawing`.
9. **After a lesson** the matching trainer opens on the same setting (the triad lesson opens the chord trainer on triads).
10. **Who teaches** ([d326](../decisions/game.md#d326)). Kiur shows and explains every shipped lesson (AX-4); the teacher assigns lessons and holds checks, as with pieces, and may write variants and lessons of their own in the lesson studio ([core_17](core_17-lesson-sources-and-variants.md), [ft_1_43](ft_1_43-lesson-studio.md)), whose words show on the teacher's card ([d326](../decisions/game.md#d326)).
11. **Stoic, pointing words** (d326). At most twelve words per step; the picture carries the rest. A line does not describe a thing: it names the thing and an arrow points at it, and a thing that does several things gets one short label pointing at each part. No praise (AX-2.1).
12. **First lessons** are areas D and E of the catalog: half step, whole step, the major scale (slice 1).
13. **The path is a skill tree** ([d305](../decisions/game.md#d305)). Each lesson names the catalog ids it needs; the ids and these links form a tree with no loops. Nothing is locked: a lesson is *ready* once every lesson it needs has a medal, and the suggested next lesson is the ready lesson in the lowest stage. The book stays sorted by area (the map); the tree and its stages give the order. The teacher can move a lesson to another stage. The tree is drawn from the data, so a new lesson needs no picture of its own.

## The path (draft stages)

`AX-3 provisional:` the stages and links below are a first draft, ordered like the graded theory syllabi; they become data with slice 2.

| Stage | Topics (catalog ids) | Needs |
|---|---|---|
| 1 First steps | A1, A2, A5, B1, B2, B7, C1, C2 | A2 needs A1; B7 needs A2; B2 needs B1; C2 needs C1 |
| 2 Both hands, first rhythms | B3, B4, C3, C8, D1, D2, D3, K1 | B4 needs B2, B3; D1 needs A1, A2; D2 needs D1; D3 needs D1; C8 needs C2 |
| 3 The major scale | E1, C4, C6, C12, A4, B5, D4, F1, I1 | E1 needs D2, D3; F1 needs B4; C6 needs C8; I1 needs C6 |
| 4 First chords | G1, E6, E2, E3, E4, F2, F3, G2, M1, M2 | G1 needs E1, F1; E2 needs E1; E3, E4 need E2; F2 needs F1, D2 |
| 5 Keys and harmony | D5, D8, E5, G3, H2, H3, C14, J1, N1, N2 | E5 needs E3, E4; H2 needs G1, E6; H3 needs H2 |
| 6 Minor and sevenths | E7, E9, E10, E11, G5, G6, G7, G8, G9, F4 | E7 needs E3, E4, G1; E9 to E11 need E7; G5 needs G1, E6; G6 to G9 need G5; G8, G9 need G2 too |
| 7 and on | the rest of the catalog, each after what it needs | |

Open projects that order learning this way: Exercism names each exercise's concepts and prerequisites in one checked config; Kwan joins learning goals by prerequisite links with mastery per goal; Skill Compass turns mastered topics into a list of what is next. Exercism locks; Pianor does not.

## Slices

| Slice | What | Effort |
|---|---|---|
| 0 | Previews of a lesson's screens and the book; the ergonomics review of them (d293) | simple |
| 1 | The book with every catalog row (ghosted where no lesson), the lesson runner's six steps, the picture layout and its preview tool, lessons for D1, D2 and E1 (half step, whole step, the major scale) | large |
| 2 | Medals, reviews on later days, the skill tree as data with its loop check, the suggested next lesson, a lesson assigned by the teacher | medium |
| 3 | Play-alongs found in the player's own approved pieces | medium |
| 4 | Lessons for the rest of the catalog, content only | large |

Lessons are content (`content/lessons/`, zod-validated, `schemaVersion`), each naming the catalog id it teaches; adding a lesson needs no code change.

## Slice 1 as built

- The catalog is `content/lessons/catalog.json` (`src/core/lessons/catalog.ts`); `tools/docs/learningCatalog.test.ts` keeps it equal to the catalog page, id by id and status by status. Every area and topic has a name under `lessons.area.<letter>` and `lessons.topic.<id>`, in English and Estonian.
- A lesson is one file in `content/lessons/`, in format 2 of [core_17](core_17-lesson-sources-and-variants.md) (steps of blocks, `src/core/lessons/source.ts`), read back as the runner's steps (`src/core/lessons/lesson.ts`, which still loads format 1): its topic and needs, Show (notes and marks), Pitfall (notes, marks and the wrong-note reason that brings its card back), Try and Check (an item generator: a half or whole step from a note, or a major scale from its tonic), Play-along (notes and marks). The first three: `half-step.json` (D1), `whole-step.json` (D2), `major-scale.json` (E1).
- `LessonRun` (`src/core/lessons/run.ts`) runs the six steps: what is awaited, the lit keys, Try's clean run and its fading light (`LESSON_RULES.fade`), the check's first tries and the medal (`medalOf` of ft_1_32), and theory XP for each right note after the show (ft_0_10 reward signals).
- The stand's panel has a picture for the book (`lessonKeys` in `standArt.ts`, a first sketch). `LessonBookScene` shows one area a spread: its name, its topics down both pages, the suggested lesson (`src/core/lessons/path.ts`) in red ink with "Next", the rest ghosted; a press on a placeholder says it is not written yet; a tab per area at the foot between two page-turn arrows; Left and Right turn the page, Enter opens the suggested lesson, Esc leaves. The layout is `src/core/layout/lessonBook.ts`.
- `LessonScene` runs one lesson: the step's icon and mark at the top (Try "½▲", the play-along ▶, the check's count "3/8"; no sentence, d312) and the numbered steps at the right (green done, gold current; AC7); Kiur plays the show note by note with the key lit and the staff's cursor on it; Copy, Pitfall and the play-along draw the notes with their marks (a bracket and "Half step" or "Whole step" over two notes in Show, the step that teaches the term, and ½ or 1 after it, red for half, blue for whole, written with no shadow; a mark whose name would touch the one before it goes under the staff); Try and Check show the given note and a "?" that breathes where the answer goes (`src/core/lessons/chart.ts` never draws the answer before it is played), Try with five boxes for the clean run; a wrong key turns the "?" red and flashes the emptied run's boxes red; the pitfall card comes back on a parchment card; the ear plays the notes again; the end shows the check's medal as a clef in its colour and the first-try count, with Again and the book. Each right note's XP is saved at once. Esc goes back to the book (halfway through it asks first). `tests/e2e/lessons.spec.ts` plays a whole lesson on the virtual keyboard.
- `AX-3 provisional:` the Show step names its term in words over the bracket ("Half step"), the only words in a lesson's play (d312, `IN_PLAY_WORDS` in `src/core/text/inPlay.ts`), and only until the lesson that teaches the term (half steps, whole steps) has its medal: from then on every Show writes ½ or 1 alone (`src/core/lessons/knownMarks.ts`).
- `AX-3 provisional:` Kiur plays a show note every 0.7 s, and a key ends his show early; the pitfall card stays until the next key; a wrong key's red lasts 0.7 s.
- `AX-3 provisional:` step items are asked in the right hand between B3 and D5; the scales asked are C, G, D, A and E major, one octave up (the flat keys come with `twelve-major-scales`); the major scale's check asks 4 scales, the steps' 8 items; the light is on at once for Try's first 2 items, after two wrong presses for the next 2, then only after four (a student who does not find it is never stuck); the pitfall of all three lessons is the neighbour key.

## Slice 2 so far

- The medals are kept in the knowledge document of [core_14](core_14-knowledge-and-evidence.md), by lesson id, raised and never lowered; the end of a lesson shows the medal kept, with this check's first-try count above it. Each finished step is kept as evidence of the lesson's topic.
- The tree is the first plan of [core_16](core_16-curriculum-plans.md), `content/curricula/lesson-book.json`, whose needs links are the lessons' own needs (a test keeps them equal). The lesson book reads the medals back and suggests the lesson the plan's road suggests (`suggestedLesson` in `src/core/lessons/path.ts`): the suggested lesson and the spread the book opens at move past the lessons that have one. `AX-3 provisional:` the stages are the plan's groups, by the table above.
- The tree is checked as the lessons load: every needed or encompassed id is in the catalog, and no loop (core_14.AC1).
- A lesson with a medal wears it before its name in the book, the clef in gold, silver or bronze (`AX-3 provisional:` the end's clef, drawn small). The end offers the book's next lesson as its main action, for a shipped lesson, when the road suggests another.
- Back and Esc in a lesson halfway through ask once ("Leave the lesson?", No first); one not begun, a finished one and a step played from the studio are left at once. A piano key under the question stays and is not judged. The numbered steps are boxes laid out by `src/core/layout/lessonTrack.ts`, a done one on a plate.

## Slice 4 so far

- Written after the first three: `black-keys` (A1, where C, E, F and B lie by the groups of two and three black keys) and `steps-and-skips` (B7, a next letter or one left out, up and down, in phrases of three notes). Then the staves and the signs: `white-keys` (A2), `treble-staff` (B2), `bass-staff` (B3), `landmarks` (B6: middle C, treble G, bass F and the Cs beside them, on both staves), `octaves` (A3), `sharps-and-flats` (D3), `sign-in-the-bar` (D4: every phrase crosses a bar line), `interval-numbers` (F1), `twelve-major-scales` (E2), `sharp-signatures` (E3) and `flat-signatures` (E4). Then `finger-numbers` (A5), `thirds` (F2, the major and the minor one) and `triads` (G1). Then rhythm: `note-values` (C2: quarter, half and whole notes), `eighth-notes` (C20, two under a beam), `rests` (C3, quarter and half) and `dotted-notes` (C4, the dotted half and quarter). Then `grand-staff` (B4, phrases that cross from one staff to the other at middle C), `ledger-lines` (B5, up to C6 and down to C2), `five-cs` (A4, the Cs from C2 to C6; the EZ-220's top C, five ledger lines up, is left out), `ties` (C6, within a bar), `perfect-intervals` (F3) and `diminished-augmented` (G2). Then `inversions` (G3: white-key chords, the lowest note shown, the symbol after a stroke naming it; no lowest note is a B, whose name waits on the B or H setting), `enharmonic-names` (D5), `chromatic-scale` (D8, up in sharps and down in flats), `relative-minor` (E7), `natural-minor` (E9) and `harmonic-minor` (E10), the minor scales on C, G, D, A and E; the relative minor in keys of up to three signs, but not B flat, whose name waits on the B or H setting. Then `scale-degrees` (E6, the places of a key by number; their names, tonic to leading note, are left out), `chords-one-four-five` (H2, a chord asked by its place counts in any inversion from the key's first note up) and the seventh chords on white keys, `dominant-seventh` (G5), `major-seventh` (G6) and `minor-seventh` (G7), in the same keys and symbols. 40 of the catalog's 173 topics have a lesson.
- The two lessons on signatures ask one and two signs. More signs, their order and the key's name belong to the circle of fifths (E5).
- Notes are written as they are spelled: a staff block may give its notes' `names` ("Bb4 A4") and a key signature (`fifths`); a whole step is always asked as the next letter. Two more generators: `read` (phrases written out in the lesson, played whole from the staff, the cursor on the awaited note) and `interval` (the white key a number of letters away, the item's own sign, "5▲", saying which). Marks may name an interval by its number, 2 to 8, in one colour.
- A keyboard stands under the staff in Show, Copy, the pitfall and Try, the keys to play in gold (rule 5), a wrong one red while the staff flashes; the play-along and the check have none. Middle C carries a dot, so the student finds the same octave on the piano. `keyboard: "groups"` numbers the black keys' groups on it. `letters` writes the notes' letters on the staff: `all`, when the lesson asks where a named key lies (A1), or `taught`, up to the pitfall.
- `majorScale` with `keys: "all"` asks all twelve keys, D flat to F sharp, each letter once under the scale's own spelling; without it the scales stay C and the four sharp keys of `major-scale`.
- Notes may be struck together (`chords` in a staff block and on an item, `src/core/lessons/strikes.ts`): a chord's keys count in any order, and its "?" holds one mark for each key still to strike. A staff block may give its notes' `fingers`.
- Three more generators: `finger` (a hand on five neighbouring white keys, one finger's key given, another's asked, a hand icon and the number as the question), `third` ("½ ½ ½ ½▲" or "½ ½ ½▲") and `triad` (the root given, the chord's symbol as the question). `keyboard: "hands"` stands two hands with numbered fingers beside the keyboard (`src/core/layout/handPicture.ts`), the finger that plays the lit key in gold and the idle hand dimmed.
- `perfect` asks a perfect fourth or fifth over a white key by its number ("4▲"), B to F sharp and F to B flat among them; its marks count the half steps, five or seven. `triad` with `kinds` asks diminished ("Cdim") and augmented ("C+") chords, but none whose sharp or flat would be a white key (F A flat C flat).
- `AX-3 provisional:` a finger is asked from the thumb, the middle or the little finger's key, on C, G and F; thirds and triads are asked on the white keys from middle C to A4, so none has B as its root; Show names a chord by its symbol and key ("Cm: c minor") until G1 has its medal.
- A lesson on rhythm is one whose staves carry `rhythm`, bars of 4/4 as text (`"4. 8 r4 4 | 2 2"`, `src/core/lessons/rhythm.ts`), and whose items are of kind `rhythm`, a list of such bars. It teaches the sign and the count; the bars are judged by the rhythm trainer's own `RhythmRun` and drawn by its `RhythmBarView` ([ft_1_78](ft_1_78-rhythm-trainer.md)), so a bar looks and counts alike in both. Show plays each bar after a bar of clicks, and a key does not cut it short, since a student taps along (▶ goes on); Copy, the pitfall and Try are tapped on any key after a counted bar; the play-along's bars are played with their notes. A bar that does not count is asked again. The beats' numbers stand while the lesson teaches, in Try for the first two bars and after a miss, and never in the check; so do the boxes that show where each sound begins and ends, which come back once the bar is over. A key let go too soon has the rest of its box struck through. Every text of `bars` is asked before one comes back, so the check leaves no sign out; a text of several bars (`"2 r2 | r2 4 4"`) asks one of them. No keyboard stands under the staff.
- The end of a lesson on rhythm offers the trainer, where the teacher has it on; the lesson never touches the trainer's level or progress. It makes no recall card and no test item, since those ask keys and the trainer asks its lengths again.
- `AX-3 provisional:` a lesson's bars run at 72 beats a minute; three bars right in a row finish Try and five are asked in the check, since a bar with its count takes some seven seconds (`src/game/lessonRhythm.ts`, `LESSON_RULES.rhythmRun`).
- Notes from F sharp 3 down together with notes from middle C up are drawn on the grand staff.
- `AX-3 provisional:` the ear in the check of a phrase to read sounds only the notes already played, since hearing the rest would answer it; an interval item asks no tritone; the keyboard spans whole octaves, two at least; an interval's shown note goes no higher than F5, the staff's top line; Show names an interval in words with its number ("Skip 3") until its lesson has a medal (B7 for 2 and 3, A3 for 8, F1 for the rest); a sign over one note (♯ or ♭) shows which notes a signature changes.
- `AX-3 provisional:` notes read from the staff may be asked with the staff icon alone, since a letter in the line would answer for the staff; the pitfall card comes back only where steps or scales are asked, since elsewhere it shows other keys than the ones asked; a scale's cursor waits on its tonic until that is played.

## Acceptance criteria

- **ft_1_39.AC1** The book shows every row of the learning catalog under its area; a row with a lesson opens it, a row without one is drawn ghosted with its name and opens nothing (a press says it is not written yet).
- **ft_1_39.AC2** Every written lesson opens at every player level.
- **ft_1_39.AC3** A lesson runs its steps in order; Try ends only after five clean items in a row; a wrong note whose reason matches the lesson's pitfall shows the pitfall card where steps or scales are asked.
- **ft_1_39.AC4** Try lights the awaited key at once, then only after two wrong presses, then only after four, on the on-screen keyboard and on the student's own when it lights keys (ft_Y_06).
- **ft_1_39.AC5** The check is answered on the keys with no lights, and its first-try share sets a medal that is never lowered.
- **ft_1_39.AC6** Lessons are validated content naming a catalog id; a lesson naming an unknown id fails to load.
- **ft_1_39.AC7** The number of a done step plays that step again, then the lesson goes on where it was at the furthest place reached, that step's done items kept; that place's own number goes back to it at once. An ended check begun again counts its first tries anew on other items.
- **ft_1_39.AC8** A lesson's Show names a half or a whole step in words until the lesson on that step has a medal, and by its mark alone after it, or where it stands more than five times on the staff.
- **ft_1_39.AC9** A lesson's notes are written as they are spelled: a whole step as the next letter, a staff by its names under its key signature.
- **ft_1_39.AC10** A phrase to read is shown whole and played note by note from the staff, with the cursor on the awaited note.
- **ft_1_39.AC11** The keyboard under the staff lights the keys to play in Show, Copy, the pitfall and Try as its help fades, and is gone in the play-along and the check.
- **ft_1_39.AC12** Notes struck together are drawn on one stem and taken in any order; a finger, third or triad item shows the note given and asks by its number, half steps or chord symbol alone.
- **ft_1_39.AC13** A lesson on rhythm shows, hears and asks whole bars in time, any key a tap; a bar that does not count is asked again and empties Try's run; its end offers the rhythm trainer.

## TODO

- TODO(painter, R2): the book's picture on the stand (`lessonKeys` in `standArt.ts`) is a first sketch from shapes; paint it in the house manner.
- TODO(R2): **the rest of the catalog's lessons**, in the path's order: the next ones are pulse (C1), which needs several bars in a row with the click falling silent, time signatures and the rest of area C (its bars are all 4/4, and a tie never crosses a bar line yet), the other major and minor intervals (F2 has the thirds only), the melodic minor (E11: up and down differ, so an item must ask both ways), the cadences (H3) and the seventh chords left (G8, G9).
- TODO(R2): a chord struck key by key in a lesson moves its remaining "?" to a new column, so it looks like a second chord; keep them in the column of the notes already struck.
- TODO(R2): the letters under the notes in a lesson are small and grey, and a staff line runs through some; dark ink in one row under the staff would read better.
- IDEA: suggest the next lesson only from a check with 5 of 8 right or more, since any finished check gives a medal now.
