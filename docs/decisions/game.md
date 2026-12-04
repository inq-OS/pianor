---
title: "Decisions: Game design"
---
# Decisions: Game design

Characters and challenges, the teacher and curriculum, Keri, progression and screens. One entry per decision, oldest first. Index: [DECISIONS.md](DECISIONS.md).

## d004

**`docs/authoring/au03-chart-format.md` is the one chart format; level 1 and 2 pieces use steps and repeats only.** Features: ft_0_02, ft_0_04.

Thirds are introduced at level 3.

Check: `tools/piece/lint.test.ts` "describes a leap with its interval, the notes, and what the level allows"

## d015

**Grand staff and two-hand play are in the MVP, with a bonus of up to +50% for notes pressed within 300 ms.** Features: ft_0_15.

The curriculum a beginner follows demands two hands. The bonus counts only notes pressed together and first try, never penalises and does not change stars.

Check: `src/core/scoring/handsBonus.test.ts` "adds up to 50% when every note was played together first try"

## d019

**The linter checks a compiled chart against the level table `content/curriculum/levels.json`, which is provisional.** Features: ft_0_04.

`lintPiece` is independent of how a chart was made and reports `piece.abc:line:column` with stable rule codes (capped at 8 per rule). Level switches default off: `handsTogether`, `chords`, `ties`, plus `bars: {min, max}`; a jump is measured in diatonic steps; a note outside a hand position is a warning. Difficulty score is `pitches + 2 x leap points + 3 x rhythm variety + 10 x hand independence + 0.25 x bars` (a first guess); the table awaits a confirmed curriculum.

Check: `tools/piece/lint.test.ts` "caps repeated reports of one rule and says how many were left out"; `tools/piece/lint.test.ts` "points at the note in the ABC file with line and column, and names bar and beat"

## d029

**The MVP gains a one-line staff (ft_0_16), with the piece editor planned after it.** Features: ft_0_16, ft_1_02.

A whole 8-bar two-hand piece drew at 13 px between lines at 1366x768; one line at a time gives 25 px for two hands and 32 px for one, which serves the big-notes rule. It adds per-player settings, so profile version 2.

Check: `src/core/layout/lines.test.ts` "one line of a two-hand piece: 20 px or more between staff lines at 1366x768"

## d030

**The editor has no limits, and own pieces get `license: "NaN"` and stay private.** Features: ft_1_02, core_08.

Anyone writes any piece; it is playable at once and earns XP, and the person who saves it is the approver (agents never approve, tests never save into real content). Own pieces live in browser storage or the gitignored `private/pieces/`, never in `content/pieces/` and never deployed; the lint rule `license` accepts `NaN` only for them. Pieces can be turned on and off per player (ft_1_02c).

Check: `tools/piece/license.test.ts` "ft_1_02b.AC3 warns about NaN in content/pieces and says why"

## d035

**The piece editor is built in parts a to d, and every edit is a pure function that returns a piece or a refusal reason.** Features: ft_1_02, ft_1_02a, ft_1_02b, ft_1_02c, ft_1_02d.

ft_1_02a is the editor, b own pieces as files, c pieces on and off per player, d dotted notes and piano entry. The editor writes the ABC and meta a person would write and runs `checkPiece` against the lowest level the piece fits (highest when none fits). Own pieces are stored on the device (localStorage key `pianor/v1/own-piece/<id>`, record `schemaVersion` 1, ABC plus meta), not per player, open from level 1 and have licence `NaN`. Only what the staff can draw can be made (white keys, whole to eighth, no dots, ties or chords at first); the title is a real text field over the canvas.

Check: `src/core/editor/pieceFile.test.ts` "ft_1_02b.AC1 export then import gives the same piece"; `src/core/editor/model.test.ts` "refuses a note that would cross the bar line or run into another note"

## d036

**The mascot is Kiur, a songbird, and the main menu offers the editor as a tab.** Features: ft_1_02a, ft_0_13.

`?editor` is on unless the address says `=0`; menu tabs are each as wide as their word with the chosen one drawn flat and dark with gold letters. Kiur is 24 x 20 with moods idle, cheer and thinking; how he looks is d114.

Check: `src/game/ui/pixel/kiur/kiurModel.test.ts` "takes 24 x 20 layout cells as the mascot, every mood the same size"

## d081

**UI text is kept per language in typed catalogs, the letter case is applied where text is drawn, and Estonian is the default.** Features: ft_0_18.

The English catalog (`src/core/text/strings.ts`) is the key source; `strings.et.ts` is `Record<StringKey, string>`, so a missing key fails typecheck; no i18n library. The active language is module state in `src/core/text/language.ts`, set once at boot, Estonian by default, `?lang=en` for English (used by e2e); unit tests run in English (`tools/test/englishText.ts`) unless they set the language. Catalogs hold sentence case; the pure `displayText` applies the case at the render boundary (`PixelText`, `keepCase` only with a reason in code). Estonian is drawn in small capitals (d086).

Check: `src/core/text/language.test.ts` "ft_0_18.AC2 has an Estonian entry for every English key, and no extra ones"

## d082

**The admin password is a salted SHA-256 hash in one per-device record, outside every profile.** Features: ft_1_07, ft_0_14.

The record `pianor-admin/record` (own `schemaVersion: 1`, same `KeyValueStore` but outside the `pianor/` prefix so saves, store moves and player export never carry it) keeps a salt and `SHA-256(salt + ":" + password)` as lowercase hex (`src/io/admin/sha256.ts`, `crypto.subtle`; pure record/check in `src/core/admin/adminRecord.ts`). A missing, broken or unknown-version record falls back to the shipped default (password `pianor`); it is a child lock, not security. The gate takes the password typed on the keyboard shown as stars, no lockout; a change needs the old password, a non-blank new one, a matching repeat, and a new random 16-byte hex salt. The draft-pieces switch of `npm run start` is its own key `pianor-admin/drafts` (`1` or absent), effective after reload.

Check: `src/core/admin/adminRecord.test.ts` "reads back what it stored, and never keeps a plain-text password"; `src/core/admin/adminRecord.test.ts` "refuses a wrong old password first, then a blank new one, then a repeat that does not match"

## d087

**Every letter name the student sees follows the player's note naming: H for B natural, B for B flat.** Features: core_09, ft_0_17, ft_0_18, ft_1_02.

Every pitch or key letter shown follows the active player's `noteNaming` (`src/core/text/noteName.ts`; default `H` for a new Estonian player): in H naming only the letter B changes, B flat reads `B` and every other B reads `H` with its sign (H#; a double flat B reads `Bb`), and every other note keeps its letter and sign (Cb, Fb, E#), so a scale never shows a letter twice (core_09.AC6). Every key's name the player sees comes from `keyName` in `src/core/editor/key.ts`, a flat written as ♭: "F# major", "B♭ major" in English; in Estonian with H naming the Estonian syllables (Fis-duur, Es-duur, B-duur, H-duur, Ces-duur, gis-moll), with B naming the letters (B♭-duur). Stored and written data stay standard (ABC `K:` via `abcKey`, chart spellings, MIDI).

Check: `src/core/editor/key.test.ts` "Estonian key names"; `src/core/text/noteName.test.ts` "never gives a natural B the letter B in H mode"

## d088

**Every screen has one frame of main area and keyboard, drawn by PixelScene, with the top toolbar when its flag is on.** Features: ft_Y_12, ft_0_16.

The bands are the toolbar (when on, d115), the main area, and the auxiliary area (the on-screen keyboard); `PixelScene` draws the frame for every scene with a pure layout in `src/core/layout/frame.ts`, unit-tested at 320 art pixels wide. Global static items are the player's name, rank, XP, settings and Back; when space runs out the XP numbers go first, then screen items become icons, then a long name is cut (the name screen allows 12 letters, an imported save up to 40). Screens without a player (profile picker, admin) omit name, rank and XP; the first screen omits Back; settings omits its own gear. The toolbar is about 20 art rows high. Dev pages (spike, keys, audio, preview, profile demos) are not framed. The keyboard switch is on the settings screen only (d099); actions are in the bubble and the strip, items in the backpack (d282).

Check: `src/core/layout/frame.test.ts` "fits the smallest screen with the longest name: the XP numbers go first"

## d095

**The tug plays the student's piece; a character sets only the level.** Features: ft_1_21.

Level 1 plays the first half of the piece rounded up, levels 2 and 3 the whole piece (`tugPart`, `src/core/exchange/tug.ts`). Students can use pieces from their lessons, their own pieces and any piece turned on (AX-0.3).

Check: `src/core/exchange/tug.test.ts` "level 1 plays the first half of the piece, levels 2 and 3 the whole piece"

## d098

**Practice earns the piece XP and a piece level, not the player; levels lock no piece.** Features: ft_1_13, ft_0_10, ft_1_12, core_04.

Each finished pass earns its piece ft_0_10's XP, recomputed from the saved results whenever the profile is read (`deriveProgress`, a pure function of the history, no save bump); the piece level comes from `pieceLevels` in `content/curriculum/progression.json`, provisionally `[0, 50, 150, 300, 500, 750, 1050, 1400, 1800, 2250]`. A new attempt saves an XP breakdown with `total: 0`; player XP is the sum of saved totals plus tugs plus trainer XP, so earlier XP is kept. No piece is locked by level (pieces shown are those turned on, ft_1_02c), and player levels open nothing (d113). The score screen shows session piece XP, piece level and bar, and a card shows the level of a played piece.

Check: `src/core/progression/pieceLevel.test.ts` "ft_1_13.AC1: a piece earns the ft_0_10 XP of each of its passes, and its level comes from the piece curve"; `src/core/progression/pieceLevel.test.ts` "ft_1_13.AC3: a level-up announces no unlocked pieces: player levels lock no piece"

## d099

**The on-screen keyboard is hidden at first and its switch is on the settings screen only.** Features: ft_Y_12, ft_0_16. Changes d088.

Every visit starts with the on-screen keyboard hidden, in every mode and with or without a piano; computer keys still play, and `?keys=1` shows it from the start. The switch is a toolbar button at the right end of the settings screen's toolbar (`toolbarLayout`'s `keys`, `PixelScene.toolbarKeys`), lit while shown, lasting for the visit on every screen and not saved (`settings.keyboard.onScreen` drives nothing). Without a piano the practice screen points at the computer keyboard (`midi.notConnectedHidden`), and at both while the keys are shown. Reverses ft_Y_12 item 4.

Check: `src/core/layout/frame.test.ts` "puts the on-screen keyboard switch at the right end of the settings screen only, after its own items (d099)"

## d108

**One world model of Keri in real metres; every scene is a projection of it and art never hardcodes where a real thing is.** Features: ft_1_18, ft_1_14, ft_1_17, ft_Y_14.

`content/world/keri.json` (zod schema, `schemaVersion` 1, new fields optional) holds the island in local metres, origin at the lighthouse (59.6987220 N, 25.0227421 E), x east, y north, z up: coast, building footprints with heights and looks, paths, landmarks, and scenes (viewpoint, eye height, facing bearing, field of view; windows are scenes), each with its source. Pure `src/core/world/` (90% coverage) gives `toLocal`/`toGeo`, `bearingTo`, `distanceTo` and the sun's elevation and azimuth for the world's origin (not Tartu); scenes place things through a pure layout projection (map top view north up; side views map bearing to x, elevation to y), so the game stays offline (d068). Status: AX-3 provisional; the offline `tools/world/` builder, the sun's azimuth and the side views are not built, and an explorable real-size Keri is undecided and needs its own decision against AX-0.

Check: `src/core/world/world.test.ts` "ft_1_18.AC2 loads the shipped world file and refuses one without a schema version"

## d112

**Keri's places are painted scenes, each one picture opened from the map.** Features: ft_1_19, ft_1_18, ft_1_14, ft_1_17.

A scene is one painted picture seen from inside a place (as the room, d111), with a strip free under it; the map shows a place for each scene and pressing it opens the scene. Which places are scenes and what lives there come from the maintainer, never invented (`KERI-TODO`, ft_1_19).

Check: `src/core/layout/keriMap.test.ts` "ft_1_19.AC2 every scene of the world model has a button round its place"

## d113

**A scene opens only once the maintainer confirms it; levels open and lock nothing.** Features: ft_1_19, ft_1_18.

Every scene in `content/world/keri.json` is built `closed`, which keeps it to a power user (ft_Y_20, d317); the `closed` mark comes off only once the maintainer confirms the scene ready, and only then can characters stand in it (`openScenes`, `src/core/world/openScenes.ts`); no player level opens or locks a scene, a piece or anything else. A closed scene is painted on the map but is no button. The knoll lies at x -50, y -2 m from the lighthouse (good to about 15 m). For each reference picture, the agent notes what it sees in `docs/keri/` (map, room, knoll) with improvement tips that are not built until picked.

Check: `src/core/world/openScenes.test.ts` "ft_1_19.AC2 a scene not marked closed is open to every player"

## d115

**Actions and items share one model, and a painted place is used in its picture.** Features: ft_1_20, ft_0_13, ft_1_18, core_09.

An action is a cell of the bubble or the strip (d282); a thing with a state or put somewhere is an item (the piece maker's lengths, rest, accidentals, ties, dynamics are held items put on a note by a click; a pure model in `src/core/`). There is no sentence line (an action names itself in a tooltip bubble, a screen's message is a Kiur speech bubble) and no verb-and-object grammar; Back and Settings are the door and the gear in the top corners, each a solid boxed button that looks the same on every screen; the player's name is on the room's rank shield. In a painted place (room, map, every scene) a thing is pressed in the picture only and shows a contour or second look under the pointer. The top toolbar stays in code behind one frame-layout flag (`BAND_KEEPS_TOOLBAR` in `src/core/layout/frame.ts`), off. The look is d118.

Check: `src/core/layout/frame.test.ts` "ft_1_20.AC21 gives the main area 163 rows over a strip on the target screen and all 180 without one (d282)"

## d117

**After two idle minutes in the room a screensaver visits the open scenes.** Features: ft_1_17, ft_1_18, ft_1_19, ft_1_14.

The screensaver opens the first scene the student's level has opened, stays 45 seconds, then goes to the next in the world model's order, round and round (`src/core/visit/islandVisit.ts`); any key, note, tap, pointer move or Back returns to the room.

Check: `src/core/visit/islandVisit.test.ts` "ft_1_17.AC4 the screensaver goes round the open scenes in order and starts over"

## d125

**The map draws a caricature of Keri, 1.45 times as wide and turned 8 degrees, with places and rocks larger than to scale.** Features: ft_1_18, ft_1_19.

The step from measured island to map is one pure function `caricature(world, shape)` (`src/core/layout/keriMapShape.ts`) with every number in `MAP_SHAPE` (`src/core/layout/keriMap.ts`: fat, tail, tip, turn, swells, spreads, moves, lines); the true shape returns the measured island exactly, and the world model stays measured (only the map's plan and painter use the caricature, `plan.at` places a measured point). The island is 1.45 times as wide on its short side and turned 8 degrees counter-clockwise (north is not up; the compass rose turns with it); the lighthouse is drawn 3.3 times, houses about 3 times as tall on a ground plan about twice as large, the mast 2.4 times, with about fifteen large rocks in the sea. `spreads` push houses, landmarks, scenes and paths outward round the lighthouse, warden's house and power station; `tip` sharpens the north-west end; the south-east is no land but a sand strip (`SAND_ROOT`, `beyondCut`, `plan.sand`) drawn as an almost unrecognizable sea creature's back; `moves` (with optional `hold`) and `lines` (with `keep`) place things and paths where the maintainer marked. Departures are listed in `docs/keri.md` section 9.

Check: `src/core/layout/keriMapShape.test.ts` "ft_1_18.AC2 a fatter island is wider across its short side and as long as before"; `src/core/layout/keriMapShape.test.ts` "ft_1_18.AC2 the true shape changes nothing"

## d126

**The main menu is the lantern over Keri filling the screen, with the players down a parchment sheet, and paints every row itself.** Features: ft_1_07, ft_1_20.

The picture is the lighthouse lantern seen from above with the island projected from the world model (`src/core/layout/lantern.ts`, `src/game/ui/pixel/keri/lanternPicture.ts`), painted per hour, filling the whole 640 x 360 fine pixels with the lantern on the right. Players are lines of ink on the parchment scroll every menu shares, at the upper left (`src/core/layout/mainMenu.ts`, `src/game/ui/pixel/paint/parchmentScroll.ts`): eight at most, the active one marked with a red star, a name turning red and underlined under the pointer (`look: 'ink'`), an outlined "+" on the next free line (gone at eight, ft_1_07.AC10), and at the sheet's head a keyboard (the bare piano) and the gear (Credits and Admin) that never move; the sheet's buffs are the same at every hour and it has no heading. A scene sets `wholeScreen` and `frameView` to take the whole screen (`whole` in `FrameOptions`: no toolbar, vine or band, even with `?band=1`); only the main menu does. No board with the game's name hangs over the scroll; the title goes into the sky later, never painted into the picture. AX-3 provisional: the keyboard opens the own-piece list (editor flag) until the bare piano exists. An exception to d088.

Check: `src/core/layout/mainMenu.test.ts` "the picture is the whole target screen"; `src/core/layout/mainMenu.test.ts` "the sheet holds the most players a device may have"

## d129

**A character challenges the student in a scene, and the two trade the phrases of the student's piece.** Features: ft_1_21, ft_1_19.

A challenge (VÄLJAKUTSE) is held with a character (TEGELANE), over the scene picture where it was met, with no stage of its own. The student's piece is cut into two-bar phrases (a pick-up joins the first bar); the character plays one, the student answers with the next, each answer is an exchange won when the share of notes right first try (on time in Tempo mode) reaches the level's share (60, 80, 95 per cent); a standing of three steps each way moves one step per exchange, the student wins at +3 and the character at -3, and if the part ends first it restarts with roles swapped. Levels are d100's (from memory, no staff; 1 Wait mode, 2 Tempo mode with click, 3 Tempo mode with only the count-in); feedback is one objective fact per exchange and wrong notes keep their reason; a won challenge pays the prize, a lost one half the prize times furthest standing over 3, nothing taken, retry at once. Numbers (three steps, the shares) are unverified with children.

Check: `src/core/exchange/tug.test.ts` "content/challenge/rules.json parses and holds the defaults: 3 steps, shares 60, 80, 95 per cent"; `src/core/exchange/tug.test.ts` "the student wins at +3 and the character at -3"

## d132

**Characters are met by practising, talked to first, teach phrases for a phrase book, and give an item for a won tug; every character ties to music.** Features: ft_1_21, ft_1_22, ft_1_23, ft_1_19, ft_1_20, ft_1_07.

The challenge is the tug of reputation (one marker, three steps each way; Kiur's practice tug changed by d160); question and answer is the advanced-level challenge. A character can appear only after enough practice in the room (from the practice records, never time spent), semi-randomly in an open scene; a lost tug is followed by a cool-down counted in real practice, never hours. Pressing a character opens a conversation first; a won tug gives an item into the band's inventory (ft_1_20). Every character ties to music: it teaches a phrase of its style (three tries, shown on the staff and heard), a phrase becomes "mine" only when played clean in the room on a later day, and learned phrases go in the phrase book (no class screen); phrases are original or public domain. The knowledge layer (a character's field, with control-question levels) is optional, per player, switched under admin, and gated by playing; the birth date is stored as year and month only in the local save, never in reports or logs, and sets the default text level (ft_1_23).

Check: `src/core/island/presenceRules.test.ts` "needs the practice threshold, never time"; `src/core/exchange/teach.test.ts` "ft_1_22.AC3 the student has three tries"; `src/core/exchange/phraseBook.test.ts` "ft_1_22.AC5 lists every taught phrase by its character"

## d135

**A character's piece goes learn, practise, show.** Features: ft_1_21, ft_1_22.

The three phases are learn (the character teaches the piece, ft_1_22), practise (in the room and trainers until the evaluation says good enough, core_12) and show (the tug, ft_1_21). The gate to the tug is the practice evidence the evaluation already keeps, not a separate timed screen.

Check: `src/core/exchange/tugGate.test.ts` "ft_1_21.AC19 it opens when the median of the last plays reaches the level"

## d138

**One difficulty scale 1 to 10 for phrases and pieces, proposed by the estimator and confirmed by a person.** Features: ft_1_22, core_08.

Every phrase and piece may carry an integer `difficulty` 1 to 10 in its meta file (1 a few notes in five-finger position, one hand; 10 a whole piece in full complexity; anchors in `docs/architect/cast-and-phrases.md` section 3). The core_08 estimator proposes it, a person confirms it, and a generated draft carries it marked `proposed`; `piece:lint` checks the range. MVP phrases are 1 to 3, and levels (`content/curriculum/levels.json`) stay a separate field. The ten steps are the Beginner grade of d157.

Check: `src/core/piece/difficulty.test.ts` "core_08.AC2 gives 1 to 100, two points per step of d138 in the Beginner grade"; `src/core/chart/schema.test.ts` "takes an optional difficulty"

## d139

**The curriculum model: play score, median level, consistency rule, Theil-Sen prediction, urgency, colours and medals.** Features: core_12, ft_1_26, ft_1_27.

All numbers are teacher-changeable defaults, AX-3 provisional. A curriculum piece (set only by the teacher) has a deadline and priority 1 to 10; a play scores 0 to 100: pitch 60 %, timing 30 %, tempo 10 % in Tempo mode (pitch 100 % in Wait), kept per hand. Level is the median of the last X=10 plays, spread their standard deviation; retained when at least Y=3 of the last X reach the expected level and at most Z=2 fall below, none by more than B=15. Expected = 85 + priority; predicted = Theil-Sen trend of daily medians over the last 14 practice days projected to the deadline, capped at 100, none under 3 practice days; delta = expected minus predicted; urgency = max(0, delta) x (1 + priority/10) / sqrt(days left + 1), priority 5 to 10 with positive delta first. Colour: purple under 3 plays, green by predicted over expected, strong green when retained and reached; medal by achieved over expected: bronze 85 to 95 %, silver 96 to 105 %, gold above. Pure functions in core_12 (core_12).

Check: `src/core/curriculum/evaluate.test.ts` "content/curriculum/evaluation.json parses and holds the defaults of d139"; `src/core/curriculum/evaluate.test.ts` "urgency = max(0, delta) * (1 + priority / 10) / sqrt(days left + 1)"; `src/core/curriculum/evaluate.test.ts` "medal by level over expected: bronze 85 to 95, silver 96 to 105, gold above"

## d140

**The teacher's screen sits behind the academic hat with her own password, on the same laptop, with requests through GitHub's form or mail.** Features: ft_1_26, ft_1_16.

The gate takes the teacher's own password, separate from the admin page's, stored as d082's salted hash in its own record, default `pianor` (the same word as the admin default, a record of its own, so changing one never changes the other), changeable; it is a child lock and says so. The teacher works on the same laptop (importing a curriculum from elsewhere is later). Requests (title, kind bug/improvement/feature/contact, text) open GitHub's new-issue page filled in as the bug report does (ft_1_16); "contact" opens the mail program with a contact address typed once into device settings, never in the repository. Calendar notes are private to the device, never logged or reported.

Check: `src/core/admin/teacherRecord.test.ts` "ft_1_26.AC1 opens with pianor by default, from a record of its own"; `src/core/admin/teacherRecord.test.ts` "is stored under its own key, outside the admin record and every profile"

## d157

**Difficulty is 0 to 100 points in five grades of 20 (Beginner, Intermediate, Advanced, Expert, Master), each shown as five stars of 4 points that fill partly; a confirmed `difficulty` counts half stars, 1 to 50.** Features: core_08, core_05. Changes d138.

The ten steps of d138 are the Beginner grade unchanged (two points each), so phrases, tug levels and every confirmed number keep their meaning and the meta field only widens from 1 to 10 to 1 to 50 (no schema version change). A grade's top is its own: 20 points is Beginner with five stars, 21 Intermediate with a quarter star. Above Beginner the estimator's points are AX-3 provisional until fitted to outside grades (Henle 1 to 9 through CIPI; roughly Intermediate ABRSM 1 to 3, Advanced 4 to 6, Expert 7 to 8, Master diploma and concert), because the rules score orders concert pieces poorly.

Check: `src/core/piece/difficulty.test.ts` "core_08.AC2 maps a score onto half stars 1 to 50"; `src/core/piece/difficulty.test.ts` "core_08.AC5 confirmed half stars are the stars a card shows"; `src/core/chart/schema.test.ts` "takes an optional difficulty, a whole number of half stars from 1 to 50"

## d160

**Kiur trains a tug on any piece, won at two steps, and a tug that stalls gets harder until it ends.** Features: ft_1_21. Changes d132 (Kiur's practice tug).

Pressing Kiur in the room opens the piece book; he tugs the piece picked at 2 steps each way (`practiceSteps`), at the highest level it is practised for, with nothing kept and no cool-down. In every tug, after 4 student phrases with no winner each further phrase needs 5 percentage points more of its notes (`stall` in `content/challenge/rules.json`), up to all of them (AX-1: harder, never a punishment). Kiur is a trainer for any piece with fewer pulls to a win, and every character eventually overpowers a stalling student.

Check: `src/core/exchange/tug.test.ts` "ft_1_21.AC17 the first four student phrases need the level share"; `src/core/exchange/tugPlay.test.ts` "ft_1_21.AC14 his tug is won and lost at practiceSteps (2)"

## d169

**Every character in `content/characters/` keeps the character rules of d270 to d274, checked by one pure function.** Features: ft_1_21, ft_1_22.

`characterProblems` in `src/core/character/rules.ts` lists every rule a character breaks, and `tests/content/characters.test.ts` runs it over every character file; a character still being made lists its known gaps there exactly. Not checked yet: the final level as the whole song in a tug (ft_1_32 slice 4).

Check: `src/core/character/rules.test.ts` "a character that keeps them all has no problem"; `tests/content/characters.test.ts` "there is at least one character to check"

## d170

**Game text is Estonian in capitals by default.** Features: ft_0_18.

Estonian ALL CAPS by default; d086's small capitals draw every letter as a capital, so no lowercase letter is shown.

Check: `src/core/text/language.test.ts` "ft_0_18.AC1 Estonian is shown in small capitals by default"

## d179

**Keri's place words: the north jetty is for the warden and special characters, most visitors land at the southern docks; the terrace is before the main door, the garden at the house's south-east end.** Features: ft_1_19, ft_1_27.

The northern docks (the north jetty, today's docks scene) are used by the warden and some special characters, and most visitors arrive at the southern docks, a wider stone dock, so a request to draw the docks so that various boats can be shown means the southern ones; the teacher uses the southern port for arrival. On the photo map the terrace is the deck with red benches right in front of the main door and the garden the benches and beds at the south-east end: two places, never mixed (`docs/keri.md` section 10).

Check: `src/core/layout/docks.test.ts` "ft_1_19.AC1 the docks are a scene of the world model on the north shore behind the warden"; `src/core/layout/port.test.ts` "ft_1_19.AC2 the harbour is a scene of the world model, at the southern slipway"

## d180

**Every place where a painting swaps a real Keri feature for an MI one is logged as a decision; lore and a tour-guide layer are documented only.** Features: ft_1_18, ft_1_19.

Every place where Keri is changed to take a feature from MI2 is recorded: a departure is a decision and gets a row in `docs/keri.md` section 9 (the first, the knoll's overhanging tree, which Keri does not have), and a difference nobody decided is a mistake to fix or a question to ask. The tractor under the ice and the Kaleva memorial are only written down, not painted, until the maintainer asks for them on the map; a tour guide or standalone adventure layer is an `IDEA`, never built toward unasked; a sunken-wreck scene is the maintainer's open question alone, never designed, painted or proposed.

Check: untestable: a record of decisions and what is left unpainted, judged by reading docs/keri.md section 9

## d189

**Screens say each thing once: no text that repeats a picture, no hint lines, symbol buttons, and a set of options is one cycling button; every grade is five stars.** Features: none.

On every screen, first seen on the ear trainer: a picture and a text saying the same thing keep the picture; results sit in the middle, note names on the staff; no hint lines; buttons small and out of the way. Each setting is one button showing its current choice as the student sees it in play and cycling on press. Every grade or rating is five stars, never three. Why: a young student should look at the music (AX-0).

Check: untestable: taste in screen design, judged by the maintainer

## d190

**At most eight players, each with a unique name; the admin unlocks with the password for 30 minutes and can lock again by hand.** Features: none.

A new player is asked for a name no other player has. The password is kept as d082 says.

Check: `src/core/progression/playerNames.test.ts` "ft_1_07.AC10 allows at most 8 players on a device"; `src/core/progression/playerNames.test.ts` "ft_1_07.AC10 refuses a name another player has, whatever its case or spaces"; `src/core/admin/adminLock.test.ts` "ft_1_07.AC8 the right password opens the admin features for 30 minutes"

## d191

**The book in the player's room stays hidden; everything goes through the piano.** Features: none.

The book has nothing of its own to offer.

Check: untestable: product rule on what stays hidden, judged by the maintainer

## d193

**A student's curriculum level is not tracked; a piece's `level` is only the rule set it is linted against.** Features: none.

The game does not track an outside curriculum's level. Pick a piece's level for the difficulty it should have and never ask the maintainer to map content to a student's progress in outside lessons.

Check: untestable: a rule for agents on content work, not a behaviour

## d194

**The teacher lands at the southern port; walkers show on the map only while they move, each with its own visiting days, along the paths or the coast.** Features: ft_1_24, ft_1_25, ft_1_27.

The teacher's boat uses the southern slipway, not the north jetty. For every walking character: no dot on the map while it stands in a scene, a dot only while it moves between scenes; an arriving boat is seen on the map; not every day, some only on their own days (once a week, Sundays), set per character, not one global chance; most walk the map's paths and pavement, some (the fisherman) the coast; the fisherman stands at the southern port.

Check: `src/core/layout/port.test.ts` "ft_1_19.AC2 the harbour is a scene of the world model, at the southern slipway"; `src/core/world/world.test.ts` "ft_1_18.AC2 the boat slipway starts on the southern shore and ends in the sea"

## d232

**Nothing about Keri that the maintainer must tell is invented: a place, house, path, landmark or which place a photograph shows is written `KERI-TODO` and asked.** Features: ft_1_18, ft_1_19.

Places come from the world model (`content/world/keri.json`, d108) and the maintainer's word; a guessed photograph location is never painted as a landmark; props that only frame a picture are allowed and said to be props (CLAUDE.md Keri, `docs/art-direction.md` rule 14, `study-a-picture` and `artists-notes` skills, d112).

Check: untestable: whether a fact was invented is judged by the art review and the maintainer

## d233

**A challenge can be lost, but a loss still earns XP and never takes any away.** Features: ft_1_21, ft_0_10.

AX-1.1: a lost tug pays half the prize times the furthest standing over 3, leaving pays nothing, and no total ever goes down (CLAUDE.md, product rules; `docs/axioms.md`).

Check: `src/core/progression/profile.test.ts` "a lost tug pays what it paid, and nothing is ever taken away"; `src/core/exchange/tug.test.ts` "a won tug pays the prize"

## d247

**Characters on Keri carry names from folklore; the teacher alone keeps the generic name Õpetaja.** Features: ft_1_21, ft_1_22.

Adds to d169 (a character stays unnamed until known, teaches a specialty and plays a real public-domain piece, d270 to d273); the cast is in `docs/architect/cast-and-phrases.md`.

Check: untestable: naming of characters, judged by the maintainer

## d248

**The teacher's screens are administrative: no gameplay, no strip or bubble, only the plain toolbar.** Features: ft_1_26.

They set the curriculum, so the strip, the bubble, the backpack and the XP plant stay off them.

Check: untestable: what the teacher screens show, judged on the screen

## d249

**Asking a character who they are is a short lesson of its own, in folklore, science or philosophy.** Features: ft_1_21, ft_1_22.

Until the student asks, the name stays hidden (d270); the answer gives the name and the lesson. Names and ideas come from Estonian folklore (d247). Each character's tunes are public domain (traditional, or by a composer dead more than 70 years, in an own transcription), fit the character's spirit, and the character tells about each piece and where it comes from before teaching it.

Check: untestable: content of the characters' answers, judged by reading `docs/architect/cast-and-phrases.md`

## d250

**A pass on the map of Keri changes only the places it was asked to change, and never moves a place to make it easier to paint.** Features: ft_1_18.

A place that is hard to paint where it stands is painted there; every place is checked and a moved one comes back as misplaced (d125).

Check: untestable: which places a pass was asked to touch; the places themselves are held by d125

## d263

**The knoll's tree spirit is Tammehaldjas, a folk spirit whose tunes are a runo-manner line, the first half of Frère Jacques and the opening of Greensleeves; the node that teaches a phrase piece first says that piece's about line.** Features: ft_1_22.

The name is a folklore name as d247 asks (en "Oak spirit"; its ids stay `puuvaim`), shown once the student asks who it is (d249). Levels 1 to 3: a line in the runo song (regilaul) manner written for Pianor (CC0), the first half of the round Frère Jacques, the opening of Greensleeves in E minor in even quarters, at base tempos 92, 104 and 112 a quarter. Every phrase piece has a string `piece.<id>.about` in English and Estonian telling about the piece and who made it (d169's background told), and the pieces stay drafts until the maintainer approves them in the piece preview (d025).

Check: `src/core/character/content.test.ts` "plays only pieces with an open licence and a named source, and tells about each one it teaches"

## d267

**XP stays as it is built: the toolbar, the rank shield and the note plant; no new place earns or shows XP.** Features: ft_0_10, ft_1_09, ft_1_13.

Gates (a character's tug, a scene opening) read the piece level of core_12, not the player's XP. A lit key costs reward as ft_Y_06 says.

Check: `src/core/exchange/tugGate.test.ts` "ft_1_21.AC19 it opens when the median of the last plays reaches the level"

## d268

**Characters are built in order: the tree spirit, then the Prangli fisherman, then the border guard; each is learn, practise, show (d135) and its final level is a tug.** Features: ft_1_21, ft_1_22.

The cast and each character's sheet are in `docs/architect/cast-and-phrases.md`.

Check: untestable: the order of building work

## d270

**A character's name stays hidden until the student asks who it is.** Features: ft_1_22.

Only a talk node reached through a choice sets the character's known flag (`knownFlag`, `known-<id>`), so opening and closing a talk is not enough; until then the name shows as three question marks.

Check: `src/core/character/rules.test.ts` "ft_1_22.AC10 its name shows as ??? until the student asks who it is: only a node reached through a choice sets its known flag"

## d271

**A character's levels run from 1 with none skipped, and each teaches 4 to 16 bars of a piece.** Features: ft_1_21, ft_1_22.

Checked by `characterProblems` (d169) for every character.

Check: `src/core/character/rules.test.ts` "each level teaches a piece of 4 to 16 bars, the levels run 1, 2, 3 with none skipped"

## d272

**Each level's piece is a real public-domain piece, an open-licence line in the manner of a named folk tradition, or an open-licence piece made for the game that the maintainer approved.** Features: ft_1_21, ft_1_22.

The piece has `license: "public-domain"` and a `source` naming its real origin (not original, composed by or generated), or an open-licence line written in a named folk tradition (d263), or an open licence and `status: "approved"`.

Check: `src/core/character/rules.test.ts` "each piece is a real public-domain piece, not one made for the game unless approved"; `src/core/character/rules.test.ts` "an original piece the maintainer approved may be taught too, a draft one may not"

## d273

**Each level's piece has its background in one line, said in the talk that teaches it, and the talk teaches something of the character's specialty.** Features: ft_1_21, ft_1_22.

The background is the string key `piece.<id>.about`; the specialty lines are the character's `lessons`, string keys said in its talk, at least one.

Check: `src/core/character/rules.test.ts` "each piece has its background in one line, said where the talk teaches it, and the talk teaches a lesson on its specialty"

## d274

**Every level beaten gives a new, named, drawn rung of the character's prize ladder, and no rung is on two characters' ladders.** Features: ft_1_21.

Checked by `characterProblems` (d169) for every character and across all characters by the content test.

Check: `src/core/character/rules.test.ts` "ft_1_21.AC18 the prize ladder has a new, named, drawn rung for every level"

## d277

**A new instance of the game starts with no players; the first screen asks for the first player's name, and players are only ever added by the person.** Features: ft_1_07.

The same holds when every saved player is damaged: the damaged saves are kept and shown, and no default player is made in their place. Only the end-to-end tests' `?players=test` (dev only) and dev pages that keep a player in memory start with players.

Check: `tests/progression/profile-service.test.ts` "ft_1_07.AC1: a new install makes no player, and nothing is written until the first name is given"; `tests/progression/profile-service.test.ts` "ft_1_07.AC1: a start whose only saves cannot be read makes no player either: it asks for a name and keeps the damaged save"

## d278

**The piano is a sandbox: a piece picked there plays in full with no learning gate, except a character's piece, which is still learned bar by bar first; learning and tugging go through Kiur, and a tug needs a learned piece.** Features: ft_1_32, ft_1_21. Changes d160 (pressing Kiur).

Pressing Kiur in the room asks Learn or Tug, and either opens the piece book. Learn opens the piece in learning bar by bar even when it was played to the end before (`PracticeData.learn`); Tug lists only the pieces whose whole learning plan is done (`pieceLearned`) and takes the one picked to the room for his tug. Free plays never count as learning for the tug.

Check: `src/core/learn/route.test.ts` "ft_1_32.AC13 the piano plays any piece in full, and a piece of a character is learned first"; `src/core/learn/route.test.ts` "ft_1_32.AC14 a piece is learned for the tug only once its whole plan is done, never from free plays"

## d279

**An old telephone on the room's round table rings while the teacher's curriculum holds a piece whose learning has not begun, and a press on it opens that piece in bar-by-bar learning.** Features: ft_1_34.

The call is about the new piece due first (the higher priority on the same day); with none new, a press picks up the most urgent piece still being learned without a ring; with every curriculum piece learned the telephone is quiet. A curriculum piece picked at the piano plays freely, as any piece not a character's (d278).

Check: `src/core/curriculum/phoneCall.test.ts` "ft_1_34.AC1 rings for a curriculum piece whose learning has not begun"; `src/core/curriculum/phoneCall.test.ts` "ft_1_34.AC2 a call goes to the new piece due first, the higher priority on the same day"

## d282

**Actions open in a bubble round the pointer on a right click, a screen pins its few most-used actions in one slim strip, and the items a student keeps are in a backpack.** Features: ft_1_20.

The bubble's options keep fixed slots (eight round a ring, slot 0 up, then clockwise), an option with choices opens them on a second, outer ring round the bubble, centred on that option, and a long press or the context-menu key opens it too. The strip is one row of 15-row cells along the foot (17 rows, none on a screen with nothing pinned) and ends with More, which opens the bubble, so nothing is reached by the right click alone; a word is never cut short. Only practice and the piece maker have a bubble; a screen whose actions fit the strip pins them all. Which action goes where is the table in ft_1_20, AX-3 provisional until the maintainer tunes it on the laptop.

Check: `src/core/layout/bubble.test.ts` "ft_1_20.AC19 an option keeps its slot whatever how many options the screen has, so the hand learns it"; `src/core/layout/bubble.test.ts` "ft_1_20.AC21 a screen with nothing pinned has no strip, and anything pinned takes one row of 15-row cells"; `src/core/layout/bubble.test.ts` "ft_1_20.AC18 never cuts a word: a word wider than a cell takes as many cells of the row as it needs"; `src/core/layout/bubble.test.ts` "ft_1_20.AC20 an option with choices opens them on an outer ring round the bubble, centred on that option, inside the screen"

## d284

**A two-hand piece is learned with both hands together by default; hands apart is a learning setting the player chooses.** Features: ft_1_32.

The learning settings page has a two-hand pieces choice: both hands together (the default) or hands apart (each growing step by the right hand, the left hand, then both). It applies to the next piece begun; a piece in progress keeps the plan it began with.

Check: `src/core/learn/progress.test.ts` "ft_1_32.AC12 a new piece is learned with both hands together unless the player chose hands apart, and a piece begun keeps the plan it began with"

## d286

**No silent tool action: every tool shows the result it would make before it commits, on the screen where it acts.** Features: ft_1_02d, ft_1_20.

Applies to the piece maker and to every new screen or tool. A pick that waits for a target (a tie or slur's end note, a pre-note's pitch, a repeat's bars) marks what it started from and draws its mark faint where the pointer's click would put it; an item or held item shows its change on the note under the pointer before the press. The preview is a picture on the staff or the screen, never a line of text, and nothing is written until the click. A tool that puts a mark at a bar line or a note snaps to the nearest one while the pointer moves, and its preview and its click use that same place.

Check: `src/core/layout/preview.test.ts` "ft_1_02d.AC25 note A then the same key right after shows one tie between their heads, and nothing else"; `src/core/editor/staff.test.ts` "ft_1_02d.AC27 the repeat pick lights the bars from its start to the pointer, either way round, with its signs on their outer sides"

## d287

**The prizes of learning a piece stand in one narrow column at the top right of the staff's sheet, and the staff shows the whole piece with every bar outside the run very faint.** Features: ft_1_32. Changes ft_1_32 rule 5, which had them in a row in the top bar.

The piece's treble clef is at the top of the column; under it the bars of the chunk being learned are quarter notes on one stem, stacked a step apart and staggered like a chord of seconds; under them is one whole note per chunk, stacked the same way. A chunk shows either its quarters (while its bars are learned) or its whole note, never both. When every bar of a chunk is secured its quarters go, replaced by its whole note, which the chunk's confirmation play paints. A prize not earned yet is a faint placeholder, an earned one is in its medal's colours, and the prize the run is for has a soft box behind it. The staff keeps its place from step to step; the judge waits only for the run's notes. The piece book shows each piece's earned clef in its medal, or an empty placeholder.

Check: `src/core/layout/learnPrizes.test.ts` "ft_1_32.AC19 one narrow column at the top right: the clef on top, the quarters of the chunk on one stem, a whole note per chunk under them"; `src/core/learn/view.test.ts` "ft_1_32.AC20 the whole piece stays on the staff, the bars outside the run faint, the notes of the run first"

## d290

**Code, content, tests and docs use only the words of `docs/glossary.md`; a dropped idea leaves no trace.** Features: none.

A current thing named with a word of the old vision is renamed with no change of behaviour. What belongs to no current feature is deleted with every mention of it: no stub file, no rejected row, no note that it was removed. The old words are listed in `tools/docs/oldWords.ts`, and only the files it allows hold one: a frozen migration step that reads an old save key (d064), the old saves it reads, and the rules that keep the words off the screen.

Check: `tools/docs/oldWords.test.ts` "fails a line in code, content, tests or docs, and skips the allowed files and other kinds of file"

## d291

**The live tempo of a learning run is off unless the player turns it on in the learning settings, and is drawn small in the slim strip at the foot.** Features: ft_1_32.

A picture choice on the learning settings page turns it on; a setting saved before the choice reads as off. When on, the tempo, spread and wobble so far are two small dim lines at the right end of the strip's free stretch, never in the top bar or the stats pane, so they stay out of the student's sight while reading the staff.

Check: `src/core/learn/progress.test.ts` "ft_1_32.AC17 the live tempo is off unless the player turned it on, and a setting saved before it reads as off"

## d294

**In the piece maker the cursor follows the pointer only when that switch is on, the bubble hides what cannot apply there and greys what waits for an earlier step, lassoed bars are slurred or tied from the bubble, and a paste that writes over notes warns first.** Features: ft_1_02d, ft_1_20.

The follow switch is in the bubble of an empty place, off by default and kept per device (`entryPrefs.followPointer`). An option that can never apply in a spot is hidden and its slot left empty (no repeat on a note, no grace note where one cannot go, AUTO when it changes no finger, the staff for played notes on a one-hand piece, the short tap and that staff with no piano to play (no MIDI keyboard connected and no on-screen keyboard), the key's circle off the clef and key signature); one waiting for an earlier step is greyed (Paste before a copy; Listen and Try it on an empty piece; Undo and Redo with nothing to undo or redo; a length the selected note cannot take there). The repeat picked from a right click on a bar starts on that bar and asks only for its end; a bar inside a repeat offers to remove it, its bars shaded red first, and "remove grace note" draws the grace note red first. A paste over notes turns their bars red and says how many go; the same paste again does it.

Check: `src/core/editor/entryPrefs.test.ts` "ft_1_02d.AC34 the cursor following the pointer is off unless turned on, and a record from before reads as off"; `src/core/editor/repeats.test.ts` "ft_1_02d.AC39 finds the repeat a bar lies in and takes only that one away"; `src/core/editor/rangeArcs.test.ts` "ft_1_02d.AC36 slurs each hand from its first note in the selected bars to its last, with no note picked first"; `src/core/editor/bars.test.ts` "ft_1_02d.AC37 counts the notes a paste over another selection would replace"; `tests/e2e/editor.spec.ts` "ft_1_02d.AC35 the bubble on a note offers no repeat signs, and paste stands greyed until something is copied"; `tests/e2e/editor.spec.ts` "ft_1_02d.AC38 the repeat picked in the bubble of a right click on a bar starts on that bar and asks only for its end"; `tests/e2e/editor.spec.ts` "ft_1_02d.AC39 an option waiting for an earlier step is greyed, one that cannot apply there is gone"

## d295

**A name is typed on the computer keyboard into the game's name box; the box has no letter buttons.** Features: ft_1_07.

The box is big, with a red caret where the next letter goes, and takes only the name letters (d308), up to 12; Backspace deletes and Enter is Done, and Delete and Done stay as picture buttons. A see-through text field lies over the box and is focused, so a tablet's own keyboard comes up on a tap and types into it; the game draws the name and keeps only the name letters.

Check: `src/core/text/nameEntry.test.ts` "ft_1_07.AC6 keeps the name letters in capitals, drops anything else and stops at the longest name"; `tests/e2e/player-screens.spec.ts` "ft_1_07.AC6 the name box has no letter buttons: the name is typed on the computer keyboard and shown in its box"; `tests/e2e/player-screens.spec.ts` "ft_1_07.AC6 a tablet types into the see-through field over the name box: it is focused, keeps only name letters and its caret stays at the end"

## d296

**A learned piece's clef grows to twice its size on the practice screen, then the book opens at the piece and the clef drops onto the piece's clef sign.** Features: ft_1_32.

At the learned moment the clef lifts off the prize column and grows smoothly about its centre (0.7 s) and stays until a key or a press. The book then opens at the page of the piece, the card still showing the clef it had (the empty place or the old medal); after 0.3 s the clef drops from where the practice screen left it onto that sign, shrinking to its size (0.9 s), and the sign takes the new medal. A character's piece then goes on to the character and a piece Kiur was asked to teach to the room after 1.2 s, and Back goes there at once; a piece learned at the piano stays in the book. With the scenery still (`?motion=still`) the clef shows at once at its end.

Check: `src/core/layout/clefFlight.test.ts` "ft_1_32.AC22 starts in the book where the practice screen left it, and lands on the sign at the height of the sign"; `tests/e2e/learn.spec.ts` "ft_1_32.AC15 ft_1_32.AC22 a piece learned keeps its reward until a key, its clef grown to twice its size, then the book opens and the clef drops onto the card of the piece"

## d297

**The intro's learn stage learns the lesson's bars bar by bar and ends at the learned moment, with no extra whole play.** Features: ft_1_31, ft_1_32.

The lesson (Twinkle's first four bars) is learned by the same plan as any piece, its progress kept only for the intro, so the piece itself is neither counted as learned nor as played. At the learned moment the screen waits for a key, which goes on to the room's practise stage; the clef does not fly to the book in the intro.

Check: `src/game/practice/introLearning.test.ts` "ft_1_31.AC8 starts from the beginning, keeps its steps for the next run only, and never saves the piece"; `tests/e2e/intro.spec.ts` "ft_1_31.AC1 ft_1_31.AC2 ft_1_31.AC3 ft_1_31.AC4 ft_1_31.AC6 ft_1_31.AC8 a new player is shown the room and the map and walked through learning bar by bar, practise and the tug on Twinkle"

## d298

**The teacher sets each character per player (on, weekdays, chance, piece, neediness) and sends wanderers, who ask for one piece and give a plain keepsake.** Features: ft_1_37, ft_1_25, ft_1_21.

The settings live in the player's `curriculum` document as the optional `cast`, absent reading as before. Neediness 1 to 5 holds for every character: 3 keeps a tug level's share, each step moves it 10 points, never past all the notes; a wanderer counts from 80 per cent. A wanderer comes only on a day it was sent, plays one whole pass with the staff in Wait mode, and gives one keepsake a day when the play reaches its share, nothing taken away otherwise.

Check: `src/core/island/cast.test.ts` "ft_1_37.AC8 neediness moves the share a play needs by 10 points a step from 3, never past all the notes"; `src/core/island/wanderer.test.ts` "ft_1_37.AC7 ft_1_37.AC8 keeps a keepsake when the play reaches the share its neediness needs, never takes anything"

## d300

**The whole piece is learned in three plays: the first two go on past a wrong key and count, the third must be perfect.** Features: ft_1_32.

Every step before it still needs one perfect run. In the first two plays Wait mode waits for the right key and the play counts; in the third a wrong key starts the play again from its first bar, still the third play; a mistake never sends the count back and only lowers the clef's medal, as a run that did not count. Learning is meant to be reachable with some mistakes; the tug shows what still needs practice.

Check: `src/core/learn/progress.test.ts` "ft_1_32.AC2 the third play must be perfect: a wrong key starts it again from the first bar, still the third play"; `tests/e2e/learn.spec.ts` "ft_1_32.AC2 the whole piece three times: the first plays go on past a wrong key and count, the third starts again on a mistake and stays the third"

## d301

**Key bashing brings Kiur to the door whenever it happens on a screen the student plays on.** Features: ft_1_15.

On the practice screen in every state but the way out (playing, Kuula, a pass's score, a learning run's line) and in the four trainers; Back goes on where the screen was, the door goes to the room. A bash is a boundary, so it is never ignored because the screen was between two runs.

Check: `tests/e2e/kiur-door.spec.ts` "ft_1_15.AC8 a bash while the score of a pass shows brings Kiur, Back goes on to the next pass and the door to the room"

## d302

**Keri's places become close-ups whose painted lines are the staff, each hosting a built trainer as a job that changes the island for good.** Features: ft_1_38, ft_Y_16, ft_1_19, ft_1_18.

A hint leads to a place, a press opens its close-up, a trainer runs there with one pacing shape (rounds that rise, a struggle rule, a rescue in the story, a best mark), and what was played leaves a lasting change derived from the logs and never taken back. A scene may hold such a job, so the island is where practice happens rather than a wrapper around it; nothing on the island must be solved before the student may play. The island's lore opens in layers by player level, each a deeper layer of Keri's real past, and the lighthouse is the long climb whose lantern is the game's summit, reached last.

Check: untestable: a direction for the vision; each slice of ft_1_38 brings its own tests.

## d303

**The theory lesson book lists everything there is to learn, built or not: a topic with no lesson yet stands in it as a ghosted placeholder with its name only.** Features: ft_1_39.

The list is `docs/theory/learning-catalog.md`, one row per topic with a fixed id and a status (trained, drawn, needs drawing, needs a feature, idea); a topic is added as a row and never deleted for not being built. Seeing the whole map shows what the game covers and keeps wanted topics from being forgotten.

Check: untestable: the book that shows the list is not built yet; ft_1_39.AC1 tests it with slice 1.

## d304

**Kiur teaches the shipped theory lessons in at most twelve stoic words a step, naming and pointing rather than describing; the first lessons are half steps, whole steps and the major scale.** Features: ft_1_39, core_17.

The teacher assigns lessons and holds checks, as with pieces, and may write variants and lessons of their own (core_17), whose words are said as d326 says. A student-facing line names a thing while an arrow points at it, and a thing that does several things gets one short label at each part; the picture carries the rest. Half and whole steps lead into the scale and chord trainers the student already uses.

Check: untestable: lesson wording and order are content; ft_1_39's lesson linter checks the word limit once slice 1 is built.

## d305

**The theory lessons' order is a skill tree of prerequisites over the catalog ids, cut into stages, with nothing locked.** Features: ft_1_39.

A lesson is ready once every lesson it needs has a medal, and the suggested next lesson is the ready one in the lowest stage; the book stays sorted by area as the map of everything. A tree gives a curriculum that mixes subjects in a sensible order while the student may still open any lesson.

Check: untestable: the tree becomes data with slice 2 of ft_1_39, whose loop check and ready rule get their tests then.

## d307

**A tug or a teaching is left by the corner Back as by Esc, nudges an idle turn once, and marks why each wrong phrase missed.** Features: ft_1_21, ft_1_22.

The corner Back stays pressable over a tug or a teaching and leaves it as Esc does, with nothing won or lost. After 20 seconds of the student's turn in Wait mode with no note played, the student's token pulses (a tug) or the note over their head hops (a teaching), with no line (d312). A tug phrase's fact marks the first wrong key's reason by the awaited and the played note (wrong octave 8, neighbour key ½, wrong letter its arrow), else in Tempo mode early ◀ or late ▶; a teaching's staff shows where; a way out and a reason keep a young student playing instead of stuck or guessing (AX-0, AX-2.1).

Check: `tests/e2e/tug.spec.ts` "the corner Back is pressable over the tug and leaves it as Esc does, with nothing kept"; `tests/e2e/teach.spec.ts` "d312 a try with no note played for a while: the note over the student hops with no line, and the first note stops it"; `src/core/exchange/tugPlay.test.ts` "ft_1_21.AC7 d312 the fact is a count, and a wrong key its mark with the awaited and the played note named"

## d308

**A player's name takes the Estonian letters with Q, W, X and Y, and one space or hyphen between letters; the name box asks "Your name?".** Features: ft_1_07.

A space or hyphen is never first, never next to another and is dropped from the end on Done, so Mari-Liis, Anna Maria and William can be typed and two names never differ by spaces alone. The ask over the plate is that question for a new player, so a student or a parent on a new install knows what goes there.

Check: `src/core/text/nameEntry.test.ts` "ft_1_07.AC6 keeps a space or a hyphen between letters, never at the start and never two in a row"; `tests/e2e/player-screens.spec.ts` "ft_1_07.AC6 a name takes Q, W and one space or hyphen between letters, and drops one left at its end"

## d309

**In the room Esc never leaves for the player list; the corner Back asks "Change player?" once, with Yes and No, before going there.** Features: ft_1_07, ft_1_20.

Esc in the room only closes what is open over it (a line, a panel, the question), so a chain of Esc from a scene ends in the room; the painted door stays the way out to the map. No is the keyboard's first answer, and Esc or a press beside the question answers No. A child who wants to go out never lands on the player list by one press.

Check: `tests/e2e/room.spec.ts` "Esc never takes the room to the player list, and the corner Back asks Change player? where No or Esc stays and Yes leaves"

## d310

**What is said in the room stands on a plate near its speaker with a small next mark; a press on a room object during a line closes the line and does what was pressed, and the teacher waits in the doorway until her check-up is played.** Features: ft_1_27, ft_1_34.

A press elsewhere, Space or Enter turns the line; the telephone's message is said beside the telephone; a line keeps below the corner buttons. Leaving her line or Kiur's (Esc, or a press on an object) keeps the teacher in the doorway, and a press on her starts the check-up. The room's speech is over a busy picture, and a child going for the door must reach it.

Check: `tests/e2e/room.spec.ts` "ft_1_27.AC2 Esc on Kiur's reminder on the deadline day leaves the teacher waiting in the doorway, and a press on her starts the check-up"; `tests/e2e/room.spec.ts` "a press on the door while Kiur speaks closes his line and opens the map, and a press beside the objects turns the line"; `tests/e2e/room.spec.ts` "the telephone's message is said on a plate beside the telephone"

## d311

**A closed place on the map is pressable and its name bubble says it is not open yet.** Features: ft_1_19, ft_1_18.

The bubble shows on hover, with the keyboard focus and on a press; a press opens nothing. It names no level, because no level opens a scene (d113; AX-2.1: no promise the game does not keep).

Check: `tests/e2e/room.spec.ts` "ft_1_19.AC2 a press on a shut place on the map says it is not open yet, and opens nothing"

## d312

**While the student plays (practice, learning, a tug, a teaching), the game speaks in symbols and numbers, never in sentences.** Features: ft_1_21, ft_1_22, ft_1_32, ft_0_08.

A count is a number pair (3/5), a judgement is a mark on or beside the note it judges (wrong octave, neighbour key, wrong letter, early, late), a turn or a start is shown by motion or an icon, not a line to read. Words stay for a character's talk before and after a round, for tooltips, menus and the teacher's pages. Reading a sentence takes the eyes off the staff, and the staff is what the student must read (AX-0, d189).

Check: `src/core/text/inPlay.test.ts` "d312 no in-play string is a sentence, in English or in Estonian"

## d313

**A parent sends real-life errands from a phone page on the home network; a carrier the parent picks brings the list into the room after one short play, and a finished list pays game coins, errand coins traded for real money, or a real-life token.** Features: ft_Y_17.

The carrier is Kiur, a wanderer or a custom visitor drawn for a kind of treat. Game coins pile up for now, and whatever they buy later never locks or opens anything; each errand coin is worth an amount in euros the parent sets, shown only on the parent's page. The page is served by the local server on its own port only to private-network addresses holding the paired secret, never beyond the home network (d068). The feature is named plainly and kept out of the README and every public picture; a student sees nothing of it before a parent's first list. A short play before each list keeps errands bringing the student to the keyboard (AX-0).

Check: untestable: the feature is not built; ft_Y_17's acceptance criteria get their tests with each step.

## d316

**Every player may set their own password or PIN, kept in one per-device record outside every profile; the admin resets it.** Features: ft_1_07.

The record `pianor-admin/profile-locks` (own `schemaVersion: 1`, outside the `pianor/` prefix as d082's, so saves, store moves and player export never carry it) maps a player id to a salt and `SHA-256(salt + ":" + password)`; no entry means no password, the default. Setting needs a non-blank new one and a matching repeat, plus the old one when one is set; removing needs it typed; the admin's reset and a player's delete clear it without it. A missing or broken record reads as no passwords, so nobody is locked out; it is a child lock between siblings, not security. A change on a store that cannot be read is refused; the admin's delete may open another player without their password, since a parent does it. The power user role (d317) counts only for a player with one.

Check: `src/core/admin/profileLocks.test.ts` "opens every player when the stored text is broken, of another version or incomplete, so nobody is locked out"; `src/io/admin/profileLocks.test.ts` "ft_1_07.AC14 a reset by the admin clears a password without knowing it"

## d317

**A power user is a player the admin marked who has their own password on; only then do they see every closed and in-development part of the game and run the errand manager.** Features: ft_Y_20, ft_1_19, ft_Y_17.

Parents and testers need the whole game and the parent's tools on the student's laptop without a child reaching them, so the mark alone gives nothing and a password turned off ends the access. The marks are a per-device record outside every profile (`pianor-admin/power-users`); a damaged record marks nobody. A power user replaces the player named tester, which any child could type.

Check: `src/core/admin/powerUsers.test.ts` "ft_Y_20.AC1 a marked player with no password protection is no power user"

## d318

**A snippet mission is written and sent on the laptop, from the teacher's screen, as an errand list of its own carrier and prize; the parent's page only shows its goal and progress, and confirms it or sends it back.** Features: ft_Y_21, ft_Y_17, ft_1_26.

The bars are picked on the piece's own staff and previewed before Send (d286), so the home port serves no piece titles or bar counts (d315). A snippet is an errand under the `snippet` picture with its goal and progress; only its laps tick it, and the phone can keep or drop it but not make or change one.

Check: `src/core/errands/snippetErrand.test.ts` "ft_Y_21.AC2 a change from the phone keeps a kept snippet as it is, and cannot make a new one"

## d319

**How loud the game's sounds are is a player's own preference, set on the settings book's Sound page, not with how a piece is learned.** Features: ft_1_40.

The place sounds' setting stands on a third page, turned to by a loudspeaker action in the strip beside the Learning one; both page actions are pictures, their names in the tooltip, so the strip keeps room for the password key and the keyboard switch.

Check: `tests/e2e/place-sounds.spec.ts` "ft_1_40.AC4 the settings book steps the place sounds and keeps the step for the player"

## d323

**The choices a student feels in the middle of play are changed where the play is, not on the Settings screen.** Features: ft_1_20, ft_1_32, ft_0_16.

The learning choices (step bars, markers, where markers start, hands apart, live tempo, pace click) sit in the learning bubble, and the staff look (lines, staff gap, bar numbers, score view) and when the music moves on sit in a Staff option of the practice bubble, whose choices open on the outer ring so the change shows on the staff at once. They go on the bubble's second page, so no slot changes its meaning on a screen. Settings keeps every one of them as a copy, and keeps the set-once choices (key lights, chord labels, finger numbers, note naming, sound). The piece maker gets no preference of its own.

Check: untestable: where a control sits; each moved choice has a test that the bubble and Settings write the same saved value.

## d324

**The bubble is one ring of at most eight slots and has no second page.** Features: ft_1_20.

A screen with more actions than eight groups the rare ones under one slot whose choices open on the outer ring round it, so a student always knows where they are: the ring they opened. The strip's More button keeps opening the same ring. This changes d282's "more than eight options make the last slot More", and d323's Staff option is a group slot, not a second page.

Check: untestable: not built yet; the builder's tag in ft_1_20 adds the test (ft_1_20.AC19, AC27).

## d325

**The curriculum is a core system of four pure models (knowledge and evidence per topic, spaced recall, plans of nodes and links, lessons as a master with variants) that structures and suggests but locks nothing.** Features: core_14, core_15, core_16, core_17, ft_1_43, ft_1_44, ft_1_45, ft_1_46, ft_1_47, ft_Y_22.

Every node opens at any time; one done before its needs keeps its medal and XP but counts for the plan, its milestone and its prize only once its needs are done (a soft gate, AX-1). A test on a link passes at a first-try share of 90 percent and may be retaken. Two new save documents, `knowledge` per player and `studio` per install, and optional fields on the curriculum document; a wrong key's judge event may gain its onset as an optional field. The plan is [program-curriculum.md](../architect/program-curriculum.md).

Check: untestable: a programme; core_16.AC2 and core_16.AC3 test the open nodes and the soft gate when slice 1 is built.

## d326

**Words the teacher writes in a lesson show on a plain card marked with the teacher's academic hat, spoken by no character; Kiur says only the shipped lessons' words.** Features: core_17, ft_1_43, ft_1_39.

What Kiur says about music is always right (AX-4), and the game cannot check a teacher's words, so the teacher's own lines stand apart from every character, on a card the student knows comes from their own teacher. Shipped lessons keep Kiur as their teacher (d304).

Check: untestable: until core_17 slice 2 resolves a variant; its test then checks that a teacher's text is shown on the card and never given to a character.

## d329

**The student's road hangs as a chart on the wall of the student's room, drawn small from the plan, and opens full screen with one press.** Features: ft_1_45, ft_1_18.

Always in sight where the student starts, so the next step is seen without looking for it; the lesson book stays the map of every topic. The island and the sea chart may draw the same road later.

Check: untestable: no road yet; ft_1_45.AC4 tests the wall chart when it is built.

## d330

**The first shipped plan of the curriculum is a three-year beginner course that follows the order of topics and skills of a public music-school piano curriculum, written in our own words, with our own or public-domain pieces in every node.** Features: core_16, ft_1_39.

The course is the frame of reference of the whole curriculum feature: every part (core_14 to core_17, ft_1_43 to ft_1_47) is built so that this course runs on it end to end, and a part this course does not need is questioned. An established course gives the programme one goal to build toward: a first year, then years two and three as the same plan extended with no engine change. Only the order and the kinds of skill are taken; no text, chart or repertoire list is copied. The source and its licence are recorded in [base-curriculum.md](../architect/base-curriculum.md).

Check: untestable: no plan file yet; core_16 slice 4 tests that the shipped plan passes the plan checks.

## d335

**The game's goal is playing the piano and getting better at it; reading at sight is a supporting tool.** Features: ft_1_49, ft_1_32.

A feature is judged by how it makes the student play more and better (AX-0); sight-reading serves that by making new pieces, school pieces above all, quicker to learn and less of a chore, and its numbers are never the game's measure of success.

Check: untestable: a statement of purpose, held by the feature files and the architect's reviews.

## d336

**Key lighting is a help the teacher governs in teaching runs and the player alone governs on standalone pieces; it is off in a teaching run until the teacher offers it, and the student can always switch it off.** Features: ft_Y_06, ft_1_32, ft_1_21, core_16.

A teaching run is one a teacher's tool starts or governs (a learning run, a character's teach or tug, the autotrainer's walk, a plan node); a standalone piece is never limited, at any level. The teacher's policy is per player: offer it or not, per character, up to a player level, per piece (both ways), and a sanctuary that offers it after N wrong presses in a bar or a piece. The teacher only offers; the light is the student's own switch. The levels' rule (nothing is locked) stands: a limit is the teacher's setting, never a default.

Check: untestable: no policy yet; ft_Y_06.AC7 to AC9 test it when slice 1 is built.
