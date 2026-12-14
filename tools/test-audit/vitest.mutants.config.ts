/**
 * The test configuration StrykerJS runs (`npm run test:audit:mutants`, docs/testing.md section 12): the project's own,
 * less the tests that cannot run on mutated code. StrykerJS rewrites every source file it mutates (a `@ts-nocheck` line,
 * a switch around each change), so a test that reads a source file as text sees the rewrite; and its runner uses worker
 * threads, where `process.chdir` is refused. Those tests check the source's text or the tools' paths, not rules, so a
 * mutant they would catch is not a missing check.
 */
import { defineConfig, mergeConfig, type TestProjectConfiguration } from 'vitest/config';
import project from '../../vite.config.ts';

export const NOT_UNDER_MUTATION = [
  'src/game/ui/staff/staffFont.test.ts', // reads src/io and src/game files as text
  'src/game/editor/messages.test.ts', // reads the editor's source as text
  'tools/art/paintSources.test.ts', // process.chdir
  'tools/ci/workflows.test.ts', // reads the workflows and hooks as text
  'tools/e2e/visualSpec.test.ts', // reads spec files as text
  'tools/release/pack.test.ts', // reads the release script as text
  'tools/start-local/script.test.ts', // reads the start script as text
  'tools/test/isolatedTests.test.ts', // lists files with git, which sees no files in StrykerJS's sandbox
];

// Every file in a fresh module registry again (the `unit` project shares modules to run faster): StrykerJS keeps its
// test processes for thousands of runs, and with shared modules the first run grew one past its memory on GitHub's runners.
export default defineConfig((env) => {
  const config = mergeConfig(project(env), { test: { exclude: NOT_UNDER_MUTATION } });
  const projects = (config.test?.projects as TestProjectConfiguration[] | undefined)?.map((p) => (typeof p === 'object' && 'test' in p ? { ...p, test: { ...p.test, isolate: true } } : p));
  return projects ? { ...config, test: { ...config.test, projects } } : config;
});
