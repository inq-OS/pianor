/**
 * `npm run features`: how far the game is (docs/decisions/workflow.md#d048), read from the feature files. With no option the
 * iterations and the areas of the barrel; `--list` one line a feature with its percent and status, narrowed by
 * `--in <text of its id, title or status>`. Printed, never committed: a shared file that held it changed with almost every
 * pull request.
 */
import { humanCriteria } from './criteria.ts';
import { readItems } from './generate.ts';
import { featureLines, featureReport } from './render.ts';
import { loadRepo } from './repo.ts';
import type { FeatureMeta } from './schemas.ts';

const args = process.argv.slice(2);
const repo = loadRepo(process.cwd());
const items = readItems(repo);
const features = items.flatMap((i) => (i.kind === 'feature' && i.meta ? [i.meta as unknown as FeatureMeta] : []));

if (args.includes('--list') || args.includes('--in')) {
  const wanted = args.includes('--in') ? (args[args.indexOf('--in') + 1] ?? '').toLowerCase() : '';
  for (const line of featureLines(features, humanCriteria(items))) if (line.toLowerCase().includes(wanted)) console.log(line);
} else {
  const barrel = /^## The barrel$([\s\S]*?)^## /m.exec(repo.read('docs/architect/roadmap.md') ?? '')?.[1] ?? '';
  console.log(featureReport(features, barrel));
}
