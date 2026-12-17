/**
 * `npm run test:audit:report -- [--previous <summary.json>]`: reads the per-test coverage lines and the mutation
 * reports under `test-logs/test-audit/`, writes `report/summary.md` (the page), `report/summary.json` (kept for next
 * week's comparison) and `report/details.json` (every list in full) beside them (docs/testing.md section 12).
 */
import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { analyseMutants, type StrykerReport } from './mutants.ts';
import { analyseOverlap, type TestHits } from './overlap.ts';
import { AUDIT_DIR, MUTANTS_DIR, PER_TEST_DIR } from './paths.ts';
import { mergeCandidates, renderReport, type WeekSummary } from './report.ts';

const { values } = parseArgs({ options: { previous: { type: 'string' }, date: { type: 'string' } } });
const files = (dir: string, ext: string): string[] => (existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(ext)).sort() : []);

const tests: TestHits[] = files(PER_TEST_DIR, '.jsonl').flatMap((f) =>
  readFileSync(`${PER_TEST_DIR}/${f}`, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line) as TestHits));
const reports = files(MUTANTS_DIR, '.json').filter((f) => !f.endsWith('.config.json'))
  .map((f) => ({ area: f.slice(0, -'.json'.length), report: JSON.parse(readFileSync(`${MUTANTS_DIR}/${f}`, 'utf8')) as StrykerReport }));

const overlap = analyseOverlap(tests);
const mutation = reports.length > 0 ? analyseMutants(reports, `${process.cwd().replaceAll('\\', '/')}/`) : undefined;
const previousText = values.previous && existsSync(values.previous) ? readFileSync(values.previous, 'utf8').trim() : '';
const previous = previousText ? (JSON.parse(previousText) as WeekSummary) : undefined;
const commit = execSync('git rev-parse --short HEAD').toString().trim();
const { markdown, summary } = renderReport({ date: values.date ?? new Date().toISOString().slice(0, 10), commit, overlap, ...(mutation ? { mutation } : {}), ...(previous ? { previous } : {}) });

const out = `${AUDIT_DIR}/report`;
mkdirSync(out, { recursive: true });
writeFileSync(`${out}/summary.md`, markdown);
writeFileSync(`${out}/summary.json`, `${JSON.stringify(summary, null, 1)}\n`);
const name = (t: { file: string; name: string }): string => `${t.file} :: ${t.name}`;
writeFileSync(`${out}/details.json`, JSON.stringify({
  files: mutation?.files ?? [],
  survivors: mutation?.survivors ?? [],
  catchNothing: mutation?.catchNothing ?? [],
  mergeCandidates: mutation ? mergeCandidates(overlap, mutation) : [],
  noExpect: overlap.noExpect.map(name),
  twinGroups: overlap.twinGroups.map((g) => g.map(name)),
}, null, 1));
console.log(`${out}/summary.md: ${tests.length} tests recorded, ${reports.length} mutation reports`);
