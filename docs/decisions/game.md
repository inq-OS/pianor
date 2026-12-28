---
title: "Decisions: Game design"
---
# Decisions: Game design

Characters and challenges, the teacher and curriculum, Keri, progression and screens. One entry per decision, oldest first. Index: [DECISIONS.md](DECISIONS.md).

## d015

**Grand staff and two-hand play are in the MVP, with a bonus of up to +50% for notes pressed within 300 ms.** Features: ft_0_15.

The curriculum a beginner follows demands two hands. The bonus counts only notes pressed together and first try, never penalises and does not change stars.

Check: `src/core/scoring/handsBonus.test.ts` "adds up to 50% when every note was played together first try"

## d019

**The linter checks a compiled chart against the level table `content/curriculum/levels.json`, which is provisional; a piece's `level` is only the rule set it is linted against.** Features: ft_0_04, ft_0_02.

`docs/authoring/au03-chart-format.md` is the one chart format; level 1 and 2 pieces use steps and repeats only, and thirds come at level 3. `lintPiece` is independent of how a chart was made and reports `piece.abc:line:column` with stable rule codes (capped at 8 per rule). The level switches `handsTogether`, `chords` and `ties` are off where a level leaves them out, and every level of the table turns them on; `bars` is `{min, max}`; a jump is measured in diatonic steps; a note outside a hand position is a warning. Difficulty score is `pitches + 2 x leap points + 3 x rhythm variety + 10 x hand independence + 0.25 x bars` (a first guess); the table awaits a confirmed curriculum. The game does not track a student's level in an outside curriculum: a piece's level is picked for the difficulty it should have, and the maintainer is never asked to map content to a student's progress in outside lessons.

Check: `tools/piece/lint.test.ts` "caps repeated reports of one rule and says how many were left out"; `tools/piece/lint.test.ts` "points at the note in the ABC file with line and column, and names bar and beat"; `tools/piece/lint.test.ts` "describes a leap with its interval, the notes, and what the level allows"

## d029

**The staff shows one line of the piece at a time, so the notes stay big.** Features: ft_0_16.

A whole 8-bar two-hand piece drew at 13 px between lines at 1366x768; one line at a time gives 25 px for two hands and 32 px for one, which serves the big-notes rule. The per-player setting is d032.

Check: `src/core/layout/lines.test.ts` "one line of a two-hand piece: 20 px or more between staff lines at 1366x768"

## d035

**The piece editor has no limits, its own pieces get `license: "NaN"` and stay private, and every edit is a pure function that returns a piece or a refusal reason.** Features: ft_1_02, ft_1_02a, ft_1_02b, ft_1_02c, ft_1_02d, core_08.

Anyone writes any piece; it is playable at once and earns XP, and the person who saves it is the approver (agents never approve, tests never save into real content). Own pieces are stored on the device (ft_1_02a) or in the gitignored `private/pieces/`, never in `content/pieces/` and never deployed; they are not per player, open from level 1, and the lint rule `license` accepts `NaN` only for them; pieces are turned on and off per player (ft_1_02c). The editor writes the ABC and meta a person would write and runs `checkPiece` against the lowest level the piece fits (highest when none fits); only what the staff can draw can be made, and the title is a real text field over the canvas.

Check: `src/core/editor/pieceFile.test.ts` "ft_1_02b.AC1 export then import gives the same piece"; `src/core/editor/model.test.ts` "refuses a note that would cross the bar line or run into another note"; `tools/piece/license.test.ts` "ft_1_02b.AC3 warns about NaN in content/pieces and says why"

## d036

**The mascot is Kiur, a songbird, and the piece maker is on unless the address says `?editor=0`.** Features: ft_1_02a, ft_0_13.

Kiur is 24 x 20 with moods idle, cheer and thinking; how he looks is d114.

Check: `src/game/ui/pixel/kiur/kiurModel.test.ts` "takes 24 x 20 layout cells as the mascot, every mood the same size"

## d081

**UI text is kept per language in typed catalogs, the letter case is applied where text is drawn, and Estonian is the default.** Features: ft_0_18.

The English catalog (`src/core/text/strings.ts`) is the key source and the Estonian one is typed `Record<StringKey, string>`, so a missing key fails typecheck; no i18n library. The language is set once at boot, Estonian by default and `?lang=en` for English (ft_0_18); unit tests run in English (`tools/test/englishText.ts`) unless they set the language. Catalogs hold sentence case and the pure `displayText` applies the case at the render boundary (`keepCase` only with a reason in code); game text is Estonian in capitals by default, since d086's small capitals draw every letter as a capital, so no lowercase letter is shown.

Check: `src/core/text/language.test.ts` "ft_0_18.AC2 has an Estonian entry for every English key, and no extra ones"; `src/core/text/language.test.ts` "ft_0_18.AC1 Estonian is shown in small capitals by default"

## d082

**The admin password is a salted SHA-256 hash in one per-device record, outside every profile; it unlocks the admin for 30 minutes, and the admin can lock again by hand.** Features: ft_1_07, ft_0_14.

The record `pianor-admin/record` (own `schemaVersion: 1`, same `KeyValueStore` but outside the `pianor/` prefix so saves, store moves and player export never carry it) keeps a salt and `SHA-256(salt + ":" + password)` as lowercase hex (`src/io/admin/sha256.ts`, `crypto.subtle`; pure record/check in `src/core/admin/adminRecord.ts`). A missing, broken or unknown-version record falls back to the shipped default (password `pianor`); it is a child lock, not security. The gate takes the password typed on the keyboard shown as stars, no lockout; a change needs the old password, a non-blank new one, a matching repeat, and a new random 16-byte hex salt. The draft-pieces switch of `npm run start` is its own key `pianor-admin/drafts` (`1` or absent), effective after reload.

Check: `src/core/admin/adminRecord.test.ts` "reads back what it stored, and never keeps a plain-text password"; `src/core/admin/adminRecord.test.ts` "refuses a wrong old password first, then a blank new one, then a repeat that does not match"; `src/core/admin/adminLock.test.ts` "ft_1_07.AC8 the right password opens the admin features for 30 minutes"

## d087

**Every letter name the student sees follows the player's note naming: H for B natural, B for B flat.** Features: core_09, ft_0_17, ft_0_18, ft_1_02.

Every pitch or key letter shown follows the active player's `noteNaming` (`src/core/text/noteName.ts`; default `H` for a new Estonian player): in H naming only the letter B changes, B flat reads `B` and every other B reads `H` with its sign (H#; a double flat B reads `Bb`), and every other note keeps its letter and sign (Cb, Fb, E#), so a scale never shows a letter twice (core_09.AC6). Every key's name the player sees comes from `keyName` in `src/core/editor/key.ts`, a flat written as ♭: "F# major", "B♭ major" in English; in Estonian with H naming the Estonian syllables (Fis-duur, Es-duur, B-duur, H-duur, Ces-duur, gis-moll), with B naming the letters (B♭-duur). Stored and written data stay standard (ABC `K:` via `abcKey`, chart spellings, MIDI).

Check: `src/core/editor/key.test.ts` "Estonian key names"; `src/core/text/noteName.test.ts` "never gives a natural B the letter B in H mode"

## d088

**Every screen has one frame of main area and keyboard drawn by PixelScene; the toolbar is kept only on the teacher's screens and overlays.** Features: ft_Y_12, ft_0_16, ft_1_20.

The bands are the main area, the auxiliary area (the on-screen keyboard) and, on most screens, the strip with the bubble and backpack (d282); `PixelScene` draws the frame for every scene with a pure layout in `src/core/layout/frame.ts`, unit-tested at 320 art pixels wide. A screen drawn without the strip (the teacher's screens, an overlay) keeps the toolbar, about 20 art rows high, with the player's name, rank, XP, settings and Back; when space runs out the XP numbers go first, then screen items become icons, then a long name is cut (the name screen allows 12 letters, an imported save up to 40). Screens without a player (profile picker, admin) omit name, rank and XP; the first screen omits Back; settings omits its own gear. Dev pages (spike, keys, audio, preview, profile demos) are not framed. The keyboard switch is on the settings screen only (d099); actions are in the bubble and the strip, items in the backpack (d282).

Check: `src/core/layout/frame.test.ts` "fits the smallest screen with the longest name: the XP numbers go first"

## d095

**An exchange asks about the student's own pieces; the character sets only how it asks.** Features: ft_1_21.

The questions and answers are phrases of the pieces the student has learned, from their lessons, their own pieces and any piece turned on (AX-0.3), at least half of them from the piece in hand; a character brings its way of asking (d351, d352), never a repertoire of its own the student has not met.

Check: `src/core/exchange/picker.test.ts` "ft_1_21.AC24 with enough pairs never asks one twice, and the same player, visitor and day draw the same"

## d098

**Practice earns the piece its XP and level by its own rule, and the player XP by the difficulty played (d356); levels lock no piece, and XP stays where it is built.** Features: ft_1_13, ft_0_10, ft_1_12, ft_1_09, core_04.

Each finished pass earns its piece ft_0_10's XP, recomputed from the saved results whenever the profile is read (`deriveProgress`, a pure function of the history, no save bump); the piece level comes from `pieceLevels` in `content/curriculum/progression.json`, provisionally `[0, 50, 150, 300, 500, 750, 1050, 1400, 1800, 2250]`. A new attempt saves the player XP its pass earned by d356 (difficulty at the tempo played, grade, steadiness, how new or due the piece is today, through the buffer) as its XP breakdown's `total`; player XP is the sum of saved totals plus exchanges (and an old save's tugs) plus trainer XP, so earlier XP is kept. No piece is locked by level (pieces shown are those turned on, ft_1_02c), and player levels open nothing (d113). The score screen shows session piece XP, piece level and bar, and a card shows the level of a played piece. XP stays as it is built (the rank shield, the note plant, and the toolbar where a screen keeps one), and no new place earns or shows it; gates (a scene opening) read the piece level of core_12, not the player's XP, and a lit key costs reward as ft_Y_06 says.

Check: `src/core/progression/pieceLevel.test.ts` "ft_1_13.AC1: a piece earns the ft_0_10 XP of each of its passes, and its level comes from the piece curve"; `src/core/progression/pieceLevel.test.ts` "ft_1_13.AC3: a level-up announces no unlocked pieces: player levels lock no piece"

## d099

**The on-screen keyboard is hidden at first and its switch is on the settings screen, and on the colour row's settings bar.** Features: ft_Y_12, ft_0_16, ft_1_61.

Every visit starts with the on-screen keyboard hidden, in every mode and with or without a piano; computer keys still play, and `?keys=1` shows it from the start. The switch is an action on the settings screen's strip (`PixelScene.toolbarKeys`; at the right end of the toolbar on a screen that keeps one), lit while shown, lasting for the visit on every screen and not saved (`settings.keyboard.onScreen` drives nothing). The young player's colour row also has it on its settings bar, as one press each way (Show the keyboard), so the youngest sees the coloured keys. Without a piano the practice screen points at the computer keyboard (`midi.notConnectedHidden`), and at both while the keys are shown.

Check: `src/core/layout/frame.test.ts` "puts the on-screen keyboard switch at the right end of the settings screen only, after its own items (d099)"

## d108

**One world model of Keri in real metres; every scene is a projection of it and art never hardcodes where a real thing is.** Features: ft_1_18, ft_1_14, ft_1_17, ft_Y_14.

`content/world/keri.json` (zod schema, `schemaVersion` 1, new fields optional) holds the island in local metres, origin at the lighthouse (59.6987220 N, 25.0227421 E), x east, y north, z up: coast, building footprints with heights and looks, paths, landmarks, and scenes (viewpoint, eye height, facing bearing, field of view; windows are scenes), each with its source. Pure `src/core/world/` (90% coverage) gives `toLocal`/`toGeo`, `bearingTo`, `distanceTo` and the sun's elevation and azimuth for the world's origin (not Tartu); scenes place things through a pure layout projection (map top view north up; side views map bearing to x, elevation to y), so the game stays offline (d068). Status: AX-3 provisional; the offline `tools/world/` builder, the sun's azimuth and the side views are not built, and an explorable real-size Keri is undecided and needs its own decision against AX-0.

Check: `src/core/world/world.test.ts` "ft_1_18.AC2 loads the shipped world file and refuses one without a schema version"

## d112

**Keri's places are painted scenes, each one picture opened from the map, and nothing about Keri that the maintainer must tell is invented.** Features: ft_1_19, ft_1_18, ft_1_14, ft_1_17.

A scene is one painted picture seen from inside a place (as the room, d111), with a strip free under it; the map shows a place for each scene and pressing it opens the scene. Places come from the world model (d108) and the maintainer's word: which places are scenes, what lives there, a place, house, path or landmark, or which place a photograph shows is written `KERI-TODO` and asked (ft_1_19), and a guessed photograph location is never painted as a landmark. Props that only frame a picture are allowed and said to be props (`docs/art-direction.md` rule 14, `study-a-picture` and `artists-notes` skills).

Check: `src/core/layout/keriMap.test.ts` "ft_1_19.AC2 every scene of the world but a part of a place has its place on the map"

## d113

**A scene opens only once the maintainer confirms it; levels open and lock nothing.** Features: ft_1_19, ft_1_18.

Every scene in `content/world/keri.json` is built `closed`, which keeps it to a power user (ft_Y_20, d317); the `closed` mark comes off only once the maintainer confirms the scene ready, and only then can characters stand in it (`openScenes`, `src/core/world/openScenes.ts`); no player level opens or locks a scene, a piece or anything else. A closed scene is painted on the map and is pressable: its name bubble (on hover, with the keyboard focus and on a press) says it is not open yet and names no level (AX-2.1: no promise the game does not keep), and a press opens nothing. The knoll lies at x -50, y -2 m from the lighthouse (good to about 15 m). For each reference picture, the agent notes what it sees in `docs/keri/` (map, room, knoll) with improvement tips that are not built until picked.

Check: `src/core/world/openScenes.test.ts` "ft_1_19.AC2 a scene not marked closed is open to every player"; `tests/e2e/room.spec.ts` "ft_1_19.AC2 a press on a shut place on the map says it is not open yet, and opens nothing"

## d115

**Actions and items share one model, and a painted place is used in its picture.** Features: ft_1_20, ft_0_13, ft_1_18, core_09.

An action is a cell of the bubble or the strip (d282); a thing with a state or put somewhere is an item (the piece maker's lengths, rest, accidentals, ties, dynamics are held items put on a note by a click; a pure model in `src/core/`). There is no sentence line (an action names itself in a tooltip bubble, a screen's message is a Kiur speech bubble) and no verb-and-object grammar; Back and Settings are in the top corners, each a solid boxed button in the same place on every screen, the gear always the gear and Back's picture showing where it goes (the door where it leaves the room or the game, the map on a Keri place, else the arrow, ft_1_20 rule 3); the player's name is on the room's rank shield. In a painted place (room, map, every scene) a thing is pressed in the picture only and shows a contour or second look under the pointer. The top toolbar stays in code behind one frame-layout flag (`BAND_KEEPS_TOOLBAR` in `src/core/layout/frame.ts`), off. The look is d118.

Check: `src/core/layout/frame.test.ts` "ft_1_20.AC21 gives the main area 163 rows over a strip on the target screen and all 180 without one (d282)"

## d117

**After two idle minutes in the room a screensaver visits the open scenes.** Features: ft_1_17, ft_1_18, ft_1_19, ft_1_14.

The screensaver opens the first open scene, stays 45 seconds, then goes to the next in the world model's order, round and round (`src/core/visit/islandVisit.ts`); any key, note, tap, pointer move or Back returns to the room.

Check: `src/core/visit/islandVisit.test.ts` "ft_1_17.AC4 the screensaver goes round the open scenes in order and starts over"

## d125

**The travel map shows the island's top half from the west, a caricature with places and rocks far larger than to scale; characters are met only there, and a pass on the map changes only the places it was asked to change.** Features: ft_1_18, ft_1_19.

The picture starts at the warden's house, whose roof stands at its foot, and looks east over the docks, the crossroads, the knoll at the shore, the lighthouse, the village and the pier to the tail (north is on the left; the compass says so). The island's other half, with the generator house, the lattice mast and the helicopter pad, has no characters and is for puzzles alone; it is shelved, not painted and not hinted at on the map. The map has its own numbers in map metres (`src/game/ui/pixel/keri/mapTopGround.ts`: shore, land, ways, spots) and does not follow the world model, which stays measured; the land behind the village is broader and the tail longer than on Keri. There is one tail only, cobbles and shingle under the water, leaving the shore steeply and bending right. Only a trodden trail leads to the docks, and a paved road from the plaza to the pier. No boat is painted into the picture: the game lays them over it (d179). Departures are listed in `docs/keri.md` section 9.

Check: `src/game/ui/pixel/keri/mapTopPicture.test.ts` "ft_1_18.AC4 ft_1_19.AC2 the places are pressed where they are painted"; `src/core/layout/keriMap.test.ts` "ft_1_19.AC2 every scene of the world but a part of a place has its place on the map"

## d126

**The main menu is the lighthouse's lantern over the open sea filling the screen, with the players down a parchment sheet, and paints every row itself.** Features: ft_1_07, ft_1_20.

The picture is the lighthouse lantern seen from the air, the real lamp house with only water and rocks round it and no coast (`src/core/layout/lantern.ts`, `src/game/ui/pixel/keri/lanternPicture.ts`), painted per hour, filling the whole 640 x 360 fine pixels with the lantern on the right; the scroll, its eight player lines, the "+", the keyboard and the gear are ft_1_07's rules (`src/core/layout/mainMenu.ts`), with the active player marked by a red star, a name turning red and underlined under the pointer (`look: 'ink'`), and the sheet's buffs the same at every hour. A scene sets `wholeScreen` and `frameView` to take the whole screen (`whole` in `FrameOptions`: no toolbar, vine or strip); only the main menu does. All eight lines are of one height, so what is no player's stands off the sheet: the gear, the keyboard and the academic hat in the top right corner. The corner things are bare here, with no plate. The game's name stands in the sky over the scroll, drawn over the picture, never painted into it. The keyboard opens the list of own pieces and shows only with the editor flag; there is no screen for playing without a piece.

Check: `src/core/layout/mainMenu.test.ts` "the picture is the whole target screen"; `src/core/layout/mainMenu.test.ts` "the sheet holds the most players a device may have"

## d129

**A character challenges the student in a scene with questions and answers in music, an exchange; a lost one still earns XP and never takes any away.** Features: ft_1_21, ft_1_19, ft_0_10.

A challenge (VÄLJAKUTSE) is held with a character (TEGELANE), over the scene picture where it was met, with no stage of its own. The character plays a phrase, the student reads the phrase that answers it from the staff and plays it; the cursor waits on a wrong key, the first one cracks the question's token and the second loses it, and the first to three tokens wins. The answer is always played to its end. The feedback is the token, the cursor and one count, and wrong notes keep their reason. Every right note pays, won or lost; a won exchange gives the next prize; no total ever goes down (AX-1.1), and a retry is open at once. The numbers are unverified with children.

Check: `src/core/exchange/answer.test.ts` "ft_1_21.AC23 first to three tokens ends it, at most five turns"; `tests/progression/profile-service.test.ts` "ft_1_21.AC9 a finished exchange adds its XP, is saved, and shows in progress after a restart"

## d132

**Characters are met by practising, talked to first, teach phrases for a phrase book, and give an item for a won exchange; every character ties to music.** Features: ft_1_21, ft_1_22, ft_1_23, ft_1_19, ft_1_20, ft_1_07.

The challenge is an exchange of questions and answers (d129; about one piece with Kiur, d278). A character can appear only after enough practice in the room (from the practice records, never time spent), semi-randomly in an open scene and stays as near as before after a lost exchange. Pressing a character opens a conversation first; a won exchange gives an item into the backpack (ft_1_20). Every character ties to music: it teaches a phrase of its style (three tries, shown on the staff and heard), a phrase becomes "mine" only when played clean in the room on a later day, and learned phrases go in the phrase book (no class screen); phrases are original or public domain. The knowledge layer (a character's field, with control-question levels) is optional, per player, switched under admin, and gated by playing; the birth date is stored as year and month only in the local save, never in reports or logs, and sets the default text level (ft_1_23).

Check: `src/core/island/presenceRules.test.ts` "needs the practice threshold, never time"; `src/core/exchange/teach.test.ts` "ft_1_22.AC3 the student has three tries"; `src/core/exchange/phraseBook.test.ts` "ft_1_22.AC5 lists every taught phrase by its character"

## d135

**A character's piece goes learn, practise, show, and the characters are built in order: the tree spirit, then the Prangli fisherman, then the border guard.** Features: ft_1_21, ft_1_22.

The three phases are learn (the character teaches the piece, ft_1_22), practise (in the room and trainers until the evaluation says good enough, core_12) and show (the exchange, ft_1_21, which asks about what the student has learned). Nothing but learned pieces opens the exchange: no timed screen and no share to reach first. The cast and each character's sheet are in `docs/architect/cast-and-phrases.md`.

Check: `src/core/dialogue/talk.test.ts` "ft_1_21.AC26 taking turns is offered once there are pairs to ask, and not before"

## d138

**One difficulty scale 1 to 10 for phrases and pieces, proposed by the estimator and confirmed by its checks, never by a person reading the music; a teacher may overrule any grade.** Features: ft_1_22, core_08.

Every phrase and piece may carry an integer `difficulty` in its meta file, in half stars (d157), whose steps 1 to 10 are this scale (1 a few notes in five-finger position, one hand; 10 a whole piece in full complexity; anchors in `docs/architect/cast-and-phrases.md` section 3). The core_08 estimator proposes it. A proposal counts as confirmed once the estimator's weights have passed the checks of `docs/architect/program-difficulty.md` section 5 (anchor pieces, books held out of the fit, the property tests); until then a generated draft carries it marked `proposed` and it is never shown as a fact (AX-2). A number a teacher writes in the meta file stands over the estimator's, because nobody else on the project grades music by eye or ear. `piece:lint` checks the range. MVP phrases are 1 to 3, and levels (`content/curriculum/levels.json`) stay a separate field. The ten steps are the Beginner grade of d157.

Check: `src/core/piece/difficulty.test.ts` "core_08.AC2 gives 1 to 100, two points per step of d138 in the Beginner grade"; `src/core/chart/schema.test.ts` "takes an optional difficulty"

## d139

**The curriculum model: play score, median level, consistency rule, Theil-Sen prediction, urgency, colours and medals.** Features: core_12, ft_1_26, ft_1_27.

All numbers are teacher-changeable defaults, AX-3 provisional. A curriculum piece (set only by the teacher) has a deadline and priority 1 to 10; a play scores 0 to 100: pitch 60 %, timing 30 %, tempo 10 % in Tempo mode (pitch 100 % in Wait), kept per hand. Level is the median of the last X=10 plays, spread their standard deviation; retained when at least Y of the last X reach the expected level and at most Z fall below, none by more than B points (Y, Z and B in `content/curriculum/evaluation.json`, measured in core_12). Expected = 85 + priority; predicted = Theil-Sen trend of daily medians over the last 14 practice days projected to the deadline, capped at 100, none under 3 practice days; delta = expected minus predicted; urgency = max(0, delta) x (1 + priority/10) / sqrt(days left + 1), priority 5 to 10 with positive delta first. Colour: purple under 3 plays, green by predicted over expected, strong green when retained and reached; medal by achieved over expected: bronze 85 to 95 %, silver 96 to 105 %, gold above. Pure functions in core_12 (core_12).

Check: `src/core/curriculum/evaluate.test.ts` "content/curriculum/evaluation.json parses and holds the defaults in the code"; `src/core/curriculum/evaluate.test.ts` "urgency = max(0, delta) * (1 + priority / 10) / sqrt(days left + 1)"; `src/core/curriculum/evaluate.test.ts` "medal by level over expected: bronze 85 to 95, silver 96 to 105, gold above"

## d140

**The teacher's screen sits behind the academic hat with her own password, on the same laptop, with requests through GitHub's form or mail.** Features: ft_1_26, ft_1_16.

The teacher's password is d082's salted hash in a record of its own, default `pianor` (the same word as the admin default, so changing one never changes the other), changeable; it is a child lock and says so. The teacher works on the same laptop (importing a curriculum from elsewhere is later); requests, the contact address and the calendar are ft_1_26's rules, the address typed into device settings and never in the repository, and calendar notes are private to the device, never logged or reported. The teacher's screens are administrative, since they set the curriculum: no gameplay, no strip, bubble, backpack or XP plant, only the plain toolbar.

Check: `src/core/admin/teacherRecord.test.ts` "ft_1_26.AC1 opens with pianor by default, from a record of its own"; `src/core/admin/teacherRecord.test.ts` "is stored under its own key, outside the admin record and every profile"

## d157

**Difficulty is 0 to 100 points in five grades of 20 (Beginner, Intermediate, Advanced, Expert, Master), each shown as five stars of 4 points that fill partly; a confirmed `difficulty` counts half stars, 1 to 50.** Features: core_08, core_05.

The ten steps of d138 are the Beginner grade unchanged (two points each), so phrases and every confirmed number keep their meaning, and the meta field runs 1 to 50 with no schema version change. A grade's top is its own: 20 points is Beginner with five stars, 21 Intermediate with a quarter star. Above Beginner the estimator's points are AX-3 provisional until fitted to outside grades (Henle 1 to 9 through CIPI; roughly Intermediate ABRSM 1 to 3, Advanced 4 to 6, Expert 7 to 8, Master diploma and concert), because the rules score orders concert pieces poorly.

Check: `src/core/piece/difficulty.test.ts` "core_08.AC2 maps a score onto half stars 1 to 50"; `src/core/piece/difficulty.test.ts` "core_08.AC5 confirmed half stars are the stars a card shows"; `src/core/chart/schema.test.ts` "takes an optional difficulty, a whole number of half stars from 1 to 50"

## d169

**Every character in `content/characters/` keeps the character rules, checked by one pure function: its name hidden until asked, levels from 1 that each teach 4 to 16 bars of a real public-domain or approved piece told in one line, a lesson of its specialty, and a new prize rung for every level.** Features: ft_1_21, ft_1_22.

`characterProblems` in `src/core/character/rules.ts` lists every rule a character breaks, and `tests/content/characters.test.ts` runs it over every character file (and the prize ladders across all characters); a character still being made lists its known gaps there exactly. Only a talk node reached through a choice sets the character's known flag (`knownFlag`, `known-<id>`), so opening and closing a talk is not enough, and until then the name shows as three question marks; levels run from 1 with none skipped. Each level's piece has `license: "public-domain"` and a `source` naming its real origin (not original, composed by or generated), or is an open-licence line in a named folk tradition (d263), or has an open licence and `status: "approved"`; its background is the string key `piece.<id>.about`, said in the talk that teaches it, and the character's `lessons` (string keys said in its talk, at least one) teach something of its specialty. The first tune of a level is of that level's difficulty (d138); a later one may be harder and keeps the estimator's number. Every level beaten gives a new, named, drawn rung of the character's prize ladder, and no rung is on two characters' ladders; not checked yet: the final level as the whole song (ft_1_32 slice 4).

Check: `src/core/character/rules.test.ts` "a character that keeps them all has no problem"; `tests/content/characters.test.ts` "there is at least one character to check"; `src/core/character/rules.test.ts` "ft_1_22.AC10 its name shows as ??? until the student asks who it is: only a node reached through a choice sets its known flag"; `src/core/character/rules.test.ts` "each level teaches a piece of 4 to 16 bars, the levels run 1, 2, 3 with none skipped"; `src/core/character/rules.test.ts` "each piece is a real public-domain piece, not one made for the game unless approved"; `src/core/character/rules.test.ts` "an original piece the maintainer approved may be taught too, a draft one may not"; `src/core/character/rules.test.ts` "each piece has its background in one line, said where the talk teaches it, and the talk teaches a lesson on its specialty"; `src/core/character/rules.test.ts` "ft_1_21.AC18 the prize ladder has a new, named, drawn rung for every level"

## d179

**Keri's place words: the north jetty is for the warden and special characters, the teacher's and the visitors' boats land at the pier with the statue, the fisherman's boat may lie anywhere, on the coast too; the terrace is before the main door, the garden at the house's south-east end; walkers show on the map only while they move.** Features: ft_1_19, ft_1_27, ft_1_24, ft_1_25.

The northern docks (the north jetty, today's docks scene) are used by the warden and some special characters, and most visitors and the teacher arrive at the pier, the stone one with the statue at its end, so a request to show various boats means the pier. The fisherman's rowing boat lies near the shore or drawn up on it, wherever he left it (`fisherBerth`, `src/core/layout/mapBoat.ts`). On the photo map the terrace is the deck with red benches right in front of the main door and the garden the benches and beds at the south-east end: two places, never mixed (`docs/keri.md` section 10). A walking character has no dot on the map while it stands in a scene, only while it moves between scenes, and an arriving boat is seen on the map; not every character comes every day, some only on their own days (once a week, Sundays), set per character, not one global chance; most walk the map's paths and pavement, some (the fisherman) the coast.

Check: `src/core/layout/docks.test.ts` "ft_1_19.AC1 the docks are a scene of the world model on the north shore behind the warden"; `src/core/world/world.test.ts` "ft_1_18.AC2 the boat slipway starts on the southern shore and ends in the sea"; `src/core/layout/mapBoat.test.ts` "ft_1_18.AC2 lies in every one of its berths in turn, never two days in the same, never where the teacher sails"

## d180

**Every place where a painting swaps a real Keri feature for an MI one is logged as a decision; lore and a tour-guide layer are documented only.** Features: ft_1_18, ft_1_19.

Every place where Keri is changed to take a feature from MI2 is recorded: a departure is a decision and gets a row in `docs/keri.md` section 9 (the first, the knoll's overhanging tree, which Keri does not have), and a difference nobody decided is a mistake to fix or a question to ask. The tractor under the ice and the Kaleva memorial are only written down, not painted, until the maintainer asks for them on the map; a tour guide or standalone adventure layer is an `IDEA`, never built toward unasked; a sunken-wreck scene is the maintainer's open question alone, never designed, painted or proposed.

Check: untestable: a record of decisions and what is left unpainted, judged by reading docs/keri.md section 9

## d189

**Screens say each thing once: no text that repeats a picture, no hint lines, symbol buttons, and a set of options is one cycling button; every grade is five stars.** Features: none.

On every screen, first seen on the ear trainer: a picture and a text saying the same thing keep the picture; results sit in the middle, note names on the staff; no hint lines; buttons small and out of the way. Each setting is one button showing its current choice as the student sees it in play and cycling on press. Every grade or rating is five stars, never three. Why: a young student should look at the music (AX-0).

Check: untestable: taste in screen design, judged by the maintainer

## d191

**The book in the player's room stays hidden; everything goes through the piano.** Features: none.

The book has nothing of its own to offer.

Check: untestable: product rule on what stays hidden, judged by the maintainer

## d247

**Characters on Keri carry names from folklore, and asking one who it is is a short lesson of its own; the teacher alone keeps the generic name Õpetaja.** Features: ft_1_21, ft_1_22.

Until the student asks, the name stays hidden (d169); the answer gives the name and a lesson in folklore, science or philosophy. Each character's tunes are public domain (traditional, or by a composer dead more than 70 years, in an own transcription), fit the character's spirit, and the character tells about each piece and where it comes from before teaching it. The cast is in `docs/architect/cast-and-phrases.md`.

Check: untestable: naming and the content of the characters' answers, judged by the maintainer reading `docs/architect/cast-and-phrases.md`

## d263

**The knoll's tree spirit is Tammehaldjas, a folk spirit whose tunes are a runo-manner line, the first half of Frère Jacques and the opening of Greensleeves; the node that teaches a phrase piece first says that piece's about line.** Features: ft_1_22.

The name is a folklore name as d247 asks (en "Oak spirit"; its ids stay `puuvaim`), shown once the student asks who it is. Today it teaches an own piece (`both-hands`, CC0), the runo line (`runo-song`, CC0) and Frère Jacques as a round for two hands (`brother-john-round`) at level 1 and the opening of Greensleeves, in E minor in even quarters at base tempo 112 a quarter, at level 2; the runo line is in the runo song (regilaul) manner, and Frère Jacques is its first half. Every phrase piece has a string `piece.<id>.about` in English and Estonian telling about the piece and who made it (d169's background told), and a piece is taught only once approved (d262).

Check: `src/core/character/content.test.ts` "plays only pieces with an open licence and a named source, and tells about each one it teaches"

## d277

**A device holds at most eight players, each with a unique name; a new instance of the game starts with none, the first screen asks for the first player's name, and players are only ever added by the person.** Features: ft_1_07.

A new player is asked for a name no other player has. The same holds when every saved player is damaged: the damaged saves are kept and shown, and no default player is made in their place. Only the end-to-end tests' `?players=test` (dev only) and dev pages that keep a player in memory start with players.

Check: `tests/progression/profile-service.test.ts` "ft_1_07.AC1: a new install makes no player, and nothing is written until the first name is given"; `tests/progression/profile-service.test.ts` "ft_1_07.AC1: a start whose only saves cannot be read makes no player either: it asks for a name and keeps the damaged save"; `src/core/progression/playerNames.test.ts` "ft_1_07.AC10 allows at most 8 players on a device"; `src/core/progression/playerNames.test.ts` "ft_1_07.AC10 refuses a name another player has, whatever its case or spaces"

## d278

**The piano is a sandbox: a piece picked there plays in full with no learning gate, except a character's piece, which is still learned bar by bar first; learning and taking turns go through Kiur, and he asks only about a learned piece.** Features: ft_1_32, ft_1_21.

Pressing Kiur in the room asks Learn or Take turns, and either opens the piece book. Learn opens the piece in learning bar by bar even when it was played to the end before (`PracticeData.learn`); Take turns lists only the pieces whose whole learning plan is done (`pieceLearned`) and long enough to ask about, and takes the one picked to the room, where Kiur asks questions from it. Kiur is a trainer for any piece: the exchange's rules, first to two tokens instead of three (`TRAINER_RULES`), its bars kept as practice and nothing else won, lost or paid. Free plays never count as learning for it.

Check: `src/core/learn/route.test.ts` "ft_1_32.AC13 the piano plays any piece in full, and a piece of a character is learned first"; `src/core/learn/route.test.ts` "ft_1_32.AC14 a piece is learned for his questions only once its whole plan is done, never from free plays"; `src/core/exchange/trainer.test.ts` "ft_1_21.AC14 is first to two, from as few as one pair, always asked plainly"

## d279

**An old telephone on the room's round table rings while the teacher's curriculum holds a piece whose learning has not begun, and a press on it opens that piece in bar-by-bar learning.** Features: ft_1_34.

The call is about the new piece due first (the higher priority on the same day); with none new, a press picks up the most urgent piece still being learned without a ring; with every curriculum piece learned the telephone is quiet. A curriculum piece picked at the piano plays freely, as any piece not a character's (d278).

Check: `src/core/curriculum/phoneCall.test.ts` "ft_1_34.AC1 rings for a curriculum piece whose learning has not begun"; `src/core/curriculum/phoneCall.test.ts` "ft_1_34.AC2 a call goes to the new piece due first, the higher priority on the same day"

## d282

**Actions open in a bubble round the pointer on a right click, a screen pins its few most-used actions in one slim strip, and the items a student keeps are in a backpack.** Features: ft_1_20.

The bubble is one ring of at most eight fixed slots (slot 0 up, then clockwise) with no second page: a screen with more actions groups the rare ones under one slot, and an option with choices or a group opens them on a second, outer ring round the bubble, centred on that option, so a student always knows where they are; a long press or the context-menu key opens it too. The strip is one row of 15-row cells along the foot (17 rows, none on a screen with nothing pinned) and ends with More, which opens the bubble, so nothing is reached by the right click alone; a word is never cut short. Preferences (how a screen looks and sounds) are not in the bubble: they stand on a settings bar at the strip's right end, each a main button whose choices open above it as round options; a group's option steps its setting and the column stays open, a single setting's button pressed again steps to its next value, a switch flipped often in play (the key light) is a button that one press flips, and a group is lit while one of its switches is on. The bubble keeps what is done with the music. A screen whose actions fit the strip pins them all and has no bubble. Which action goes where is the table in ft_1_20, AX-3 provisional until the maintainer tunes it on the laptop.

Check: `src/core/layout/bubble.test.ts` "ft_1_20.AC31 opens the choices of a setting above its button as a column of round options, none touching, all on the screen"; `src/core/layout/bubble.test.ts` "ft_1_20.AC19 an option keeps its slot whatever how many options the screen has, so the hand learns it"; `src/core/layout/bubble.test.ts` "ft_1_20.AC21 a screen with nothing pinned has no strip, and anything pinned takes one row of 15-row cells"; `src/core/layout/bubble.test.ts` "ft_1_20.AC18 never cuts a word: a word wider than a cell takes as many cells of the row as it needs"; `src/core/layout/bubble.test.ts` "ft_1_20.AC20 an option with choices opens them on an outer ring round the bubble, centred on that option, inside the screen"

## d286

**No silent tool action: every tool shows the result it would make before it commits, on the screen where it acts.** Features: ft_1_02d, ft_1_20.

Applies to the piece maker and to every new screen or tool. A pick that waits for a target (a tie or slur's end note, a pre-note's pitch, a repeat's bars) marks what it started from and draws its mark faint where the pointer's click would put it; an item or held item shows its change on the note under the pointer before the press. The preview is a picture on the staff or the screen, never a line of text, and nothing is written until the click. A tool that puts a mark at a bar line or a note snaps to the nearest one while the pointer moves, and its preview and its click use that same place.

Check: `src/core/layout/preview.test.ts` "ft_1_02d.AC25 note A then the same key right after shows one tie between their heads, and nothing else"; `src/core/editor/staff.test.ts` "ft_1_02d.AC27 the repeat pick lights the bars from its start to the pointer, either way round, with its signs on their outer sides"

## d287

**The prizes of learning a piece stand in one narrow column at the top right of the staff's sheet, and the staff shows the whole piece with every bar outside the run very faint; a learned piece's clef grows in the middle of the sheet, then drops onto the piece's clef sign in the book.** Features: ft_1_32.

The column (the clef on top, the chunk's quarters on one stem, a whole note per chunk, faint until earned) and the clef's flight are ft_1_32 rules 5 and 19: the clef lifts off the column and grows into the middle of the sheet (0.7 s), never over the bar above, and stays until a key or a press, a sign under it showing a key to press, the book opens at the piece, and after 0.3 s it drops onto the card's clef sign, shrinking to its size (0.9 s); a character's piece then goes on to the character and a piece Kiur was asked to teach to the room after 1.2 s, and with the scenery still (`?motion=still`) the clef shows at once at its end. The staff keeps its place from step to step, and the judge waits only for the run's notes.

Check: `src/core/layout/learnPrizes.test.ts` "ft_1_32.AC19 one narrow column at the top right: the clef on top, the quarters of the chunk on one stem, a whole note per chunk under them"; `src/core/learn/view.test.ts` "ft_1_32.AC20 the whole piece stays on the staff, the bars outside the run faint, the notes of the run first"; `src/core/layout/clefFlight.test.ts` "ft_1_32.AC22 starts in the book where the practice screen left it, and lands on the sign at the height of the sign"; `tests/e2e/learn.spec.ts` "ft_1_32.AC15 ft_1_32.AC22 a piece learned keeps its reward until a key, its clef grown in the middle of the sheet with the sign that a key goes on, then the book opens and the clef drops onto the card of the piece"

## d290

**Code, content, tests and docs use only the words of `docs/glossary.md`; a dropped idea leaves no trace.** Features: none.

A current thing named with a word of the old vision is renamed with no change of behaviour. What belongs to no current feature is deleted with every mention of it: no stub file, no rejected row, no note that it was removed. The old words are listed in `tools/docs/oldWords.ts`, and only the files it allows hold one: a frozen migration step that reads an old save key (d064), the old saves it reads, and the rules that keep the words off the screen.

Check: `tools/docs/oldWords.test.ts` "fails a line in code, content, tests or docs, and skips the allowed files and other kinds of file"

## d294

**In the piece maker the cursor follows the pointer only when that switch is on, the bubble hides what cannot apply there and greys what waits for an earlier step, lassoed bars are slurred or tied from the bubble, and a paste that writes over notes warns first.** Features: ft_1_02d, ft_1_20.

The follow switch is on the piece maker's settings bar (d282), off by default and kept per device (`entryPrefs.followPointer`). Which options are hidden or greyed where, the repeat picked from a bar, and the red marks before a removal or a paste over notes are ft_1_02d.AC34 to AC39: a hidden option leaves its slot empty (d282), and a removal or an overwrite shows what goes before it happens (d286).

Check: `src/core/editor/entryPrefs.test.ts` "ft_1_02d.AC34 the cursor following the pointer is off unless turned on, and a record from before reads as off"; `src/core/editor/repeats.test.ts` "ft_1_02d.AC39 finds the repeat a bar lies in and takes only that one away"; `src/core/editor/rangeArcs.test.ts` "ft_1_02d.AC36 slurs each hand from its first note in the selected bars to its last, with no note picked first"; `src/core/editor/bars.test.ts` "ft_1_02d.AC37 counts the notes a paste over another selection would replace"; `tests/e2e/editor.spec.ts` "ft_1_02d.AC35 the bubble on a note offers no repeat signs, and paste stands greyed until something is copied"; `tests/e2e/editor.spec.ts` "ft_1_02d.AC38 the repeat picked in the bubble of a right click on a bar starts on that bar and asks only for its end"; `tests/e2e/editor.spec.ts` "ft_1_02d.AC39 an option waiting for an earlier step is greyed, one that cannot apply there is gone"

## d297

**The intro's learn stage learns the lesson's bars bar by bar and ends at the learned moment, with no extra whole play.** Features: ft_1_31, ft_1_32.

The lesson (Twinkle's first four bars) is learned by the same plan as any piece, its progress kept only for the intro, so the piece itself is neither counted as learned nor as played. At the learned moment the screen waits for a key, which goes on to the room's practise stage; the clef does not fly to the book in the intro.

Check: `src/game/practice/introLearning.test.ts` "ft_1_31.AC8 starts from the beginning, keeps its steps for the next run only, and never saves the piece"; `tests/e2e/intro.spec.ts` "ft_1_31.AC1 ft_1_31.AC2 ft_1_31.AC3 ft_1_31.AC4 ft_1_31.AC6 ft_1_31.AC8 ft_1_31.AC9 a new player is shown the room and the map and walked through learning bar by bar, practise and taking turns on Twinkle"

## d298

**The teacher sets each character per player (on, weekdays, chance, piece, neediness) and sends wanderers, who ask for one piece and give a plain keepsake; a wanderer with an ailment may also come by itself.** Features: ft_1_37, ft_1_25, ft_1_21, ft_1_73.

The settings live in the player's `curriculum` document as the optional `cast`, absent reading as before. Neediness 1 to 5 holds for every character: at 3 a second wrong key loses a question of its exchange, each step more takes one wrong key away and each step less gives one, never under one; a wanderer asks for 80 per cent of the notes at 3, each step moving it 10 points, never past all the notes. A wanderer comes on a day it was sent; one who may be unwell (the homesick traveler) also comes by itself on some days, only to a student who can help it, and never when the teacher switched it off or gave it a piece. It hears one whole pass with the staff in Wait mode, and gives one keepsake a day when the play reaches its share, nothing taken away otherwise.

Check: `src/core/island/cast.test.ts` "ft_1_37.AC8 neediness moves the share a play needs by 10 points a step from 3, never past all the notes"; `src/core/island/cast.test.ts` "ft_1_37.AC8 in an exchange neediness is how many wrong keys lose a question: its own number at 3, one fewer a step above, never none"; `src/core/island/wanderer.test.ts` "ft_1_37.AC7 ft_1_37.AC8 keeps a keepsake when the play reaches the share its neediness needs, never takes anything"; `src/core/island/castToday.test.ts` "ft_1_73.AC7 never for a student who cannot help it, nor when the teacher switched it off or gave it a piece"

## d300

**A long run in Learn may slip: a join of chunks and the last play of the whole piece count with as many slips as the silver accuracy line of their length allows, in Notes and in Pulse (there also with one note in 20 off the beat); a run of one chunk must be perfect, and the first two of Notes' three whole plays count with any mistakes.** Features: ft_1_32, ft_1_64.

A perfect run of many notes falls on luck, so a long run asks the same accuracy a note as a short one (`src/core/learn/accuracy.ts`, d373). A long run is played to its end; with too many slips it is asked again, and a mistake never sends the count back. A run that counts with slips is never gold. In Pulse the wrong keys and the notes off the beat are counted apart: the wrong keys by the silver line, the notes off the beat up to one in 20 where that is more, for they are mostly short pauses to think; and a run with a full stop never counts. Learning is meant to be reachable with some mistakes; an exchange shows what still needs practice.

Check: `src/core/learn/progress.test.ts` "ft_1_32.AC2 a join and the last play of the whole piece may slip as the silver line of their length allows, the plays before it as often as they do, the rest never"; `src/core/learn/pulse.test.ts` "ft_1_64.AC3 a join and the whole piece count with a wrong key and a key off the beat, each within its line, at silver at most, a run of one chunk and the recall check do not"; `tests/e2e/learn.spec.ts` "ft_1_32.AC2 the whole piece three times: the first plays count with any mistakes, the third with one slip, and with more it is asked again and stays the third"

## d301

**Key bashing brings Kiur to the door whenever it happens on a screen the student plays on.** Features: ft_1_15.

On the practice screen in every state but the way out (playing, Kuula, a pass's score, a learning run's line), in every trainer, lesson and quest and in a character's scene; Back goes on where the screen was, the door goes to the room. A bash is a boundary, so it is never ignored because the screen was between two runs.

Check: `tests/e2e/kiur-door.spec.ts` "ft_1_15.AC8 a bash while the score of a pass shows brings Kiur, Back goes on to the next pass and the door to the room"

## d302

**Keri's places become close-ups whose painted lines are the staff, each hosting a built trainer as a job that changes the island for good.** Features: ft_1_38, ft_Y_16, ft_1_19, ft_1_18.

A hint leads to a place, a press opens its close-up, a trainer runs there with one pacing shape (rounds that rise, a struggle rule, a rescue in the story, a best mark), and what was played leaves a lasting change derived from the logs and never taken back. A scene may hold such a job, so the island is where practice happens rather than a wrapper around it; nothing on the island must be solved before the student may play. The island's lore opens in layers by player level, each a deeper layer of Keri's real past, and the lighthouse is the long climb whose lantern is the game's summit, reached last.

Check: untestable: a direction for the vision; each slice of ft_1_38 brings its own tests.

## d303

**The theory lesson book lists everything there is to learn, built or not: a topic with no lesson yet stands in it as a ghosted placeholder with its name only.** Features: ft_1_39.

The list is `docs/knowledge/theory/learning-catalog.md`, one row per topic with a fixed id and a status (trained, drawn, needs drawing, needs a feature, idea); a topic is added as a row and never deleted for not being built. Seeing the whole map shows what the game covers and keeps wanted topics from being forgotten.

Check: `src/core/lessons/catalog.test.ts` "ft_1_39.AC1 holds every topic in eighteen areas, A to R, each id under its own area letter"

## d305

**The theory lessons' order is a skill tree of prerequisites over the catalog ids, cut into stages, with nothing locked.** Features: ft_1_39.

A lesson is ready once every lesson it needs has a medal, and the suggested next lesson is the ready one in the lowest stage; the book stays sorted by area as the map of everything. A tree gives a curriculum that mixes subjects in a sensible order while the student may still open any lesson.

Check: `src/core/knowledge/topics.test.ts` "core_14.AC1 a loop of needs fails with the ids of the loop named"; `src/core/lessons/path.test.ts` "ft_1_39.AC2 core_16.AC2 suggests, never locks: every lesson of the book is on the road at every point"

## d307

**An exchange or a teaching is left by the corner Back as by Esc, and a teaching nudges an idle turn once.** Features: ft_1_21, ft_1_22.

The corner Back stays pressable over an exchange or a teaching and leaves it as Esc does, with nothing won or lost. In a teaching, after 20 seconds of the student's turn with no note played, the note over their head hops, with no line (d312). The staff shows where a wrong key fell; a way out and a reason keep a young student playing instead of stuck or guessing (AX-0, AX-2.1).

Check: `tests/e2e/teach.spec.ts` "d312 a try with no note played for a while: the note over the student hops with no line, and the first note stops it"

## d308

**A player's name is typed on the computer keyboard into the game's name box, which has no letter buttons, takes the Estonian letters with Q, W, X and Y and one space or hyphen between letters, and asks "Your name?".** Features: ft_1_07.

Typing, never letter buttons: a see-through text field over the box lets a tablet's own keyboard type into it, and the game draws the name and keeps only the name letters, up to 12 (the box, its caret and the ask are ft_1_07's rules); Backspace deletes and Enter is Done, and Delete and Done stay as picture buttons. A space or hyphen is never first, never next to another and is dropped from the end on Done, so Mari-Liis, Anna Maria and William can be typed and two names never differ by spaces alone. The ask is that question for a new player, so a student or a parent on a new install knows what goes there.

Check: `src/core/text/nameEntry.test.ts` "ft_1_07.AC6 keeps the name letters in capitals, drops anything else and stops at the longest name"; `tests/e2e/player-screens.spec.ts` "ft_1_07.AC6 the name box has no letter buttons: the name is typed on the computer keyboard and shown in its box"; `tests/e2e/player-screens.spec.ts` "ft_1_07.AC6 a tablet types into the see-through field over the name box: it is focused, keeps only name letters and its caret stays at the end"; `src/core/text/nameEntry.test.ts` "ft_1_07.AC6 keeps a space or a hyphen between letters, never at the start and never two in a row"; `tests/e2e/player-screens.spec.ts` "ft_1_07.AC6 a name takes Q, W and one space or hyphen between letters, and drops one left at its end"

## d309

**In the room Esc never leaves for the player list; the corner Back asks "Change player?" once, with Yes and No, before going there.** Features: ft_1_07, ft_1_20.

Esc in the room only closes what is open over it (a line, a panel, the question), so a chain of Esc from a scene ends in the room; the painted door stays the way out to the map. No is the keyboard's first answer, and Esc or a press beside the question answers No. A child who wants to go out never lands on the player list by one press.

Check: `tests/e2e/room.spec.ts` "Esc never takes the room to the player list, and the corner Back asks Change player? where No or Esc stays and Yes leaves"

## d310

**What is said in the room stands on a plate near its speaker with a small next mark; a press on a room object during a line closes the line and does what was pressed, and the teacher waits in the doorway until her check-up is played.** Features: ft_1_27, ft_1_34.

The room's speech is over a busy picture, and a child going for the door must reach it: a press elsewhere, Space or Enter turns the line, the telephone's message is said beside the telephone, and a line keeps below the corner buttons. Leaving her line or Kiur's (Esc, or a press on an object) keeps the teacher in the doorway, and a press on her starts the check-up (ft_1_27).

Check: `tests/e2e/room.spec.ts` "ft_1_27.AC2 Esc on Kiur's reminder on the deadline day leaves the teacher waiting in the doorway, and a press on her starts the check-up"; `tests/e2e/room.spec.ts` "a press on the door while Kiur speaks closes his line and opens the map, and a press beside the objects turns the line"; `tests/e2e/room.spec.ts` "the telephone's message is said on a plate beside the telephone"

## d312

**While the student plays (practice, learning, an exchange, a teaching), the game speaks in symbols and numbers, never in sentences.** Features: ft_1_21, ft_1_22, ft_1_32, ft_0_08.

A count is a number pair (3/5), a judgement is a mark on or beside the note it judges (wrong octave, neighbour key, wrong letter, early, late), a turn or a start is shown by motion or an icon, not a line to read. Words stay for a character's talk before and after a round, for tooltips, menus and the teacher's pages. Reading a sentence takes the eyes off the staff, and the staff is what the student must read (AX-0, d189).

Check: `src/core/text/inPlay.test.ts` "d312 no in-play string is a sentence, in English or in Estonian"

## d313

**A parent sends real-life errands from a phone page on the home network; a carrier the parent picks brings the list into the room after one short play, and a finished list pays game coins, errand coins traded for real money, or a real-life token.** Features: ft_Y_17.

The rules (carriers, prizes, coins, the parent's page and the home port) are ft_Y_17's; whatever game coins buy later never locks or opens anything, and the parent's page answers only private-network addresses holding the paired secret, never beyond the home network (d068). The feature is named plainly and kept out of the README and every public picture, and a student sees nothing of it before a parent's first list. A short play before each list keeps errands bringing the student to the keyboard (AX-0).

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

**A snippet mission is written on the laptop's teacher screen, or as a piece to practice on the parent's page (phone and desk), as an errand of a list with its carrier and prize; once sent the parent's page shows its goal and progress, and confirms it or sends it back.** Features: ft_Y_21, ft_Y_17, ft_1_26.

On the laptop the bars are picked on the piece's own staff; on the parent's page from the bar numbers of a piece the game offers in the home book (its title, bars and own tempo, as the teacher's helpers already use); both preview it before Send (d286). A snippet is an errand under the `snippet` picture with its goal and progress; only its laps tick it, and a change of a sent list keeps or drops one but makes or changes none.

Check: `src/core/errands/snippetErrand.test.ts` "ft_Y_21.AC2 a change from the phone keeps a kept snippet as it is, and cannot make a new one"; `src/core/errands/pieceErrand.test.ts` "ft_Y_17.AC36 becomes a snippet mission of the picked bars, which ticks itself by its laps"

## d319

**How loud the game's sounds are is a player's own preference, set on the settings book's Sound page, not with how a piece is learned.** Features: ft_1_40.

The place sounds' setting stands on a third page, turned to by a loudspeaker action in the strip beside the Learning one; both page actions are pictures, their names in the tooltip, so the strip keeps room for the password key and the keyboard switch.

Check: `tests/e2e/place-sounds.spec.ts` "ft_1_40.AC4 the settings book steps the place sounds and keeps the step for the player"

## d323

**The choices a student feels in the middle of play are changed where the play is, not on the Settings screen; a two-hand piece is learned with both hands together and the live tempo is off unless the player chooses otherwise.** Features: ft_1_20, ft_1_32, ft_0_16.

The learning choices (step bars, markers, where markers start, hands apart, live tempo, pace click) sit in learning's Learning group, and the staff look (lines, staff gap, bar numbers, score view) and when the music moves on in a Staff group, both on the settings bar at the strip's right end (d282), whose settings open above it so the change shows on the staff at once. Settings keeps every one of them as a copy, and keeps the set-once choices (after how many misses a key lights, chord labels, finger numbers, note naming, sound); the piece maker gets no preference of its own. Hands apart (each growing step by the right hand, the left hand, then both) applies to the next piece begun, and a piece in progress keeps the plan it began with; the live tempo, when on, is two small dim lines (the tempo, spread and wobble so far) at the right end of the strip's free stretch, never in the top bar or the stats pane, so it stays out of the student's sight while reading the staff, and a setting saved before the choice reads as off.

Check: `src/core/learn/progress.test.ts` "ft_1_32.AC12 a new piece is learned with both hands together unless the player chose hands apart, and a piece begun keeps the plan it began with"; `src/core/learn/progress.test.ts` "ft_1_32.AC17 the live tempo is off unless the player turned it on, and a setting saved before it reads as off"

## d325

**The curriculum is a core system of four pure models (knowledge and evidence per topic, spaced recall, plans of nodes and links, lessons as a master with variants) that structures and suggests but locks nothing; its first shipped plan is a three-year beginner course.** Features: core_14, core_15, core_16, core_17, ft_1_43, ft_1_44, ft_1_45, ft_1_46, ft_1_47, ft_Y_22, ft_1_39.

Every node opens at any time; one done before its needs keeps its medal and XP but counts for the plan, its milestone and its prize only once its needs are done (a soft gate, AX-1). A test on a link passes at a first-try share of 90 percent and may be retaken. Two new save documents, `knowledge` per player and `studio` per install, and optional fields on the curriculum document; a wrong key's judge event may gain its onset as an optional field. The plan is [program-curriculum.md](../architect/program-curriculum.md). The first shipped plan follows the order of topics and skills of a public music-school piano curriculum, in our own words, with our own or public-domain pieces in every node; it is the frame of reference of the whole programme (every part is built so that this course runs on it end to end, and a part it does not need is questioned), a first year, then years two and three as the same plan extended with no engine change; no text, chart or repertoire list is copied, and the source and its licence are in [base-curriculum.md](../architect/base-curriculum.md).

Check: `src/core/plans/road.test.ts` "core_16.AC2 every node of a plan has one of the six states, at every point of the road"; `src/core/plans/road.test.ts` "core_16.AC3 a node done before its needs keeps its medal, shows ahead, and counts once its needs are done"

## d326

**Kiur teaches the shipped theory lessons in at most twelve stoic words a step, naming and pointing rather than describing; words the teacher writes in a lesson show on a plain card marked with the teacher's academic hat, spoken by no character.** Features: core_17, ft_1_43, ft_1_39.

The first lessons are half steps, whole steps and the major scale, which lead into the scale and chord trainers the student already uses. A student-facing line names a thing while an arrow points at it, and a thing that does several things gets one short label at each part; the picture carries the rest. The teacher assigns lessons and holds checks, as with pieces, and may write variants and lessons of their own (core_17); what Kiur says about music is always right (AX-4), and the game cannot check a teacher's words, so the teacher's own lines stand apart from every character, on a card the student knows comes from their own teacher.

Check: untestable: lesson wording and order are content; ft_1_39's lesson linter checks the word limit once slice 1 is built, and core_17 slice 2's test checks that a teacher's text is shown on the card and never given to a character.

## d329

**The student's road and the piece map are one map at the lower left of the student's room: tucked, it shows the next step; pulled out, it shows the whole road, and a piece on it opens that piece's stages. With every step of the road done it opens the stages of the piece on it, and the finished road from there. No chart hangs on the wall.** Features: ft_1_45, ft_1_62, ft_1_18.

Always in sight where the student starts, so the next step is seen without looking for it, and one thing to learn in one place; the lesson book stays the map of every topic. The island and the sea chart may draw the same road later.

Check: `tests/e2e/next-suggestion.spec.ts` "core_26.AC10 with every step of a plan done"; `tests/e2e/road.spec.ts` "ft_1_45.AC2 the suggested node is one press from the room: the tucked map"; `tests/e2e/road.spec.ts` "map pulls the whole road out, every node drawn with its kind and state"

## d335

**The game's goal is playing the piano and getting better at it; reading at sight is a supporting tool.** Features: ft_1_49, ft_1_32.

A feature is judged by how it makes the student play more and better (AX-0); sight-reading serves that by making new pieces, school pieces above all, quicker to learn and less of a chore, and its numbers are never the game's measure of success.

Check: untestable: a statement of purpose, held by the feature files and the reviews.

## d336

**Key lighting is a help the teacher governs in teaching runs and the player alone governs on standalone pieces; it is off in a teaching run until the teacher offers it, and the student can always switch it off.** Features: ft_Y_06, ft_1_32, ft_1_21, core_16.

A teaching run is one a teacher's tool starts or governs (a learning run, a character's teach or exchange, the autotrainer's walk, a plan node); a standalone piece is never limited, at any level. The teacher's policy is per player: offer it or not, per character, up to a player level, per piece (both ways), and a sanctuary that offers it after N wrong presses in a bar or a piece. The teacher only offers; the light is the student's own switch, except that marking a player young switches it on once (d366), and the student can still switch it off. The levels' rule (nothing is locked) stands: a limit is the teacher's setting, never a default.

Check: `src/core/lighting/keyLightPolicy.test.ts` "a standalone run is free at any level and for any piece, whatever the teacher set"; `src/core/lighting/keyLightPolicy.test.ts` "a teaching run offers nothing with no policy, or with allow off"

## d342

**The admin's character dashboard sets each character's defaults for every player of the device; a player's teacher's cast lies over them field by field.** Features: ft_1_50, ft_1_37, ft_Y_26.

The defaults have the shape of the teacher's `cast` (on, weekdays, hours per weekday, chance, variance of the hours, piece, neediness) and are kept in a per-device record outside every profile (`pianor-admin/cast`, own `schemaVersion: 1`), so an export never carries them; a missing or damaged record is no defaults. The game plays the layers merged (`layeredCast`: the device's, then ft_Y_26's piece set of the player, then the teacher's), never saving the merge; a setting turned back to the layer under it is dropped, so a layer keeps only what differs. Only the teacher sends a wanderer.

Check: `src/core/island/cast.test.ts` "ft_1_50.AC4 the teacher's setting for a player goes over the admin's field by field, and her sendings stay hers"

## d343

**An exercise is a finite source of XP: each item holds a fixed amount, pays for the step in skill, and is used up once it is known; every session ends in a summary.** Features: ft_0_10, ft_0_17, ft_1_10, ft_1_29, ft_1_60.

The rule is one for every exercise that asks the same items again: an item (a note name, an ear question, a chord, a scale, a touch, a step of a tune trainer) pays only what an answer adds to the best before, so training the same thing without improving levels off, one who knows it already takes what it holds quickly, and an exercise with nothing left to teach pays nothing, which is wanted. A mistake pays nothing, takes nothing and refills nothing; XP earned stays; a long break gives a little of it back to earn. The screen shows what is paid of what the step holds. Music that is new or worth playing again (pieces, First sight, exchanges) is no finite source. What a scale holds is the pay ruler's score of its chart, a measure of XP's own that no new fit of the difficulty score moves (ft_0_10.AC14), paid by how even the beat was; a chord holds more with a black key and more with four notes, and a quick change of two chords a bonus. Learning a piece pays on the way: each part secured pays once. The numbers and which exercises it fits are in [ft_0_10](../features/ft_0_10-progression.md). Leaving a trainer after five or more items shows one summary in symbols and numbers (XP, items, share right the first time, longest run, tempo evenness of a scale), each but the XP beside the average of the player's latest ten sessions in that trainer once there are two (`summarise`). A finished item of a lesson, of Kiur's questions or of the test pays once by its line, never per note (d356); a lesson's line and a place in the test pay once, and played again only what the answer is better by.

Check: `src/core/progression/exercisePay.test.ts` "ft_0_10.AC11 each later day in a row begun right adds two, until the note has paid all ten"; `src/core/progression/exercisePay.test.ts` "ft_0_10.AC11 no order of answers pays more than the note holds: answering badly first gains nothing"; `src/core/progression/learnPay.test.ts` "ft_0_10.AC16 a part pays once: started over or learned again, the piece pays nothing more, and the save keeps it"; `src/core/progression/trainerXp.test.ts` "a finished lesson line is paid once by its line and how new or due its item is"

## d345

**Every errand control works at the power user's desk too, coins included once a parent's phone lets the desk sign them; items a power user sets carry their name, and another's show as theirs.** Features: ft_Y_17.

Errands here on the errand manager opens the parent's page on the game's own port, calling the game's server as the game does, so the laptop still holds no pairing key (SEC-11). A phone with the coin check may hand it to the desk (`desk` in the book), asked first with what it costs: anyone who can read the book on the laptop can then change coins unseen, which the maintainer accepted for the convenience (SEC-12); Unpair all drops it with the record. An errand or offer is stamped with the power user who wrote it, a change keeps the stamp, and the page shows another's with their name and a blue edge.

Check: `src/core/errands/deskAndOwners.test.ts` "ft_Y_17.AC27 a phone with the coin check hands it to the desk, and takes it back"; `src/home/record.test.ts` "ft_Y_17.AC27 the desk signs with the check a phone handed it while the record holds under it, or starts the record with it"; `tests/e2e/errands-home.spec.ts` "ft_Y_17.AC27 ft_Y_17.AC28 the errand manager opens the parent's page at the desk, with coins once a phone lets it, and items another power user set show as theirs"

## d346

**A new errand never rings while the student plays, unless a parent turns on ringing over play for that player, or lets that one list take over the screen, which then comes at once.** Features: ft_Y_17, ft_1_42.

By default an errand that comes during an exchange waits and the telephone rings when it ends, and one that comes while the student is on practice, a trainer or a lesson rings in the room on their return (AX-0: play is not broken). A parent may turn Ring even while playing on for a player, from the phone or the desk; a new errand then rings at once, heard through the silence that keeps other effects quiet during play. A list the parent lets take over the screen (ft_Y_17.AC33, AC35) is that parent's force for the one list: it is handed over at once wherever the student is, with no ring to answer, and waits only for the end of an exchange.

Check: `src/core/errands/ringOverPlay.test.ts` "ft_Y_17.AC29 by default a new errand never rings while the student plays and waits for the room"; `src/game/errandTakeover.test.ts` "ft_Y_17.AC35 a list that takes over brings the room back as soon as it is sent, before anyone answers the telephone"; `src/game/errandsOverPlay.test.ts` "ft_Y_17.AC29 a new errand rings once over play when the parent let it, heard though the student plays"; `tests/e2e/errands-room.spec.ts` "ft_Y_17.AC29 an errand that comes during an exchange with Kiur waits, and the telephone rings once it is over"

## d347

**Errand lists can repeat at a time on chosen weekdays, and the desk shows the day's on a clock; the coins and prizes live only in the backpack.** Features: ft_Y_17.

A parent sets a repeating list for a player (errands, carrier, prize, a time, weekdays) on the phone or the desk; from its time on that day the game sends it once, or adds its errands to the open list. The desk's close-up shows a clock in the place of the counts, with a mark at each of the day's repeating lists in that list's own colour, a ring to come and a full dot sent, and each errand the list brings has its picture on a square of the same colour; coins, errand coins and tokens are shown only in the backpack, where they were already.

Check: `src/core/errands/schedules.test.ts` "ft_Y_17.AC30 a schedule is due once on its day from its time on, not on another weekday, not before its time, not twice"; `src/core/errands/schedules.test.ts` "ft_Y_17.AC31 the clock marks the player's repeating errands of today from an hour ago to eleven hours ahead, done or still to come"

## d350

**The piece book is taller than the screen and has no strip: its pages run off the screen's foot, and its order, all pieces and songs are one bookmark that draws out to the right.** Features: ft_1_12, ft_1_36.

The open book's foot (the leaves, the cover, the desk) is never seen: the pages end at the last rows with the page numbers on them, and the room won gives each page one more row of pieces (five). The tools bookmark is the first ribbon of the left margin's column, over the others; the pointer on it, or the keyboard on one of its buttons, draws its silk out to the right over the page with the order (its choices open under it), all pieces and, when there are songs and Kiur is not asking for a piece, the songs; it shuts a moment after the pointer and the keyboard have left, and not while an order choice is open. The songs list lies the same way (d385).

Check: untestable: a rule of look; the book's end-to-end tests reach the tools through the drawer (`bookTool` in `tests/e2e/helpers.ts`).

## d351

**Every character's challenge has something unique to that character, a signature move, and it is built from the game's own trainers and curriculum.** Features: ft_1_21, ft_1_22.

No two characters hold the same contest: beside the shared base each character has at least one move of its own (the fisherman's repeated run, the oak spirit's note found by ear), announced without words and made of what the game already teaches (the note, ear, scale and chord trainers, first sight, section loops), so each character trains something different (AX-0) and none is a copy of another.

Check: `src/core/character/content.test.ts`

## d352

**Each character, or family of characters, stands for one musical concept, and its level is a gradual rise of that concept.** Features: ft_1_21, ft_1_22.

A concept is something music is made of (chords, arpeggios, triplets, a rhythm, a meter, a key, ornaments), and what a character asks of the student is always its concept, harder with each level (AX-0, AX-1). Characters of different concepts may stand together, and what they ask then joins their concepts in one phrase; a character may stand against the student or on the student's side. A new concept that turns up in a school piece is added as a package (a character or family, its detector in the piece's bars, its questions), with no change to the engine.

Check: untestable: no concept character is built yet; the character rules test takes it with the first one

## d353

**The world grows through who arrives and what they ask, never through new painted places.** Features: ft_1_18, ft_1_21, ft_1_22.

A painted place is the scarcest thing the game has, so more to do never needs a new scene: the same few places are visited by more characters, families and levels, and their questions come from the student's own growing repertoire and from rule-made variations of it. A new place is painted only when the maintainer asks for one.

Check: untestable: a rule for what is designed, not for what the code does

## d354

**The game is four pillars of play on one shared ground: the sandbox, the teacher, concept characters and the adventure, and none needs another to be playable.** Features: ft_1_07, ft_1_18, ft_1_21, ft_1_26.

The sandbox is the room where anything musical may be tried and nothing locks; the teacher brings the school's plan and pieces; concept characters come to the student and grow the game without new places (d352, d353); the adventure takes the student to places, its puzzles solved by reading and playing (d302). Each link between pillars has a fallback, so each can be built and tried alone. The room is private: only the teacher's review of progress and errand deliveries enter it; other characters stand in the scenes. The map, what each pillar owns and shares, is [pillars.md](../architect/pillars.md).

Check: untestable: a rule for what is designed, not for what the code does

## d355

**Each musical concept has its own ladder of ten to fifty or more small levels, each adding one new thing, shared by the trainers, the concept characters, the teacher's plans and the close-ups.** Features: ft_0_17, ft_1_10, ft_1_21, core_14, core_16.

Note reading, for one, starts with C and D, then adds E, then F, one note a level; small steps make each rise come often, so the game feels like steady progress (AX-2), while each level still asks for clean play. A level rises by what was played on it, never by XP, is never lowered, and locks nothing (d113); a level up pays no XP, since XP already rewards each note played right. The trainers' steps become the first levels of their ladders, and a concept character asks at the student's level in its concept. The rules and their provisional numbers are in [pillars.md](../architect/pillars.md) section 5.

Check: untestable: nothing of it is built yet; the ladder's core feature brings its tests

## d356

**XP is the student's own rank, paid for what was hard and for what was learned, never for how many notes.** Features: ft_0_10, ft_1_09, ft_1_10, ft_1_13.

XP is the rank on the shield (ft_1_09), and goes into the skill it trained (d361). Trainers pay through a buffer that keeps fractions, so small rewards add up and whole XP moves on; an ear question found after wrong keys is worth 1 XP halved for each. Every play of written music pays by the difficulty of the bars played, at the tempo actually played, times the steadiness of the beat, and pieces pay the student again; a piece above the student's level in a concept pays a bonus, and an exercise's item is used up once it is known (d343). The slices, the aim numbers and the farming map are in [ft_0_10](../features/ft_0_10-progression.md).

Check: `src/core/progression/trainerXp.test.ts` "ft_0_10.AC8 four quarters make one whole XP, and nothing is lost on the way"; `src/core/trainer/earTrainer.test.ts` "ft_1_10.AC14 four questions each found on the third try earn 1 XP between them"

## d358

**Phrases, drills and made pieces are instances of one repository of templates, constrained by concepts and read back from written music by reflection.** Features: core_08, core_18, ft_0_12.

A concept is a named yes-or-no property of a passage, used three ways: to constrain a template, to find the demand of written music, and to judge what a student plays freely. A template is a pattern with parameters held as content (a rhythm cell, a figure, a cadence, a texture, a form), taking plain values and other templates; an instance keeps its templates, arguments and seed, so it can be made again with one argument changed. Reflection matches written music to templates and arguments, and what matches nothing is used as written. Nothing is written one by one for a level, because dozens of characters with tens of levels cannot be kept consistent by hand; the design is `docs/architect/program-difficulty.md` section 4.6.

Check: untestable: until the repository is built; then a template whose stated demand differs from the demand found on its instance fails a test

## d359

**The difficulty scale is pinned by anchor pieces: at every major step a few well-known pieces with an outside grade must land where that grade puts them, and what lands far from its label is examined as an outlier.** Features: core_08.

Anchors sit at every tenth point of d157 and at every step of d138 inside the Beginner grade; each is a public-domain piece with an expected band and its sources, and above Beginner it needs two published graders that agree. In the Beginner grade an anchor outside its band fails a test; above it the count inside is held by a ratchet. The rule and the outlier report are `docs/architect/program-difficulty.md` section 5.4; anchors tie the page orders of the old books to one scale.

Check: untestable: until the first anchors are in content (core_08, the anchor tag in its TODO section)

## d360

**The student's level on a concept ladder rises by what was played and is never lowered; a piece above that level pays a bonus.** Features: core_22, ft_0_10.

A level passes when the latest forty answers on what it allows, over at least two days, are 95 in 100 right at the first try and twenty of them on what it adds, nine in ten of those right too; every fifth level also needs a second day. The reading level reads the practice record's notes and is kept on the profile. A practice pass above the student's level pays a tenth more for each level up to ten, and never less for being below it; an exercise needs no such weighing, since what is known is used up (d343).

Check: `src/core/concepts/studentLevel.test.ts` "core_22.AC14 forty answers on the keys of level 1 over two days, 95 in 100 right, raise the level from 0 to 1"; `src/core/concepts/studentLevel.test.ts` "ft_0_10.AC12 a passage above the level of the student pays a bonus, capped, and one at it or below it pays as it is"

## d361

**All XP goes into one of six skills, each with a level of its own, and the rank is their sum; the concept ladders show inside their skill.** Features: ft_0_10, ft_1_79, core_22.

The skills are reading, rhythm, technique, ear, theory and pieces, so the student sees more than one thing to raise. The player's card shows the rank and a row per skill with its level and bar; a pressed skill shows its ladders, a dot per level (gold reached, ringed the next one), and there is no other player level. A skill's level rises by XP and a ladder's by what was played on it (d360). Nothing locks, and a level reached is an event a later choice may listen to. The sharp application look comes first.

Check: `src/core/progression/skillLevels.test.ts` "ft_1_79.AC1 all XP goes into the skills, whatever paid it"

## d362

**The phrase book holds two kinds of pair, a question with its answer and a phrase with how it goes on; the exchange opens from three askable pairs; a piece played well in practice counts beside one learned.** Features: core_18, ft_1_21, ft_1_22.

A pair sits on the piece's own grid: phrases are counted in even steps of two or four bars from the start, and only the first and second, the third and fourth form a pair, never the second and third. A pair whose second phrase ends on the home note after a first that ends away from it is a question and answer; any other pair on the grid is a phrase and how it goes on. Both are asked in the exchange, since the task is the same, reading and playing the next phrase of a known piece (AX-0); only a question and answer serves the fork and the generator's patterns. With fewer pairs than an exchange has turns a pair may come back once, never twice in a row, and below three the character offers to teach. A piece played through well on two days enters the book as heard.

Check: untestable: until the grid rule is built; then a test that no pair starts on an even-numbered phrase, and a student who learned the three easiest pieces reaches the exchange from the menu

## d365

**Jazz comes in as our own building blocks and public-domain tunes; a tune public in the EU but protected in the US, and anything read from transcribed solos, stays on the player's computer.** Features: ft_1_58.

EU law decides what may be used (d386): composer and co-writers dead over 70 years. The repository is public on a US host, so a tune the US still protects (published less than 95 years back) stays out of it; lyrics are never committed. The quintet guitarist's own tunes, credited to him alone, are EU public domain and stay in `private/pieces/`; tunes he co-wrote are protected and not used. The Weimar Jazz Database is measured under `private/`; only numbers and shapes of a few notes met across several players reach the repository.

Check: `tools/piece/jazzRights.test.ts` "ft_1_58.AC5 every committed jazz piece is our own, or public domain with its writers and year named"

## d366

**A teacher can mark a player young: the awaited key then lights after a wait the teacher sets, never sooner for wrong keys, in every practice run; every further help for young players fades by what the student played and ends on the plain staff.** Features: ft_1_61, ft_Y_06.

The mark is per player, in the player's curriculum, and locks nothing. A young player's teaching runs offer the light without a policy of the teacher, her other limits still narrowing it, and marking a player young switches their light on once; the student can switch it off. Wrong keys do not bring the light, so guessing is no shortcut (AX-1); the time to each right key is kept, so the wait can grow as the student gets faster.

Check: `src/core/young/youngPlayer.test.ts` "ft_1_61.AC1 wrong presses never light the key of a young player before the wait is over"

## d369

**Learn's Pulse layer trains playing in time at the student's own pace, with no click; its medal is how steady the run was, and its prizes are rests and the piece's own time signature.** Features: ft_1_64, ft_1_62.

Each note's onset is judged by its gap against its written length at the following clock's beat, in percent of a beat (gold 10%, silver 15%, bronze 20%, tunable), so the keyboard's fixed delay cancels. A bar played evenly earns a quarter rest, a chunk its rest, the whole piece the sign of its own time signature: a jewelled C or its kin with a gem for each beat, never two plain numbers. Speed is not this layer's: reaching the written tempo is the Autotrainer's (ft_1_35). After a few uneven runs the click comes on for one run, which counts at bronze at most.

Check: `src/core/learn/pulse.test.ts` "ft_1_64.AC1 a constant delay on every key changes no deviation"


## d370

**The piece book gets three numbered worksets per player in place of one main view, and its own button only moves pieces in and out of them; turning a piece off the whole book is left to the drawers of All pieces.** Features: ft_1_65, ft_1_02c, ft_1_12.

One concept (three equal worksets, the book opening at the one used last) is fewer places for a young player to keep in mind than a main view beside worksets. A workset holds only what its player put in, so another player's new pieces never lengthen it. With no two-press arming in the book a child cannot lose a piece from the book by accident.

Check: `src/core/progression/worksets.test.ts` "ft_1_65.AC1 a piece is put into a workset and taken out of it, and the other worksets keep theirs"

## d371

**While a character stands in a scene the student can walk to, the room's lighthouse window on the left wall is open with its curtains blowing and Kiur keeps to its sill; otherwise the window is shut, and he lives about the room by day and sleeps on the bed by night. The open window pressed sends Kiur out, he brings who can be met as pictures to pick from, and he carries the student to the one picked.** Features: ft_1_66.

The room shows without words that somebody can be met. Which characters count: any a presence draw places in an open scene inside its hours, any wanderer here today and the teacher's helper (`AX-3 provisional`). The window is the lighthouse window, the leftmost (the sea window over the desk stays shut: the desk and its mug stand under it), painted open as a second look over the shut room (like the desk at work), and the curtains follow the room's wind. The way there is shown as the student riding on Kiur out through the window. Awake he moves as a real tree pipit does, flies sharp and agile as a small bird between set perches and now and then out through the open window, sings the made song of ft_1_66, with short motifs of classical pieces in it and never a whole piece, as part of the place sounds, and keeps still for the student whenever they have to do with him.

Check: `tests/e2e/kiur-window.spec.ts` "ft_1_66.AC3 ft_1_66.AC4 the lighthouse window opens, with its curtains in two looks, and Kiur sits on its sill when the teacher sent a wanderer for today"

## d372

**Learn's Tempo layer (the autotrainer) comes right after Pulse: the click runs through every pass and the final pass shows the tempo alone after a one-bar count-in; its medal is the lower of the share of the target tempo every bar holds and the final pass's steadiness; the teacher configures every aid and number of it per player, and the target tempo per piece.** Features: ft_1_35, ft_1_62.

Bars that will not hold (the plateau) are the piece's sore bars, looped with the click in Grind the mistakes (ft_1_67). Medals by share: bronze 80%, silver 90%, gold 100% (tunable); steadiness by Pulse's bands (d369).

The tempo climbs by error rate, not by every bar clean (the maintainer's word): a pass counts toward the next step when its wrong-key steps and its off-beat steps each stay within the shared accuracy line (the bronze line of ft_1_67's accuracy lines; off-beat steps up to one in 20 where that is more, as in Pulse, d300), the same rule that judges the final pass, whose steadiness is then the lower of the accuracy medals of those two counts (bronze for the off-beat steps past their line).

Check: `src/core/autotrain/medal.test.ts` "ft_1_35.AC6 the medal is the lower of the tempo share and the steadiness"

## d373

**Learn has four stages every piece has (notes, pulse, tempo, performance) and side quests shown only on pieces they fit; Performance plays the whole piece on the strict clock with nothing waiting, counts a run at the medal the player counts from (gold, silver or bronze by accuracy lines that grow with the piece's length, default silver, the teacher's choice over the student's), and counts every stage's slips back to the earlier stage of their cause, where the student can grind them on a screen of proposed loops.** Features: ft_1_67, ft_1_68, ft_1_62.

A stage puts a new measured demand on every piece; anything else is a side quest, never the lit next gate and never needed to win (first sight and touch first; touch asks only marked notes, or every note the touch chosen for that piece). Sight reading is the First sight quest on fresh passages, never a cover in Performance. A run's medal is the tightest accuracy line its slips are within (`src/core/learn/accuracy.ts`, for every Learn gate: a 25-step piece allows 0, 1, 3 slips for gold, silver, bronze, a 200-step piece 2, 3, 5); the stage needs silver runs on two days and gold runs on three for silver and gold. Grinding is offered, never started for the student.

Check: `src/core/learn/performance.test.ts` "ft_1_67.AC2 a run counts only when it ended, with no breakdown, at the chosen medal or better"

## d374

**The reading ladder grows as branches: a short ladder per five-key hand position from a middle-C trunk, with a passage's reading demand and the student's reading level kept per branch.** Features: core_22.

A branch adds the white keys of one position (middle C, C5, G, F, the bass C and the others the pieces need), then its black keys and ledger notes, so one high note raises only its own branch and a position learned out of order counts. The player's card shows a row per branch (d361). Why: beginners read and play by position, and the old books open in a position far from middle C.

Check: `src/core/concepts/ladder.test.ts` "core_22.AC19 a piece in the C5 position needs the C5 branch, not the whole line"

## d375

**A character has a voice: the musical traits of a set of pieces (its own tunes and pieces that fit it), drawn by the phrase generator; its phrases now and then quote one of those pieces, and the character tells its traits and the history and artists of its pieces when asked.** Features: ft_1_70, ft_1_22, core_21.

The first sets are the fisherman's sea songs and regilaul lines, the oak spirit's old folk tunes and the border guard's public-domain jazz tunes with the manouche figures. A quote is welcome at a small share so the student meets the real tune, and the character names it; outside a quote no phrase copies its set. One real player's style is the same engine on that player's pieces and comes second. Why: characters should sound like the music they stand for and connect the student to real music, and they teach music history and its artists.

Check: untestable: until ft_1_70 slice 4; then ft_1_70.AC1 and AC4 in src/core/voices/

## d376

**Characters move round the island, each drawn to the places that suit it: the fisherman to the water and to nature, ordinary travelers to the village.** Features: ft_1_25, ft_1_37, ft_1_22.

A place says what it is (water, nature, village) and a character what it likes; the day's place is drawn from the two among the open scenes, so a new scene finds its characters by its own data. A character bound to one spot (the oak spirit and its tree) names it. Nobody lives on one scene for good, and a scene still opens only on the maintainer's word (d113).

Check: `src/core/island/haunts.test.ts` "ft_1_25.AC7 the fisherman moves among the open scenes, most often by the water, then in nature, least in the village, and in the rest with the docks shut"

## d377

**Characters move to other places when the student has played for about ten minutes, by a schedule that comes from who they are, and some of what they do opens only once the student has met its requirements by playing.** Features: ft_1_25, ft_1_24, ft_1_37.

Moves follow the practice and not the clock, and none happens while the student is out on the island. The hour and the weather pull a character by its habits, they never lock it to a place or away from the student.

Check: `src/core/island/habits.test.ts` "ft_1_25.AC8 a move takes the characters to other scenes on many days, the same for the same day and move, and the oak spirit stays"

## d379

**A song's chords can be seen and played as a backing track, and a player makes backing tracks of their own from a key, progressions and any number of sections; playing along is never judged and pays no XP.** Features: ft_1_81, ft_1_58.

Chords are kept as degrees of the key, so one track serves every key. The band is a sampled guitar and double bass by default, and one switch gives the chords to the piano; swing can be switched on for any way of playing. Chords the game read from the notes say when they are a guess, and one a person set or wrote always stands before one the game read. The game and the player can trade four bars each over the band.

Check: `tests/e2e/backing.spec.ts` "ft_1_81.AC9 ft_1_81.AC8 from the stand: a track of two sections is put together, played along with, and kept @smoke"

## d378

**A song with several arrangements is one entry of the piece book, and the player switches between its versions after opening it.** Features: ft_1_80, ft_1_12, ft_1_65.

Each version stays a piece of its own with its own stars, XP, learning and records, so no kept progress changes and a harder version is a new thing to master; only the book and the switch know that they belong together. No level locks a version. Pieces of one title are taken as versions; the parts of a song (ft_1_36) never are.

Check: `src/core/piece/versions.test.ts` "ft_1_80.AC1 pieces of one title are versions of one song, easiest first"

## d380

**The band is the student's own: it is not there at the start, the student builds it from the island's characters over the whole game, and in the end conducts it.** Features: ft_1_83, ft_1_41.

Which musicians, how many and with which instruments differ from game to game, from a trio of guitars to a whole band, so every game sounds unique; and the band changes as the student and the characters grow, leaning toward the ones the student plays with most. A character plays with the student, in the room too, only once persuaded to. The student chooses who plays; the seats to choose for grow with the skill shown and the name made by showing it. Skill is shown at events the characters ask the band to play at, by a day, with an instrument and a style they would like. This is the game's role play, and what grows is real: every strength in it is something the student can do at a real piano, never a number that only the game knows. Conducting is reached by mastering music as the musicians do, never handed over. How a musician joins and what conducting takes is in the feature file and provisional.

Check: untestable: a direction for a feature not built yet; its criteria are in ft_1_83.

## d387

**Few characters are out on the island at once, and how many, who and together comes from how well and how often the student plays with them.** Features: ft_1_25, ft_1_37, ft_1_82, ft_1_73.

Two at first, never two in one place. A character has a level with the student, raised only by playing with it; from one level on (5 to begin with) it may stand together with another of that level, and three may be out. Then those of a high level are held back so that those of a low level come more often and catch up. Many at once leave a beginner not knowing whom to play with.

Check: `src/core/island/castToday.test.ts` "ft_1_25.AC13 three are out once two have the level to stand together, and only those ever share a place"

## d388

**There is music wherever a character is, and how rich it is comes from levels; the weather and the hour only choose its theme.** Features: ft_1_82, ft_1_41, ft_1_25.

A student who begins hears one character play short tunes of two to four bars; the character's level with the student makes them longer and more, and the student's own level brings jams of several, up to four places at once. No day, hour or weather decides whether there is music. Characters are bound to no place, so what a jam plays comes from who has gathered. Whoever plays is heard nearby, also through the window of the warden's house. So the island sounds the richer the more the student has played on it.

Check: `src/core/voices/skill.test.ts` "ft_1_82.AC36 a tune is two lines long at first, and each level gives more until nothing is held back"; `src/core/island/earshot.test.ts` "ft_1_82.AC37 the knoll is heard in the room and the plaza is not, and of two places the nearer is"; `src/core/island/jams.test.ts` "ft_1_82.AC39 two friends of the first level that lets them stand together meet, at any hour and in any weather"
