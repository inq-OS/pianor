import { readFileSync } from 'node:fs';
import type { PhraseSource, ServedPhrase } from '../../src/core/autoplay';
import type { Ladder } from '../../src/core/concepts';
import { parseStyleList } from '../../src/core/properties/styles';
import { Random } from '../../src/core/random';
import { poolFor } from '../../src/core/templates';
import { loadLevelsFile } from '../piece/levels';
import { loadRepository } from './madePairSheet';

/** Phrases a level the simulated students draw from: enough for weeks at one level with few back twice in a week. */
const SERVED_POOL = 40;

/** Made phrases for the served students: one pool a level, made when first asked, each request a seeded slice of it. */
export function pooledSource(ladders: readonly Ladder[], seed: number): PhraseSource {
  const { levels } = loadLevelsFile('content/curriculum/levels.json');
  const styles = parseStyleList(JSON.parse(readFileSync('content/pieces/styles.json', 'utf8')));
  const repo = loadRepository('content/templates');
  const pools = new Map<string, ServedPhrase[]>();
  return ({ ladder, level, count, seed: ask }) => {
    const key = `${ladder}:${level}`;
    let pool = pools.get(key);
    if (!pool) pools.set(key, (pool = poolFor({ ladder, level, count: SERVED_POOL, seed: `served-${seed}` }, { ladders, repo, levels, styles, maxAttempts: 200, selfBand: false }).pairs.map((p) => ({ id: p.id, chart: p.chart }))));
    const from = new Random(ask).int(0, Math.max(0, pool.length - 1));
    return Array.from({ length: Math.min(count, pool.length) }, (_, i) => pool[(from + i) % pool.length]!);
  };
}
