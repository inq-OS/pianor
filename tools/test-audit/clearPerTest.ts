/** Global setup of the per-test coverage run: starts from an empty folder, so an older run's lines never mix in. */
import { rmSync } from 'node:fs';
import { PER_TEST_DIR } from './paths.ts';

export default function clearPerTest(): void {
  rmSync(PER_TEST_DIR, { recursive: true, force: true });
}
