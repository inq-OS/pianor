import { configDefaults, defineConfig } from 'vitest/config';
import { piecesPlugin } from './tools/vite-pieces.ts';
import { keriPlugin } from './tools/vite-keri.ts';
import { photoPlugin, type PhoneInbox } from './tools/vite-photo.ts';
import { logsPlugin } from './tools/vite-logs.ts';
import { reportsPlugin } from './tools/vite-reports.ts';
import { homePlugin } from './tools/home/vitePlugin.ts';
import { DENIED_FILES } from './tools/viteDeny.ts';
import { execSync } from 'node:child_process';
import { ISOLATED_TESTS } from './tools/test/isolatedTests.ts';
import { scaleTimeoutsPlugin } from './tools/test-audit/scaleTimeouts.ts';

/** The commit the game is built from, short; 'unknown' outside a git clone (a release zip is built from one). */
function commit(): string {
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    return 'unknown';
  }
}

/** Every unit test file; tests/e2e holds the browser tests (Playwright). */
const UNIT_TESTS = ['src/**/*.test.ts', 'tools/**/*.test.ts', 'tests/**/*.test.ts', '!tests/e2e/**'];

// a sheet photo sent from the parent's phone (ft_Y_18) goes from the home port into the photo plugin's queue
const phoneInbox: PhoneInbox = { target: null };

export default defineConfig(({ command, mode }) => ({
  // `virtual:pieces` gives the game every compiled and linted piece from content/pieces/; `virtual:keri-pictures` the painted
  // warden's room (with the private portrait where this machine has one, d107) and the painted map of Keri (d111).
  // PIANOR_NO_PRIVATE_PIECES: the end-to-end tests' server leaves out the machine's private pieces (playwright.config.ts)
  plugins: [piecesPlugin(undefined, undefined, process.env['PIANOR_NO_PRIVATE_PIECES'] ? null : 'private/pieces'), keriPlugin(), photoPlugin(undefined, phoneInbox), homePlugin(phoneInbox), logsPlugin(), reportsPlugin(),
    // the coverage count makes the longest tests several times slower: a sound one was cut off at its own limit, night after night
    ...(process.argv.includes('--coverage') ? [scaleTimeoutsPlugin(3)] : [])],
  // the MIDI timing log heads each session with the game's version (ft_Y_27 rule 1)
  define: { 'import.meta.env.VITE_PIANOR_COMMIT': JSON.stringify(commit()) },
  server: { fs: { deny: DENIED_FILES } },
  // The game, the hardware spike page (ft_0_01) so it can be hosted and opened on the target device too, the manager's page
  // (ft_Y_19), the teacher's lesson studio (ft_1_43), the timing lab (ft_Y_27) and the System config page (ft_1_63).
  build: {
    rolldownOptions: {
      // the plugin timings block prints whenever the painting runs (a cold start): in the build a student starts from
      // (`start:local`) that is the known cost, not news; the dev server and the tests' builds keep it
      checks: { pluginTimings: command !== 'build' || mode === 'development' },
      input: { main: 'index.html', spike: 'spike.html', manager: 'manager.html', studio: 'studio.html', timing: 'timing.html', system: 'system.html' },
      // Phaser (about 1.3 MB, four fifths of the game's code) changes only with a dependency update: in its own chunk it stays
      // in the browser cache when only the game's code changes (docs/architecture/performance.md).
      output: { codeSplitting: { groups: [{ name: 'phaser', test: /node_modules[\\/]phaser[\\/]/ }] } },
    },
    // The game is played from the player's own machine or network, never over the internet (d068), so a big file costs no
    // loading time worth splitting for; the warning is set just above the two big chunks (Phaser, 1.37 MB; the game's code,
    // 1.86 MB), so it still fires when either grows past that or a new dependency adds a third.
    chunkSizeWarningLimit: 2000,
  },
  test: {
    // Unit tests read the English text (ft_0_18): the Estonian default is set by the game, not by the tests.
    setupFiles: ['tools/test/englishText.ts'],
    // The CLI tests start whole programs: on a busy machine five seconds is too tight. On CI the limit only ends a test that
    // hangs: under coverage a GitHub runner takes a simulated player through every level in 10 to 40 s, and at 30 s eleven of
    // eighteen red unit jobs of one day were sound tests cut off, each costing its pull request a whole new round of checks.
    testTimeout: process.env.CI ? 180_000 : 30_000,
    // `npm run test:changed` runs only the tests that import a changed file. Many tests read content/ from disk instead of
    // importing it, so a change there (or to the lock file, Vitest's default) runs them all.
    forceRerunTriggers: [...configDefaults.forceRerunTriggers, '**/package-lock.json', '**/content/**'],
    // Warns at the end when the working tree changed during the run (a pull or a checkout): a failure may then come from a mix of two revisions.
    globalSetup: ['tools/test/treeGuard.ts'],
    // Test files share the modules their worker has already loaded (isolate off): the suite runs in about half the time,
    // since most of it went into loading the same modules again for each of some 800 files. The files that replace a
    // module with vi.mock run each in a fresh registry (tools/test/isolatedTests.ts; docs/testing.md section 5).
    projects: [
      // `include` lives in each project, not above: a project that extends the root adds its list to the root's. The
      // isolated files leave the unit project by negated include patterns, not by its own `exclude`, which would replace
      // the `--exclude` options of the npm scripts (test:unit); for that reason there is no `exclude` above either.
      { extends: true, test: { name: 'unit', isolate: false, include: [...UNIT_TESTS, ...ISOLATED_TESTS.map((f) => `!${f}`)] } },
      { extends: true, test: { name: 'isolated', include: ISOLATED_TESTS } },
    ],
    coverage: {
      provider: 'v8',
      // Coverage gates apply to src/core, src/io and tools/ (docs/testing.md section 5), not to Phaser scene code.
      // src/io is tested through the browser fakes (src/io/mock, fake MIDIAccess and AudioContext). The CLI entry points
      // only read arguments and call tested functions.
      include: ['src/core/**/*.ts', 'src/io/**/*.ts', 'tools/**/*.ts'],
      exclude: ['**/*.test.ts', '**/index.ts', 'tools/piece/build.ts', 'tools/piece/lint.ts', 'tools/generate/cli.ts', 'tools/docs/cli.ts', 'tools/docs/touched-cli.ts', 'tools/docs/privacy-cli.ts', 'tools/docs/merge-driver-cli.ts', 'tools/docs/privacy-ci.ts', 'tools/ci/code-changed-cli.ts', 'tools/ci/branch-name-cli.ts', 'tools/vite-pieces.ts', 'tools/vite-keri.ts', 'tools/vite-keri-worker.ts',
        'tools/e2e/*-cli.ts', 'tools/e2e/runLogReporter.ts', 'tools/start-local/cli.ts', 'tools/home/vitePlugin.ts', 'tools/art/render-cli.ts', 'tools/art/check-cli.ts', 'tools/art/diff-cli.ts', 'tools/art/pictures.ts', 'tools/board/cli.ts', 'tools/board/human-cli.ts', 'tools/analysis/*-cli.ts', 'tools/import/photo-cli.ts', 'tools/import/audiveris.ts', 'tools/import/piece-cli.ts', 'tools/corpus/book-import-cli.ts', 'tools/corpus/book-check-cli.ts', 'tools/import/real-cases-cli.ts', 'tools/import/tab-survey-cli.ts',
        'tools/test-audit/mutants-cli.ts', 'tools/test-audit/report-cli.ts', 'tools/test-audit/perTestCoverage.ts', 'tools/test-audit/clearPerTest.ts', 'tools/test-audit/vitest.config.ts', 'tools/test-audit/vitest.mutants.config.ts', 'tools/test-audit/paths.ts'],
      reporter: ['text', 'html'],
      thresholds: { lines: 90, branches: 90, functions: 90, statements: 90 },
    },
  },
}));
