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

/**
 * The failed tests to play again, new ones first: also those that were red only now and then or never asked, because a merge
 * may have broken one for good since, and no pull request is held for a test on the list.
 */
export function toAsk(failed: TestRecord[], before: MainState | null, most: number): TestRecord[] {
  const known = new Map((before?.red ?? []).map((t) => [testKey(t), t.kind]));
  const isNew = (t: TestRecord): boolean => !known.has(testKey(t));
  return [...failed.filter(isNew), ...failed.filter((t) => !isNew(t) && known.get(testKey(t)) !== 'always')].slice(0, most);
}

/** What the replay says of each failed test; `again` is null when it did not happen, and then nothing is known of any. */
export function redKinds(asked: TestRecord[], again: TestRecord[] | null): (t: TestRecord) => RedTest['kind'] {
  const failed = new Set((again ?? []).filter((t) => t.status === 'failed').map(testKey));
  const passed = new Set((again ?? []).filter((t) => t.status === 'passed').map(testKey));
  return (t) => {
    if (!asked.includes(t)) return 'not asked';
    if (passed.has(testKey(t))) return 'sometimes';
    return failed.has(testKey(t)) ? 'always' : 'not asked';
  };
}

/**
 * How a red test stands in the new list. One listed before keeps its entry, with the merges it may come from, unless it was
 * red only now and then and is steadily red now: that is a new fault, with the merges `turns` left for it.
 */
export function redEntry(t: TestRecord, kind: RedTest['kind'], known: RedTest | undefined, turns: Merge[] | undefined, merges: Merge[]): RedTest {
  if (known?.kind === 'not asked') return { ...known, kind };
  if (known && (known.kind === 'always' || kind !== 'always')) return known;
  const { area, file, title, error = '' } = t;
  return { area, file, title, error, kind, ...(turns?.length === 1 ? { since: turns[0]! } : { among: turns ?? merges }) };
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
  'not asked': 'not played again: too many were red, or the game did not build a second time',
};

/** The issue's text: one line a red test with what turned it red, or the merges it may be. */
export function issueBody(state: MainState, runUrl: string): string {
  const line = (t: RedTest): string => {
    const why = t.since ? `since ${t.since.subject} (${t.since.sha.slice(0, 8)})` : WHY[t.kind];
    const among = t.since || !t.among?.length ? '' : `\n  - one of: ${t.among.map((m) => m.subject).join('; ')}`;
    return `- \`${t.file}\` ${t.title}\n  - ${why}${among}\n  - ${t.error.replaceAll('`', "'") || 'no error text'}`;
  };
  return [
    `${state.red.length} browser ${state.red.length === 1 ? 'test is' : 'tests are'} red on main at ${state.checked.slice(0, 8)} ([run](${runUrl})). Mend them first, ahead of other work (d090). This issue closes by itself after a green run.`,
    '', ...state.red.map(line), '',
  ].join('\n');
}
