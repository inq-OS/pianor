---
title: "Decisions: Stack and code"
---
# Decisions: Stack and code

Platform, libraries, build, hosting, performance and code structure. One entry per decision, oldest first. Index: [DECISIONS.md](DECISIONS.md).

## d001

**The game is a browser app on Web MIDI (Chrome or Edge only), built on Phaser 4 and strict TypeScript, with import boundaries as lint rules.** Features: ft_0_00, ft_0_01.

Web MIDI gives input and output (key lighting), runs on laptop and Android tablet, and needs no install. Versions are those in `package.json` (Phaser 4, Vite, Vitest, ESLint flat config; strict TypeScript typechecked by the native TypeScript 7 compiler, with `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`). Phaser stays confined to `src/game`, so a switch only touches that folder; check v4 docs, not Phaser 3 tutorials. `src/core` may not import Phaser, io, game, tools or DOM/Web MIDI/Web Audio globals; `src/game` may not import io implementations. The canvas size is set by d105 and d110.

Check: untestable: platform choice (Chrome or Edge only); real Web MIDI needs a human on the EZ-220 (`docs/hardware-notes.md`); `eslint.config.js` "src/core must not import Phaser."; `eslint.config.js` "src/io must not import Phaser."; `tsconfig.json` "noUncheckedIndexedAccess"; `tsconfig.json` "exactOptionalPropertyTypes"; `eslint.config.js` "src/core must not import io, game or tools."; `eslint.config.js` "src/game may import io interfaces only, not implementations."

## d065

**Flags and the piece catalogue reach scenes through `GameContext`; a production build offers approved pieces only.** Features: none.

`src/config.ts` is the one config object and only code reading the page address; `src/main.ts` copies flags into `GameContext.flags` and lint keeps `src/game` from importing root files or reading `location`. `PieceCatalogue` (`src/game/pieceCatalogue.ts`) in `GameContext.pieces` serves the pieces; a build carries the drafts too and the catalogue offers them only on the dev server or under a superuser's Drafts bookmark (ft_0_11 rule 5); the ids a build leaves out stay reserved, and dev pages sit behind `import.meta.env.DEV`.

Check: `tools/vite-pieces.test.ts` "ft_0_11.AC4 a production build carries the drafts too, marked as drafts, for a superuser to approve in the book"; `src/game/pieceCatalogue.test.ts` "ft_0_11.AC4 lists the drafts for the Drafts bookmark, finds one to play, and offers a draft approved on this device to every player"; `src/game/pieceCatalogue.test.ts` "still reserves the ids of the pieces the build left out, and those of the dev samples"; `src/game/pieceCatalogue.test.ts` "offers drafts and the dev samples only when built to show drafts"; `src/config.test.ts` "is off in a production build, whatever the address says"

## d068

**Pianor is never hosted: it runs locally, every third-party part is FOSS-licensed, laptops are the target.** Features: ft_0_14.

It runs on the player's own machine or local network; no server of the project serves it, and a release is a zip the player downloads (d240). Code licences MIT, BSD, ISC, Apache-2.0 or MPL-2.0 (GPL-family only if Pianor becomes GPL; its code is MIT); assets CC0, CC-BY or CC-BY-SA credited in `docs/assets.md`; never NC, ND or personal-use licences. Target is a modest laptop at 1920x1080 (1366x768 minimum) in Chrome or Edge, served from `localhost` (a secure context for Web MIDI); PWA install and offline cache wait for tablet support.

Check: untestable: licence and hosting policy (nothing deployed, FOSS-only parts), checked by the maintainer and by review; `tools/start-local/browser.test.ts` covers only the local window

## d070

**Scene flow: screens are modules, start switches, overlays push and return a typed result, input goes through intents.** Features: ft_Y_13.

A screen is one scene class plus its `src/game/<area>/` folder; screens meet only through `src/game/scenes.ts` and `GameContext`. `startScene` switches mode; an overlay (dialog, pause, confirmation) is pushed with `openOverlay(key, data)`, which pauses the caller and resolves with a typed `SceneResult` or `cancelled` (Esc and Back). Screens react to intents (`up`, `down`, `left`, `right`, `confirm`, `back`), so piano keys can drive them later; rules stay in `src/core`.

Check: `src/game/scenes.test.ts` "ft_1_15.AC3 launches the overlay, pauses the caller, and resolves with the result once the caller is resumed"; `src/game/scenes.test.ts` "ft_1_15.AC3 resolves cancelled when the overlay goes away without a choice (Esc, shutdown)"

## d077

**The pure piece compiler and linter live in src/core/piece; tools/piece keeps the CLIs and file access.** Features: ft_0_03, ft_0_04, core_08, ft_1_02b.

The compiler, linter, difficulty, diagnostics, level table, status and check modules sit in `src/core/piece/` under core's rules (no Phaser, DOM, io, game, tools or Node APIs) and coverage gate. Core reads no content files: callers pass the closed style list and the level table. `tools/piece/` keeps the CLIs, file access, the preview server API and the disk-reading tests; the browser already runs the compiler (editor, preview page).

Check: `eslint.config.js` "src/core is pure: no Node APIs. File access belongs in tools/ (the piece CLIs) or src/io."; `eslint.config.js` "src/core must stay pure: no DOM, Web MIDI or Web Audio."

## d105

**A browser window plays; the size line shows only when the window cannot hold the tested layout.** Features: ft_0_13, ft_0_14.

One tested size: the full screen of a modest laptop at 1920x1080, 1536x864 CSS pixels at `devicePixelRatio` 1.25 (1920x1080 physical); fit, layout and screenshot tests run only there, plus a guard spec at small windows. Every screen is laid out for at least the tested art area (`FRAME_MIN`, `src/core/layout/frame.ts`) at the largest whole zoom that fits; the one-line guard, string key `screen.tooSmall` ("TEE MIND SUUREMAKS + F11!"), shows only when the window cannot hold that area at 2x (`frameFits`). `npm run start:local` opens full screen; `?anysize=1` turns the guard off. The area is 320 x 180 layout cells, and the guard needs the 640 x 360 canvas at 1x (d110).

Check: `src/core/layout/frame.test.ts` "gives every window at least the layout area of a 1920x1080 full screen, 320 x 180 cells, by a smaller zoom (d105, d110)"; `src/core/layout/frame.test.ts` "plays in any window that holds the art canvas at 1x (2x per cell) or more"; `tests/e2e/screen-guard.spec.ts` "a window too small to play in shows only the line asking for F11, and the game waits until it is big again"; `tests/e2e/screen-guard.spec.ts` "?anysize=1 lets a developer play in a window of any size"; `tools/start-local/browser.test.ts` "opens the game as its own full-screen app window with its own profile"

## d127

**The scenery moves whatever the operating system says; only the game's own switch stands it still.** Features: ft_1_08, ft_1_17, ft_1_19.

The game does not read `prefers-reduced-motion`; `motionAllowed()` (`src/game/motion.ts`) is true unless `config.theme.reducedMotion` is set by the page switch `?motion=still` (also in a production build, handed over once by `setSceneryStill` in `src/main.ts`), and then the first frame shows. AX-3 provisional: a player who needs less motion gets a per-player saved setting later, not the system's switch. Why: an operating system's reduced-motion setting can be on for reasons other than the player's need, which froze the scenery.

Check: `src/game/motion.test.ts` "moves by default, whatever the operating system says about motion (d127)"; `src/game/motion.test.ts` "stands still only when the game is told to"

## d137

**Scenes are `SceneData` files run by one `AdventureScene` on a world base scene, with actors, scripts and map walkers.** Features: ft_1_24, ft_1_19.

A scene is a `SceneData` file (picture, hotspots, standing places, exits, music tie); `AdventureScene` runs any of them, so a new scene is content plus a picture. It sits on a world base scene with sprites at the fine grid (d110), not `PixelScene`'s full redraw, because actors animate. Actors are `ActorDef`s (idle, talk, play, listen, walk; no art means a labelled box), short moments are `Script`s run by a pure interpreter, and pathfinding is the shortest way over drawn lines: the paths of the map, and in a scene its `ground` (one without a ground has nobody walking). Pictures and actors load with their scene.

Check: `src/core/scene/actorRuntime.test.ts` "ft_1_24.AC3 a missing state falls back to idle"; `src/core/scene/actorRuntime.test.ts` "ft_1_24.AC3 takes exactly one of a sheet and a template"; `src/core/scene/scriptRunner.test.ts` "ft_1_24.AC6 walks an actor to a place at the walking speed, in the walk state, scale growing on the way"

## d143

**Painted pictures load per picture and hour when a scene shows them, as packed text in their own files.** Features: ft_1_24.

`virtual:keri-pictures` (`tools/vite-keri.ts`) is a table of loaders; each picture at each hour is its own module `virtual:keri-pictures/<picture>-<hour>`, built into its own file. `src/game/ui/pixel/keri/keriPictures.ts` loads on first ask (`loadedOnce` in `pack.ts`) and a scene asks with `PixelScene.loaded`, showing a three-dot loading view meanwhile; the main menu preloads the room at the current hour. Packed text stays over PNG (within 1 % on the wire, no canvas needed, one format); this cut the game file from 8.07 MB to 0.63 MB.

Check: `src/game/ui/pixel/pack.test.ts` "ft_1_18.AC3 every picture comes back as it went in: nothing, one pixel, noise, long runs and far repeats"; `src/game/ui/pixel/pack.test.ts` "ft_1_24.AC7 a picture is not there until it is loaded, then unpacked once and the same one after"

## d238

**A dependency is added only when the platform API cannot do the job, with a permissive licence and a row in `docs/dependencies.md` giving the reason; MIDI stays the raw Web MIDI API with no wrapper library.** Features: none.

MIT, BSD or Apache preferred, GPL only if the project were GPL (CLAUDE.md Stack and Working agreements, d026, d068).

Check: untestable: a review rule for dependencies, checked against docs/dependencies.md by the reviewer and the maintainer

## d239

**Content (pieces, characters, conversations, the curriculum, rules) is JSON or ABC data in `content/`, validated by zod schemas, and adding content needs no engine code change.** Features: none.

Thin engine, fat data (`docs/futureproofing.md` section 3, CLAUDE.md Architecture rules); each content file is parsed by its schema in a test.

Check: `src/core/progression/modifiers.test.ts` "loads and validates the shipped table"; `tools/piece/compile.test.ts` "builds every piece into <id>.chart.json that the game can load"

## d240

**A release is a Windows zip made from a clean clone with no `private/` folder, holding the production build with approved pieces only and no personal data; the maintainer publishes it.** Features: ft_0_14.

`bash tools/release/pack.sh <version>` refuses where `private/` exists; the zip carries nothing from `private/` and no saves, a new install makes no player, the launcher is started once on Windows by a person, and the GitHub release is made as a draft (`docs/release.md`).

Check: `tools/release/pack.test.ts` "refuses a checkout with a private folder and builds without private pieces"; `tools/release/pack.test.ts` "leaves out the hardware check page and its script, and packs with zip or PowerShell"

## d315

**The phone pages of the home port (errands, the teacher's phone) are for the household on the home network only, the teacher's phone is the parent's for now, and their security model is a must: every control in `docs/home-network-security.md` has a test or a human check before the feature counts as done.** Features: ft_Y_17, ft_Y_18, ft_Y_19.

The key never travels over the Wi-Fi (signed calls, then encrypted bodies), the home file is checked on every read and write, refused calls are logged, and the coin history is checked against the phone's own copy. Importing pieces for the student is the manager's job on the laptop, in a plain page with no game around it, aiming for 80 percent of bars right from the reading and the rest fixed by hand.

Check: `tools/home/protocol.test.ts` "ft_Y_17.AC2 the home port serves nothing of the game, and the book only with the key"

## d328

**The teacher's lesson studio is a plain DOM and SVG page of the game with ordinary controls in the colours of the teacher's register, drawing the staff and keyboard from the core's own layouts, with perfect-freehand for strokes and dagre for laying out a plan; no framework.** Features: ft_1_43, ft_1_44.

An editor of boxes, links, text and strokes is far simpler on the page than in Phaser, and the core layouts keep it showing what the game shows. Both libraries are MIT and small; tldraw (not a free licence), JointJS (MPL) and elkjs (EPL) are left out by d026.

Check: `tests/e2e/studio.spec.ts` "ft_1_43.AC2 a lesson written in the studio plays in the lesson screen as written"

## d368

**The rules' numbers are listed on the System config page by a sweep of the code, and the tunable ones are fields of rules objects that the page's saved values overwrite once when a page starts, kept per computer in `pianor-admin/system-config`.** Features: ft_1_63, core_23, core_01.

Like a calibration table loaded from flash at boot: the code keeps the defaults, the record (schema version 1) keeps only what differs, and `applyTunables` writes it into the objects before any rule runs, skipping a value that is unknown, not a number or out of bounds. A tunable's field is read at call time and never copied into another constant at load, so every rule sees the value without passing it down. The sweep lists every exported capitals constant of numbers in `src/core` and `src/io` read-only, so nothing has to be added to a list for the page to show it; making one tunable is a `fieldsOf` block in `src/core/system/tunables.ts` with bounds, a note and read-only context. The keyboard's delay (`MIDI_LATENCY.lateMs`, 0 by default) is taken off real MIDI keys at the input. Because a tuned value is costly to lose, every save keeps the record it replaces in the browser and a copy on disk through the game's own server, and the record exports and imports as a file. A change is first tried live in the running game (the tabs hear it on a `BroadcastChannel`) and saved only on an answer; unanswered after 15 minutes and 60 seconds it reverts, so a wrong value is never kept by accident.

Check: `src/core/system/system.test.ts` "ft_1_63.AC1 writes stored values in at start, reports the ones it refuses, and keeps the rest at the code value"

## d383

**Keri's weather is drawn by chance with the same odds all year, so no season favours one style of evening and music; the patterns of real past weather and the real weather are options a grown-up chooses.** Features: ft_1_14, ft_Y_14.

`WEATHER_RULES.source` on the System config page: 0 the even draw, 1 the patterns by month out of open records (`npm run weather:climate` writes their table into the code), 2 the real weather, an experiment. A drawn day is the same on every computer. Only at 2 does the game go on the internet: it asks Open-Meteo once as it starts, with the place set there (the lighthouse's at first) to a tenth of a degree, so that it names no house, and nothing of the players, and without an answer within two seconds the even draw stands. The service is free for non-commercial use, which this game is; its data are CC BY 4.0 and none are kept or shipped, so no asset of the game has a non-commercial licence.

Check: `src/core/sky/climate.test.ts` "ft_1_14.AC11 unless a grown-up chose otherwise, no month has more storms, rain or calm than another"; `src/io/weather/onlineWeather.test.ts` "ft_1_14.AC12 no internet, a refusal and a strange answer give no days and no error"
