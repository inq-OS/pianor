/** Where the test audit (docs/testing.md section 12) writes, under the gitignored `test-logs/`. */
export const AUDIT_DIR = process.env['PIANOR_AUDIT_DIR'] ?? 'test-logs/test-audit';
export const PER_TEST_DIR = `${AUDIT_DIR}/per-test`;
export const MUTANTS_DIR = `${AUDIT_DIR}/mutants`;
