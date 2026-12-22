/**
 * `npm run test:audit:report -- [--previous <folder of the last report>]`: reads the per-test coverage lines and the mutation
 * reports under `test-logs/test-audit/`, writes `report/summary.md` (the page), `report/summary.json` (kept for next
 * week's comparison) and `report/details.json` (every list in full) beside them (docs/testing.md section 12). An area
 * this run did not mutate keeps its rows from the last report.
 */
import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { analyseMutants, type MutationAnalysis, type StrykerReport } from './mutants.ts';
import { analyseOverlap, type TestHits } from './overlap.ts';
import { AUDIT_DIR, MUTANTS_DIR, PER_TEST_DIR } from './paths.ts';
import { AUDIT_AREAS } from './areas.ts';
import { carriedOver, mergeCandidates, renderReport, type WeekSummary } from './report.ts';

const { values } = parseArgs({ options: { previous: { type: 'string' }, date: { type: 'string' } } });
const files = (dir: string, ext: string): string[] => (existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(ext)).sort() : []);

const tests: TestHits[] = files(PER_TEST_DIR, '.jsonl').flatMap((f) =>
  readFileSync(`${PER_TEST_DIR}/${f}`, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line) as TestHits));
const reports = files(MUTANTS_DIR, '.json').filter((f) => !f.endsWith('.config.json'))
  .map((f) => ({ area: f.slice(0, -'.json'.length), report: JSON.parse(readFileSync(`${MUTANTS_DIR}/${f}`, 'utf8')) as StrykerReport }));

const overlap = analyseOverlap(tests);
const mutation = reports.length > 0 ? analyseMutants(reports, `${process.cwd().replaceAll('\\', '/')}/`) : undefined;
const readPrevious = (file: string): unknown => {
  const path = `${values.previous ?? ''}/${file}`;
  const text = values.previous && existsSync(path) ? readFileSync(path, 'utf8').trim() : '';
  return text ? JSON.parse(text) : undefined;
};
const previous = readPrevious('summary.json') as WeekSummary | undefined;
const previousDetails = readPrevious('details.json') as Pick<MutationAnalysis, 'files' | 'survivors'> | undefined;
const current = AUDIT_AREAS.map((a) => a.id);
const ranAreas = new Set(reports.map((r) => r.area));
const missing = current.filter((id) => !ranAreas.has(id));
const carried = previous && previousDetails
  ? carriedOver({ summary: previous, files: previousDetails.files, survivors: previousDetails.survivors }, { areas: ranAreas, files: new Set((mutation?.files ?? []).map((f) => f.file)) }, current)
  : { areas: [], files: [], survivors: [] };
const commit = execSync('git rev-parse --short HEAD').toString().trim();
const { markdown, summary } = renderReport({ date: values.date ?? new Date().toISOString().slice(0, 10), commit, overlap, carried: carried.areas, missing, ...(mutation ? { mutation } : {}), ...(previous ? { previous } : {}) });

const out = `${AUDIT_DIR}/report`;
mkdirSync(out, { recursive: true });
writeFileSync(`${out}/summary.md`, markdown);
writeFileSync(`${out}/summary.json`, `${JSON.stringify(summary, null, 1)}\n`);
const name = (t: { file: string; name: string }): string => `${t.file} :: ${t.name}`;
writeFileSync(`${out}/details.json`, JSON.stringify({
  files: [...(mutation?.files ?? []), ...carried.files],
  survivors: [...(mutation?.survivors ?? []), ...carried.survivors],
  catchNothing: mutation?.catchNothing ?? [],
  mergeCandidates: mutation && missing.length === 0 ? mergeCandidates(overlap, mutation) : [],
  noExpect: overlap.noExpect.map(name),
  twinGroups: overlap.twinGroups.map((g) => g.map(name)),
}, null, 1));
console.log(`${out}/summary.md: ${tests.length} tests recorded, ${reports.length} mutation reports`);
