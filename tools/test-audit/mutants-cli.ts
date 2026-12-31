/**
 * `npm run test:audit:mutants -- <area>`: mutation testing of one area with StrykerJS (docs/testing.md section 12).
 * Every test that runs a mutant is tried (bail off), so each test's kills are complete; static mutants (changes to
 * code run once at import, which would rerun every test) are left out. The report goes to
 * `test-logs/test-audit/mutants/<area>.json`. `--list [a,b]` prints the areas (or the named ones) as JSON, for the
 * workflow's matrix. With `PIANOR_AUDIT_MINUTES` an area whose time is up stops and keeps what it tried in
 * `mutants/progress/<area>.json`; a run that finds that file goes on from it, and one that finishes leaves
 * `<area>.finished` in its place.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism, totalmem } from 'node:os';
import { AUDIT_AREAS, mutateGlobs } from './areas.ts';
import { mutantProcesses, PROCESS_MEMORY_MB } from './mutants.ts';
import { MUTANTS_DIR, PROGRESS_DIR } from './paths.ts';

const [first, second] = process.argv.slice(2);
const ids = AUDIT_AREAS.map((a) => a.id);
if (first === undefined || first === '--list') {
  const wanted = second ? second.split(',').map((s) => s.trim()).filter(Boolean) : ids;
  const unknown = wanted.filter((w) => !ids.includes(w));
  if (unknown.length > 0) { console.error(`no audit area ${unknown.join(', ')}; the areas are ${ids.join(', ')}`); process.exit(2); }
  console.log(JSON.stringify(wanted));
  process.exit(0);
}

mkdirSync(PROGRESS_DIR, { recursive: true });
const progress = `${PROGRESS_DIR}/${first}.json`;
rmSync(`${PROGRESS_DIR}/${first}.finished`, { force: true });
const minutes = Number(process.env['PIANOR_AUDIT_MINUTES'] ?? 0);
const config = {
  testRunner: 'vitest',
  plugins: ['@stryker-mutator/vitest-runner'],
  vitest: { configFile: 'tools/test-audit/vitest.mutants.config.ts', related: true },
  mutate: mutateGlobs(first),
  coverageAnalysis: 'perTest',
  disableBail: true,
  // the first run, which maps each test to the code it runs, can take as long as the whole suite under coverage
  dryRunTimeoutMinutes: 60,
  ignoreStatic: true,
  // on a stop signal StrykerJS writes what it has tried so far to this file, and its next run tries only the rest
  incremental: true,
  incrementalFile: progress,
  concurrency: mutantProcesses(availableParallelism(), totalmem()),
  testRunnerNodeArgs: [`--max-old-space-size=${PROCESS_MEMORY_MB}`],
  reporters: ['json', 'clear-text', 'progress-append-only'],
  clearTextReporter: { reportMutants: false, reportTests: false },
  jsonReporter: { fileName: `${MUTANTS_DIR}/${first}.json` },
  ignorePatterns: ['private', 'build', 'test-logs', 'coverage', 'dist'],
  tempDirName: '.stryker-tmp',
  cleanTempDir: 'always',
};
const configFile = `${MUTANTS_DIR}/${first}.config.json`;
writeFileSync(configFile, JSON.stringify(config, null, 1));
// StrykerJS itself, not through npx, so that the signal at the end of the time reaches it
const run = spawnSync(process.execPath, ['node_modules/@stryker-mutator/core/bin/stryker.js', 'run', configFile], { stdio: 'inherit', ...(minutes > 0 ? { timeout: minutes * 60_000, killSignal: 'SIGINT' as const } : {}) });
if (run.error && (run.error as NodeJS.ErrnoException).code === 'ETIMEDOUT') {
  if (!existsSync(progress)) { console.error(`${first}: ${minutes} minutes were up before a single change was tried`); process.exit(1); }
  console.log(`::warning::${first}: ${minutes} minutes were up; its next run goes on from ${progress}`);
  process.exit(0);
}
// finished: the next run starts afresh, so no result grows older than the runs it took
if (run.status === 0) {
  rmSync(progress, { force: true });
  writeFileSync(`${PROGRESS_DIR}/${first}.finished`, '');
}
process.exit(run.status ?? 1);
