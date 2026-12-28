# Decisions

The decision log, in seven ledgers by area (d152): [stack](stack.md), [saves](saves.md), [notation](notation.md), [play](play.md), [game](game.md), [art](art.md), [workflow](workflow.md). Each decision is one short entry, `ledger.md#dNNN`, saying what holds today. The rule itself lives in the doc of its area (a feature file, architecture, art direction, testing); the entry says why and when. This page is the index.

Add a decision when a change touches something listed in `docs/futureproofing.md`, when the maintainer decides a product question, or when a feature makes a choice a later reader would ask about: take the next number and append an entry to the ledger of its area:

```markdown
## dNNN

**The decision in one sentence.** Features: ft_0_08, core_12 (or none).

One to four sentences: the rule, the values whoever builds it needs, the one-clause why.
```

An entry says the rule in plain words with no date, never a copy of what anyone wrote: no quotes, no conversation, nothing personal (d165). `npm run docs:check` fails on a quote of a person.

An entry says only what holds now (d151): a later decision that changes one rewrites it to the rule as it stands, and an entry that no longer holds is deleted; `npm run docs:check` refuses "Retired", "Superseded by", "Supersedes" and "Changed by". Run `npm run docs:index`: the table below is generated from the entries.

<!-- docs:index decisions -->
| ID | Decision | Features |
|---|---|---|
| [d000](workflow.md#d000) | Five axioms (AX-0 to AX-4) rank above every decision, and AX-0 (learning music) decides every conflict |  |
| [d001](stack.md#d001) | The game is a browser app on Web MIDI (Chrome or Edge only), built on Phaser 4 and strict TypeScript, with import boundaries as lint rules | ft_0_00, ft_0_01 |
| [d002](notation.md#d002) | Staff notation is core: the student reads every note from the staff | ft_0_05 |
| [d005](workflow.md#d005) | Everything must be testable without the EZ-220 | ft_0_06 |
| [d009](notation.md#d009) | The chart is 0-based with explicit rests, a structured key `{ tick, fifths, mode }` and spelled pitches where MIDI 60 is middle C (C4), inside the EZ-220's range, MIDI 36 to 96 | ft_0_02, core_09 |
| [d010](notation.md#d010) | The staff layout is a pure function in `src/core/layout/staff.ts` and `StaffView` only draws it | ft_0_05 |
| [d011](play.md#d011) | `PlayMode` is a small interface (`handle(NoteEvent) -> JudgeEvent[]`, `getState()`) and `WaitMode` is the first mode | ft_0_08 |
| [d012](play.md#d012) | Input is `KeyboardInput` events merged by `CompositeKeyboard`, with a virtual EZ-220 for tests | ft_0_06 |
| [d013](play.md#d013) | The practice slice is a menu, a Practice scene and results, with scenes that only draw and forward | ft_0_09 |
| [d015](game.md#d015) | Grand staff and two-hand play are in the MVP, with a bonus of up to +50% for notes pressed within 300 ms | ft_0_15 |
| [d016](play.md#d016) | Audio is a sampled grand piano on one `AudioContext` song clock, and an admin setting picks the piano sound: by itself (the default, d381), the attached keyboard, full or light | ft_0_07 |
| [d018](notation.md#d018) | The ABC parser is our own, strict and dependency-free (`src/core/piece/abc.ts`) | ft_0_03 |
| [d019](game.md#d019) | The linter checks a compiled chart against the level table `content/curriculum/levels.json`, which is provisional; a piece's `level` is only the rule set it is linted against | ft_0_04, ft_0_02 |
| [d020](notation.md#d020) | Pieces in `content/pieces/<id>/` reach the game through `virtual:pieces`, compiled and linted by `tools/vite-pieces.ts` | ft_0_11, ft_0_04 |
| [d021](saves.md#d021) | Progression is an event-sourced attempt log with XP numbers in `content/curriculum/progression.json`; trainer XP is kept beside it | ft_0_10, ft_0_15, ft_0_17 |
| [d022](notation.md#d022) | `layoutStaff` draws a grand staff for two played tracks, with one time axis and the cursor on the outer side | ft_0_15 |
| [d025](notation.md#d025) | Pieces arrive as ABC plus a draft meta file, from a person, a generator or an importer, pass the real linter, and are approved as d262 says, in the preview tool at `/?demo=preview` or in a pull request that names the review | ft_0_11, ft_0_12, ft_Y_04 |
| [d026](workflow.md#d026) | Code is MIT, original pieces are CC0 or CC-BY and dependencies are permissive; the gitignored `private/` folder may hold anything, and nothing committed imports it | all |
| [d029](game.md#d029) | The staff shows one line of the piece at a time, so the notes stay big | ft_0_16 |
| [d032](play.md#d032) | The staff shows one line at a time by default, with per-player settings in the save | ft_0_16 |
| [d035](game.md#d035) | The piece editor has no limits, its own pieces get `license: "NaN"` and stay private, and every edit is a pure function that returns a piece or a refusal reason | ft_1_02, ft_1_02a, ft_1_02b, ft_1_02c, ft_1_02d, core_08 |
| [d036](game.md#d036) | The mascot is Kiur, a songbird, and the piece maker is on unless the address says `?editor=0` | ft_1_02a, ft_0_13 |
| [d037](workflow.md#d037) | Feature ids are `core_XX` for core behaviour and `ft_Y_XX` for features, Y being the iteration, and nothing is built without a file in `docs/features/` | all |
| [d038](play.md#d038) | Tempo mode runs on a pure Transport class, with press windows that partition time and a missed note as its own event, and is a per-player setting, not a second screen | core_01 |
| [d041](workflow.md#d041) | Docs are checked and generated from front matter: one source per fact, `docs:check` in CI |  |
| [d042](workflow.md#d042) | Trunk-based git: short branches named `claude/<domain>/<role>/<feature code>-<topic>` return to an always releasable `main` by pull request, merged with a merge commit and never squashed |  |
| [d043](play.md#d043) | A practice section is a chart cut from the piece; the tempo percent and click are toggles of the practice screen | core_02, core_03 |
| [d044](play.md#d044) | Piece stats are derived from the attempt history, not stored, and each attempt records how it was played | core_04, core_03 |
| [d048](workflow.md#d048) | Every feature file carries a `completeness` percentage rated by a rule and rolled up by `npm run features` |  |
| [d050](notation.md#d050) | An own piece is one versioned `<id>.pianor-piece.json` file, and licence `NaN` is allowed only for private pieces | ft_1_02b |
| [d058](saves.md#d058) | Profile settings added by save bumps: `pieces.hidden` (v6), `keyboard.onScreen` (v9), `barNumbers.mode` (v10), `noteNaming`, `staffGap` and `keyLights` (v11) | ft_1_02c, ft_Y_12, ft_0_16, ft_0_17, ft_Y_06, core_03 |
| [d059](saves.md#d059) | Every attempt stores per-note timing scores in `noteTimings` (v12) and the ids of the helps in force in `helps` (v13) | core_01, core_07 |
| [d063](workflow.md#d063) | Static analysis: `npm run analyze` runs type-aware ESLint, knip and jscpd in CI |  |
| [d064](saves.md#d064) | Save migration steps write frozen literals, never today's defaults |  |
| [d065](stack.md#d065) | Flags and the piece catalogue reach scenes through `GameContext`; a production build offers approved pieces only |  |
| [d066](notation.md#d066) | Piece styles are a closed list in `content/pieces/styles.json` and a `styles` field in the meta file | core_05 |
| [d068](stack.md#d068) | Pianor is never hosted: it runs locally, every third-party part is FOSS-licensed, laptops are the target | ft_0_14 |
| [d069](saves.md#d069) | One shared save-format bump per round: the first pull request to land owns the version | core_04 |
| [d070](stack.md#d070) | Scene flow: screens are modules, start switches, overlays push and return a typed result, input goes through intents | ft_Y_13 |
| [d073](notation.md#d073) | Editor pieces carry a key and a per-note alter, stored in the own-piece record and the piece file | core_09 |
| [d077](stack.md#d077) | The pure piece compiler and linter live in src/core/piece; tools/piece keeps the CLIs and file access | ft_0_03, ft_0_04, core_08, ft_1_02b |
| [d078](notation.md#d078) | The piece maker writes notes in order on shadow notes, on a staff that never resizes; a new piece opens on its staff, multi-choice tools open a drop-down, and entry items stay few, each cycling | ft_1_02a, ft_1_02d |
| [d080](saves.md#d080) | Saves live in IndexedDB behind KeyValueStore, copied once from localStorage |  |
| [d081](game.md#d081) | UI text is kept per language in typed catalogs, the letter case is applied where text is drawn, and Estonian is the default | ft_0_18 |
| [d082](game.md#d082) | The admin password is a salted SHA-256 hash in one per-device record, outside every profile; it unlocks the admin for 30 minutes, and the admin can lock again by hand | ft_1_07, ft_0_14 |
| [d084](art.md#d084) | Free third-party assets are welcome and preferred over redrawing standard symbols | ft_0_13 |
| [d086](art.md#d086) | Estonian text is drawn in small capitals, with Õ Ä Ö Ü Š Ž inside the capital height | ft_0_18 |
| [d087](game.md#d087) | Every letter name the student sees follows the player's note naming: H for B natural, B for B flat | core_09, ft_0_17, ft_0_18, ft_1_02 |
| [d088](game.md#d088) | Every screen has one frame of main area and keyboard drawn by PixelScene; the toolbar is kept only on the teacher's screens and overlays | ft_Y_12, ft_0_16, ft_1_20 |
| [d090](workflow.md#d090) | CI runs on GitHub's hosted runners: `static checks`, `unit tests` and `art rules` side by side on every pull request push, with `check` as the required gate over the first two; the browser jobs on a label, which the gate then waits for, or on main, through the day and nightly |  |
| [d092](saves.md#d092) | Profile v16 adds the practice log, one list of per-bar plays | core_10 |
| [d093](play.md#d093) | Tempo mode grades how long each note is held | core_01 |
| [d095](game.md#d095) | An exchange asks about the student's own pieces; the character sets only how it asks | ft_1_21 |
| [d097](art.md#d097) | The sky follows the sun over Keri, computed offline; looks are layers | ft_1_14, ft_Y_14 |
| [d098](game.md#d098) | Practice earns the piece its XP and level by its own rule, and the player XP by the difficulty played (d356); levels lock no piece, and XP stays where it is built | ft_1_13, ft_0_10, ft_1_12, ft_1_09, core_04 |
| [d099](game.md#d099) | The on-screen keyboard is hidden at first and its switch is on the settings screen, and on the colour row's settings bar | ft_Y_12, ft_0_16, ft_1_61 |
| [d100](play.md#d100) | What a character asks is read from the staff, never played from memory | ft_1_21, core_01 |
| [d101](notation.md#d101) | Ties are drawn and allowed at every level; dynamic marks are shown, not judged, but in the one challenge that asks for soft playing | core_09, core_01, ft_1_83 |
| [d105](stack.md#d105) | A browser window plays; the size line shows only when the window cannot hold the tested layout | ft_0_13, ft_0_14 |
| [d107](art.md#d107) | Private room art reaches the game only at build time; the repository ships only its own drawn picture | ft_1_08 |
| [d108](game.md#d108) | One world model of Keri in real metres; every scene is a projection of it and art never hardcodes where a real thing is | ft_1_18, ft_1_14, ft_1_17, ft_Y_14 |
| [d110](art.md#d110) | The pixel kit is a 79-colour palette, a pixel font and pictures as rows of letters on a 640x360 fine grid, drawn at a whole-number zoom under layout cells of 2 x 2 fine pixels | ft_0_13, ft_1_08 |
| [d111](art.md#d111) | The room and the map of Keri are painted pictures made at build time; outdoor scenes are pixel art in shared flat-tone runs | ft_1_18, ft_1_19, ft_1_08, ft_1_09, ft_1_14 |
| [d112](game.md#d112) | Keri's places are painted scenes, each one picture opened from the map, and nothing about Keri that the maintainer must tell is invented | ft_1_19, ft_1_18, ft_1_14, ft_1_17 |
| [d113](game.md#d113) | A scene opens only once the maintainer confirms it; levels open and lock nothing | ft_1_19, ft_1_18 |
| [d114](art.md#d114) | Kiur is a tree pipit drawn from one small model on the fine grid | ft_0_13, ft_1_15, ft_1_08, ft_1_18 |
| [d115](game.md#d115) | Actions and items share one model, and a painted place is used in its picture | ft_1_20, ft_0_13, ft_1_18, core_09 |
| [d116](workflow.md#d116) | GitHub issues are for people; agents track their own work as tags, each living once in the doc closest to the work | all |
| [d117](game.md#d117) | After two idle minutes in the room a screensaver visits the open scenes | ft_1_17, ft_1_18, ft_1_19, ft_1_14 |
| [d118](art.md#d118) | Every screen is warm wood; the cold tones stay in the palette as paints, and every ramp stands out from the ink, backdrop and wood | ft_1_20 |
| [d119](notation.md#d119) | Every staff lies on a sheet of parchment painted in the game for the staff's size | ft_0_05, ft_1_02a |
| [d120](notation.md#d120) | Pick-up bars are a short first bar and slurs are drawn and heard as legato, never scored | core_09, core_01, core_02, core_10 |
| [d121](notation.md#d121) | Grace notes (pre-notes) are drawn, heard and played, but never scored or required | core_09, ft_1_02, core_01, core_02 |
| [d122](art.md#d122) | Painted pictures get an advisory art review by a fresh reviewer against the MI2 atlas, and a picture is done only after the maintainer has seen it; nothing blocks, and a near match to a reference is reported as a trace check |  |
| [d123](art.md#d123) | Hours move a material's lightness along a curve and tint it instead of multiplying, so the night keeps MI2's light range | ft_1_19 |
| [d124](art.md#d124) | Recurring things in Keri's pictures are painted by one shared kit of families, types and variants, each material after one model picture | ft_1_19 |
| [d125](game.md#d125) | The travel map shows the island's top half from the west, a caricature with places and rocks far larger than to scale; characters are met only there, and a pass on the map changes only the places it was asked to change | ft_1_18, ft_1_19 |
| [d126](game.md#d126) | The main menu is the lighthouse's lantern over the open sea filling the screen, with the players down a parchment sheet, and paints every row itself | ft_1_07, ft_1_20 |
| [d127](stack.md#d127) | The scenery moves whatever the operating system says; only the game's own switch stands it still | ft_1_08, ft_1_17, ft_1_19 |
| [d128](art.md#d128) | The room stays a lit set but is drawn as the 1991 rooms are: a bent view, leaning things, light in pools, flat island in the windows | ft_1_18, ft_1_20, ft_1_08 |
| [d129](game.md#d129) | A character challenges the student in a scene with questions and answers in music, an exchange; a lost one still earns XP and never takes any away | ft_1_21, ft_1_19, ft_0_10 |
| [d130](art.md#d130) | Screens that are not painted places lie on the warden's walnut desk, with parchment card, open book, card catalogue, scroll and door | ft_1_08, ft_1_02c, ft_1_07, ft_1_15, ft_1_10, core_06 |
| [d132](game.md#d132) | Characters are met by practising, talked to first, teach phrases for a phrase book, and give an item for a won exchange; every character ties to music | ft_1_21, ft_1_22, ft_1_23, ft_1_19, ft_1_20, ft_1_07 |
| [d135](game.md#d135) | A character's piece goes learn, practise, show, and the characters are built in order: the tree spirit, then the Prangli fisherman, then the border guard | ft_1_21, ft_1_22 |
| [d136](saves.md#d136) | A player's save is five documents (profile, practiceLog, world, curriculum, knowledge), each with its own version and migrations | core_11, core_14 |
| [d137](stack.md#d137) | Scenes are `SceneData` files run by one `AdventureScene` on a world base scene, with actors, scripts and map walkers | ft_1_24, ft_1_19 |
| [d138](game.md#d138) | One difficulty scale 1 to 10 for phrases and pieces, proposed by the estimator and confirmed by its checks, never by a person reading the music; a teacher may overrule any grade | ft_1_22, core_08 |
| [d139](game.md#d139) | The curriculum model: play score, median level, consistency rule, Theil-Sen prediction, urgency, colours and medals | core_12, ft_1_26, ft_1_27 |
| [d140](game.md#d140) | The teacher's screen sits behind the academic hat with her own password, on the same laptop, with requests through GitHub's form or mail | ft_1_26, ft_1_16 |
| [d142](art.md#d142) | Figures are built on one template character, a layered body with states, assembled per character or generated from a feature set | ft_1_24, ft_1_22 |
| [d143](stack.md#d143) | Painted pictures load per picture and hour when a scene shows them, as packed text in their own files | ft_1_24 |
| [d144](art.md#d144) | The template character is cast on MI2's grid: 2 x 2 fine-pixel blocks, no outline, five-tone ramps, lit by the scene's hour | ft_1_24, ft_1_21 |
| [d145](art.md#d145) | The teacher's screens are plain application pages, and the academic hat is a painted mortarboard in the main menu's corner | ft_1_26, ft_1_07 |
| [d147](workflow.md#d147) | Unfinished work merges early behind a flag that is off by default instead of waiting on a long branch |  |
| [d151](workflow.md#d151) | Docs say only what is relevant: the current state, what is planned or partly built, and future or shelved ideas still wanted; anything else is deleted with no trace |  |
| [d152](workflow.md#d152) | Decisions are kept as one short entry each in seven ledgers by area, not one file each |  |
| [d153](workflow.md#d153) | One project builds everything, raising whichever area of the game lags most in play; the painter is called in for artwork only, and nothing waits on it |  |
| [d154](art.md#d154) | The student is drawn as a child in the proportions of the boy at the end of the 1991 game | ft_1_24, ft_1_22 |
| [d156](art.md#d156) | What is organic in a painted place moves live, seeded by the day, on one wind, and scenery moves smoothly, never stepped | ft_1_19, ft_1_18, ft_1_07 |
| [d157](game.md#d157) | Difficulty is 0 to 100 points in five grades of 20 (Beginner, Intermediate, Advanced, Expert, Master), each shown as five stars of 4 points that fill partly; a confirmed `difficulty` counts half stars, 1 to 50 | core_08, core_05 |
| [d158](saves.md#d158) | A damaged save never hides a player without a word | core_11 |
| [d159](saves.md#d159) | One player in one window at a time | core_11 |
| [d163](notation.md#d163) | Triplets are written `(3`, kept in the chart as `tuplets` with each note's played length, and drawn at their written value | core_09 |
| [d164](notation.md#d164) | Two voices in one hand: ABC `&` overlay to voice 2, stems by voice, one step per tick | core_09, core_01, core_02 |
| [d165](workflow.md#d165) | Requirements live in the repo: whatever the maintainer decides is written there as a plain rule in the same session, so every later session sees it |  |
| [d166](workflow.md#d166) | A pull request is pushed once `npm run check` passes, and merges once its checks pass; none waits for the maintainer, who tries things once they are on main |  |
| [d169](game.md#d169) | Every character in `content/characters/` keeps the character rules, checked by one pure function: its name hidden until asked, levels from 1 that each teach 4 to 16 bars of a real public-domain or approved piece told in one line, a lesson of its specialty, and a new prize rung for every level | ft_1_21, ft_1_22 |
| [d172](art.md#d172) | Every picture that shows the lighthouse draws it big and grand | ft_1_18, ft_1_19, ft_1_07 |
| [d174](art.md#d174) | Sky and background are butter smooth; grain and pixel-art crispness lie only on things | ft_1_19 |
| [d176](art.md#d176) | The garden scene is paused: no passes or pushes on it until the maintainer reopens it | ft_1_19 |
| [d177](art.md#d177) | Meeting a character: the line floats over the speaker's head in their own colour, and Puuvaim is a burl face only there when available | ft_1_21, ft_1_22 |
| [d178](art.md#d178) | The circle of fifths is a ship's helm whose rim is the ring of counts | ft_1_28 |
| [d179](game.md#d179) | Keri's place words: the north jetty is for the warden and special characters, the teacher's and the visitors' boats land at the pier with the statue, the fisherman's boat may lie anywhere, on the coast too; the terrace is before the main door, the garden at the house's south-east end; walkers show on the map only while they move | ft_1_19, ft_1_27, ft_1_24, ft_1_25 |
| [d180](game.md#d180) | Every place where a painting swaps a real Keri feature for an MI one is logged as a decision; lore and a tour-guide layer are documented only | ft_1_18, ft_1_19 |
| [d181](workflow.md#d181) | Requests to outside sites use a neutral client name; the maintainer's e-mail address and the people of Keri never go into a file |  |
| [d189](game.md#d189) | Screens say each thing once: no text that repeats a picture, no hint lines, symbol buttons, and a set of options is one cycling button; every grade is five stars |  |
| [d191](game.md#d191) | The book in the player's room stays hidden; everything goes through the piano |  |
| [d196](notation.md#d196) | The note-length helper is a ghost head on each held beat (A) and a thin band to the end of the sound (B), switched per hand | ft_1_11 |
| [d208](workflow.md#d208) | Tests come first and assert what the student sees: for `src/core` and `tools` the failing test is written first, a bug a person found gets a reproducing test before the fix, and a behaviour test is never deleted, skipped or loosened without the maintainer's agreement |  |
| [d222](workflow.md#d222) | The painter works in big passes and owns how a screen looks, never what it does; a wish on the other side is a tag |  |
| [d223](art.md#d223) | Reference pictures (photographs of Keri, screenshots of other games, review and comparison sheets) never go into git, a pull request or an issue; git keeps only words about them, and each is studied beyond what was asked |  |
| [d231](art.md#d231) | Where a piece is read and played, no picture makes the notes harder to read: a frame may be painted round the staff, nothing over the notes, and the parchment under them stays pale and quiet | ft_0_05 |
| [d234](notation.md#d234) | Every committed piece is original or public domain (by EU law, d386), records its `source` and an open `license` in its meta, and copies no copyrighted music or third-party chart; anything else stays in the gitignored `private/` with licence `NaN` | ft_0_04, ft_Y_04, ft_1_02b |
| [d236](play.md#d236) | Time inside the core is song time on the audio clock in ticks, 480 to a quarter note, never frames, through an injectable clock, and no test uses real timers or sleeps | core_01 |
| [d238](stack.md#d238) | A dependency is added only when the platform API cannot do the job, with a permissive licence and a row in `docs/dependencies.md` giving the reason; MIDI stays the raw Web MIDI API with no wrapper library |  |
| [d239](stack.md#d239) | Content (pieces, characters, conversations, the curriculum, rules) is JSON or ABC data in `content/`, validated by zod schemas, and adding content needs no engine code change |  |
| [d240](stack.md#d240) | A release is a Windows zip made from a clean clone with no `private/` folder, holding the production build with approved pieces only and no personal data; the maintainer publishes it | ft_0_14 |
| [d241](saves.md#d241) | Every persisted or loaded format (chart, piece meta, save documents, content) has a `schemaVersion` and a tested migration from every older version |  |
| [d242](saves.md#d242) | Player data stays on the device with no accounts, exports and imports as JSON, and any sync is treated first as a children's-data privacy question |  |
| [d243](saves.md#d243) | The hand-zone setting is a list of zones, so another instrument later needs no save change |  |
| [d244](saves.md#d244) | Saves belong to the browser and the address the game is served from, so each address keeps its own players; a player moves between them only by the admin page's export and import, and missing players are first a question of address | ft_1_07, core_11 |
| [d247](game.md#d247) | Characters on Keri carry names from folklore, and asking one who it is is a short lesson of its own; the teacher alone keeps the generic name Õpetaja | ft_1_21, ft_1_22 |
| [d254](art.md#d254) | No scene paints a woodpile, the knoll has no ledge face, and the north docks' lookout has no legs | ft_1_19 |
| [d262](workflow.md#d262) | A draft tune is approved by a reviewer agent after the checks pass, since the maintainer does not judge music; other content drafts (a name, a picture) go to the maintainer on a tap-to-play pick board, and the option picked is the approval | ft_1_59 |
| [d263](game.md#d263) | The knoll's tree spirit is Tammehaldjas, a folk spirit whose tunes are a runo-manner line, the first half of Frère Jacques and the opening of Greensleeves; the node that teaches a phrase piece first says that piece's about line | ft_1_22 |
| [d269](notation.md#d269) | Repeats and their first and second endings stay written once in the chart and are unrolled for playing, so the student reads the repeat sign and the endings' brackets | core_09, core_03, core_10 |
| [d277](game.md#d277) | A device holds at most eight players, each with a unique name; a new instance of the game starts with none, the first screen asks for the first player's name, and players are only ever added by the person | ft_1_07 |
| [d278](game.md#d278) | The piano is a sandbox: a piece picked there plays in full with no learning gate, except a character's piece, which is still learned bar by bar first; learning and taking turns go through Kiur, and he asks only about a learned piece | ft_1_32, ft_1_21 |
| [d279](game.md#d279) | An old telephone on the room's round table rings while the teacher's curriculum holds a piece whose learning has not begun, and a press on it opens that piece in bar-by-bar learning | ft_1_34 |
| [d281](play.md#d281) | Learning a piece is perfect runs, bar by bar in 4-bar chunks, each chunk tested, then the joins and the whole piece, which may slip (d300); a run whose notes were right enough counts for its pace unless it was clearly uneven | ft_1_32 |
| [d282](game.md#d282) | Actions open in a bubble round the pointer on a right click, a screen pins its few most-used actions in one slim strip, and the items a student keeps are in a backpack | ft_1_20 |
| [d285](art.md#d285) | Every choice the player picks from shows a picture, never a word; its words are in the tooltip | ft_1_32, ft_0_16 |
| [d286](game.md#d286) | No silent tool action: every tool shows the result it would make before it commits, on the screen where it acts | ft_1_02d, ft_1_20 |
| [d287](game.md#d287) | The prizes of learning a piece stand in one narrow column at the top right of the staff's sheet, and the staff shows the whole piece with every bar outside the run very faint; a learned piece's clef grows in the middle of the sheet, then drops onto the piece's clef sign in the book | ft_1_32 |
| [d288](workflow.md#d288) | No game text uses a font of the computer: the pixel font where the adventure is played, the clear shipped JetBrains Mono on the working screens and the staff, and a few names and titles the game's own display lettering (d321), so one screenshot baseline per screen serves every machine | ft_1_48 |
| [d289](workflow.md#d289) | End-to-end tests drive the game like a student on Playwright, split into areas, and screenshot tests make no difference between Windows and Linux | ft_0_09 |
| [d290](game.md#d290) | Code, content, tests and docs use only the words of `docs/glossary.md`; a dropped idea leaves no trace |  |
| [d292](notation.md#d292) | The piece maker has opt-in vim keys, off by default and kept per device, that drive the piece maker's own moves, edits and tools | ft_1_02e |
| [d293](workflow.md#d293) | Every change to how the game is controlled or used (input, keys, buttons, menus, where an action sits) gets an ergonomics review and analysis before it merges; art and look do not |  |
| [d294](game.md#d294) | In the piece maker the cursor follows the pointer only when that switch is on, the bubble hides what cannot apply there and greys what waits for an earlier step, lassoed bars are slurred or tied from the bubble, and a paste that writes over notes warns first | ft_1_02d, ft_1_20 |
| [d297](game.md#d297) | The intro's learn stage learns the lesson's bars bar by bar and ends at the learned moment, with no extra whole play | ft_1_31, ft_1_32 |
| [d298](game.md#d298) | The teacher sets each character per player (on, weekdays, chance, piece, neediness) and sends wanderers, who ask for one piece and give a plain keepsake; a wanderer with an ailment may also come by itself | ft_1_37, ft_1_25, ft_1_21, ft_1_73 |
| [d299](play.md#d299) | A beat lane shows the beat: a row of dots along the staff where a wave runs at the tempo, nudging each beat and note dot it passes; in a learning run each key's dot is coloured against the student's own pace; a click at that pace is a setting, off by default | core_13, ft_1_32 |
| [d300](game.md#d300) | A long run in Learn may slip: a join of chunks and the last play of the whole piece count with as many slips as the silver accuracy line of their length allows, in Notes and in Pulse (there also with one note in 20 off the beat); a run of one chunk must be perfect, and the first two of Notes' three whole plays count with any mistakes | ft_1_32, ft_1_64 |
| [d301](game.md#d301) | Key bashing brings Kiur to the door whenever it happens on a screen the student plays on | ft_1_15 |
| [d302](game.md#d302) | Keri's places become close-ups whose painted lines are the staff, each hosting a built trainer as a job that changes the island for good | ft_1_38, ft_Y_16, ft_1_19, ft_1_18 |
| [d303](game.md#d303) | The theory lesson book lists everything there is to learn, built or not: a topic with no lesson yet stands in it as a ghosted placeholder with its name only | ft_1_39 |
| [d305](game.md#d305) | The theory lessons' order is a skill tree of prerequisites over the catalog ids, cut into stages, with nothing locked | ft_1_39 |
| [d306](notation.md#d306) | Trills, mordents, turns and grace groups are read, drawn and heard, and stay optional for the student: playing their notes is never wrong and never needed | core_09 |
| [d307](game.md#d307) | An exchange or a teaching is left by the corner Back as by Esc, and a teaching nudges an idle turn once | ft_1_21, ft_1_22 |
| [d308](game.md#d308) | A player's name is typed on the computer keyboard into the game's name box, which has no letter buttons, takes the Estonian letters with Q, W, X and Y and one space or hyphen between letters, and asks "Your name?" | ft_1_07 |
| [d309](game.md#d309) | In the room Esc never leaves for the player list; the corner Back asks "Change player?" once, with Yes and No, before going there | ft_1_07, ft_1_20 |
| [d310](game.md#d310) | What is said in the room stands on a plate near its speaker with a small next mark; a press on a room object during a line closes the line and does what was pressed, and the teacher waits in the doorway until her check-up is played | ft_1_27, ft_1_34 |
| [d312](game.md#d312) | While the student plays (practice, learning, an exchange, a teaching), the game speaks in symbols and numbers, never in sentences | ft_1_21, ft_1_22, ft_1_32, ft_0_08 |
| [d313](game.md#d313) | A parent sends real-life errands from a phone page on the home network; a carrier the parent picks brings the list into the room after one short play, and a finished list pays game coins, errand coins traded for real money, or a real-life token | ft_Y_17 |
| [d314](art.md#d314) | Two grades in one picture: the place is nostalgic 1991 pixel art, and its small living details are made to the highest grade the stack allows | ft_1_19, ft_1_18 |
| [d315](stack.md#d315) | The phone pages of the home port (errands, the teacher's phone) are for the household on the home network only, the teacher's phone is the parent's for now, and their security model is a must: every control in `docs/home-network-security.md` has a test or a human check before the feature counts as done | ft_Y_17, ft_Y_18, ft_Y_19 |
| [d316](game.md#d316) | Every player may set their own password or PIN, kept in one per-device record outside every profile; the admin resets it | ft_1_07 |
| [d317](game.md#d317) | A power user is a player the admin marked who has their own password on; only then do they see every closed and in-development part of the game and run the errand manager | ft_Y_20, ft_1_19, ft_Y_17 |
| [d318](game.md#d318) | A snippet mission is written on the laptop's teacher screen, or as a piece to practice on the parent's page (phone and desk), as an errand of a list with its carrier and prize; once sent the parent's page shows its goal and progress, and confirms it or sends it back | ft_Y_21, ft_Y_17, ft_1_26 |
| [d319](game.md#d319) | How loud the game's sounds are is a player's own preference, set on the settings book's Sound page, not with how a piece is learned | ft_1_40 |
| [d320](art.md#d320) | A picture may match its reference as closely as it needs, a single element up to about 95 of 100, and painted places stand at least at 70 of 100 on MI2's quirk, never realistic; only the reference files and their pixels stay out | ft_1_18, ft_1_19, ft_1_24 |
| [d321](art.md#d321) | A few names and titles are set in a display lettering of our own, smooth rather than pixel and painted with depth, in two sets of one broad-pen lettering; the game's name is drawn by hand | ft_1_07, ft_1_08, ft_1_20 |
| [d323](game.md#d323) | The choices a student feels in the middle of play are changed where the play is, not on the Settings screen; a two-hand piece is learned with both hands together and the live tempo is off unless the player chooses otherwise | ft_1_20, ft_1_32, ft_0_16 |
| [d325](game.md#d325) | The curriculum is a core system of four pure models (knowledge and evidence per topic, spaced recall, plans of nodes and links, lessons as a master with variants) that structures and suggests but locks nothing; its first shipped plan is a three-year beginner course | core_14, core_15, core_16, core_17, ft_1_43, ft_1_44, ft_1_45, ft_1_46, ft_1_47, ft_Y_22, ft_1_39 |
| [d326](game.md#d326) | Kiur teaches the shipped theory lessons in at most twelve stoic words a step, naming and pointing rather than describing; words the teacher writes in a lesson show on a plain card marked with the teacher's academic hat, spoken by no character | core_17, ft_1_43, ft_1_39 |
| [d327](play.md#d327) | Recall of what was learned is scheduled by FSRS per card, with the rating derived from the first try and the answer time; playing a piece stays on the evaluator of d139 and gives its topics review credit instead | core_15, core_14, ft_1_46, ft_1_39 |
| [d328](stack.md#d328) | The teacher's lesson studio is a plain DOM and SVG page of the game with ordinary controls in the colours of the teacher's register, drawing the staff and keyboard from the core's own layouts, with perfect-freehand for strokes and dagre for laying out a plan; no framework | ft_1_43, ft_1_44 |
| [d329](game.md#d329) | The student's road and the piece map are one map at the lower left of the student's room: tucked, it shows the next step; pulled out, it shows the whole road, and a piece on it opens that piece's stages. With every step of the road done it opens the stages of the piece on it, and the finished road from there. No chart hangs on the wall | ft_1_45, ft_1_62, ft_1_18 |
| [d332](notation.md#d332) | Every meter has a pulse that is counted and a beam group that our own renderer beams by the common engraving rules, and a tempo stays kept in quarter beats a minute | core_09, core_13, core_01, ft_Y_04 |
| [d333](art.md#d333) | The look and feel of the game rank with its teaching: art is never cut or parked as non-essential, and fine tuning a picture is worth the time it takes | ft_0_13, ft_1_18, ft_1_19 |
| [d334](play.md#d334) | The browser stack is a go on the EZ-220, judged with the standalone spike page `spike.html`; real EZ-220 behaviour is never claimed from a virtual run | ft_0_01, core_01 |
| [d335](game.md#d335) | The game's goal is playing the piano and getting better at it; reading at sight is a supporting tool | ft_1_49, ft_1_32 |
| [d336](game.md#d336) | Key lighting is a help the teacher governs in teaching runs and the player alone governs on standalone pieces; it is off in a teaching run until the teacher offers it, and the student can always switch it off | ft_Y_06, ft_1_32, ft_1_21, core_16 |
| [d337](play.md#d337) | Key lighting exists in the game only where the chosen keyboard can light keys: with an acoustic piano (a microphone) or a keyboard without lights, no screen, text, cost or teacher row mentions it | ft_Y_06, ft_0_06 |
| [d338](art.md#d338) | Two layers decide the look of every text and symbol: the application layer is sharp, the adventure layer on top of it is pixel art | ft_1_48 |
| [d339](workflow.md#d339) | A feature is done only when a student can reach it from the menu, proven by an end-to-end test that starts at the menu, with its criteria met, `npm run check` passing and its docs updated |  |
| [d340](workflow.md#d340) | Threads are sized to the job and restarted after five failed tries; every agent is named and every completion marked |  |
| [d341](play.md#d341) | An acoustic piano is a keyboard heard through the microphone: `MicrophoneKeyboard` joins the merged `KeyboardInput` and sends ordinary key events from `microphone`, and a screen steers it only through `MicrophoneInput` (on and off, the awaited keys) | ft_Y_25, ft_0_06 |
| [d342](game.md#d342) | The admin's character dashboard sets each character's defaults for every player of the device; a player's teacher's cast lies over them field by field | ft_1_50, ft_1_37, ft_Y_26 |
| [d343](game.md#d343) | An exercise is a finite source of XP: each item holds a fixed amount, pays for the step in skill, and is used up once it is known; every session ends in a summary | ft_0_10, ft_0_17, ft_1_10, ft_1_29, ft_1_60 |
| [d344](play.md#d344) | The keyboard's and the computer's delays are measured on the timing lab page, and a measured offset is only proposed: the judge takes none unless the maintainer sets it on the System config page (d368) | ft_Y_27, core_01, ft_1_63 |
| [d345](game.md#d345) | Every errand control works at the power user's desk too, coins included once a parent's phone lets the desk sign them; items a power user sets carry their name, and another's show as theirs | ft_Y_17 |
| [d346](game.md#d346) | A new errand never rings while the student plays, unless a parent turns on ringing over play for that player, or lets that one list take over the screen, which then comes at once | ft_Y_17, ft_1_42 |
| [d347](game.md#d347) | Errand lists can repeat at a time on chosen weekdays, and the desk shows the day's on a clock; the coins and prizes live only in the backpack | ft_Y_17 |
| [d348](play.md#d348) | The metronome is a setting on the admin page with three values: the game's own click (default, d381), keyboard follows the game, game follows the keyboard; the game-led one is built first | core_02, core_01 |
| [d349](workflow.md#d349) | A new musical element, or a change to how notes are judged or drawn, is checked by simulated players over the likely ways of playing it right before it merges | ft_0_08 |
| [d350](game.md#d350) | The piece book is taller than the screen and has no strip: its pages run off the screen's foot, and its order, all pieces and songs are one bookmark that draws out to the right | ft_1_12, ft_1_36 |
| [d351](game.md#d351) | Every character's challenge has something unique to that character, a signature move, and it is built from the game's own trainers and curriculum | ft_1_21, ft_1_22 |
| [d352](game.md#d352) | Each character, or family of characters, stands for one musical concept, and its level is a gradual rise of that concept | ft_1_21, ft_1_22 |
| [d353](game.md#d353) | The world grows through who arrives and what they ask, never through new painted places | ft_1_18, ft_1_21, ft_1_22 |
| [d354](game.md#d354) | The game is four pillars of play on one shared ground: the sandbox, the teacher, concept characters and the adventure, and none needs another to be playable | ft_1_07, ft_1_18, ft_1_21, ft_1_26 |
| [d355](game.md#d355) | Each musical concept has its own ladder of ten to fifty or more small levels, each adding one new thing, shared by the trainers, the concept characters, the teacher's plans and the close-ups | ft_0_17, ft_1_10, ft_1_21, core_14, core_16 |
| [d356](game.md#d356) | XP is the student's own rank, paid for what was hard and for what was learned, never for how many notes | ft_0_10, ft_1_09, ft_1_10, ft_1_13 |
| [d357](workflow.md#d357) | Every report on finished work says progress against the feature's full roadmap, in two to four short bullets |  |
| [d358](game.md#d358) | Phrases, drills and made pieces are instances of one repository of templates, constrained by concepts and read back from written music by reflection | core_08, core_18, ft_0_12 |
| [d359](game.md#d359) | The difficulty scale is pinned by anchor pieces: at every major step a few well-known pieces with an outside grade must land where that grade puts them, and what lands far from its label is examined as an outlier | core_08 |
| [d360](game.md#d360) | The student's level on a concept ladder rises by what was played and is never lowered; a piece above that level pays a bonus | core_22, ft_0_10 |
| [d361](game.md#d361) | All XP goes into one of six skills, each with a level of its own, and the rank is their sum; the concept ladders show inside their skill | ft_0_10, ft_1_79, core_22 |
| [d362](game.md#d362) | The phrase book holds two kinds of pair, a question with its answer and a phrase with how it goes on; the exchange opens from three askable pairs; a piece played well in practice counts beside one learned | core_18, ft_1_21, ft_1_22 |
| [d363](workflow.md#d363) | An agent that leans on a skill for its work proposes the skill's improvements through the coordinator |  |
| [d364](workflow.md#d364) | A new area, or work likely to cost more than about a million tokens or a day, waits for a written search of what already exists |  |
| [d365](game.md#d365) | Jazz comes in as our own building blocks and public-domain tunes; a tune public in the EU but protected in the US, and anything read from transcribed solos, stays on the player's computer | ft_1_58 |
| [d366](game.md#d366) | A teacher can mark a player young: the awaited key then lights after a wait the teacher sets, never sooner for wrong keys, in every practice run; every further help for young players fades by what the student played and ends on the plain staff | ft_1_61, ft_Y_06 |
| [d367](play.md#d367) | Key touch reaches the rules as one number, `loudness` 0 to 1 on every MIDI press, mapped from the raw velocity through the keyboard model's range and then the player's own measured range; no rule reads the raw velocity | core_23, ft_1_60 |
| [d368](stack.md#d368) | The rules' numbers are listed on the System config page by a sweep of the code, and the tunable ones are fields of rules objects that the page's saved values overwrite once when a page starts, kept per computer in `pianor-admin/system-config` | ft_1_63, core_23, core_01 |
| [d369](game.md#d369) | Learn's Pulse layer trains playing in time at the student's own pace, with no click; its medal is how steady the run was, and its prizes are rests and the piece's own time signature | ft_1_64, ft_1_62 |
| [d370](game.md#d370) | The piece book gets three numbered worksets per player in place of one main view, and its own button only moves pieces in and out of them; turning a piece off the whole book is left to the drawers of All pieces | ft_1_65, ft_1_02c, ft_1_12 |
| [d371](game.md#d371) | While a character stands in a scene the student can walk to, the room's lighthouse window on the left wall is open with its curtains blowing and Kiur keeps to its sill; otherwise the window is shut, and he lives about the room by day and sleeps on the bed by night. The open window pressed sends Kiur out, he brings who can be met as pictures to pick from, and he carries the student to the one picked | ft_1_66 |
| [d372](game.md#d372) | Learn's Tempo layer (the autotrainer) comes right after Pulse: the click runs through every pass and the final pass shows the tempo alone after a one-bar count-in; its medal is the lower of the share of the target tempo every bar holds and the final pass's steadiness; the teacher configures every aid and number of it per player, and the target tempo per piece | ft_1_35, ft_1_62 |
| [d373](game.md#d373) | Learn has four stages every piece has (notes, pulse, tempo, performance) and side quests shown only on pieces they fit; Performance plays the whole piece on the strict clock with nothing waiting, counts a run at the medal the player counts from (gold, silver or bronze by accuracy lines that grow with the piece's length, default silver, the teacher's choice over the student's), and counts every stage's slips back to the earlier stage of their cause, where the student can grind them on a screen of proposed loops | ft_1_67, ft_1_68, ft_1_62 |
| [d374](game.md#d374) | The reading ladder grows as branches: a short ladder per five-key hand position from a middle-C trunk, with a passage's reading demand and the student's reading level kept per branch | core_22 |
| [d375](game.md#d375) | A character has a voice: the musical traits of a set of pieces (its own tunes and pieces that fit it), drawn by the phrase generator; its phrases now and then quote one of those pieces, and the character tells its traits and the history and artists of its pieces when asked | ft_1_70, ft_1_22, core_21 |
| [d376](game.md#d376) | Characters move round the island, each drawn to the places that suit it: the fisherman to the water and to nature, ordinary travelers to the village | ft_1_25, ft_1_37, ft_1_22 |
| [d377](game.md#d377) | Characters move to other places when the student has played for about ten minutes, by a schedule that comes from who they are, and some of what they do opens only once the student has met its requirements by playing | ft_1_25, ft_1_24, ft_1_37 |
| [d378](game.md#d378) | A song with several arrangements is one entry of the piece book, and the player switches between its versions after opening it | ft_1_80, ft_1_12, ft_1_65 |
| [d379](game.md#d379) | A song's chords can be seen and played as a backing track, and a player makes backing tracks of their own from a key, progressions and any number of sections; playing along is never judged and pays no XP | ft_1_81, ft_1_58 |
| [d380](game.md#d380) | The band is the student's own: it is not there at the start, the student builds it from the island's characters over the whole game, and in the end conducts it | ft_1_83, ft_1_41 |
| [d381](play.md#d381) | The game's own piano notes and its click sound from the attached keyboard by themselves when the game knows that keyboard can play them (the EZ-220), and from the computer otherwise | ft_0_07, core_02, core_01 |
| [d382](art.md#d382) | A spot seen in more than one view of a place is one record in metres, and every view agrees with it | ft_1_19, ft_1_24 |
| [d383](stack.md#d383) | Keri's weather is drawn by chance with the same odds all year, so no season favours one style of evening and music; the patterns of real past weather and the real weather are options a grown-up chooses | ft_1_14, ft_Y_14 |
| [d384](play.md#d384) | A note's colour means one thing on every play screen: green is right (on the beat, where a clock runs), pale green right only after a wrong key, yellow to orange early or late, red wrong or missed; a note still waited for stays black | core_01, core_13, ft_0_08, ft_1_12, ft_1_29, ft_1_39, ft_1_64 |
| [d385](art.md#d385) | The student has one book: every list the student opens in it is the piece book turned to other pages, with the same place on the screen, bookmarks, cards, rules between rows and page turning | ft_1_12, ft_1_36, ft_1_39 |
| [d386](notation.md#d386) | EU law is the baseline for which music the game may use: a work is free once every writer of it is dead over 70 years. The README says so in a disclaimer and lists what players in the US must know | ft_0_04, ft_1_59, ft_1_58, ft_Y_04 |
| [d387](game.md#d387) | Few characters are out on the island at once, and how many, who and together comes from how well and how often the student plays with them | ft_1_25, ft_1_37, ft_1_82, ft_1_73 |
| [d388](game.md#d388) | There is music wherever a character is, and how rich it is comes from levels; the weather and the hour only choose its theme | ft_1_82, ft_1_41, ft_1_25 |
<!-- /docs:index -->
