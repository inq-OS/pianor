import { execFileSync } from 'node:child_process';
import { appendFileSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import type { FullConfig, FullResult, Reporter, Suite, TestCase, TestError, TestResult } from '@playwright/test/reporter';
import { mainKnows } from './mainKnows.ts';
import { judgeRun } from './redOnMain.ts';
import { teller, type Ask, type Teller } from './teller.ts';
import { failureFileName, firstLine, historyLine, runFolderName, summaryMarkdown, type RunRecord, type TestRecord, type TestStatus } from './runLog.ts';

/** Where runs are logged (gitignored); the newest `KEEP_RUNS` run folders are kept, `history.jsonl` grows by one line a run. */
const LOG_DIR = 'test-logs';
const KEEP_RUNS = 30;

const STATUS: Record<ReturnType<TestCase['outcome']>, TestStatus> = { expected: 'passed', unexpected: 'failed', flaky: 'flaky', skipped: 'skipped' };
// eslint-disable-next-line no-control-regex
const plain = (text: string): string => text.replace(/\u001b\[[0-9;]*m/g, '');

/**
 * Writes `test-logs/runs/<start>_<areas>/` for every end-to-end run: `summary.md` (per area, failures, flaky tests),
 * `results.json` (every test) and `failures/<area>__<test>.txt` (error, browser console, output), and appends a line to
 * `test-logs/history.jsonl`. On GitHub Actions the summary also goes to the run's page. The formatting is in `runLog.ts`.
 * On a pull request a test that failed for good is told there at once (`teller.ts`), long before the run ends.
 */
export default class RunLogReporter implements Reporter {
  private config?: FullConfig;
  private suite?: Suite;
  private readonly teller = pullRequestTeller();
  private readonly started = new Date();
  private readonly errors: string[] = [];
  private readonly results = new Map<TestCase, { record: TestRecord; detail: string }>();

  onBegin(config: FullConfig, suite: Suite): void {
    this.config = config;
    this.suite = suite;
  }

  onError(error: TestError): void {
    this.errors.push(firstLine(error.message ?? error.value));
  }

  onTestEnd(test: TestCase, result: TestResult): void {
    const area = test.parent.project()?.name ?? 'unknown';
    const record: TestRecord = {
      area,
      file: relative(process.cwd(), test.location.file).replaceAll('\\', '/'),
      line: test.location.line,
      title: test.titlePath().slice(3).join(' › '),
      status: STATUS[test.outcome()],
      durationMs: Math.round(result.duration),
    };
    if (record.status === 'failed') record.error = firstLine(result.error?.message);
    const consoleLog = result.attachments.find((a) => a.name === 'console')?.body?.toString();
    const detail = [
      `${record.area} › ${record.file}:${record.line} › ${record.title}`,
      `status: ${result.status}, retry ${result.retry}, ${result.duration} ms`,
      '',
      '## Error',
      ...result.errors.map((e) => plain(e.stack ?? e.message ?? String(e.value))),
      '',
      '## Browser console',
      consoleLog ?? '(not recorded: the test did not open the game with openGame)',
      '',
      '## Output',
      ...result.stdout.map(String),
      ...result.stderr.map(String),
    ].join('\n');
    this.results.set(test, { record, detail });
    // at once, not at the end: what passed counts also when the run is stopped (part-cli.ts)
    if (process.env.E2E_PLAYED) appendFileSync(process.env.E2E_PLAYED, `${JSON.stringify(record)}\n`);
    if (record.status === 'failed' && result.retry === test.retries) this.teller?.tell(record);
  }

  async onEnd(result: FullResult): Promise<void> {
    if (this.results.size === 0) return; // `--list`, or nothing matched: no run to log
    this.writeLog(result);
    await this.teller?.done(); // after the log, which must be there whatever GitHub does
  }

  private writeLog(result: FullResult): void {
    const projects = this.config?.projects.map((p) => p.name) ?? [];
    const areas = (this.suite?.suites ?? []).filter((p) => p.allTests().length > 0).map((p) => p.title);
    const run: RunRecord = {
      startedAt: this.started.toISOString(),
      commit: process.env.GITHUB_SHA?.slice(0, 7) ?? gitCommit(),
      status: result.status,
      durationMs: Math.round(result.duration),
      areas,
      selection: process.env.E2E_SELECTION ? (JSON.parse(process.env.E2E_SELECTION) as string[]) : undefined,
      workers: this.config?.workers,
      errors: this.errors.length > 0 ? this.errors : undefined,
      tests: [...this.results.values()].map((r) => r.record),
    };
    const runsDir = join(LOG_DIR, 'runs');
    const dir = join(runsDir, runFolderName(run.startedAt, areas, areas.length === projects.length));
    mkdirSync(join(dir, 'failures'), { recursive: true });
    const summary = summaryMarkdown(run);
    writeFileSync(join(dir, 'summary.md'), summary);
    writeFileSync(join(dir, 'results.json'), `${JSON.stringify(run, null, 2)}\n`);
    for (const { record, detail } of this.results.values()) {
      if (record.status === 'failed' || record.status === 'flaky') writeFileSync(join(dir, 'failures', failureFileName(record)), detail);
    }
    appendFileSync(join(LOG_DIR, 'history.jsonl'), `${historyLine(run)}\n`);
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary);
    for (const old of readdirSync(runsDir).sort().slice(0, -KEEP_RUNS)) rmSync(join(runsDir, old), { recursive: true, force: true });
    console.log(`\nRun log: ${join(dir, 'summary.md')}`);
  }

  printsToStdio(): boolean {
    return false;
  }
}

function gitCommit(): string | undefined {
  try {
    return execFileSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim();
  } catch {
    return undefined;
  }
}

/** The teller of the pull request this run belongs to (browser-tests.yml gives its number and a token), or none. */
function pullRequestTeller(): Teller | null {
  const { TELL_PULL: pull, TELL_TOKEN: token, TELL_PART: part = '', BASE: base = 'origin/main', GITHUB_REPOSITORY: repo, GITHUB_RUN_ID: run, GITHUB_RUN_ATTEMPT: attempt } = process.env;
  if (!pull || !token || !repo || !run) return null;
  const ask: Ask = async (method, path, body) => {
    const answer = await fetch(`${process.env.GITHUB_API_URL ?? 'https://api.github.com'}/repos/${repo}/${path}`, {
      method, signal: AbortSignal.timeout(15_000),
      headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json' }, ...(body ? { body: JSON.stringify(body) } : {}),
    });
    if (!answer.ok) throw new Error(`${method} ${path}: ${answer.status}`);
    return answer.json();
  };
  let main: ReturnType<typeof mainKnows> | undefined;
  return teller({
    ask, pull, at: { run, part, attempt: Number(attempt ?? 1), url: `${process.env.GITHUB_SERVER_URL ?? 'https://github.com'}/${repo}/actions/runs/${run}` },
    skip: (test) => {
      main ??= mainKnows(base);
      return judgeRun({ startedAt: '', status: 'failed', durationMs: 0, areas: [], tests: [test] }, main.state, main.changed, new Date()).known.length > 0;
    },
  });
}
