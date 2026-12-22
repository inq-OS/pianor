/**
 * The weekly test audit's report (docs/testing.md section 12): a markdown page for the job summary and the reports
 * branch, and a small summary kept for next week's comparison. It proposes; a person or agent decides with the rules
 * of that section, never this report alone.
 */
import type { MutationAnalysis } from './mutants.ts';
import type { Overlap } from './overlap.ts';

export interface WeekSummary {
  readonly date: string;
  readonly commit: string;
  readonly tests: number;
  readonly areas: readonly { readonly area: string; readonly score: number; readonly killed: number; readonly timeout: number; readonly survived: number; readonly noCoverage: number }[];
}

/** A test title that names an acceptance criterion (a feature or core id, then `.AC` and its number): such a test stays (testing.md section 9). */
const CRITERION = /\b(?:ft_(?:\d+|Y)_\d+[a-z]?|core_\d+)\.AC\d+/;
const key = (t: { file: string; name: string }): string => `${t.file} :: ${t.name}`;

/** Tests whose every mutant kill another test also makes, whose lines another test runs too, and that name no criterion. */
export const mergeCandidates = (overlap: Overlap, mutation: MutationAnalysis): string[] => {
  const covered = new Set([...overlap.subsumed.map((s) => key(s.test)), ...overlap.twinGroups.flatMap((g) => g.slice(1).map(key))]);
  return mutation.everyCatchShared.filter((t) => covered.has(t) && !CRITERION.test(t));
};

const LIMIT = 100;
const pct = (x: number): string => `${(x * 100).toFixed(1)}%`;
const list = (items: readonly string[]): string =>
  items.length === 0 ? 'None.\n' : `${items.slice(0, LIMIT).map((t) => `- ${t}`).join('\n')}\n${items.length > LIMIT ? `- ... and ${items.length - LIMIT} more (details.json)\n` : ''}`;

export const renderReport = (input: { date: string; commit: string; overlap: Overlap; mutation?: MutationAnalysis; previous?: WeekSummary }): { markdown: string; summary: WeekSummary } => {
  const { date, commit, overlap, mutation, previous } = input;
  const areas = (mutation?.areas ?? []).map((a) => ({ area: a.area, score: a.score, killed: a.killed, timeout: a.timeout, survived: a.survived, noCoverage: a.noCoverage }));
  const out: string[] = [`# Test audit ${date} (${commit})`, ''];

  out.push('## Mutation score by area', '');
  if (!mutation) out.push('No mutation report this week: the mutation jobs failed or were not run. See the workflow run.', '');
  else {
    out.push('| Area | Caught | Change (points) | Killed | Survived | No test |', '| --- | --- | --- | --- | --- | --- |');
    for (const a of areas) {
      const before = previous?.areas.find((p) => p.area === a.area);
      const change = before ? `${a.score >= before.score ? '+' : ''}${((a.score - before.score) * 100).toFixed(1)}` : 'new';
      out.push(`| ${a.area} | ${pct(a.score)} | ${change} | ${a.killed + a.timeout} | ${a.survived} | ${a.noCoverage} |`);
    }
    out.push('', '## Survivors: changes no test noticed', '', 'Each is a missing check, code that does nothing, or caught only by a slow test left out of this run (tools/test-audit/slowTests.ts). Worst files first in details.json.', '');
    out.push('| File | Line | Change | To | Tests that ran it |', '| --- | --- | --- | --- | --- |');
    for (const s of mutation.survivors.slice(0, LIMIT)) out.push(`| \`${s.file}\` | ${s.line} | ${s.mutator} | \`${s.replacement.replaceAll('|', '\\|').replaceAll('\n', ' ').slice(0, 60)}\` | ${s.coveredBy} |`);
    if (mutation.survivors.length > LIMIT) out.push(`| ... and ${mutation.survivors.length - LIMIT} more | | | | |`);
    out.push('', `## Tests that ran mutated code and caught nothing (${mutation.catchNothing.length})`, '', list(mutation.catchNothing));
    const candidates = mergeCandidates(overlap, mutation);
    out.push(`## Merge candidates (${candidates.length})`, '', 'Every mutant each kills is killed by another test, and another test runs all its lines; none names a criterion. Merge into a table-driven test, or keep with a reason (docs/testing.md section 12).', '', list(candidates));
    out.push(`A set of ${mutation.minimalKillers.length} of the ${mutation.killsByTest.size} killing tests kills every killed mutant.`, '');
  }

  out.push('## Per-test coverage', '', '| Measure | Tests |', '| --- | --- |');
  out.push(`| Tests recorded | ${overlap.tests} |`, `| Run something no other test runs | ${overlap.unique.length} |`);
  out.push(`| Exact twins (same lines and branches) | ${overlap.twinGroups.reduce((n, g) => n + g.length, 0)} in ${overlap.twinGroups.length} groups |`);
  out.push(`| A strict part of one other test | ${overlap.subsumed.length} |`, `| Smallest set with the same coverage | ${overlap.minimalSet.length} |`);
  out.push(`| Run no measured code | ${overlap.noCode.length} |`, `| Make no \`expect\` call | ${overlap.noExpect.length} |`, '');
  out.push('Twins are often the same code with different data and answers: coverage alone never justifies a deletion.', '');

  return { markdown: out.join('\n'), summary: { date, commit, tests: overlap.tests, areas } };
};
