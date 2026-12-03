import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseLadder, type Ladder } from '../../src/core/piece/ladder.ts';

/** The rungs of the difficulty ladder (ft_1_50), read from the repository's own file. */
export function loadLadder(path = fileURLToPath(new URL('../../content/challenge/ladder.json', import.meta.url))): Ladder {
  return parseLadder(JSON.parse(readFileSync(path, 'utf-8')));
}
