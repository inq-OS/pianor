import { join } from 'node:path';
import type { Ladder } from '../../src/core/concepts';
import { loadLadders } from '../../tools/piece/ladders';

/** Every concept ladder the repository ships. */
export const SHIPPED_LADDERS: readonly Ladder[] = loadLadders(join(import.meta.dirname, '../../content/ladders'));

/** The shipped ladders of these ids or kinds (`reading` is every branch, core_22 rule 19), in the order asked. */
export function shippedLadders(...names: readonly string[]): Ladder[] {
  return names.flatMap((name) => SHIPPED_LADDERS.filter((l) => l.id === name || l.kind === name));
}
