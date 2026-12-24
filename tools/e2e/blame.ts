/**
 * Which merge turned a browser test red on main (docs/testing.md section 10): a search by halves over the merges since the
 * last run that had the test green, one search for all red tests together, since a probe (check out, build the game, play)
 * costs minutes and one more test in it only seconds. Pure: the probe is given.
 */
import { STATE_VERSION, testKey, type MainState, type RedTest } from './redOnMain.ts';
import type { RunRecord, TestRecord } from './runLog.ts';

export interface Merge {
  sha: string;
  subject: string;
}

/** Plays `tests` on a commit and gives the red ones; null when that commit cannot be played (the build is broken). */
export type Probe<T> = (commit: Merge, tests: T[]) => ReadonlySet<T> | null;

/**
 * For each test the merge from which it is red. `merges` go from the oldest to the newest; every test is green before the
 * first and red on the last. A test the search did not finish (out of probes, or only broken builds between) is left out.
 */
export function findTurns<T>(merges: Merge[], tests: T[], probe: Probe<T>, mostProbes: number): Map<T, Merge> {
  const ranges = new Map(tests.map((t) => [t, { green: -1, red: merges.length - 1 }]));
  const broken = new Set<number>();
  /** The commit nearest the middle of a range that can still tell something. */
  const middle = ({ green, red }: { green: number; red: number }): number | undefined => {
    const inside: number[] = [];
    for (let i = green + 1; i < red; i++) if (!broken.has(i)) inside.push(i);
    const half = (green + red) / 2;
    return inside.sort((a, b) => Math.abs(a - half) - Math.abs(b - half))[0];
  };
  for (let probes = 0; probes < mostProbes; probes++) {
    const open = [...ranges.values()].sort((a, b) => b.red - b.green - (a.red - a.green));
    const at = open.map(middle).find((m) => m !== undefined);
    if (at === undefined) break;
    const asked = tests.filter((t) => ranges.get(t)!.green < at && at < ranges.get(t)!.red);
    const red = probe(merges[at]!, asked);
    if (red === null) broken.add(at);
    else for (const t of asked) ranges.get(t)![red.has(t) ? 'red' : 'green'] = at;
  }
  return new Map([...ranges].filter(([, r]) => r.red - r.green === 1 && r.red >= 0).map(([t, r]) => [t, merges[r.red]!]));
}

/** What the shards of one full run say together: `whole` only when each came to its end and none is missing. */
export function joinRuns(runs: RunRecord[], shards: number): { whole: boolean; failed: TestRecord[]; played: Set<string> } {
  const tests = runs.flatMap((r) => r.tests);
  const failed = new Map(tests.filter((t) => t.status === 'failed').map((t) => [testKey(t), t]));
  return {
    whole: runs.length >= shards && runs.every((r) => r.status === 'passed' || r.status === 'failed'),
    failed: [...failed.values()],
    played: new Set(tests.filter((t) => t.status !== 'skipped').map(testKey)),
  };
}

/** The new state: a run that is not whole keeps the last commit known to be tested, and the red tests it did not play. */
export function nextState(before: MainState | null, joined: ReturnType<typeof joinRuns>, red: RedTest[], head: string, now: Date): MainState {
  const kept = joined.whole ? [] : (before?.red ?? []).filter((t) => !joined.played.has(testKey(t)));
  return { schemaVersion: STATE_VERSION, checked: joined.whole || before === null ? head : before.checked, checkedAt: now.toISOString(), red: [...red, ...kept] };
}

/** The issue's text: one line a red test with what turned it red. */
export function issueBody(state: MainState, merges: Merge[], runUrl: string): string {
  const line = (t: RedTest): string => {
    const why = t.since ? `since ${t.since.subject} (${t.since.sha.slice(0, 8)})` : t.kind === 'sometimes' ? 'fails now and then: a race in the test or in the game' : 'the merge was not found';
    return `- \`${t.file}\` ${t.title}\n  - ${why}\n  - ${t.error.replaceAll('`', "'") || 'no error text'}`;
  };
  const suspects = state.red.some((t) => !t.since) && merges.length > 0 ? ['', 'Merged since the last run:', '', ...merges.map((m) => `- ${m.subject} (${m.sha.slice(0, 8)})`)] : [];
  return [
    `${state.red.length} browser ${state.red.length === 1 ? 'test is' : 'tests are'} red on main at ${state.checked.slice(0, 8)} ([run](${runUrl})). Mend them first, ahead of other work (d090); until then they hold no pull request, unless it changes their spec file. This issue closes by itself after a green run.`,
    '', ...state.red.map(line), ...suspects, '',
  ].join('\n');
}
