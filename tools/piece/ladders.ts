import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseLadder, type Ladder } from '../../src/core/concepts';

/** Every concept ladder in `dir` (core_22), by file name; none when the folder does not exist. Throws on a file the schema refuses. */
export function loadLadders(dir: string): Ladder[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => name.endsWith('.json'))
    .sort()
    .map((name) => {
      try {
        return parseLadder(JSON.parse(readFileSync(join(dir, name), 'utf8')));
      } catch (e) {
        throw new Error(`${join(dir, name)}: ${String(e)}`, { cause: e });
      }
    });
}
