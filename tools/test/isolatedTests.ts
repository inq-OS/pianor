/**
 * The unit test files that run each in a fresh module registry (vite.config.ts, the `isolated` project). Every other
 * test file shares the modules its worker has already loaded with the files before it, which runs the suite in about
 * half the time (docs/testing.md section 5). A file that replaces a module with `vi.mock` or `vi.doMock` needs a fresh
 * registry: the module may already be loaded, unreplaced, by an earlier file. `isolatedTests.test.ts` keeps this list
 * equal to the files that do.
 */
export const ISOLATED_TESTS = [
  'src/core/solo/saxLead.test.ts',
  'src/game/errandTakeover.test.ts',
  'src/game/pieceCatalogue.test.ts',
  'src/game/songReturn.test.ts',
  'tests/content/humming.jazz.test.ts',
  'tests/practice/play-session.test.ts',
];
