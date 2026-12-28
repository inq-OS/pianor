/**
 * How long each unit test file takes, for the weekly mutation run (docs/testing.md section 12). StrykerJS runs every
 * test that reaches a change again for each change, so one new slow file costs hours; a list kept by hand fell behind
 * within days. As a Vitest reporter this writes the files that take too long, loading included (work outside the tests,
 * which the test times do not show); the areas' jobs read the names from `PIANOR_SLOW_TESTS` and leave those files out.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import type { Reporter, TestModule } from 'vitest/node';
import { AUDIT_DIR } from './paths.ts';

/** A file that loads and runs longer than this on a CI machine is left out. */
export const SLOW_FILE_MS = 5_000;

/** Slow, but the only test of the code it reaches, and of nothing else. */
export const KEPT_THOUGH_SLOW: readonly string[] = ['src/core/listen/listener.test.ts'];

export const SLOW_FILES_JSON = `${AUDIT_DIR}/slow-files.json`;

/** The files over the limit, but for the kept ones, by name. */
export const slowFiles = (times: ReadonlyMap<string, number>): string[] =>
  [...times].filter(([file, ms]) => ms > SLOW_FILE_MS && !KEPT_THOUGH_SLOW.includes(file)).map(([file]) => file).sort();

/** The names `slowFiles` found, as the areas' jobs get them; none outside the workflow. */
export const measuredSlow = (json = process.env['PIANOR_SLOW_TESTS']): string[] => (json ? (JSON.parse(json) as string[]) : []);

export default class FileTimes implements Reporter {
  private readonly times = new Map<string, number>();

  onTestModuleEnd(module: TestModule): void {
    const { collectDuration, duration } = module.diagnostic();
    this.times.set(module.relativeModuleId, collectDuration + duration);
  }

  onTestRunEnd(): void {
    const slow = slowFiles(this.times);
    mkdirSync(AUDIT_DIR, { recursive: true });
    writeFileSync(SLOW_FILES_JSON, JSON.stringify(slow));
    for (const file of slow) console.log(`${(this.times.get(file)! / 1000).toFixed(1)} s  ${file}`);
    console.log(`${slow.length} of ${this.times.size} test files take over ${SLOW_FILE_MS / 1000} s and are left out of the mutation run`);
  }
}
