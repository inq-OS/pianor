---
title: "Decisions: Notation and pieces"
---
# Decisions: Notation and pieces

Chart model, ABC, the staff, notation features, pieces and their tools. One entry per decision, oldest first. Index: [DECISIONS.md](DECISIONS.md).

## d002

**Staff notation is core: the student reads every note from the staff.** Features: ft_0_05.

The goal is learning to read music. The own-built staff renderer is the most important MVP piece.

Check: untestable: product rule judged against AX-0 by the maintainer; no test can tell reading from not reading

## d009

**The chart is 0-based with explicit rests, a structured key `{ tick, fifths, mode }` and spelled pitches where MIDI 60 is middle C (C4), inside the EZ-220's range, MIDI 36 to 96.** Features: ft_0_02, core_09.

Indices and rests follow `docs/authoring/au03-chart-format.md`; the schema checks midi against spelling, bar against tick, contiguous bars and meter changes on bar lines, and `migrations[n]` upgrades version n to n+1. `keyMap[]` holds `fifths` (-7 to 7) and `mode` (`major` or `minor`), the MusicXML model, with the sharps and flats order in `keyAlters` (`src/core/chart/key.ts`); a version-1 key `"C"` migrates to `{ fifths: 0, mode: "major" }` and any other is refused, since only C existed. A chart also stays inside its level's range (`content/curriculum/levels.json`, checked by `piece:lint`, d019), and the virtual EZ-220 speaks only 36 to 96 (d012).

Check: `src/core/chart/schema.test.ts` "defaults rests to an empty list"; `src/core/chart/schema.test.ts` "validates rests like notes"; `src/core/chart/key.test.ts` "every fifths value from -7 to 7 alters exactly |fifths| letters, all one way"; `src/core/chart/migrate.test.ts` "a version-1 chart migrates to the C major key, and parses"; `src/core/chart/migrate.test.ts` "refuses a version-1 chart whose key is not C, since only C existed"; `src/core/chart/pitch.test.ts` "middle C is MIDI 60 and A4 is 69"

## d010

**The staff layout is a pure function in `src/core/layout/staff.ts` and `StaffView` only draws it.** Features: ft_0_05.

The staff space is auto-sized between 8 and 32 CSS px (`staffSpaceLimits`), bars spread evenly over systems. The canvas is drawn in physical pixels (`src/core/layout/canvasSize.ts`); the target screen is a modest laptop at 1920x1080 and 125% scaling, and tests check fit at 1920x1080, 1920x960, 1536x864, 1280x720, 1366x768 and 1024x600 with at least 16 px staff space on laptop-size screens. Clefs, rests and time digits are original curves and 3x5 bitmaps (`glyphs.ts`); the cursor is a highlight box (between paper and lines) plus an arrow, so colour is not the only cue; `?demo=staff` shows samples from `content/dev/charts/`.

Check: `src/core/layout/staff.test.ts` "fits and never overlaps at the supported viewports (property over sizes)"; `src/core/layout/staff.test.ts` "draws five staff lines per system, evenly spaced by the staff space"; `src/core/layout/canvasSize.test.ts` "draws the canvas in physical pixels: 1536x864 CSS pixels at 125% is the 1920x1080 screen"

## d018

**The ABC parser is our own, strict and dependency-free (`src/core/piece/abc.ts`).** Features: ft_0_03.

Every unsupported construct is one error with file, line and column and one mistake does not cascade, which abcjs could not give. The pipeline is `parseAbc`, `compilePiece`, `buildPieces` (to `build/charts/<id>.chart.json`); `RH` and `LH` voices in meta `hands` become play tracks and `ACC` is accompaniment. Coverage gates `tools/` as well as `src/core/`.

Check: `tools/piece/compile.test.ts` "reports ABC problems with the file, line and column, and returns no chart"; `tools/piece/compile.test.ts` "a piece without V: lines is the one hand the meta names"

## d020

**Pieces in `content/pieces/<id>/` reach the game through `virtual:pieces`, compiled and linted by `tools/vite-pieces.ts`.** Features: ft_0_11, ft_0_04.

A piece with any error is left out and a production build fails on it; the game offers approved pieces always, drafts (plus dev samples) on the dev server, and the drafts to a superuser under the book's Drafts bookmark (ft_0_11 rule 5). A piece folder name must equal its meta `id` (linter-enforced). Twinkle Twinkle needs A4 and a fifth, so it fits only level 5 under the starter table; `unlockLevel: 1` in its meta overrides.

Check: `tools/vite-pieces.test.ts` "ft_0_11.AC4 a production build carries the drafts too, marked as drafts, for a superuser to approve in the book"; `tools/piece/check.test.ts` "checks the folder name against the id only for a saved piece"

## d022

**`layoutStaff` draws a grand staff for two played tracks, with one time axis and the cursor on the outer side.** Features: ft_0_15.

Treble above bass joined by a brace and shared bar lines, refusing more than two played tracks (`UnsupportedNotationError`); naming a `trackId` draws one hand. Notes sounding together share one x exactly, and every note stands at its own beat: one that fills its bar (a whole note in 4/4) stands on beat 1, where its key is pressed, never in the bar's middle; only a rest that fills its bar is centred. The cursor arrow sits above treble and below bass, never between; each awaited note gets its own box, and a wrong key flashes all of them. The virtual player has `hands: 'together' | 'apart'`, apart meaning a 500 ms gap.

Check: `src/core/layout/grandStaff.test.ts` "joins the staves with one brace per system and runs bar lines through both staves"; `src/core/layout/grandStaff.test.ts` "more than two played tracks"; `src/core/layout/grandStaff.test.ts` "aligns notes that sound together on one time axis, one above the other"; `src/core/layout/grandStaff.test.ts` "stands a whole note on the first beat of its bar, where a quarter there would stand, also when both hands hold one"; `src/io/mock/performance.test.ts` "apart presses one hand, then the other after a gap longer than the together window"

## d025

**Pieces arrive as ABC plus a draft meta file, from a person, a generator or an importer, pass the real linter, and are approved as d262 says, in the preview tool at `/?demo=preview` or in a pull request that names the review.** Features: ft_0_11, ft_0_12, ft_Y_04.

`npm run piece:preview` reuses `checkPiece`, `layoutStaff`, `StaffView` and the real `PracticeScene` (no XP, no save); approval is a button calling dev-server middleware (`GET /__pianor/pieces`, `POST /__pianor/status`) that rewrites only the `status` of `piece.meta.json` after re-checking, a production build has no endpoints, and `checkPiece` (text) and `checkPieceFolder` (files) are the one path for compile, id and level check and lint. Generators (`docs/authoring/au06-generators.md`) output only what the linter accepts, as a pure function of request and seed with no melody in the source, reject a candidate when eight notes in a row also appear in a human-written piece, and a content test regenerates committed generated pieces to catch drift; the agent loop is `docs/authoring/au07-agent-composing.md` (compose, lint until clean, build, never approve). Importers emit ABC and meta, never chart JSON, so the same compiler, linter, preview and approval apply and a person can correct the result in plain text; only pieces you wrote or public-domain files are imported, and `abc.ts`, `compile.ts`, `lintRules.ts`, `difficulty.ts` and `diagnostics.ts` import no Node module (lint rule).

Check: `tools/piece/previewApi.test.ts` "approves a clean draft and changes nothing else in the file"; `tools/piece/previewApi.test.ts` "refuses to approve a piece with lint errors, and leaves the file alone"; `tests/e2e/preview.spec.ts` "lists every piece on disk with its status, level, difficulty and problem counts, plus a scratch piece"; `tools/generate/generate.test.ts` "makes pieces that pass piece:lint with no error and no warning, for many seeds (property)"; `tools/generate/generate.test.ts` "byte for byte, for every kind, and a different seed gives a different piece"; `tools/generate/similarity.test.ts` "finds a run of eight notes that also appears in a known melody"; `eslint.config.js` "src/core is pure: no Node APIs. File access belongs in tools/ (the piece CLIs) or src/io."

## d050

**An own piece is one versioned `<id>.pianor-piece.json` file, and licence `NaN` is allowed only for private pieces.** Features: ft_1_02b.

The file is JSON with `kind: "pianor-piece"`, `schemaVersion`, own id, author, the editor's piece and the ABC and meta text it makes (`src/core/editor/pieceFile.ts`; file I/O in `src/io/files/textFiles.ts`); a higher version is refused, a lower one migrated, and the fixture rewrite must stay byte-identical. Import refuses non-pieces, damaged content, any licence but `NaN`, non-own ids (`own-...`) and bundled ids, and always saves as a new own piece. `piece:lint` warns on `NaN` anywhere except a `private/pieces` folder.

Check: `src/core/editor/pieceFile.test.ts` "writes a readable file that says what it is and which version it is"; `tools/piece/license.test.ts` "ft_1_02b.AC3 warns about NaN in content/pieces and says why"; `tools/piece/license.test.ts` "ft_1_02b.AC3 accepts NaN without a warning under private/pieces"

## d066

**Piece styles are a closed list in `content/pieces/styles.json` and a `styles` field in the meta file.** Features: core_05.

`styles.json` (`schemaVersion: 1`, provisional) lists `{ id, nameKey }` with names in `src/core/text/strings.ts`, loaded by pure code in `src/core/properties/styles.ts`; starters `folk`, `classical`, `exercise`, `original`. `piece.meta.json` gets `styles: string[]` (default empty); `piece:lint` rule `style` errors on an unknown style and warns on a committed piece with none (own pieces get none); the style is not a tag.

Check: `tools/piece/lint.test.ts` "a style the list does not have is an error that names the list"; `tools/piece/lint.test.ts` "a committed piece with no style"; `src/core/properties/styles.test.ts` "reads the style list of the content, and every style has a name in the strings"

## d073

**Editor pieces carry a key and a per-note alter, stored in the own-piece record and the piece file.** Features: core_09.

`EditorPiece` has `fifths` (-7 to 7) and `mode` (`major`/`minor`); every `EditorNote` has `alter` (-1, 0, 1), defaulting to the key's alter of its letter. `toAbc` writes `K:` and an accidental (`^`, `_`, `=`) only where a note differs from key and earlier accidentals of its bar; `toChart` uses the same spelling (property-tested equal). Version 1 is migrated by `migrateEditorPieceV1` (`src/core/editor/migrate.ts`: key C major, every note natural), fixtures `piece-file.v1.json` (read only) and `piece-file.v2.json`.

Check: `tests/editor/keySignature.test.ts` "writes K: with the key, and a sharp, flat or natural only where a note differs from the key"; `tests/editor/ownPieceFormat.test.ts` "a version 1 record opens unchanged: the same notes in key C, the same ABC and meta, and it plays"; `src/core/editor/pieceFile.test.ts` "reads the committed version 1 file (synthetic fixture) as version 2: key C, every note natural (core_09.AC8)"; `src/core/editor/hitTest.test.ts` "a click on a sign of the key signature is a key hit on its staff (it opens the key choice)"

## d078

**The piece maker writes notes in order on shadow notes, on a staff that never resizes; a new piece opens on its staff, multi-choice tools open a drop-down, and entry items stay few, each cycling.** Features: ft_1_02a, ft_1_02d.

A new note or rest has the selected length, shortened only to fit before the next note of its hand or the bar line, and the next length is guessed (ft_1_02d); a shadow note at the key's tonic marks every place a note can go (`slotsFor`), the Notes/Rests switch (key 0) writes rests into an optional `rests` list, and free placement and inserting between touching notes are not built (the latter belongs with the dev-server save of own pieces). Bars are as wide as their content while staff size and lines per page come from screen, hands, meter and key only (`editorFrame`: the largest size where a bar of eighths fits a line and two lines fit, or one larger line when two would be under 12 px between lines), with room for ledger lines one out and chords up to an octave, overflow going to pages; practice, Try it and an exchange keep equal-width bars. A new piece opens on its staff in 4/4 and C, a press on the time signature opening the time panel (time with Auto, pick-up, tempo) and on the clef the circle of fifths (ft_1_02a.AC14, ft_1_28.AC7), and a setting with more choices than a toggle opens a drop-down (`PixelScene.openMenu`, `src/core/layout/dropMenu.ts`: equal cells under the button, current choice lit, closed by a pick, outside press or Esc), as paste and ties do. Sharp, flat and natural are one item (A), tie and slur one (a tie when the same key follows, else a slur; T) and repeat one that asks the start bar, then the end bar (K), and these items are not split again; the keys are in ft_1_02d.

Check: `src/core/editor/staff.test.ts` "a shadow note at every place a note can go, at the tonic of the key, in its column (ft_1_02a.AC10)"; `src/core/editor/staff.test.ts` "no note or rest moves the clef, the lines or the time signature, or changes the staff size (ft_1_02a.AC11)"; `src/core/editor/staff.test.ts` "bars that no longer fit a line go to the next line, and a page shows as many lines as the frame has (ft_1_02a.AC11)"; `src/core/layout/dropMenu.test.ts` "fills rows left to right and wraps after"; `src/core/layout/dropMenu.test.ts` "moves left to stay on the screen, and opens above its button when there is no room below"; `src/core/editor/keyCursor.test.ts` "ft_1_02d.AC15 Ctrl + up or down jumps A2, G3, F4, E5 and round, never onto a ledger line, keeping the time"; `src/core/editor/nextLength.test.ts` "ft_1_02d.AC20 after one eighth another, after two eighths the quarter again"; `tests/e2e/editor.spec.ts` "ft_1_02a.AC13 Save on a new piece with no name of its own opens the title to type"

## d101

**Ties are drawn and allowed at every level; dynamic marks are shown, not judged, but in the one challenge that asks for soft playing.** Features: core_09, core_01, ft_1_83.

Ties are drawn (curve away from the stem, split at a line break, one per chord head, first note's accidental carried into the next bar) and `ties: true` at every level in `levels.json`, so a beginner piece with ties can play; the piece maker places ties and dynamics. Dynamics are the closed set `pp p mp mf f ff`, each from its note on, read from ABC `!p!` decorations into the note's `dynamic` field and drawn below the note (between the staves on the grand staff), with the Estonian word beside it when note-name hints are on; they are not judged in any piece or play mode (how hard a key is played is core_23's). The one exception is the lamp technician's lullaby in the student's band (ft_1_83), where playing softly is the whole task: a line played too loud, against the student's own touch, is not counted and is tried again.

Check: `src/core/layout/staff.test.ts` "draws one curve from the head to the tied-to head, across the bar line"; `src/core/layout/staff.test.ts` "splits a tie across a line break into two half curves"; `src/core/layout/staff.test.ts` "draws a dynamic mark under the hint labels of the note it starts at, and no other note"

## d119

**Every staff lies on a sheet of parchment painted in the game for the staff's size.** Features: ft_0_05, ft_1_02a.

`StaffView` gives every staff a pale skin with a torn darkened edge and a turned-up lower right corner on dark desk wood, with the ink staying `STAFF_INK`. The sheet gives way to the notes (AX-0): `src/core/layout/sheet.ts` shows desk only on a side where a torn edge stays clear of the standing ink, and where notes are written the skin never drops below the floor that keeps ink above 7 to 1 (`WRITING_FLOOR`, tested). The piece maker's staff is inset 12 fine pixels each side (`SHEET.staffInset`). It is painted in the game, under 0.1 s, by `paintParchment` (`src/game/ui/pixel/paint/parchment.ts`, cached by `sheetGround.ts` per size), the one painted picture outside `tools/vite-keri.ts`, held to the colour rules by `tools/art/parchmentRules.test.ts`; its colours are its own two runs (skin, desk), and `DEFAULT_THEME.paper` is `PARCHMENT_PAPER`.

Check: `src/game/ui/pixel/paint/parchment.test.ts` "keeps the skin pale where notes are written"; `src/game/ui/pixel/paint/parchment.test.ts` "paints every pixel of its area, from its two runs only, the same on every call"; `src/core/layout/sheet.test.ts` "narrows a strip so the torn edge stays clear of the ink"; `tools/art/parchmentRules.test.ts` "names its runs, and they are sound"

## d120

**Pick-up bars are a short first bar and slurs are drawn and heard as legato, never scored.** Features: core_09, core_01, core_02, core_10.

A short first bar, the same length in every voice, is a pick-up and the last bar then holds exactly the rest of that bar, otherwise every bar is whole; the full bar comes from the meter map (`fullBarTicks`, `pickupTicks`, never `bars[0]`), printed bar numbers make the pick-up bar 0 while the chart stays 0-based, and Tempo mode and the metronome count in the full bars plus the missing beats. Slurs are the chart's optional `slurs`, compiled from ABC `( )` over two or more different pitches (nested, dotted and across-repeat slurs refused) and drawn as a curve; neither needs a format bump. No play mode scores a slur: Tempo mode judges a slurred note's hold as any note's (d093), for a score that drops with nothing on the staff to say why teaches nothing, and joined playing has its own trainer and quest (ft_1_91, ft_1_68); in Wait mode the cursor only shows whether the previous key is still held, never a miss or XP loss; computer playback sustains slurred notes.

Check: `src/core/piece/abc.test.ts` "core_09.AC21 a short first bar is a pick-up: the next bar starts where it ends, and the last bar holds the rest of that bar"; `src/core/piece/abc.test.ts` "core_09.AC21 any other short bar is refused, with its position"; `src/core/chart/playback.test.ts` "holds each slurred note until the next note of its slur, and the last one as written"; `src/core/chart/repeats.test.ts` "copies a slur inside a repeated stretch into each pass, shifted like its notes"

## d121

**Grace notes (pre-notes) are drawn, heard and played, but never scored or required.** Features: core_09, ft_1_02, core_01, core_02.

The chart's optional `graces` (from ABC `{g}C` and `{/g}C`) are not chart notes: no length, invisible to bars, judge, scoring and linter, up to six per main note as a group in playing order (d306), and need no format bump. The staff draws a grace at about 60 % size left of its main note, slashed when written so, with its letter in small type when hints are on; in Wait and Tempo mode a press of the grace pitch just before its main note (Tempo: up to 250 ms) is ignored by the judge, never required and never wrong. Playback sounds it 60 ms before the onset at the main note's loudness, and a grace on the piece's first note takes the last count-in beat's slot; the piece maker gives a note one optional grace, written `{/g}`.

Check: `src/core/judge/tempo.test.ts` "core_09.AC33 ignores a press of the grace pitch just before its main note: no wrong note, no score, no mistake"; `src/core/judge/tempo.test.ts` "core_09.AC33 the same press without the grace in the chart is a wrong note (the baseline)"; `src/core/editor/pieceFile.test.ts` "core_09.AC36 a pre-note survives export and import as an optional grace field, with no file version bump (d121)"; `src/game/practice/countInGrace.test.ts` "core_09.AC34 nothing is queued before the lookahead, then it is queued exactly once"

## d163

**Triplets are written `(3`, kept in the chart as `tuplets` with each note's played length, and drawn at their written value.** Features: core_09.

A triplet note's `dur` stays its played length (an eighth triplet 160 ticks), so the judge, the clock, playback and the difficulty estimator need no change, and the staff and linter take the written length from `writtenDurOf`; the optional `tuplets` list needs no format bump. A tuplet fills half a beat or whole beats from a beat and stays in one bar (AX-3 provisional: the beat groups a beginner counts); any ratio up to nine is compiled, written `(p:q:r` when not a triplet, with members of mixed lengths, so a guitarist's runs of five and six sixteenths can be read (core_09.AC81). Level 5 turns the `tuplets` switch on.

Check: `src/core/chart/tuplets.test.ts` "core_09.AC49 the compiler writes each triplet in the chart, the notes at 160 ticks, no schema version change"; `src/core/chart/tuplets.test.ts` "core_09.AC50 the written length of a triplet note is its played length times 3/2"; `src/core/layout/triplets.test.ts` "core_09.AC50 an eighth triplet in one beat is one beamed run, with no flags"

## d164

**Two voices in one hand: ABC `&` overlay to voice 2, stems by voice, one step per tick.** Features: core_09, core_01, core_02.

ABC `&` inside a bar writes the music after it, up to the bar line, to voice 2 of the same track, filling exactly as much as voice 1; a third voice, `(&`, `&)`, a voice-2 note past the bar line and (AX-3 provisional) a pitch one voice strikes while the other starts or still holds it are refused with their position, and the chart already allows voices 1 to 4, so there is no format change. In a bar of two voices the staff draws voice 1 stems up and voice 2 stems down whatever the pitch, beams each voice on its own and prints accidentals from the whole staff (core_09.AC53). The judge makes one step of every note starting on a tick, so Wait mode awaits both voices like a chord, a key still held from voice 1 is neither wrong nor a release, and Tempo mode grades each hold on its own; the level table's optional `voices` limit (absent means 1) is 2 at every level, since a level never switches notation off.

Check: `src/core/piece/abc.voices.test.ts` "core_09.AC52 the music after & is voice 2 of the same bar, from its bar line"; `src/core/layout/staff.voices.test.ts` "core_09.AC53 heads of the two voices a second apart stand side by side, the lower one on the right, so the stems meet in one line"; `src/core/judge/voices.test.ts` "core_09.AC54 every note of both voices that starts on a tick is one step, like a chord"

## d196

**The note-length helper is a ghost head on each held beat (A) and a thin band to the end of the sound (B), switched per hand.** Features: ft_1_11.

Two cycling buttons in Settings, one per hand, each Off, A, B or A+B; the left hand's in the left column. Tied notes get one unbroken band through the bar line. Kept as an optional `settings.durationHelp`, no save bump.

Check: `src/core/layout/durationHelp.test.ts` "A draws only the ghost heads, B only the band, A+B both (ft_1_11.AC4)"; `src/core/layout/durationHelp.test.ts` "puts a ghost head on every beat the note is still held, never on its own beat or after it (ft_1_11.AC3)"

## d234

**Every committed piece is original or public domain (by EU law, d386), records its `source` and an open `license` in its meta, and copies no copyrighted music or third-party chart; anything else stays in the gitignored `private/` with licence `NaN`.** Features: ft_0_04, ft_Y_04, ft_1_02b.

The meta schema refuses a piece without source and licence, `piece:lint` refuses a licence that is not on the known list, and the importer writes into `content/pieces` only with an open licence, a source and a level the piece passes (CLAUDE.md product rules, `docs/authoring/AUTHORING.md`, d026, d050).

Check: `src/core/chart/schema.test.ts` "requires source and license, a valid id and a known status"; `tools/piece/lint.test.ts` "a licence that is not on the known list"; `tools/import/piece.test.ts` "ft_Y_04.AC12 into content/pieces only with an open licence, a source and a level it passes"

## d269

**Repeats and their first and second endings stay written once in the chart and are unrolled for playing, so the student reads the repeat sign and the endings' brackets.** Features: core_09, core_03, core_10.

The chart keeps written bars once with `repeats: [{ startBar, endBar }]` (each range played twice) and an optional `endings: { first, second }` per repeat, read from ABC `|1` and `:|2` in every spelling; a pure `unrollRepeats(chart)` makes the flat play chart (each note keeps its written note index) for the judge, modes, audio and scoring, playing the first ending on pass one and the second in its place on pass two, while the staff lays out the written chart with numbered brackets and the cursor jumps back at the end repeat. Sections (core_03) cut from the written chart and keep a repeat only when they hold it with both endings, and per-bar records (core_10) key on the written bar and count both passes. Nested repeats, a third ending, an ending without its repeat or starting inside a bar, `D.C.`/`D.S.` and a tie across a repeat sign are refused with their position. Why: expanding at compile time would let the student never read `|: :|`.

Check: `src/core/chart/repeats.test.ts` "the compiled chart keeps the written bars once, with the repeat"; `src/core/chart/repeats.test.ts` "plays the repeated bars twice, each note knowing its written note"; `src/core/chart/repeats.test.ts` "a section that holds a whole repeat keeps it"; `src/core/piece/abc.test.ts` "core_09.AC45 reads |1 and :|2 as the endings of the repeat, in every spelling"; `src/core/chart/repeats.test.ts` "core_09.AC46 plays the first ending on the first pass, and the second ending in its place on the second"; `src/core/layout/endings.test.ts` "core_09.AC47 an ending across a line break is two pieces: the label and the left hook on the first, the right hook on the last"

## d292

**The piece maker has opt-in vim keys, off by default and kept per device, that drive the piece maker's own moves, edits and tools.** Features: ft_1_02e.

The parser is pure (`src/core/editor/vim.ts`) and its commands are carried out with the moves of `keyCursor.ts`, the edits of `keyEdits.ts` and `bars.ts`, and the tools by their `EDITOR_KEYS` name, so there is no second set of actions. A place in time is a character and a bar is a line; insert mode writes notes by letter, the nearest pitch of that letter. Ctrl + Shift + V or `:set novim` switches them; the setting is the optional `vimKeys` of the entry preferences, with no version bump.

Check: `src/core/editor/vim.test.ts` "ft_1_02e.AC5 i, a, o and O go into insert mode, where a to g write notes and Esc comes back"; `src/core/editor/entryPrefs.test.ts` "ft_1_02e.AC1 keeps the vim keys switch beside the short tap, off when absent or mistyped, with no version bump"

## d306

**Trills, mordents, turns and grace groups are read, drawn and heard, and stay optional for the student: playing their notes is never wrong and never needed.** Features: core_09.

ABC `!trill!`, `!uppermordent!`, `!lowermordent!`, `!turn!` compile to an optional chart `ornaments` list with the neighbour notes spelled in the key and bar; `{gab}C` is a grace group of up to six. Computer playback sounds a mordent and a trill in thirty-seconds and a turn in sixteenths, starting on the written note except the turn, in ticks so it follows the tempo (AX-3 provisional); the level table's `ornaments` switch is on at every level, as no level switches notation off.

Check: `src/core/judge/wait.test.ts` "core_09.AC65 the turn played as written (A G F G) is no mistake: the G is judged once, the rest ignored"

## d332

**Every meter has a pulse that is counted and a beam group that our own renderer beams by the common engraving rules, and a tempo stays kept in quarter beats a minute.** Features: core_09, core_13, core_01, ft_Y_04.

The compiler reads 4/4, 3/4, 2/4, 2/2, 3/8, 6/8, 9/8, 12/8, 5/4, 5/8 and 7/8, 2/8 and 4/8 as core_09.AC120 has them, 3/2 (core_09.AC121), 1/4 (core_09.AC122) and 4/2, 6/4, 9/4, 6/16, 9/16 and 12/16 (core_09.AC123), so more classics read as written. The pulse (click, count-in, beat dots, a learning run's pace) is the quarter in x/4, the half in 2/2, 3/2 and 4/2, the eighth in 3/8, 5/8 and 7/8 and, in a compound meter, three of its notes (the dotted quarter in 6/8, 9/8 and 12/8, the dotted half in 6/4 and 9/4, the dotted eighth in 6/16, 9/16 and 12/16); the beam group is the quarter in x/4 and 2/2 (in 4/4 and 2/2 the four plain eighths of a half bar are joined, never across the middle of the bar), three sixteenths in x/16 and three eighths in x/8 (3+2 in 5/8, 2+2+3 in 7/8, or as the piece writes it), as printed music beams them, and beams are a pure function (`src/core/layout/beams.ts`) beside `layoutStaff`, whose positions the tests, the piece maker's hit tests, the duration help, the cursor and the per-note colours read, a run having one stem direction from the mean of its heads and a partial beam pointing to its beat neighbour. The tempo map, sections and saves keep quarter BPM, so no save or chart format changes; only the click's length is the pulse (`beatQuarters` on the metronome's plan). A tempo shown to the player is marked in the beat's note, as printed scores do (♩. 60 in 6/8, not ♩ 90); AX-3 provisional: 3/8 counts eighths, 2/2 halves.

Check: `src/core/chart/time.test.ts` "core_09.AC68 every supported meter holds a whole number of pulses and beam groups in a bar"; `src/core/layout/beams.test.ts` "core_09.AC40 joins the four eighths of a half bar of 4/4, never across the middle of the bar"; `src/core/layout/beams.test.ts` "core_09.AC40 never beams across a rest, a bar line or a beat"

## d386

**EU law is the baseline for which music the game may use: a work is free once every writer of it is dead over 70 years. The README says so in a disclaimer and lists what players in the US must know.** Features: ft_0_04, ft_1_59, ft_1_58, ft_Y_04.

No other country's longer terms decide what the game may use. The baseline also binds the other way: a work free in the US but not in the EU is not used. A work the US still protects (published less than 95 years ago) is named in the README's list for US players, and goes into a separate public add-on repository that the game loads as an extra pack, never into the main one: the host is in the US and has to follow a US notice whatever a disclaimer says, and a notice must never reach the game itself. Until that repository exists such a work stays in `private/`.

Check: untestable: the README's list is kept by hand and by review; for jazz `tools/piece/jazzRights.test.ts` "ft_1_58.AC5 every committed jazz piece is our own, or public domain with its writers and year named"
