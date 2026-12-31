import { spawnSync } from 'node:child_process';
import { existsSync, chmodSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { describe, expect, it } from 'vitest';

/* The CI rules of the workflow ledger, held against the workflow files themselves (d042, d090, d165, d288, d289). Read as text. */
const file = (name: string): string => readFileSync(`.github/workflows/${name}`, 'utf8');
/** The block under a key at the given indent, up to the next key at that indent. */
const block = (text: string, key: string, indent: number): string => {
  const pad = ' '.repeat(indent);
  const start = text.indexOf(`\n${pad}${key}:`);
  if (start < 0) return '';
  const rest = text.slice(start + 1);
  const next = rest.slice(1).search(new RegExp(`\\n${pad}[\\w-]+:`));
  return next < 0 ? rest : rest.slice(0, next + 1);
};
const job = (name: string, id: string): string => block(block(`\n${file(name)}`, 'jobs', 0), id, 2);
/** The shell of a job's step, by the start of its name, ready for `bash -c`. */
const shell = (jobText: string, step: string): string => {
  const from = jobText.slice(jobText.indexOf(`- name: ${step}`));
  const body = /run: \|\n([\s\S]*?)(?=\n {6}- |$)/.exec(from)?.[1] ?? '';
  return body.replace(/^ {10}/gm, '');
};
/** Runs a step's shell with a stand-in `gh` (a bash body) first on the path; gives its exit code and what it wrote to GITHUB_OUTPUT. */
const runStep = (script: string, gh: string, env: Record<string, string>, cwd = process.cwd()): { status: number; output: string } => {
  const dir = mkdtempSync(join(tmpdir(), 'pianor-ci-'));
  try {
    writeFileSync(join(dir, 'gh'), `#!/usr/bin/env bash\n${gh}\n`);
    chmodSync(join(dir, 'gh'), 0o755);
    const out = join(dir, 'out');
    writeFileSync(out, '');
    const status = spawnSync('bash', ['-e', '-o', 'pipefail', '-c', script], {
      cwd, env: { ...process.env, PATH: `${dir}${delimiter}${process.env['PATH'] ?? ''}`, GITHUB_OUTPUT: out, GITHUB_REPOSITORY: 'x/y', ...env }, encoding: 'utf8',
    }).status ?? -1;
    return { status, output: readFileSync(out, 'utf8') };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
};
/** A job's `if:` on one line, written after it or folded under it. */
const condition = (jobText: string): string => (/\n {4}if: (?:>-\n((?: {6}.*\n)+)|(.*))/.exec(jobText)?.slice(1).find(Boolean) ?? '').replace(/^\$\{\{ | \}\}$/g, '').replace(/\s+/g, ' ').trim();
const triggers = (name: string): string => block(`\n${file(name)}`, 'on', 0);

describe('the CI workflows (d042, d090)', () => {
  it('runs the static checks, unit tests and art rules on Ubuntu with Node 24 on every pull request push, never on a push to main', () => {
    expect(triggers('ci.yml')).toMatch(/pull_request:[\s\S]*workflow_dispatch:[\s\S]*schedule:/);
    expect(triggers('ci.yml')).not.toMatch(/\n {2}push:/);
    for (const id of ['static', 'unit', 'art']) {
      expect(job('ci.yml', id)).toContain('runs-on: ubuntu-latest');
      expect(job('ci.yml', id)).toContain('node-version: 24');
    }
    for (const id of ['static', 'unit']) expect(job('ci.yml', id)).toContain('npm ci --ignore-scripts');
  });

  it('the required check job is green only when the static checks and the unit tests, run side by side, both passed', () => {
    const check = job('ci.yml', 'check');
    expect(check).toContain('name: check');
    expect(check).toContain('needs: [static, unit, browser]');
    // a replaced run's gate ends with it; every other end of the jobs it needs still runs it
    expect(condition(check)).toMatch(/^!cancelled\(\) && !github\.event\.pull_request\.draft && /);
    for (const id of ['static', 'unit']) expect(job('ci.yml', id)).not.toContain('needs:');
  });

  it('the check job takes no machine when everything passed: GitHub counts a skipped job as passed', () => {
    // the condition as GitHub reads it, with each needed job's result put in
    const runs = (unit: string, browser: string, checks = 'success', cancelled = false, draft = false): boolean => {
      const results: Record<string, string> = { 'needs.static.result': checks, 'needs.unit.result': unit, 'needs.browser.result': browser };
      const text = condition(job('ci.yml', 'check'))
        .replace(/needs\.\w+\.result/g, (name) => `'${results[name]!}'`)
        .replace('cancelled()', String(cancelled)).replace('github.event.pull_request.draft', String(draft));
      return new Function(`return ${text};`)() as boolean;
    };
    expect(runs('success', 'skipped')).toBe(false);
    expect(runs('success', 'success')).toBe(false);
    for (const bad of ['failure', 'cancelled', 'skipped']) {
      expect(runs(bad, 'skipped')).toBe(true);
      expect(runs('success', 'skipped', bad)).toBe(true);
    }
    for (const bad of ['failure', 'cancelled']) expect(runs('success', bad)).toBe(true);
    expect(runs('failure', 'skipped', 'success', true)).toBe(false);
    expect(runs('failure', 'skipped', 'success', false, true)).toBe(false);
  });

  it('the check job is the only gate: a second one in a row would wait for a machine of its own', () => {
    const ids = [...block(`\n${file('ci.yml')}`, 'jobs', 0).matchAll(/\n {2}([\w-]+):/g)].map((m) => m[1]!);
    expect(ids).toEqual(['check', 'static', 'unit', 'art', 'music', 'browser', 'nightly-alert']);
    expect(job('ci.yml', 'browser')).toContain('needs: [static, unit]');
  });

  it('the check job waits for the browser tests a label asked for, and failed ones count only while the label is on', () => {
    const script = shell(job('ci.yml', 'check'), 'Quick checks passed');
    const list = (jobs: string[]): string => `printf '%s\\n' ${jobs.map((j) => `"${j}"`).join(' ')}`;
    const gate = (unit: string, browser: string, labels = 'exit 1', jobs: string[] = [], number = '7', checks = 'success'): number =>
      runStep(script, `case "$2" in */pulls/7) ${labels} ;; */runs/9/jobs*) ${list(jobs)} ;; *) exit 1 ;; esac`, { STATIC: checks, UNIT: unit, BROWSER: browser, NUMBER: number, RUN: '9' }).status;
    // nothing asked for them, or they passed: no question to GitHub
    expect(gate('success', 'skipped')).toBe(0);
    expect(gate('success', 'success')).toBe(0);
    for (const bad of ['failure', 'cancelled', 'skipped', '']) {
      expect(gate(bad, 'skipped')).toBe(1);
      expect(gate('success', 'skipped', 'exit 1', [], '7', bad)).toBe(1);
    }
    const e2eRed = ['success browser / e2e (1/10)', 'failure browser / e2e (2/10)', 'success browser / visual'];
    expect(gate('success', 'failure', 'echo "other ci:e2e"', e2eRed)).toBe(1);
    expect(gate('success', 'cancelled', 'echo ci:e2e', ['cancelled browser / e2e (2/10)'])).toBe(1);
    expect(gate('success', 'failure', 'echo other', e2eRed)).toBe(0);
    // they never started, so GitHub lists the calling job alone; the joined report is no test
    for (const never of ['cancelled browser', 'failure browser']) for (const label of ['ci:e2e', 'ci:visual']) expect(gate('success', 'failure', `echo ${label}`, [never])).toBe(1);
    expect(gate('success', 'failure', 'echo ci:e2e', ['success browser / e2e (1/10)', 'failure browser / e2e report', 'failure browser / visual'])).toBe(0);
    // each label counts for its own tests
    expect(gate('success', 'failure', 'echo ci:visual', e2eRed)).toBe(0);
    expect(gate('success', 'failure', 'echo ci:e2e', ['success browser / e2e (1/10)', 'failure browser / visual'])).toBe(0);
    expect(gate('success', 'failure', 'echo "ci:e2e ci:visual"', ['success browser / e2e (1/10)', 'failure browser / visual'])).toBe(1);
    // GitHub does not answer, or the nightly run, which has no pull request
    expect(gate('success', 'failure', 'exit 1', e2eRed)).toBe(1);
    expect(gate('success', 'failure', 'echo', e2eRed, '')).toBe(1);
    expect(job('browser-tests.yml', 'e2e-report')).toContain('continue-on-error: true');
  });

  it('failed browser tests that hold the check run a second time by themselves, once, and nothing else does', () => {
    const text = `\n${file('rerun-browser.yml')}`;
    expect(block(text, 'on', 0)).toMatch(/workflow_run:\s+workflows: \[CI\]\s+types: \[completed\]/);
    expect(text).toContain("github.event.workflow_run.event == 'pull_request' && github.event.workflow_run.conclusion == 'failure' && github.event.workflow_run.run_attempt < 5");
    expect(text).not.toContain('actions/checkout');
    const script = shell(job('rerun-browser.yml', 'rerun'), 'Rerun when');
    const list = (jobs: string[]): string => jobs.length > 0 ? `printf '%s\\n' ${jobs.map((j) => `"${j}"`).join(' ')}` : 'true';
    const reran = (jobs: string[], earlier: string[] = [], newest = 7): boolean =>
      runStep(script, `case "$*" in *POST*rerun-failed-jobs) echo yes >> "$GITHUB_OUTPUT" ;; *workflows/ci.yml/runs*'branch=claude/a/b'*) echo ${newest} ;; *filter=all*) ${list(earlier)} ;; *) ${list(jobs)} ;; esac`, { RUN: '7', ATTEMPT: '2', BRANCH: 'claude/a/b' }).output === 'yes\n';
    const passed = ['success static checks', 'success unit tests'];
    const red = [...passed, 'failure browser / e2e (3/10)', 'failure check'];
    expect(reran(red)).toBe(true);
    // a newer push has a run of its own, which a second try of this one would stop
    expect(reran(red, [], 8)).toBe(false);
    expect(reran(red, [...passed, 'failure browser / e2e (4/10)', 'failure check'])).toBe(false);
    for (const end of ['cancelled', 'timed_out']) expect(reran(red, [...passed, `${end} browser / e2e (3/10)`, 'failure check'])).toBe(false);
    // the first attempt ended at the quick checks: this was the browser tests' first try
    expect(reran(red, ['success static checks', 'failure unit tests', 'skipped browser', 'failure check'])).toBe(true);
    expect(reran(['success static checks', 'failure unit tests', 'skipped browser', 'failure check'])).toBe(false);
    expect(reran([...passed, 'failure browser / e2e (3/10)', 'success check'])).toBe(false);
    expect(reran([...passed, 'failure art rules', 'success check'])).toBe(false);
    // a second try gives its logs under the same names
    const uploads = file('browser-tests.yml').split('uses: actions/upload-artifact').slice(1);
    for (const upload of uploads) expect(upload.slice(0, 200)).toContain('overwrite: true');
  });

  it('an edited description reruns the quick checks that failed, never the browser tests', () => {
    const script = shell(job('pr-events.yml', 'rerun-check'), 'Rerun the failed jobs');
    const reran = (run: string, passed: string): boolean =>
      runStep(script, `case "$1 $2" in "run list") ${run} ;; "run rerun") echo yes >> "$GITHUB_OUTPUT" ;; *) echo ${passed} ;; esac`, { SHA: 'abc' }).output === 'yes\n';
    // how many of the static checks and the unit tests passed
    expect(reran('echo 7', '1')).toBe(true);
    expect(reran('echo 7', '2')).toBe(false);
    expect(reran('true', '1')).toBe(false);
  });

  it('a label taken off runs the check job again when the browser tests had failed it, and nothing else', () => {
    expect(triggers('pr-events.yml')).toContain('types: [labeled, unlabeled, edited]');
    const script = shell(job('pr-events.yml', 'uncheck'), 'Rerun the check job');
    const reran = (run: string, ...jobs: string[]): string =>
      runStep(script, `case "$*" in run*) ${run} ;; *POST*) echo "$*" >> "$GITHUB_OUTPUT" ;; *) printf '%s\\n' ${jobs.map((j) => `"${j}"`).join(' ')} ;; esac`, { SHA: 'abc' }).output.trim();
    expect(reran('echo 7', 'success 1 static checks', 'success 4 unit tests', 'failure 2 browser / e2e (3/10)', 'failure 3 check')).toBe('api -X POST repos/x/y/actions/jobs/3/rerun');
    expect(reran('echo 7', 'success 1 static checks', 'failure 4 unit tests', 'failure 3 check')).toBe('');
    expect(reran('echo 7', 'success 1 static checks', 'success 4 unit tests', 'success 3 check')).toBe('');
    expect(reran('true')).toBe('');
  });

  it('ft_0_00.AC2 runs typecheck, lint, tests, piece build and lint, build and end-to-end in CI', () => {
    const check = job('ci.yml', 'static');
    for (const step of ['npm run typecheck', 'npm run lint', 'npm run analyze', 'npm run piece:build', 'npm run piece:lint', 'npx vite build']) expect(check).toContain(step);
    expect(job('ci.yml', 'unit')).toContain("npm run ${{ github.event_name == 'pull_request' && 'test:unit' || 'test:coverage' }}");
    const scripts = (JSON.parse(readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> }).scripts;
    // the coverage gate counts what the long tests moved out of the unit tests cover, so it runs those too
    expect(scripts['test:coverage'], 'the same tests and those, counted').toBe('npm run test:most -- --coverage');
    expect(scripts['test:unit']).toMatch(/^npm run test:most -- --exclude /);
    expect(job('ci.yml', 'art')).toContain('npm run test:art');
    for (const file of ['pictureRules', 'oneSkyOneSea']) expect(scripts['test:art']).toContain(`tools/art/${file}.test.ts`);
    expect(job('browser-tests.yml', 'e2e')).toContain('npm run test:e2e');
  });

  it('ft_Y_04.AC36 the scan cleaner and the other long tests run in the static checks job, without coverage, which only slowed them down', () => {
    expect(job('ci.yml', 'static')).toContain('npm run test:long');
    const scripts = (JSON.parse(readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> }).scripts;
    const long = scripts['test:long']!.replace('vitest run ', '').split(' ');
    expect(long).toEqual(expect.arrayContaining(['tools/import/clean.realScans.test.ts', 'tools/import/clean.regression.test.ts']));
    for (const file of long) expect(existsSync(file), file).toBe(true);
    // left out of the one run and not in the other, a test would run nowhere; the painted pictures' tests are the art rules job's
    const left = [...`${scripts['test:most']} ${scripts['test:unit']}`.matchAll(/--exclude (\S+)/g)].map((m) => m[1]!).filter((f) => !/pictureRules|oneSkyOneSea|keri\//.test(f));
    expect(left.sort()).toEqual(long.sort());
    expect(scripts['check:ci']).toContain('npm run test:long');
  });

  it('commands run side by side all run to their end, and one that fails, whichever, fails the step and is named', () => {
    const run = (...commands: string[]) => {
      const { status, stdout } = spawnSync('bash', ['tools/ci/side-by-side.sh', ...commands], { encoding: 'utf8' });
      return { status, lines: stdout.trim().split('\n') };
    };
    expect(run('echo one', 'sleep 0.2; echo two')).toEqual({ status: 0, lines: ['one', '== sleep 0.2; echo two', 'two'] });
    expect(run('echo one; exit 3', 'echo two')).toEqual({ status: 1, lines: ['one', '== echo two', 'two', '::error::failed: echo one; exit 3'] });
    expect(run('echo one', 'echo two >&2; exit 3')).toEqual({ status: 1, lines: ['one', '== echo two >&2; exit 3', 'two', '::error::failed: echo two >&2; exit 3'] });
  });

  it('ft_1_57 the auto-player job plays the whole check', () => {
    expect(job('ci.yml', 'music')).toContain('npm run autoplay:check');
  });

  it('checks the branch name of every pull request opened, and git checks it before every push', () => {
    expect(job('ci.yml', 'static')).toContain('tools/ci/branch-name-cli.ts');
    expect(job('ci.yml', 'static')).toContain('BRANCH: ${{ github.head_ref }}');
    expect(readFileSync('.githooks/pre-push', 'utf8')).toMatch(/branch-name-cli\.ts "\$\{remote_ref#refs\/heads\/\}" \|\| exit 1/);
  });

  it('judges only a new branch before a push, never a delete or a branch already on the remote', () => {
    const run = (line: string): number => spawnSync('sh', ['.githooks/pre-push'], { input: `${line}\n`, encoding: 'utf8' }).status ?? -1;
    const [zero, sha] = ['0'.repeat(40), '1'.repeat(40)];
    expect(run(`refs/heads/x ${sha} refs/heads/claude/old-name ${zero}`)).toBe(1);
    expect(run(`refs/heads/x ${sha} refs/heads/claude/ci/architect/a-topic ${zero}`)).toBe(0);
    expect(run(`(delete) ${zero} refs/heads/claude/old-name ${sha}`)).toBe(0);
    expect(run(`refs/heads/x ${sha} refs/heads/claude/old-name ${sha}`)).toBe(0);
  });

  it('runs the browser tests only on a label, by hand or on the schedule', () => {
    const browser = job('ci.yml', 'browser');
    for (const kind of ['e2e', 'visual']) expect(browser).toContain(`${kind}: \${{ github.event_name != 'pull_request' || needs.static.outputs.${kind} == 'true' || needs.unit.outputs.${kind} == 'true' || `);
    expect(job('pr-events.yml', 'browser')).toContain("e2e: ${{ github.event.label.name == 'ci:e2e' }}");
  });

  it('starts the browser tests of a pull request only once the quick checks passed; the nightly and manual runs start them whatever it says', () => {
    const browser = job('ci.yml', 'browser');
    expect(browser).toContain('needs: [static, unit]');
    expect(browser).toContain("!cancelled() && (github.event_name != 'pull_request' ||");
    expect(browser).toContain("(needs.static.result == 'success' && needs.unit.result == 'success' &&");
    for (const id of ['static', 'unit']) for (const kind of ['e2e', 'visual']) expect(browser).toContain(`needs.${id}.outputs.${kind} == 'true'`);
  });

  it('a draft has no quick checks, so its label alone starts the browser tests, at once and on every push', () => {
    const browser = job('ci.yml', 'browser');
    expect(browser).toContain('(github.event.pull_request.draft && (contains(github.event.pull_request.labels.*.name, \'ci:e2e\') ||');
    for (const kind of ['e2e', 'visual']) expect(browser).toContain(`|| (github.event.pull_request.draft && contains(github.event.pull_request.labels.*.name, 'ci:${kind}')) }}`);
    const script = shell(job('pr-events.yml', 'when'), 'Does the CI run');
    expect(runStep(script, 'case "$1" in run) echo 7 ;; api) echo "" ;; esac', { SHA: 'abc', DRAFT: 'true', LABEL: 'ci:e2e' }).output.trim()).toBe('start=true');
  });

  it('the static checks and the unit tests read the labels last, so a label added while they ran counts; unreadable three times, it takes those of the push, warns and stays green', () => {
    for (const id of ['static', 'unit']) {
      expect(job('ci.yml', id)).toContain('e2e: ${{ steps.labels.outputs.e2e }}\n      visual: ${{ steps.labels.outputs.visual }}');
      expect(job('ci.yml', id).split('\n      - ').at(-1)).toMatch(/^name: Are the browser tests asked for\n {8}id: labels\n[\s\S]*run: bash tools\/ci\/browser-labels\.sh/);
    }
    const script = readFileSync('tools/ci/browser-labels.sh', 'utf8');
    const read = (gh: string, atPush: string) => runStep(script, gh, { AT_PUSH: atPush, NUMBER: '1', RETRY_WAIT: '0' });
    expect(read('echo "ci:e2e other"', '')).toEqual({ status: 0, output: 'e2e=true\nvisual=false\n' });
    expect(read('echo "ci:visual ci:e2e"', '')).toEqual({ status: 0, output: 'e2e=true\nvisual=true\n' });
    expect(read('echo ""', 'ci:e2e')).toEqual({ status: 0, output: 'e2e=false\nvisual=false\n' });
    expect(read('echo "{}"; exit 1', 'ci:visual')).toEqual({ status: 0, output: 'e2e=false\nvisual=true\n' });
    // one failed call is not the end of it: the second answers
    expect(read('if [ -e "$GITHUB_OUTPUT.once" ]; then echo ci:e2e; else touch "$GITHUB_OUTPUT.once"; exit 1; fi', '')).toEqual({ status: 0, output: 'e2e=true\nvisual=false\n' });
    expect(script).toContain('::warning::');
    expect(script).toContain('timeout 20 gh api');
  });

  it('a label starts the browser tests at once when the quick checks passed without it, and leaves them to CI while they wait or CI runs them', () => {
    const script = shell(job('pr-events.yml', 'when'), 'Does the CI run');
    /** `run`: the CI run on the head commit; `jobs`: a shell body that lists its jobs. */
    const start = (run: string, jobs: string, label = 'ci:e2e'): string =>
      runStep(script, `case "$1" in run) ${run} ;; api) ${jobs} ;; esac`, { SHA: 'abc', DRAFT: 'false', LABEL: label, WAIT: '0' }).output.trim();
    const list = (...jobs: string[]): string => `printf '%s\\n' ${jobs.map((j) => `"${j}"`).join(' ')}`;
    const [found, none, broken] = ['echo 7', 'true', 'exit 1'];
    /** A job that reads the labels: its state, and that of the step that reads them. */
    const reads = (name: string, state: string, asked: string): string[] => [`${state} ${name}`, `asked ${asked} ${name}`];
    const both = (state: string, asked: string): string[] => [...reads('static checks', 'completed success', 'completed'), ...reads('unit tests', state, asked)];
    const passed = both('completed success', 'completed');
    // CI saw no label, or its tests are over
    expect(start(found, list(...passed, 'completed skipped browser', 'completed success check'))).toBe('start=true');
    expect(start(found, list(...passed, 'completed failure browser / e2e (1/10)', 'completed failure check'))).toBe('start=true');
    // its browser tests go or wait: the same kind is left alone, the other kind starts
    for (const state of ['queued -', 'in_progress -']) {
      expect(start(found, list(...passed, 'completed success browser / e2e (1/10)', `${state} browser / e2e (2/10)`))).toBe('start=false');
      expect(start(found, list(...passed, `${state} browser / e2e (2/10)`), 'ci:visual')).toBe('start=true');
    }
    // one of the two has yet to read the labels, whatever the other did, or one failed
    for (const [state, asked] of [['queued -', '-'], ['in_progress -', 'pending'], ['in_progress -', 'queued'], ['completed failure', 'completed'], ['completed cancelled', '-']] as const) expect(start(found, list(...both(state, asked)))).toBe('start=false');
    expect(start(found, list(...reads('static checks', 'in_progress -', 'pending'), ...reads('unit tests', 'completed success', 'completed')))).toBe('start=false');
    expect(start(found, 'true')).toBe('start=false');
    // while the last one reads them, or CI has not listed its browser job yet, it looks again
    const later = (first: string[], ...then: string[]): string => `if [ -e "$GITHUB_OUTPUT.once" ]; then ${list(...then)}; else touch "$GITHUB_OUTPUT.once"; ${list(...first)}; fi`;
    for (const first of [both('in_progress -', 'in_progress'), both('in_progress -', 'completed'), passed]) {
      expect(start(found, later(first, ...passed, 'queued - browser / e2e (1/10)'))).toBe('start=false');
      expect(start(found, later(first, ...passed, 'completed skipped browser'))).toBe('start=true');
    }
    // the list as GitHub gives it, read by the step's own jq: a job yet to read, one that has, one of an older branch without the step
    const query = /--jq '(\.jobs\[\][^']*asked[^']*)'/.exec(script)![1]!;
    const step = (status: string) => ({ name: 'Are the browser tests asked for', status });
    const listed = spawnSync('jq', ['-r', query], {
      input: JSON.stringify({ jobs: [
        { name: 'static checks', status: 'in_progress', conclusion: null, steps: [step('pending')] }, { name: 'unit tests', status: 'queued', conclusion: null },
        { name: 'static checks', status: 'completed', conclusion: 'success', steps: [step('completed')] }, { name: 'unit tests', status: 'completed', conclusion: 'success', steps: [] },
        { name: 'browser', status: 'completed', conclusion: 'skipped', steps: [] },
      ] }), encoding: 'utf8',
    });
    if (!listed.error) {
      expect(listed.stdout.trim().split('\n')).toEqual([...reads('static checks', 'in_progress -', 'pending'), ...reads('unit tests', 'queued -', '-'), ...passed, 'completed skipped browser']);
    }
    // a draft made ready meanwhile: its run had no quick checks
    expect(start(found, list(...reads('static checks', 'completed skipped', '-'), ...reads('unit tests', 'completed skipped', '-')))).toBe('start=true');
    // no CI run, or GitHub does not answer: twice is better than never
    expect(start(none, broken)).toBe('start=true');
    expect(start(broken, broken)).toBe('start=true');
    expect(start(found, broken)).toBe('start=true');
    expect(job('pr-events.yml', 'browser')).toContain("needs: when\n    if: needs.when.outputs.start == 'true'");
  });

  it('a newer browser run of a pull request replaces the older one, whichever event started it; full runs never replace each other', () => {
    for (const [id, name] of [['e2e', 'e2e-${{ matrix.shard }}'], ['visual', 'visual']] as const) {
      const text = job('browser-tests.yml', id);
      expect(text).toContain(`group: browser-${name}-\${{ inputs.full && github.run_id || github.ref }}`);
      expect(text).toContain('cancel-in-progress: true');
    }
  });

  it('runs everything on main every night (d090): one schedule, daily, which the browser jobs and the fresh painting follow', () => {
    const ci = file('ci.yml');
    const crons = [...ci.matchAll(/cron: '([^']+)'/g)].map((m) => m[1]);
    expect(crons).toEqual(['0 2 * * *']);
    expect(ci).toContain("github.event.schedule == '0 2 * * *'");
    expect(ci).not.toContain("'0 3 * * 1'");
  });

  it('runs the security scan once a week and by hand, never on a push or a pull request, over all three of our languages', () => {
    const on = triggers('codeql.yml');
    expect(on).toMatch(/workflow_dispatch:[\s\S]*cron: '\d+ \d+ \* \* \d'/);
    expect(on).not.toMatch(/pull_request|\n {2}push:/);
    const scan = job('codeql.yml', 'analyze');
    expect(scan).toContain('language: [javascript-typescript, python, actions]');
    expect(scan).toContain('security-events: write');
  });

  it('runs every browser test on main when the last full run began two hours ago or more, one at a time (d090)', () => {
    const text = file('main-browser.yml');
    expect(triggers('main-browser.yml')).toContain('branches: [main]');
    expect(text).toMatch(/group: main-browser\n {2}cancel-in-progress: false/);
    expect(job('main-browser.yml', 'browser')).toMatch(/if: needs\.due\.outputs\.due == 'true'[\s\S]*full: true\n {6}e2e: true\n {6}visual: true/);
    // started by hand on another branch it would write that branch's failures down as main's
    expect(job('main-browser.yml', 'due')).toContain("if: github.ref == 'refs/heads/main'");
    expect(job('main-browser.yml', 'record')).toContain('persist-credentials: false');
    const clock = shell(job('main-browser.yml', 'due'), 'Two hours since');
    const due = (runs: string, browserJobs: string, event = 'push') =>
      runStep(clock, `case "$2" in */main-browser.yml/runs*) ${runs} ;; */runs/7/jobs*) echo ${browserJobs} ;; *) exit 1 ;; esac`, { EVENT: event });
    expect(due('true', '0').output).toContain('due=true');
    expect(due('echo 7', '10').output).toContain('due=false');
    expect(due('echo 7', '0').output).toContain('due=true'); // it waited long and only looked at the clock
    expect(due('exit 1', '0').status).not.toBe(0);
    expect(due('exit 1', '0', 'workflow_dispatch').output).toContain('due=true');
  });

  it('every job that builds the game keeps Keri\'s paintings between runs, restored after npm ci, which clears them (d090)', () => {
    for (const [name, id] of [['ci.yml', 'static'], ['browser-tests.yml', 'e2e'], ['browser-tests.yml', 'visual'], ['main-smoke.yml', 'smoke'], ['update-snapshots.yml', 'update']] as const) {
      const text = job(name, id);
      expect(text.indexOf('uses: ./.github/actions/paintings'), `${name} ${id}`).toBeGreaterThan(text.indexOf('run: npm ci'));
    }
    const action = readFileSync('.github/actions/paintings/action.yml', 'utf8');
    expect(action).toContain(`path: ${/^const CACHE = '(.+)';$/m.exec(readFileSync('tools/vite-keri.ts', 'utf8'))![1]}`);
    expect(action).toContain('restore-keys: pianor-keri-');
  });

  it('runs the smoke tests on every push to main, and a red one or a red nightly run opens an issue (d090)', () => {
    const smoke = file('main-smoke.yml');
    expect(triggers('main-smoke.yml')).toContain('branches: [main]');
    expect(smoke).toContain('npm run test:e2e:smoke');
    expect(smoke).toContain('gh issue create');
    const alert = job('ci.yml', 'nightly-alert');
    expect(alert).toContain("github.event.schedule == '0 2 * * *'");
    expect(alert).toContain('gh issue create');
    expect(alert).toContain('needs: [check, art, music, browser]');
  });
});

describe('the update of open pull requests after a merge to main', () => {
  it('clears a conflict in a generated table and in neighbouring items, and pushes to no other', () => {
    const dir = mkdtempSync(join(tmpdir(), 'pianor-update-'));
    const work = join(dir, 'work');
    const git = (...args: string[]): string => {
      const run = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], { cwd: args[0] === 'init' ? dir : work, encoding: 'utf8' });
      if (run.status !== 0) throw new Error(`git ${args.join(' ')}: ${run.stderr}`);
      return run.stdout.trim();
    };
    /** A page: hand-written text, a generated table, two tags that touch, and a line far from all of them. */
    const page = (text: string, row: string, tags = ['- TODO: a red door', '- TODO: a blue boat'], last = 'end'): string =>
      `${text}\n\n<!-- docs:index authoring -->\n${row}\n<!-- /docs:index -->\n\n1\n2\n3\n\n${tags.join('\n')}\n\n4\n5\n6\n${last}\n`;
    const commit = (body: string): void => {
      writeFileSync(join(work, 'PAGE.md'), body);
      git('commit', '-qam', 'change');
    };
    try {
      git('init', '-q', '--bare', '-b', 'main', 'origin.git');
      git('init', '-q', '-b', 'main', 'work');
      git('remote', 'add', 'origin', join(dir, 'origin.git'));
      writeFileSync(join(work, '.gitattributes'), 'PAGE.md merge=docs-index\n');
      writeFileSync(join(work, '.gitignore'), 'tools\n');
      symlinkSync(join(process.cwd(), 'tools'), join(work, 'tools'));
      writeFileSync(join(work, 'PAGE.md'), page('text', 'row'));
      git('add', '.gitattributes', '.gitignore', 'PAGE.md');
      git('commit', '-qm', 'start');
      const bodies = { clean: page('text', 'row', undefined, 'end of the branch'), table: page('text', 'row of the branch'), text: page('text of the branch', 'row'), items: page('text', 'row', ['- TODO: a blue boat']) };
      for (const [name, body] of Object.entries(bodies)) {
        git('checkout', '-q', '-b', name, 'main');
        commit(body);
      }
      git('checkout', '-q', 'main');
      commit(page('text of main', 'row of main', ['- TODO: a red door', '- TODO: a green boat']));
      git('push', '-q', 'origin', 'main', ...Object.keys(bodies));
      git('fetch', '-q', 'origin');
      const names = Object.keys(bodies);
      const before = Object.fromEntries(names.map((name) => [name, git('rev-parse', `origin/${name}`)]));

      const script = shell(job('update-prs.yml', 'update'), 'Merge main into each open pull request');
      expect(runStep(script, `printf '${names.join('\\n')}\\n'`, { RUNNER_TEMP: dir, GIT_AUTHOR_NAME: 't' }, work).status).toBe(0);
      git('fetch', '-q', 'origin');
      expect(git('rev-parse', 'origin/clean')).toBe(before['clean']);
      expect(git('rev-parse', 'origin/text')).toBe(before['text']);
      expect(git('rev-parse', 'origin/table')).not.toBe(before['table']);
      expect(git('merge-base', 'origin/table', 'origin/main')).toBe(git('rev-parse', 'origin/main'));
      expect(git('show', 'origin/table:PAGE.md')).toContain('text of main');
      expect(git('show', 'origin/items:PAGE.md')).toContain('3\n\n- TODO: a green boat\n\n4');
      expect(git('merge-base', 'origin/items', 'origin/main')).toBe(git('rev-parse', 'origin/main'));
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('the weekly test audit (docs/testing.md section 12)', () => {
  it('runs on its schedule and by hand, never on a pull request or a push, and mutates the areas the tool names', () => {
    const on = triggers('test-audit.yml');
    expect(on).toMatch(/schedule:[\s\S]*workflow_dispatch:/);
    expect(on).not.toMatch(/pull_request|\n {2}push:/);
    expect(job('test-audit.yml', 'areas')).toContain('tools/test-audit/mutants-cli.ts --list');
    expect(job('test-audit.yml', 'mutants')).toContain('npm run test:audit:mutants -- ${{ matrix.area }}');
    expect(job('test-audit.yml', 'coverage')).toContain('npm run test:audit:coverage');
    // the slow test files are timed first and left out of every area, or the areas never finish
    expect(job('test-audit.yml', 'areas')).toMatch(/npm run test:audit:times \|\| echo/); // a red test there never stops the areas
    expect(job('test-audit.yml', 'mutants')).toContain('PIANOR_SLOW_TESTS: ${{ needs.areas.outputs.slow }}');
  });

  it('commits its report only to the reports branch, never to main', () => {
    const report = job('test-audit.yml', 'report');
    expect(report).toContain('git push origin HEAD:refs/heads/test-audit-reports');
    expect(report.match(/git push[^\n]*/g)).toEqual(['git push origin HEAD:refs/heads/test-audit-reports']);
  });
});

describe('one screenshot baseline per screen for every machine (d288, d289)', () => {
  it('names a baseline without the platform, and the baseline workflow hands back those names', () => {
    expect(readFileSync('playwright.config.ts', 'utf8')).toContain("snapshotPathTemplate: '{snapshotDir}/{testFileDir}/{testFileName}-snapshots/{arg}-chromium{ext}'");
    expect(job('update-snapshots.yml', 'update')).toContain('path: tests/e2e/*-snapshots/*-chromium.png');
  });

  it('what passed is kept for the pull request also when the part fails or a push stops it, each part its own, and a full run plays everything', () => {
    const e2e = job('browser-tests.yml', 'e2e');
    const steps = e2e.split(/^ {6}- /m);
    const restore = steps.find((x) => x.includes('actions/cache/restore'))!, save = steps.find((x) => x.includes('actions/cache/save'))!;
    expect(restore).toMatch(/restore-keys: browser-seen-\$\{\{ github\.event\.pull_request\.number \}\}-\$\{\{ matrix\.shard \}\}-$/m);
    expect(save).toContain('always() && !inputs.full');
    expect(steps.find((x) => x.includes('part-cli.ts remember'))).toContain('always() && !inputs.full');
    expect(steps.find((x) => x.startsWith('name: End-to-end tests, every area'))).not.toContain('part-cli');
  });

  it('a failed browser test can be told on its pull request at once: both callers give the right to write there, the two-hourly run on main does not', () => {
    for (const name of ['ci.yml', 'pr-events.yml']) expect(job(name, 'browser')).toMatch(/permissions:\n\s+contents: read\n\s+pull-requests: write/);
    expect(job('main-browser.yml', 'browser')).not.toContain('write');
    // what the called file asks for itself would be refused to a caller that gives less
    expect(file('browser-tests.yml')).not.toMatch(/^\s*permissions:/m);
    for (const id of ['e2e', 'visual']) expect(job('browser-tests.yml', id)).toMatch(/TELL_PULL: .*pull_request\.number/);
  });

  it('runs every screenshot job on Linux, the baselines committed to the branch, never to main', () => {
    expect(job('browser-tests.yml', 'visual')).toContain('runs-on: ubuntu-latest');
    expect(triggers('update-snapshots.yml').trim()).toMatch(/^on:\s+workflow_dispatch:/);
    const update = job('update-snapshots.yml', 'update');
    expect(update).toContain('runs-on: ubuntu-latest');
    expect(update).toContain("if: github.ref_name != 'main'");
    expect(update).toContain('git push origin "HEAD:${{ github.ref_name }}"');
    for (const name of ['ci.yml', 'browser-tests.yml', 'update-snapshots.yml', 'pr-events.yml']) expect(file(name)).not.toMatch(/windows/i);
  });

  it('draws the screenshot area without a GPU on every machine', () => {
    const config = readFileSync('playwright.config.ts', 'utf8');
    expect(config).toContain("...(area.name === 'visual' ? { launchOptions: { ...(CHROMIUM_PATH ? { executablePath: CHROMIUM_PATH } : {}), args: BROWSER_ARGS } } : {}),");
    expect(config).toMatch(/const BROWSER_ARGS = \[[^\]]*--font-render-hinting=none[^\]]*--disable-lcd-text/);
  });
});

describe('the privacy workflow (d165)', () => {
  const privacy = job('privacy.yml', 'privacy');
  it('runs on pull requests, their edits, and every push to main', () => {
    expect(triggers('privacy.yml')).toMatch(/\n {2}pull_request_target:/);
    expect(triggers('privacy.yml')).not.toMatch(/\n {2}pull_request:/);
    expect(file('privacy.yml')).toContain("cancel-in-progress: ${{ github.event_name == 'pull_request_target' }}");
    expect(triggers('privacy.yml')).toMatch(/types: \[[^\]]*opened[^\]]*synchronize[^\]]*edited[^\]]*\]/);
    expect(triggers('privacy.yml')).toMatch(/push:\s+branches: \[main\]/);
  });

  it('runs the checker of the base commit on the files of the head, installs nothing and keeps no token in a checkout', () => {
    expect(privacy.match(/uses: actions\/checkout/g)).toHaveLength(2);
    expect(privacy.match(/persist-credentials: false/g)).toHaveLength(2);
    expect(privacy).toMatch(/path: checker\s+ref: \$\{\{ github\.event\.pull_request\.base\.sha/);
    expect(privacy).toMatch(/path: head[\s\S]*ref: \$\{\{ github\.event\.pull_request\.head\.sha/);
    expect(privacy).toContain('../checker/tools/docs/privacy-ci.ts');
    expect(privacy).not.toMatch(/\b(npm|npx|yarn|pnpm)\b/);
    expect(privacy.match(/secrets\./g)).toHaveLength(1);
  });

  it('gives the private list only to a branch of this repository, never to a pull request from a fork', () => {
    const words = privacy.split('\n').find((l) => l.includes('PIANOR_PERSONAL_WORDS:')) ?? '';
    expect(words).toContain("(github.event_name != 'pull_request_target' || github.event.pull_request.head.repo.full_name == github.repository) && secrets.PIANOR_PERSONAL_WORDS || ''");
    const allow = privacy.split('\n').find((l) => l.includes('ALLOW_MISSING_LIST:')) ?? '';
    expect(allow).toContain("github.event.pull_request.head.repo.full_name != github.repository");
  });

  it('is the only workflow that sees the private list', () => {
    for (const name of ['ci.yml', 'browser-tests.yml', 'update-snapshots.yml', 'pr-events.yml']) expect(file(name)).not.toContain('PIANOR_PERSONAL_WORDS');
  });
});

describe('the privacy hooks (d165)', () => {
  type Hook = { matcher: string; hooks: { command: string }[] };
  const settings = JSON.parse(readFileSync('.claude/settings.json', 'utf8')) as { hooks: Record<string, Hook[]> };
  const privacyHooks = (event: string): Hook[] => (settings.hooks[event] ?? []).filter((h) => h.hooks.some((c) => c.command.includes('privacy-cli.ts')));
  it('check every write before and after it, and every commit or push through Bash, and stop on a finding', () => {
    for (const event of ['PreToolUse', 'PostToolUse']) {
      const matchers = privacyHooks(event).flatMap((h) => h.matcher.split('|'));
      expect(matchers).toEqual(expect.arrayContaining(['Write', 'Edit', 'MultiEdit', 'NotebookEdit']));
    }
    expect(privacyHooks('PostToolUse').some((h) => h.matcher === 'Bash' && h.hooks[0]?.command.includes('--changed'))).toBe(true);
    for (const h of [...privacyHooks('PreToolUse'), ...privacyHooks('PostToolUse')]) for (const c of h.hooks) expect(c.command).toMatch(/\|\| exit 2$/);
  });

  it('check every commit through git as well, for any tool', () => {
    expect(JSON.parse(readFileSync('package.json', 'utf8')).scripts.prepare).toContain('core.hooksPath .githooks');
    expect(readFileSync('.githooks/pre-commit', 'utf8')).toContain('privacy-cli.ts --staged || exit 1');
    expect(readFileSync('.githooks/commit-msg', 'utf8')).toContain('privacy-cli.ts --message "$1" || exit 1');
  });
});

describe('the machine reader on real scans in the cloud (ft_Y_04.AC51)', () => {
  it('installs Audiveris on the runner and reads the committed scans with the scan floor tool', () => {
    const text = file('audiveris.yml');
    expect(text).toContain('Audiveris/audiveris');
    expect(text).toContain('tools/import/scan-floor-cli.ts --tests tests/fixtures/import/omr --pictures tests/fixtures/import/scans --floor 90');
    expect(triggers('audiveris.yml')).toContain('schedule');
  });

  it("ft_Y_04.AC55 reads the importer's real cases again from their pictures, on a change to them too", () => {
    const text = file('audiveris.yml');
    expect(text).toContain('tools/import/real-cases-cli.ts --out');
    expect(text).toContain("'tests/fixtures/musicxml/real/**'");
  });
});

describe('the weekly test audit goes on where an area ran out of time (docs/testing.md section 12)', () => {
  const text = file('test-audit.yml');

  it('stops an area well before GitHub cuts its job, so that what it tried can still be kept', () => {
    const job = text.slice(text.indexOf('  mutants:'));
    const limit = Number(/timeout-minutes: (\d+)/.exec(job)?.[1]), stop = Number(/PIANOR_AUDIT_MINUTES: (\d+)/.exec(job)?.[1]);
    expect(stop).toBeGreaterThan(0);
    expect(stop).toBeLessThanOrEqual(limit - 20);
  });

  it('goes on only from progress of this repository and this branch, never from a copy\'s pull request', () => {
    const fetch = text.split('\n').find((line) => line.includes('actions/artifacts?name=progress-')) ?? '';
    expect(fetch).toContain('.workflow_run.head_repository_id == .workflow_run.repository_id');
    expect(fetch).toContain('.workflow_run.head_branch == env.GITHUB_REF_NAME');
  });
});
