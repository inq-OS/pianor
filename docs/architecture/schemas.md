# Persisted formats and their schema versions

Every format the game writes or reads has a `schemaVersion` ([futureproofing](../futureproofing.md) 1.1, [testing](../testing.md) section 4). The table below lists everything the game writes on a device, and the main content files, with the version this build reads and writes, where that number is held, and the migration that moves an older copy forward. It is like a register map of the save and content layouts: one place to look before a bump.

**The table is generated** from the code by `npm run docs:index` (`tools/docs/schemaVersions.ts`). A bump changes the number here, so `npm run docs:check` fails until the index is regenerated, and two pull requests that bump the same format clash in this file as well as in the code. That is the point of [d069](../decisions/saves.md#d069)'s one shared bump per round: when you bump a format, look here first for an open pull request that bumps it too. The check also fails when a named file is missing or when a committed content file's own `schemaVersion` is not the one the code reads.

A new format gets a row in `PERSISTED_FORMATS` in `tools/docs/schemaVersions.ts`; nothing else needs to change by hand.

<!-- docs:schema-versions -->
| Format | Where | Version | Held by | Migration | Migration test |
|---|---|---|---|---|---|
| Save document `profile` | browser storage, one a player | 2 | `profileDocument` in `src/core/save/documents.ts` | `src/core/save/documents.ts` | `tests/progression/saveDocuments.test.ts` |
| Save document `practiceLog` | browser storage, one a player | 1 | `practiceLogDocument` in `src/core/save/documents.ts` | `src/core/save/documents.ts` | `tests/progression/saveDocuments.test.ts` |
| Save document `world` | browser storage, one a player | 1 | `worldDocument` in `src/core/save/documents.ts` | `src/core/save/documents.ts` | `tests/progression/saveDocuments.test.ts` |
| Save document `curriculum` | browser storage, one a player | 1 | `curriculumDocument` in `src/core/save/documents.ts` | `src/core/save/documents.ts` | `tests/progression/saveDocuments.test.ts` |
| Save document `knowledge` | browser storage, one a player | 1 | `knowledgeDocument` in `src/core/save/documents.ts` | `src/core/save/documents.ts` | `tests/progression/saveDocuments.test.ts` |
| Save document `studio` | browser storage, one a device | 1 | `studioDocument` in `src/core/save/documents.ts` | `src/core/save/documents.ts` | `tests/progression/saveDocuments.test.ts` |
| Whole profile record (before the documents; frozen, never bumped) | browser storage, old saves and exports | 17 | `PROFILE_SCHEMA_VERSION` in `src/core/progression/profile.ts` | `src/core/progression/migrate.ts` | `src/core/progression/migrate.test.ts` |
| Chart | `build/charts/*.chart.json`, `content/dev/charts/` | 2 | `CHART_SCHEMA_VERSION` in `src/core/chart/schema.ts` | `src/core/chart/migrate.ts` | `src/core/chart/migrate.test.ts` |
| Piece meta | `content/pieces/*/piece.meta.json` | 1 | `pieceMetaSchema` in `src/core/chart/schema.ts` | none yet | none yet |
| Piece file (editor export) | `*.pianor-piece.json` files a person saves | 3 | `PIECE_FILE_VERSION` in `src/core/editor/pieceFile.ts` | `src/core/editor/migrate.ts` | `src/core/editor/pieceFile.test.ts` |
| Home state file (errands from home) | `home.json` in Pianor's own folder | 1 | `HOME_FILE_VERSION` in `src/core/errands/homeFile.ts` | `src/core/errands/homeFile.ts` | `src/core/errands/homeFile.test.ts` |
| System config record | browser storage (`pianor-admin/system-config`) | 1 | `SYSTEM_CONFIG_SCHEMA_VERSION` in `src/core/system/systemConfig.ts` | none yet | none yet |
| Own piece record (editor) | browser storage | 2 | `OWN_PIECE_FORMAT` in `src/game/editor/OwnPieces.ts` | `src/core/editor/migrate.ts` | `tests/editor/ownPieceFormat.test.ts` |
| Own song record | browser storage | 1 | `OWN_SONG_FORMAT` in `src/game/OwnSongs.ts` | none yet | none yet |
| Player export file | the JSON a person saves as a backup | 2 | `EXPORT_VERSION` in `src/core/progression/repository.ts` | `src/core/progression/repository.ts` | `tests/progression/repository.test.ts` |
| Piece approvals | browser storage, one a device | 1 | `APPROVALS_SCHEMA_VERSION` in `src/core/piece/approvals.ts` | none yet | none yet |
| Generator workbench marks | browser storage, one a device | 1 | `BENCH_MARKS_SCHEMA_VERSION` in `src/core/templates/bench.ts` | none yet | none yet |
| System config trial | browser storage, one a device | 1 | `SYSTEM_TRIAL_SCHEMA_VERSION` in `src/core/system/trial.ts` | none yet | none yet |
| Admin settings | browser storage, one a device | 2 | `ADMIN_SETTINGS_SCHEMA_VERSION` in `src/core/admin/adminSettings.ts` | `src/core/admin/adminSettings.ts` | `src/core/admin/adminSettings.test.ts` |
| Admin and teacher passwords | browser storage, one a device | 1 | `ADMIN_RECORD_VERSION` in `src/core/admin/adminRecord.ts` | none yet | none yet |
| Players' passwords | browser storage, one a device | 1 | `PROFILE_LOCKS_VERSION` in `src/core/admin/profileLocks.ts` | none yet | none yet |
| Power users | browser storage, one a device | 1 | `POWER_USERS_SCHEMA_VERSION` in `src/core/admin/powerUsers.ts` | none yet | none yet |
| Cast defaults | browser storage, one a device | 1 | `CAST_DEFAULTS_SCHEMA_VERSION` in `src/core/admin/castDefaults.ts` | none yet | none yet |
| Piece maker preferences | browser storage, one a device | 1 | `ENTRY_PREFS_VERSION` in `src/core/editor/entryPrefs.ts` | none yet | none yet |
| Timing lab runs | browser storage, one a device | 1 | `DELAY_RUNS_SCHEMA_VERSION` in `src/core/timing/delays.ts` | none yet | none yet |
| MIDI timing log | browser storage and `logs/playlogs/` | 2 | `LOG_SESSION_SCHEMA_VERSION` in `src/core/timing/logFile.ts` | `src/core/timing/logFile.ts` | `src/core/timing/logFile.test.ts` |
| Level table | `content/curriculum/levels.json` | 1 | `levelsFileSchema` in `src/core/chart/schema.ts` | none yet | none yet |
| Progression | `content/curriculum/progression.json` | 1 | `progressionConfigSchema` in `src/core/progression/config.ts` | none yet | none yet |
| Level modifiers | `content/curriculum/modifiers.json` | 1 | `modifierTableSchema` in `src/core/progression/modifiers.ts` | none yet | none yet |
| XP bank | `content/curriculum/xpBank.json` | 1 | `xpBankConfigSchema` in `src/core/scoring/xpBankContent.ts` | none yet | none yet |
| Trainer steps | `content/trainer/steps.json` | 1 | `trainerStepsSchema` in `src/core/trainer/steps.ts` | none yet | none yet |
| Trainer topics | `content/curriculum/trainer-topics.json` | 1 | `trainerTopicsSchema` in `src/core/knowledge/trainerTopics.ts` | none yet | none yet |
| Piece topics | `content/curriculum/piece-topics.json` | 1 | `pieceTopicsSchema` in `src/core/knowledge/pieceTopics.ts` | none yet | none yet |
| Mastery ladder | `content/curriculum/knowledge.json` | 1 | `ladderRulesSchema` in `src/core/knowledge/ladder.ts` | none yet | none yet |
| Skill axes | `content/curriculum/skills.json` | 1 | `skillTableSchema` in `src/core/knowledge/skills.ts` | none yet | none yet |
| Ear levels | `content/trainer/ear-levels.json` | 1 | `earLevelsSchema` in `src/core/trainer/earLevels.ts` | none yet | none yet |
| Songs of the colour row | `content/young/songs.json` | 1 | `songsFileSchema` in `src/core/young/songs.ts` | none yet | none yet |
| Backing progressions | `content/backing/progressions.json` | 1 | `progressionsSchema` in `src/core/backing/track.ts` | none yet | none yet |
| Tunes in a style | `content/styles/tunes.json` | 1 | `styleTunesSchema` in `src/core/band/styleTune.ts` | none yet | none yet |
| Solo phrases | `content/solo/jazz-cells.json` | 1 | `cellsSchema` in `src/core/solo/cells.ts` | none yet | none yet |
| Phrases of a style | `content/solo/manouche-cells.json`, `cool-cells.json`, `blues-cells.json`, `waltz-cells.json` | 1 | `cellsSchema` in `src/core/solo/cells.ts` | none yet | none yet |
| Chords of a style's tunes | `content/solo/style-forms.json` | 1 | `chorusFormsSchema` in `src/core/solo/chorus.ts` | none yet | none yet |
| Backing track | the player's profile (`backings`) | 1 | `backingTrackSchema` in `src/core/backing/track.ts` | none yet | none yet |
| Band tune meta | `content/band/*/tune.meta.json` | 1 | `bandTuneMetaSchema` in `src/core/band/tune.ts` | none yet | none yet |
| Bird calls | `content/band/bird-calls.json` | 1 | `birdCallsSchema` in `src/core/band/birdCall.ts` | none yet | none yet |
| Questions to answer | `content/band/questions.json` | 1 | `questionsSchema` in `src/core/band/answerRound.ts` | none yet | none yet |
| Band musicians | `content/band/musicians.json` | 1 | `musiciansSchema` in `src/core/band/persuade.ts` | none yet | none yet |
| Piece styles | `content/pieces/styles.json` | 1 | `styleListSchema` in `src/core/properties/styles.ts` | none yet | none yet |
| World model of Keri | `content/world/keri.json` | 1 | `worldSchema` in `src/core/world/world.ts` | none yet | none yet |
| Scene | `content/scenes/*.json` | 1 | `sceneDataSchema` in `src/core/scene/scene.ts` | none yet | none yet |
| Part of the story | `content/story/*.story` | 1 | `STORY_VERSION` in `src/core/story/model.ts` | none yet | none yet |
| Actor | `content/actors/*.json` | 1 | `actorDefSchema` in `src/core/scene/actor.ts` | none yet | none yet |
| Script | `content/scripts/*.json` | 1 | `scriptSchema` in `src/core/scene/script.ts` | none yet | none yet |
| Character | `content/characters/*.json` | 1 | `characterDefSchema` in `src/core/character/character.ts` | none yet | none yet |
| Conversation | `content/conversations/*.json` | 1 | `conversationSchema` in `src/core/dialogue/conversation.ts` | none yet | none yet |
| Autoplay scenarios (dev) | `content/dev/scenarios.json` | 1 | `scenarioFileSchema` in `src/dev/autoplay/scenario.ts` | none yet | none yet |
<!-- /docs:schema-versions -->

"none yet" means the format is still at its first version. A committed content file past version 1 has no migration because nobody holds an old copy of it: the bump rewrites the file in the same pull request. Save data, own pieces and piece files live outside the repository (in the browser or in a person's files), so each of their versions needs a migration and a test that reads a fixture of the old version.
