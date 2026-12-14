/**
 * Test time limits under mutation testing (docs/testing.md section 12). StrykerJS's first run records which code every
 * single test runs, which makes the slowest tests several times slower, and a test's own time limit (the number after
 * its body, `{ timeout }`, or a file's `vi.setConfig({ testTimeout })`) wins over the configuration's. So the mutation
 * run's Vite plugin multiplies those numbers in the test files it loads; StrykerJS's own limits still stop a mutant
 * that hangs. Pure text in, text out.
 */
import type { Plugin } from 'vite';

/** A test's limit as the last argument on the line that closes its body, `{ timeout: N }`, or `testTimeout: N`. */
const LIMIT = /(^\s*\}\)?, |\{ timeout: |testTimeout: )(\d[\d_]*)(?=\)?;?\s*$| \}|\s*\})/gm;

/** `code` with every test time limit of at least ten seconds multiplied by `factor`; shorter numbers are left alone. */
export function scaleTimeouts(code: string, factor: number): string {
  return code.replace(LIMIT, (whole, lead: string, digits: string) => {
    const ms = Number(digits.replaceAll('_', ''));
    return ms >= 10_000 ? `${lead}${ms * factor}` : whole;
  });
}

/** The Vite plugin that applies `scaleTimeouts` to every test file. */
export function scaleTimeoutsPlugin(factor: number): Plugin {
  return {
    name: 'pianor-scale-test-timeouts',
    enforce: 'pre',
    transform(code, id) {
      return /\.test\.ts$/.test(id) ? { code: scaleTimeouts(code, factor), map: null } : null;
    },
  };
}
