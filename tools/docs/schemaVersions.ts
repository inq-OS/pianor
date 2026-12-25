/**
 * `docs:schema-versions`: one row per persisted or loaded format with its current `schemaVersion`, read from the code. A bump
 * changes the rendered table, so `npm run docs:check` fails until `npm run docs:index` has rewritten it, and two pull requests
 * that bump the same format clash in the doc as well as in the code (d069: one shared bump per round).
 */
import { z } from 'zod';
import { styleTunesSchema } from '../../src/core/band/styleTune.ts';
import { backingTrackSchema, progressionsSchema } from '../../src/core/backing/track.ts';
import { cellsSchema } from '../../src/core/solo/cells.ts';
import { chorusFormsSchema } from '../../src/core/solo/chorus.ts';
import { questionsSchema } from '../../src/core/band/answerRound.ts';
import { birdCallsSchema } from '../../src/core/band/birdCall.ts';
import { musiciansSchema } from '../../src/core/band/persuade.ts';
import { songsFileSchema } from '../../src/core/young/songs.ts';
import { bandTuneMetaSchema } from '../../src/core/band/tune.ts';
import { scenarioFileSchema } from '../../src/dev/autoplay/scenario.ts';
import { CHART_SCHEMA_VERSION, levelsFileSchema, pieceMetaSchema } from '../../src/core/chart/index.ts';
import { PIECE_FILE_VERSION } from '../../src/core/editor/pieceFile.ts';
import { HOME_FILE_VERSION } from '../../src/core/errands/homeFile.ts';
import { SYSTEM_CONFIG_SCHEMA_VERSION } from '../../src/core/system/systemConfig.ts';
import { progressionConfigSchema } from '../../src/core/progression/config.ts';
import { modifierTableSchema } from '../../src/core/progression/modifiers.ts';
import { PROFILE_SCHEMA_VERSION } from '../../src/core/progression/profile.ts';
import { styleListSchema } from '../../src/core/properties/styles.ts';
import { xpBankConfigSchema } from '../../src/core/scoring/xpBankContent.ts';
import { trainerStepsSchema } from '../../src/core/trainer/steps.ts';
import { trainerTopicsSchema } from '../../src/core/knowledge/trainerTopics.ts';
import { pieceTopicsSchema } from '../../src/core/knowledge/pieceTopics.ts';
import { ladderRulesSchema } from '../../src/core/knowledge/ladder.ts';
import { skillTableSchema } from '../../src/core/knowledge/skills.ts';
import { worldSchema } from '../../src/core/world/world.ts';
import { earLevelsSchema } from '../../src/core/trainer/earLevels.ts';
import { characterDefSchema } from '../../src/core/character/character.ts';
import { conversationSchema } from '../../src/core/dialogue/conversation.ts';
import { actorDefSchema } from '../../src/core/scene/actor.ts';
import { STORY_VERSION } from '../../src/core/story/model.ts';
import { sceneDataSchema } from '../../src/core/scene/scene.ts';
import { scriptSchema } from '../../src/core/scene/script.ts';
import { OWN_PIECE_FORMAT } from '../../src/game/editor/OwnPieces.ts';
import { OWN_SONG_FORMAT } from '../../src/game/OwnSongs.ts';
import { ADMIN_RECORD_VERSION } from '../../src/core/admin/adminRecord.ts';
import { ADMIN_SETTINGS_SCHEMA_VERSION } from '../../src/core/admin/adminSettings.ts';
import { APPROVALS_SCHEMA_VERSION } from '../../src/core/piece/approvals.ts';
import { EXPORT_VERSION } from '../../src/core/progression/repository.ts';
import { SYSTEM_TRIAL_SCHEMA_VERSION } from '../../src/core/system/trial.ts';
import { BENCH_MARKS_SCHEMA_VERSION } from '../../src/core/templates/bench.ts';
import { CAST_DEFAULTS_SCHEMA_VERSION } from '../../src/core/admin/castDefaults.ts';
import { POWER_USERS_SCHEMA_VERSION } from '../../src/core/admin/powerUsers.ts';
import { PROFILE_LOCKS_VERSION } from '../../src/core/admin/profileLocks.ts';
import { ENTRY_PREFS_VERSION } from '../../src/core/editor/entryPrefs.ts';
import { curriculumDocument, knowledgeDocument, practiceLogDocument, profileDocument, studioDocument, worldDocument } from '../../src/core/save/documents.ts';
import { DELAY_RUNS_SCHEMA_VERSION } from '../../src/core/timing/delays.ts';
import { LOG_SESSION_SCHEMA_VERSION } from '../../src/core/timing/logFile.ts';
import type { Repo } from './repo.ts';

export interface PersistedFormat {
  format: string;
  /** Where the data lives: a committed file (checked against the code when it is one file), a pattern, or browser storage. */
  where: string;
  /** The single committed file whose own `schemaVersion` must equal the code's; absent when there are many or none. */
  file?: string;
  /** The named constant that holds the version, or the schema whose `schemaVersion` literal is it. */
  holder: string;
  /** The file that defines `holder`. */
  source: string;
  version: number;
  /** The module that moves older versions forward, and the test that covers it; absent while the format is at its first version. */
  migration?: string;
  migrationTest?: string;
}

/** The `schemaVersion` literal of an object schema (also behind a `.default`), or an error. */
export function literalVersion(schema: z.ZodType): number {
  const json = z.toJSONSchema(schema, { io: 'input', unrepresentable: 'any' }) as { properties?: Record<string, { const?: unknown }> };
  const value = json.properties?.['schemaVersion']?.const;
  if (typeof value !== 'number') throw new Error('the schema has no numeric schemaVersion literal');
  return value;
}

const fromSchema = (holder: string, schema: z.ZodType) => ({ holder, version: literalVersion(schema) });

/** One block of a player's save (core_11, d136), or of the install's: each has its own version and migrations. */
const saveDocument = (doc: { name: string; schemaVersion: number }, where: string, holder: string): PersistedFormat => ({
  format: `Save document \`${doc.name}\``, where, holder, version: doc.schemaVersion,
  source: 'src/core/save/documents.ts', migration: 'src/core/save/documents.ts', migrationTest: 'tests/progression/saveDocuments.test.ts',
});
const PLAYER = 'browser storage, one a player';
const DEVICE = 'browser storage, one a device';

/** What the game writes on a device, then the content it loads. A new format gets a row here; a new version moves its number by itself. */
export const PERSISTED_FORMATS: readonly PersistedFormat[] = [
  saveDocument(profileDocument(), PLAYER, 'profileDocument'),
  saveDocument(practiceLogDocument, PLAYER, 'practiceLogDocument'),
  saveDocument(worldDocument, PLAYER, 'worldDocument'),
  saveDocument(curriculumDocument, PLAYER, 'curriculumDocument'),
  saveDocument(knowledgeDocument, PLAYER, 'knowledgeDocument'),
  saveDocument(studioDocument, DEVICE, 'studioDocument'),
  {
    format: 'Whole profile record (before the documents; frozen, never bumped)', where: 'browser storage, old saves and exports', holder: 'PROFILE_SCHEMA_VERSION', version: PROFILE_SCHEMA_VERSION,
    source: 'src/core/progression/profile.ts', migration: 'src/core/progression/migrate.ts', migrationTest: 'src/core/progression/migrate.test.ts',
  },
  {
    format: 'Chart', where: '`build/charts/*.chart.json`, `content/dev/charts/`', holder: 'CHART_SCHEMA_VERSION', version: CHART_SCHEMA_VERSION,
    source: 'src/core/chart/schema.ts', migration: 'src/core/chart/migrate.ts', migrationTest: 'src/core/chart/migrate.test.ts',
  },
  { format: 'Piece meta', where: '`content/pieces/*/piece.meta.json`', ...fromSchema('pieceMetaSchema', pieceMetaSchema), source: 'src/core/chart/schema.ts' },
  {
    format: 'Piece file (editor export)', where: '`*.pianor-piece.json` files a person saves', holder: 'PIECE_FILE_VERSION', version: PIECE_FILE_VERSION,
    source: 'src/core/editor/pieceFile.ts', migration: 'src/core/editor/migrate.ts', migrationTest: 'src/core/editor/pieceFile.test.ts',
  },
  {
    format: 'Home state file (errands from home)', where: '`home.json` in Pianor\'s own folder', holder: 'HOME_FILE_VERSION', version: HOME_FILE_VERSION,
    source: 'src/core/errands/homeFile.ts', migration: 'src/core/errands/homeFile.ts', migrationTest: 'src/core/errands/homeFile.test.ts',
  },
  {
    format: 'System config record', where: 'browser storage (`pianor-admin/system-config`)', holder: 'SYSTEM_CONFIG_SCHEMA_VERSION', version: SYSTEM_CONFIG_SCHEMA_VERSION,
    source: 'src/core/system/systemConfig.ts',
  },
  {
    format: 'Own piece record (editor)', where: 'browser storage', holder: 'OWN_PIECE_FORMAT', version: OWN_PIECE_FORMAT,
    source: 'src/game/editor/OwnPieces.ts', migration: 'src/core/editor/migrate.ts', migrationTest: 'tests/editor/ownPieceFormat.test.ts',
  },
  { format: 'Own song record', where: 'browser storage', holder: 'OWN_SONG_FORMAT', version: OWN_SONG_FORMAT, source: 'src/game/OwnSongs.ts' },
  {
    format: 'Player export file', where: 'the JSON a person saves as a backup', holder: 'EXPORT_VERSION', version: EXPORT_VERSION,
    source: 'src/core/progression/repository.ts', migration: 'src/core/progression/repository.ts', migrationTest: 'tests/progression/repository.test.ts',
  },
  { format: 'Piece approvals', where: DEVICE, holder: 'APPROVALS_SCHEMA_VERSION', version: APPROVALS_SCHEMA_VERSION, source: 'src/core/piece/approvals.ts' },
  { format: 'Generator workbench marks', where: DEVICE, holder: 'BENCH_MARKS_SCHEMA_VERSION', version: BENCH_MARKS_SCHEMA_VERSION, source: 'src/core/templates/bench.ts' },
  { format: 'System config trial', where: DEVICE, holder: 'SYSTEM_TRIAL_SCHEMA_VERSION', version: SYSTEM_TRIAL_SCHEMA_VERSION, source: 'src/core/system/trial.ts' },
  { format: 'Admin settings', where: DEVICE, holder: 'ADMIN_SETTINGS_SCHEMA_VERSION', version: ADMIN_SETTINGS_SCHEMA_VERSION, source: 'src/core/admin/adminSettings.ts', migration: 'src/core/admin/adminSettings.ts', migrationTest: 'src/core/admin/adminSettings.test.ts' },
  { format: 'Admin and teacher passwords', where: DEVICE, holder: 'ADMIN_RECORD_VERSION', version: ADMIN_RECORD_VERSION, source: 'src/core/admin/adminRecord.ts' },
  { format: 'Players\' passwords', where: DEVICE, holder: 'PROFILE_LOCKS_VERSION', version: PROFILE_LOCKS_VERSION, source: 'src/core/admin/profileLocks.ts' },
  { format: 'Power users', where: DEVICE, holder: 'POWER_USERS_SCHEMA_VERSION', version: POWER_USERS_SCHEMA_VERSION, source: 'src/core/admin/powerUsers.ts' },
  { format: 'Cast defaults', where: DEVICE, holder: 'CAST_DEFAULTS_SCHEMA_VERSION', version: CAST_DEFAULTS_SCHEMA_VERSION, source: 'src/core/admin/castDefaults.ts' },
  { format: 'Piece maker preferences', where: DEVICE, holder: 'ENTRY_PREFS_VERSION', version: ENTRY_PREFS_VERSION, source: 'src/core/editor/entryPrefs.ts' },
  { format: 'Timing lab runs', where: DEVICE, holder: 'DELAY_RUNS_SCHEMA_VERSION', version: DELAY_RUNS_SCHEMA_VERSION, source: 'src/core/timing/delays.ts' },
  {
    format: 'MIDI timing log', where: 'browser storage and `logs/playlogs/`', holder: 'LOG_SESSION_SCHEMA_VERSION', version: LOG_SESSION_SCHEMA_VERSION,
    source: 'src/core/timing/logFile.ts', migration: 'src/core/timing/logFile.ts', migrationTest: 'src/core/timing/logFile.test.ts',
  },
  { format: 'Level table', where: '`content/curriculum/levels.json`', file: 'content/curriculum/levels.json', ...fromSchema('levelsFileSchema', levelsFileSchema), source: 'src/core/chart/schema.ts' },
  { format: 'Progression', where: '`content/curriculum/progression.json`', file: 'content/curriculum/progression.json', ...fromSchema('progressionConfigSchema', progressionConfigSchema), source: 'src/core/progression/config.ts' },
  { format: 'Level modifiers', where: '`content/curriculum/modifiers.json`', file: 'content/curriculum/modifiers.json', ...fromSchema('modifierTableSchema', modifierTableSchema), source: 'src/core/progression/modifiers.ts' },
  { format: 'XP bank', where: '`content/curriculum/xpBank.json`', file: 'content/curriculum/xpBank.json', ...fromSchema('xpBankConfigSchema', xpBankConfigSchema), source: 'src/core/scoring/xpBankContent.ts' },
  { format: 'Trainer steps', where: '`content/trainer/steps.json`', file: 'content/trainer/steps.json', ...fromSchema('trainerStepsSchema', trainerStepsSchema), source: 'src/core/trainer/steps.ts' },
  { format: 'Trainer topics', where: '`content/curriculum/trainer-topics.json`', file: 'content/curriculum/trainer-topics.json', ...fromSchema('trainerTopicsSchema', trainerTopicsSchema), source: 'src/core/knowledge/trainerTopics.ts' },
  { format: 'Piece topics', where: '`content/curriculum/piece-topics.json`', file: 'content/curriculum/piece-topics.json', ...fromSchema('pieceTopicsSchema', pieceTopicsSchema), source: 'src/core/knowledge/pieceTopics.ts' },
  { format: 'Mastery ladder', where: '`content/curriculum/knowledge.json`', file: 'content/curriculum/knowledge.json', ...fromSchema('ladderRulesSchema', ladderRulesSchema), source: 'src/core/knowledge/ladder.ts' },
  { format: 'Skill axes', where: '`content/curriculum/skills.json`', file: 'content/curriculum/skills.json', ...fromSchema('skillTableSchema', skillTableSchema), source: 'src/core/knowledge/skills.ts' },
  { format: 'Ear levels', where: '`content/trainer/ear-levels.json`', file: 'content/trainer/ear-levels.json', ...fromSchema('earLevelsSchema', earLevelsSchema), source: 'src/core/trainer/earLevels.ts' },
  { format: 'Songs of the colour row', where: '`content/young/songs.json`', file: 'content/young/songs.json', ...fromSchema('songsFileSchema', songsFileSchema), source: 'src/core/young/songs.ts' },
  { format: 'Backing progressions', where: '`content/backing/progressions.json`', file: 'content/backing/progressions.json', ...fromSchema('progressionsSchema', progressionsSchema), source: 'src/core/backing/track.ts' },
  { format: 'Tunes in a style', where: '`content/styles/tunes.json`', file: 'content/styles/tunes.json', ...fromSchema('styleTunesSchema', styleTunesSchema), source: 'src/core/band/styleTune.ts' },
  { format: 'Solo phrases', where: '`content/solo/jazz-cells.json`', file: 'content/solo/jazz-cells.json', ...fromSchema('cellsSchema', cellsSchema), source: 'src/core/solo/cells.ts' },
  { format: 'Phrases of a style', where: '`content/solo/manouche-cells.json`, `cool-cells.json`, `blues-cells.json`, `waltz-cells.json`', file: 'content/solo/manouche-cells.json', ...fromSchema('cellsSchema', cellsSchema), source: 'src/core/solo/cells.ts' },
  { format: "Chords of a style's tunes", where: '`content/solo/style-forms.json`', file: 'content/solo/style-forms.json', ...fromSchema('chorusFormsSchema', chorusFormsSchema), source: 'src/core/solo/chorus.ts' },
  { format: 'Backing track', where: "the player's profile (`backings`)", ...fromSchema('backingTrackSchema', backingTrackSchema), source: 'src/core/backing/track.ts' },
  { format: 'Band tune meta', where: '`content/band/*/tune.meta.json`', ...fromSchema('bandTuneMetaSchema', bandTuneMetaSchema), source: 'src/core/band/tune.ts' },
  { format: 'Bird calls', where: '`content/band/bird-calls.json`', file: 'content/band/bird-calls.json', ...fromSchema('birdCallsSchema', birdCallsSchema), source: 'src/core/band/birdCall.ts' },
  { format: 'Questions to answer', where: '`content/band/questions.json`', file: 'content/band/questions.json', ...fromSchema('questionsSchema', questionsSchema), source: 'src/core/band/answerRound.ts' },
  { format: 'Band musicians', where: '`content/band/musicians.json`', file: 'content/band/musicians.json', ...fromSchema('musiciansSchema', musiciansSchema), source: 'src/core/band/persuade.ts' },
  { format: 'Piece styles', where: '`content/pieces/styles.json`', file: 'content/pieces/styles.json', ...fromSchema('styleListSchema', styleListSchema), source: 'src/core/properties/styles.ts' },
  { format: 'World model of Keri', where: '`content/world/keri.json`', file: 'content/world/keri.json', ...fromSchema('worldSchema', worldSchema), source: 'src/core/world/world.ts' },
  { format: 'Scene', where: '`content/scenes/*.json`', ...fromSchema('sceneDataSchema', sceneDataSchema), source: 'src/core/scene/scene.ts' },
  { format: 'Part of the story', where: '`content/story/*.story`', holder: 'STORY_VERSION', version: STORY_VERSION, source: 'src/core/story/model.ts' },
  { format: 'Actor', where: '`content/actors/*.json`', ...fromSchema('actorDefSchema', actorDefSchema), source: 'src/core/scene/actor.ts' },
  { format: 'Script', where: '`content/scripts/*.json`', ...fromSchema('scriptSchema', scriptSchema), source: 'src/core/scene/script.ts' },
  { format: 'Character', where: '`content/characters/*.json`', ...fromSchema('characterDefSchema', characterDefSchema), source: 'src/core/character/character.ts' },
  { format: 'Conversation', where: '`content/conversations/*.json`', ...fromSchema('conversationSchema', conversationSchema), source: 'src/core/dialogue/conversation.ts' },
  { format: 'Autoplay scenarios (dev)', where: '`content/dev/scenarios.json`', file: 'content/dev/scenarios.json', ...fromSchema('scenarioFileSchema', scenarioFileSchema), source: 'src/dev/autoplay/scenario.ts' },
];

const code = (text: string): string => `\`${text}\``;
/** A format past version 1 with no migration is committed content that was rewritten in the bump; nobody holds an old copy. */
const noMigration = (f: PersistedFormat): string => (f.version === 1 ? 'none yet' : 'none: committed file, rewritten in each bump');

/** The table, or every problem found: a file that is missing, or a committed file whose `schemaVersion` is not the code's. */
export function renderSchemaVersions(repo: Repo, formats: readonly PersistedFormat[] = PERSISTED_FORMATS): string | { error: string } {
  const problems: string[] = [];
  for (const f of formats) {
    for (const path of [f.source, f.migration, f.migrationTest, f.file]) {
      if (path !== undefined && repo.read(path) === null) problems.push(`${f.format}: ${path} does not exist`);
    }
    const text = f.file === undefined ? null : repo.read(f.file);
    if (text !== null) {
      let found: unknown;
      try {
        found = (JSON.parse(text) as { schemaVersion?: unknown }).schemaVersion;
      } catch {
        found = 'not JSON';
      }
      if (found !== f.version) problems.push(`${f.format}: ${f.file} has schemaVersion ${String(found)}, the code reads ${f.version}`);
    }
  }
  if (problems.length > 0) return { error: `docs:schema-versions: ${problems.join('; ')}` };
  const head = ['Format', 'Where', 'Version', 'Held by', 'Migration', 'Migration test'];
  const rows = formats.map((f) => [
    f.format,
    f.where,
    String(f.version),
    `${code(f.holder)} in ${code(f.source)}`,
    f.migration === undefined ? noMigration(f) : code(f.migration),
    f.migrationTest === undefined ? noMigration(f) : code(f.migrationTest),
  ]);
  const line = (cells: string[]): string => `| ${cells.join(' | ')} |`;
  return [line(head), `|${head.map(() => '---').join('|')}|`, ...rows.map(line)].join('\n');
}
