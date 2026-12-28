/**
 * One part of a pull request's browser tests, without those that need not be played again (docs/testing.md section 10).
 * A test always falls to the same part, whatever the other parts play, so each part decides for itself and none is lost
 * between two of them. Pure: no file or git access.
 */
import { testKey } from './redOnMain.ts';
import type { Selection } from './affected.ts';
import type { TestRecord } from './runLog.ts';

/** A test as Playwright lists it: `path` holds its describes and its title. */
export interface Listed {
  area: string;
  file: string;
  path: string[];
}

/** Where a test passed last: the pull request's commit, and when. Left out: failed, or passed only on its second try. */
export interface Passed {
  commit: string;
  at: string;
}

export interface Seen {
  schemaVersion: 1;
  passed: Record<string, Passed>;
}

/** A pass older than this is played again: main has moved on too far. */
export const PASS_HOURS = 24;

export const listedKey = (t: Listed): string => testKey({ area: t.area, file: t.file, title: t.path.join(' › ') });

interface JsonSuite {
  title: string;
  file: string;
  specs?: { title: string; tests: { projectName: string }[] }[];
  suites?: JsonSuite[];
}

/** The tests in `playwright test --list --reporter=json`. */
export function readList(json: { suites: JsonSuite[] }): Listed[] {
  const out: Listed[] = [];
  const walk = (suite: JsonSuite, path: string[]): void => {
    for (const spec of suite.specs ?? []) for (const t of spec.tests) out.push({ area: t.projectName, file: `tests/e2e/${suite.file}`, path: [...path, spec.title] });
    for (const s of suite.suites ?? []) walk(s, s.title === '' ? path : [...path, s.title]); // the reporter and the list file leave out a describe without a title too
  };
  for (const file of json.suites) walk(file, []);
  return out;
}

/** Which of `parts` a test belongs to, from 1: by its name alone (FNV-1a), so it stays there in every run. */
export function partOf(key: string, parts: number): number {
  let h = 0x811c9dc5;
  for (const c of new TextEncoder().encode(key)) h = Math.imul(h ^ c, 0x01000193) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
  return ((h ^ (h >>> 13)) >>> 0) % parts + 1;
}

/** A line of the file for `--test-list`. Playwright cuts titles at `›` and trims them, and takes a shorter path for all tests under it, so a title it would cut is left out: a few more tests then run, never fewer. */
export function listLine(t: Listed): string {
  const cut = t.path.findIndex((s) => s.includes('›') || /[\r\n]/.test(s) || s !== s.trim());
  return [`[${t.area}]`, t.file.slice('tests/e2e/'.length), ...(cut < 0 ? t.path : t.path.slice(0, cut))].join(' › ');
}

/** A smoke test always plays: a few seconds that show the game starts at all. */
const smoke = (t: Listed): boolean => t.path.some((s) => s.includes('@smoke'));

/**
 * The tests that need not be played: they passed on an earlier commit of the pull request less than a day ago, and nothing the pull request
 * itself changed since then is in their area. `since` gives the areas for a commit, null when it cannot be compared.
 */
export function stillPassed(tests: Listed[], seen: Seen, since: (commit: string) => Selection | null, now: Date): Set<string> {
  const known = new Map<string, Selection | null>();
  const out = new Set<string>();
  for (const t of tests) {
    const pass = seen.passed[listedKey(t)];
    if (pass === undefined || smoke(t) || now.getTime() - Date.parse(pass.at) > PASS_HOURS * 3_600_000) continue;
    if (!known.has(pass.commit)) known.set(pass.commit, since(pass.commit));
    const touched = known.get(pass.commit);
    if (touched && !touched.all && !touched.areas.includes(t.area)) out.add(listedKey(t));
  }
  return out;
}

/** The tests that were to be played and never ended: a title the list file does not find, or a run cut short. */
export const notPlayed = (wanted: Listed[], played: Pick<TestRecord, 'area' | 'file' | 'title'>[]): string[] => {
  const ended = new Set(played.map(testKey));
  return wanted.map(listedKey).filter((k) => !ended.has(k));
};

/** The memory after a run: each test played counts by how it went last. */
export function remember(seen: Seen, played: Pick<TestRecord, 'area' | 'file' | 'title' | 'status'>[], commit: string, now: Date): Seen {
  const passed = { ...seen.passed };
  for (const t of played) {
    if (t.status === 'skipped') continue;
    if (t.status === 'passed') passed[testKey(t)] = { commit, at: now.toISOString() };
    else delete passed[testKey(t)];
  }
  return { schemaVersion: 1, passed };
}

export function readSeen(text: string | null): Seen {
  try {
    const s = JSON.parse(text ?? '') as Seen;
    if (s.schemaVersion === 1 && typeof s.passed === 'object' && s.passed !== null) return s;
  } catch {
    // nothing remembered: everything plays
  }
  return { schemaVersion: 1, passed: {} };
}

/** What a change does to one file: its content before and after (blob names) and the lines, without their numbers. */
export interface Patch {
  from: string;
  to: string;
  lines: string;
}

/** A `git diff --full-index --no-renames` cut into its files. */
export function patches(diff: string): Map<string, Patch> {
  const out = new Map<string, Patch>();
  for (const piece of diff.split(/^(?=diff --git )/m)) {
    if (!piece.startsWith('diff --git ')) continue;
    const [head = '', ...rest] = piece.split('\n');
    const [, from = '', to = ''] = rest.find((l) => l.startsWith('index '))?.match(/^index (\w+)\.\.(\w+)/) ?? [];
    // without renames both names are the same, half of the line each
    const name = head.slice(head.length - (head.length - 'diff --git a/'.length - ' b/'.length) / 2);
    out.set(name, { from, to, lines: rest.filter((l) => !l.startsWith('index ')).map((l) => l.replace(/^@@ .*? @@.*$/, '@@')).join('\n') });
  }
  return out;
}

/**
 * The files whose own change is another one in `b` than in `a`. The same lines onto another version of main are the same change;
 * onto the same version they must give the same file (a line moved to a place that looks alike), and so must a binary file always.
 */
export function movedFiles(a: Map<string, Patch>, b: Map<string, Patch>): string[] {
  const same = (x: Patch, y: Patch): boolean =>
    x.lines === y.lines && (x.to === y.to || (x.from !== y.from && !/^(Binary files |GIT binary patch)/m.test(x.lines)));
  return [...new Set([...a.keys(), ...b.keys()])].filter((name) => {
    const [x, y] = [a.get(name), b.get(name)];
    return !x || !y || !same(x, y);
  }).sort();
}

/** For the log. */
export const inWords = (all: number, mine: number, skipped: number): string =>
  `${all} browser tests for this change, ${mine} in this part, ${skipped} of them passed before and are untouched since: ${mine - skipped} to play`;

