/**
 * Which merge turned a browser test red on main (docs/testing.md section 10): a search by halves over the merges since the
 * last run that had the test green, one search for all red tests together, since a probe (check out, build the game, play)
 * costs minutes and one more test in it only seconds. Pure: the probe is given.
 */
import { STATE_VERSION, testKey, type MainState, type Merge, type RedTest } from './redOnMain.ts';
import type { RunRecord, TestRecord } from './runLog.ts';

/** Plays `tests` on a commit and gives the red ones; null when that commit cannot be played (the build is broken). */
export type Probe<T> = (commit: Merge, tests: T[]) => ReadonlySet<T> | null;

/**
 * Which merge turned each test red. `merges` go from the oldest to the newest; every test is green before the
 * first and red on the last. The answer is the merges it can still be: one when it is found, more when the search stopped
 * early (out of probes, or only broken builds between), none when nothing was merged.
 */
export function findTurns<T>(merges: Merge[], tests: T[], probe: Probe<T>, mostProbes: number): Map<T, Merge[]> {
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
  return new Map([...ranges].map(([t, r]) => [t, merges.slice(r.green + 1, r.red + 1)]));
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

/** The new state: a run that is not whole keeps the last commit known to be tested with its time, and the red tests it did not play. */
export function nextState(before: MainState | null, joined: ReturnType<typeof joinRuns>, red: RedTest[], head: string, now: Date): MainState {
  const kept = joined.whole ? [] : (before?.red ?? []).filter((t) => !joined.played.has(testKey(t)));
  const at = joined.whole || before === null ? { checked: head, checkedAt: now.toISOString() } : { checked: before.checked, checkedAt: before.checkedAt };
  return { schemaVersion: STATE_VERSION, ...at, red: [...red, ...kept] };
}

const WHY: Record<RedTest['kind'], string> = {
  always: 'the merge was not found',
  sometimes: 'fails now and then: a race in the test or in the game',
  'not asked': 'too many were red to search for each: most likely the same cause as the others',
};

/** The issue's text: one line a red test with what turned it red; then the merges among which those not found are. */
export function issueBody(state: MainState, runUrl: string): string {
  const line = (t: RedTest): string => {
    const why = t.since ? `since ${t.since.subject} (${t.since.sha.slice(0, 8)})` : WHY[t.kind];
    return `- \`${t.file}\` ${t.title}\n  - ${why}\n  - ${t.error.replaceAll('`', "'") || 'no error text'}`;
  };
  const suspects = [...new Map(state.red.flatMap((t) => t.among ?? []).map((m) => [m.sha, m])).values()];
  const list = suspects.length > 0 ? ['', 'A merge not found is one of these:', '', ...suspects.map((m) => `- ${m.subject} (${m.sha.slice(0, 8)})`)] : [];
  return [
    `${state.red.length} browser ${state.red.length === 1 ? 'test is' : 'tests are'} red on main at ${state.checked.slice(0, 8)} ([run](${runUrl})). Mend them first, ahead of other work (d090). This issue closes by itself after a green run.`,
    '', ...state.red.map(line), ...list, '',
  ].join('\n');
}
