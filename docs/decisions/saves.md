---
title: "Decisions: Saves and formats"
---
# Decisions: Saves and formats

Save format, storage, profiles and migrations. One entry per decision, oldest first. Index: [DECISIONS.md](DECISIONS.md).

## d021

**Progression is an event-sourced attempt log with XP numbers in `content/curriculum/progression.json`; trainer XP is kept beside it.** Features: ft_0_10, ft_0_15, ft_0_17.

A profile is `{ schemaVersion, id, name, createdAt, attempts[] }`; totals, level and per-piece records are folded from the log, so rule changes never rewrite history. The XP rules, thresholds and levels are the numbers in `progression.json`; nothing lowers XP and no piece is locked by level (d098). `trainerXp` is a non-negative whole number, the XP of the trainers and lessons, and the optional `xpCarry` keeps the fraction not yet whole (d356); `deriveProgress` adds it to the total, it is never taken away and raises no level-up event (profile v15). Storage is the async `KeyValueStore`, one key per player and document (d136) plus an active pointer; an unreadable save is copied to `pianor/v1/corrupt/...` before replacing and a newer-version save is reported, never migrated. Several players per device; JSON export and import never overwrites when importing as new.

Check: `src/core/progression/xp.test.ts` "first time, perfect: completion 20 + accuracy 30 + first-time bonus 20"; `src/core/progression/xp.test.ts` "starts at level 1 and moves up exactly at each threshold"; `src/core/progression/xp.test.ts` "refuses a table that does not start at 0, does not increase, or discounts hints too much"; `tests/progression/repository.test.ts` "copies an unreadable save aside before anything can replace it, and says what was wrong"; `src/core/progression/trainerXp.test.ts` "adds up over several right names and never lowers the total"; `src/core/progression/trainerXp.test.ts` "ignores negative amounts: XP is never taken away"

## d058

**Profile settings added by save bumps: `pieces.hidden` (v6), `keyboard.onScreen` (v9), `barNumbers.mode` (v10), `noteNaming`, `staffGap` and `keyLights` (v11).** Features: ft_1_02c, ft_Y_12, ft_0_16, ft_0_17, ft_Y_06, core_03.

Each is a field of `settings` with a default that keeps what an older player had, set by its migration step (fixtures in `tests/fixtures/saves/`). Pieces: `hidden: string[]`, default empty; the last piece that is on cannot be turned off (`core/progression/pieceSwitch.ts`). Keyboard: `onScreen` default on, kept in the save but driving nothing: the on-screen keyboard is hidden at the start of every visit and switched per visit (d099). Bar numbers: `off` (default), `first`, `every2`, `every4`, counted over the whole piece (`barNumbersToShow`). `noteNaming` `"B"` or `"H"`, `staffGap` `"wide"` or `"short"`, `keyLights` `{ enabled, afterWrong: 0 to 3 }`, defaults `"B"`, `"wide"`, off.

Check: `src/core/progression/pieceSwitch.test.ts` "off hides that piece only, and on brings it back"; `src/core/progression/migrate.test.ts` "ft_1_02c.AC2: migrates a v5 save on: everything kept, and every piece on (nothing turned off)"; `tests/progression/profile-service.test.ts` "ft_1_02c.AC3: the last piece that is on cannot be turned off"; `src/core/progression/migrate.test.ts` "ft_Y_12.AC3: migrates a v8 save to v9: everything kept, and the on-screen keyboard shown (the keys the player had)"; `tests/e2e/onscreen-keyboard.spec.ts` "ft_Y_12.AC4: with the piano hidden the virtual EZ-220 still plays a piece to the results screen"; `src/core/layout/barNumbers.test.ts` "every 2nd shows bars 1, 3, 5 ... and every 4th bars 1, 5, 9 ..."; `src/core/progression/migrate.test.ts` "ft_0_16.AC7: migrates a v9 save to v10: everything kept, and no bar numbers (the staff the player had)"; `src/core/progression/migrate.test.ts` "ft_0_17 / ft_Y_06: migrates a v10 save to v11: everything kept, and the defaults B, wide and key lights off"; `src/core/progression/migrate.test.ts` "ft_0_17 / ft_Y_06: every older save arrives with the v11 defaults, and chosen values are kept or refused when out of range"

## d059

**Every attempt stores per-note timing scores in `noteTimings` (v12) and the ids of the helps in force in `helps` (v13).** Features: core_01, core_07.

`noteTimings: { note, score }[]` has the note index in the piece and a score 0 to 100 or `null` for missed or untimed, kept beside `result.timing` because timing cannot be rebuilt later. `helps` lists help ids from `content/curriculum/modifiers.json` (`HELP_IDS`), each at most once: ids, not factors, so tuning the table never rewrites past plays, and awarded XP stays in the attempt's `xp`. Old and Wait attempts get empty lists (full difficulty).

Check: `src/core/progression/noteTiming.test.ts` "migrates a v11 save to v12: every attempt gets an empty noteTimings list, everything else is kept, the input is not changed"; `src/core/progression/helpsRecord.test.ts` "migrates a v12 save to v13: every attempt gets helps: [] (full difficulty), everything else is kept, the input is not changed"; `src/core/progression/helpsRecord.test.ts` "migrating twice gives the same save"

## d064

**Save migration steps write frozen literals, never today's defaults.** Features: none.

Each step in `src/core/progression/migrate.ts` writes the literal values that were the default for its version and imports no default object or builder, so a changed default affects new players only and a different value for old saves needs a new version. `migrate.golden.test.ts` runs every step on its fixture (`tests/fixtures/saves/`) against a frozen file in `tests/fixtures/saves/steps/` (never regenerated once released) and checks that changing every default changes nothing; exception: step 0 to 1 replays old attempts through the XP rules.

Check: `src/core/progression/migrate.golden.test.ts` "each step turns the fixture of its version into the same save as when it was written"; `src/core/progression/migrate.golden.test.ts` "changing a default today does not change what an old save migrates to"

## d069

**One shared save-format bump per round: the first pull request to land owns the version.** Features: core_04.

All save changes in flight together to one save document (d136) share one step of that document's version and one migration step (fixed values, d064); later pull requests add fields to it while the version has not reached a release the player uses, and an additive optional field with a default needs no bump. A bumping PR says `[save]` in its title.

Check: untestable: process rule for agents and the maintainer on how a save-format round is shared (the `[save]` title)

## d080

**Saves live in IndexedDB behind KeyValueStore, copied once from localStorage.** Features: none.

`IndexedDbStore` (`src/io/storage/IndexedDbStore.ts`, no dependency) implements `KeyValueStore`; fallbacks are localStorage, then memory. On start `moveSaves` copies every `pianor/` key, reads each back and compares, writes a marker key last, then clears the old keys; a failure before the marker leaves localStorage in use and retries next start. `navigator.storage.persist()` is requested once. localStorage's 5 MB limit made `setItem` fail silently.

Check: `tests/storage/moveSaves.test.ts` "copies every pianor/ key, checks it reads back, then clears the old keys"; `tests/storage/moveSaves.test.ts` "on a failed copy leaves localStorage untouched and marks nothing as moved, so the next start tries again"; `tests/storage/moveSaves.test.ts` "does nothing again once it has moved, so a second start does not copy old data over new saves"; `tests/storage/IndexedDbStore.test.ts` "rejects when the browser refuses to open the database, so the game can fall back"

## d092

**Profile v16 adds the practice log, one list of per-bar plays.** Features: core_10.

`practice: { bars: BarPlay[] }` sits next to `attempts`; a `BarPlay` holds time, piece, 0-based bar in the piece, notes and first-try count, the Tempo timing score (null in Wait mode), mode, tempo percent, the section range (null for a whole piece) and misses by `(tick in bar, track, midi)`. Heat, progress graph, weakest sections, proposed start tempo and part stars are folds over it and no derived number is stored; piece stats still fold `attempts` only. At most 600 bar plays per piece are kept, oldest dropped first. Migration 15 to 16 sets an empty log; fixtures `tests/fixtures/saves/steps/profile.v15-to-v16.json` and `profile.v16.json`. The log is the `practiceLog` document (d136).

Check: `src/core/progression/migrate.test.ts` "a v15 save migrates to the current version with an empty practice log, everything else kept, and migrating twice gives the same save"; `src/core/progression/practiceLog.test.ts` "returns only the bar plays of the piece, in the order they were kept"

## d136

**A player's save is five documents (profile, practiceLog, world, curriculum, knowledge), each with its own version and migrations.** Features: core_11, core_14.

Each document has its own `schemaVersion`, frozen migration steps and golden tests, and is read and written alone through `KeyValueStore` (d080). A change migrates only its document; d069's shared bump applies per document and per stage. The move from the old single record (frozen at version 17) runs once, writes the first four and leaves the old record untouched until the next release (core_11). Profile version 2 holds the finished tugs as tug records (ft_1_21.AC9). Contract: `SaveDocument` in `docs/architect/program-characters-teacher.md`.

Check: `tests/progression/saveDocuments.test.ts` "core_14.AC6 names the five documents, the profile at version 2 with one step and the others (knowledge among them) at version 1 with none"; `tests/progression/saveDocuments.test.ts` "core_14.AC6 golden: each current fixture reads and writes back byte for byte"; `tests/progression/saveDocuments.test.ts` "refuses a document from a newer game, broken JSON and a wrong shape with a reason, never by throwing from readDocument"

## d158

**A damaged save never hides a player without a word.** Features: core_11.

A missing or unreadable practice log is copied aside and the player loads with an empty log (the bar history is the least of the save); a damaged profile document is copied aside and its player is still written on the main menu, greyed and not playable, with the reason in its tooltip. Chosen because break-the-game testers found players vanishing on a damaged save; repairing a copy from `pianor/v1/corrupt/` stays a hand job.

Check: `tests/progression/saveDocuments.test.ts` "a damaged practice log is copied aside and the player loads with an empty log, the other documents untouched"; `tests/progression/saveDocuments.test.ts` "a damaged profile document is reported and copied aside"

## d159

**One player in one window at a time.** Features: core_11.

Each window claims the player it opens with the browser's Web Locks (`pianor-player-<id>`, `src/io/storage/playerLock.ts`); a second window that picks the same player stays on the main menu and says it is open in another window, and any write from a window without the claim is refused (`ProfileService.persist` returns false). A player a window starts on, makes or imports is claimed at once; picking another player or closing the window frees the claim. Deleting the open player moves to the first other player the window can have, and is refused when every other is open elsewhere. Not guarded: an admin import that replaces a player open in another window. Without Web Locks every claim is granted. Merging two windows' progress was not chosen (AX-3).

Check: `tests/progression/profile-service.test.ts` "a player open in one window cannot be opened in another, and nothing is written there"; `tests/progression/profile-service.test.ts` "a window that never claimed its player writes nothing over the window that has it"; `tests/progression/profile-service.test.ts` "deleting the open player is refused, changing nothing, when every other player is open in another window (review of d159)"; `tests/progression/profile-service.test.ts` "a window that leaves a player frees it for the other"

## d241

**Every persisted or loaded format (chart, piece meta, save documents, content) has a `schemaVersion` and a tested migration from every older version.** Features: none.

A schema field added without a migration test fails review; the formats, versions and tests are listed in `docs/architecture/schemas.md`, and a content file whose version is not the code's fails (`docs/testing.md` section 4, d064, d136).

Check: `tools/docs/schemaVersions.test.ts` "fails on a missing file and on a content file whose version is not the code"; `src/core/progression/migrate.test.ts` "every fixture, from v0 to v17, reaches the current version"

## d242

**Player data stays on the device with no accounts, exports and imports as JSON, and any sync is treated first as a children's-data privacy question.** Features: none.

Saves are profile-scoped documents with an attempt log behind the `KeyValueStore` seam (d080, d136); consent and minimal data come before any technical design of sync (`docs/futureproofing.md` section 1.5, d068).

Check: untestable: a policy for future work; nothing syncs today

## d243

**The hand-zone setting is a list of zones, so another instrument later needs no save change.** Features: none.

A design rule from `docs/architect/roadmap.md` for when the setting is built.

Check: untestable: a review condition: the pull request that adds the hand-zone setting to the save fails review unless the setting is a list of zones

## d244

**Saves belong to the browser and the address the game is served from, so each address keeps its own players; a player moves between them only by the admin page's export and import, and missing players are first a question of address.** Features: ft_1_07, core_11.

The dev server and `npm run start:local` (`http://127.0.0.1:4173`) are different addresses with different stores; an export carries every save document of the player and an import refuses a newer version of any of them (ft_1_07.AC6, core_11.AC3). When players seem missing, ask which address the game was opened on first; never delete or overwrite saves to fix it.

Check: `tests/progression/saveDocuments.test.ts` "export then import on another device gives the same documents, byte for byte"; `tests/progression/saveDocuments.test.ts` "refuses an export with any document newer than this game, with a plain message, and stores nothing"
