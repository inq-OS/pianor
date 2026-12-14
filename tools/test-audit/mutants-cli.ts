/**
 * `npm run test:audit:mutants -- <area>`: mutation testing of one area with StrykerJS (docs/testing.md section 12).
 * Every test that runs a mutant is tried (bail off), so each test's kills are complete; static mutants (changes to
 * code run once at import, which would rerun every test) are left out. The report goes to
 * `test-logs/test-audit/mutants/<area>.json`. `--list [a,b]` prints the areas (or the named ones) as JSON, for the
 * workflow's matrix.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { AUDIT_AREAS, mutateGlobs } from './areas.ts';
import { MUTANTS_DIR } from './paths.ts';

const [first, second] = process.argv.slice(2);
const ids = AUDIT_AREAS.map((a) => a.id);
if (first === undefined || first === '--list') {
  const wanted = second ? second.split(',').map((s) => s.trim()).filter(Boolean) : ids;
  const unknown = wanted.filter((w) => !ids.includes(w));
  if (unknown.length > 0) { console.error(`no audit area ${unknown.join(', ')}; the areas are ${ids.join(', ')}`); process.exit(2); }
  console.log(JSON.stringify(wanted));
  process.exit(0);
}

mkdirSync(MUTANTS_DIR, { recursive: true });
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
  // one core for StrykerJS itself; each test process may take up to 6 GB (the related tests of a large area under
  // per-test coverage); a ceiling, not a reservation: three on a 16 GB runner rarely reach it at once
  concurrency: Math.max(1, availableParallelism() - 1),
  testRunnerNodeArgs: ['--max-old-space-size=6144'],
  reporters: ['json', 'clear-text', 'progress-append-only'],
  clearTextReporter: { reportMutants: false, reportTests: false },
  jsonReporter: { fileName: `${MUTANTS_DIR}/${first}.json` },
  ignorePatterns: ['private', 'build', 'test-logs', 'coverage', 'dist'],
  tempDirName: '.stryker-tmp',
  cleanTempDir: 'always',
};
const configFile = `${MUTANTS_DIR}/${first}.config.json`;
writeFileSync(configFile, JSON.stringify(config, null, 1));
const run = spawnSync('npx', ['stryker', 'run', configFile], { stdio: 'inherit', shell: process.platform === 'win32' });
process.exit(run.status ?? 1);
