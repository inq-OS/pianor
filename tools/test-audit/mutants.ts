/**
 * The StrykerJS reports of the weekly mutation run, read as one suite (docs/testing.md section 12). A mutant is a small
 * change to the code (a `+` made `-`, a condition forced true); a test "kills" it when it fails on the change. The run is
 * made with bail off, so every test that runs a mutant is tried and each test's kills are complete.
 */
import { greedyCover } from './overlap.ts';

/** The most heap one StrykerJS test process may use; one that a mutant sends into endless growth holds about 2 GB more than its heap. */
export const PROCESS_MEMORY_MB = 3072;

/** Test processes StrykerJS runs at once: one core stays free for StrykerJS, and all of them at full size fit the memory. */
export const mutantProcesses = (cores: number, memoryBytes: number): number =>
  Math.max(1, Math.min(cores - 1, Math.floor(memoryBytes / (PROCESS_MEMORY_MB * 1024 ** 2))));

/** How an area's run ended, and what becomes of the progress its next run would go on from. */
export interface AreaEnd {
  readonly exitCode: number;
  /** `finished`: the next run starts afresh, so no result grows older than the runs it took. */
  readonly progress: 'keep' | 'finished';
  readonly say?: string;
}
export const areaEnd = (area: string, run: { readonly status: number | null; readonly timeUp: boolean; readonly hasProgress: boolean }): AreaEnd => {
  if (!run.timeUp) return run.status === 0 ? { exitCode: 0, progress: 'finished' } : { exitCode: run.status ?? 1, progress: 'keep' };
  return run.hasProgress
    ? { exitCode: 0, progress: 'keep', say: `::warning::${area}: its time was up; the next run goes on from here` }
    : { exitCode: 1, progress: 'keep', say: `::error::${area}: its time was up before a single change was tried` };
};

/** Whether StrykerJS can go on from this progress file; a broken one would stop it, this week and every week after. */
export const usableProgress = (text: string): boolean => {
  try {
    const { files } = JSON.parse(text) as Partial<StrykerReport>;
    return typeof files === 'object' && files !== null;
  } catch {
    return false;
  }
};

export type MutantStatus = 'Killed' | 'Survived' | 'NoCoverage' | 'Timeout' | 'CompileError' | 'RuntimeError' | 'Ignored' | 'Pending';

export interface StrykerMutant {
  readonly id: string;
  readonly mutatorName: string;
  readonly replacement?: string;
  readonly location: { readonly start: { readonly line: number; readonly column: number } };
  readonly status: MutantStatus;
  readonly killedBy?: readonly string[];
  readonly coveredBy?: readonly string[];
}

/** The parts of a mutation-testing-report-schema JSON report this audit reads. */
export interface StrykerReport {
  readonly files: Readonly<Record<string, { readonly mutants: readonly StrykerMutant[] }>>;
  readonly testFiles?: Readonly<Record<string, { readonly tests: readonly { readonly id: string; readonly name: string }[] }>>;
}

export interface Score {
  readonly killed: number;
  readonly timeout: number;
  readonly survived: number;
  readonly noCoverage: number;
  /** caught (killed or timed out) over caught, survived and not run; 1 when there is nothing to judge */
  readonly score: number;
}

export interface Survivor {
  readonly file: string;
  /** Missing in reports made before a file could be shared by two areas. */
  readonly area?: string;
  readonly line: number;
  readonly mutator: string;
  readonly replacement: string;
  /** tests that ran the changed code and still passed; 0 means no test runs it */
  readonly coveredBy: number;
}

export interface MutationAnalysis {
  readonly areas: readonly ({ readonly area: string } & Score)[];
  readonly files: readonly ({ readonly file: string; readonly area: string } & Score)[];
  readonly survivors: readonly Survivor[];
  /** mutants killed per test, by `<test file> :: <title>` */
  readonly killsByTest: ReadonlyMap<string, number>;
  /** tests that ran mutated code and killed none of it */
  readonly catchNothing: readonly string[];
  /** tests that kill something, but nothing that another test does not kill too */
  readonly everyCatchShared: readonly string[];
  /** a small set of tests (greedy) that still kills every killed mutant */
  readonly minimalKillers: readonly string[];
}

const score = (statuses: readonly MutantStatus[]): Score => {
  const count = (s: MutantStatus): number => statuses.filter((x) => x === s).length;
  const [killed, timeout, survived, noCoverage] = [count('Killed'), count('Timeout'), count('Survived'), count('NoCoverage')];
  const judged = killed + timeout + survived + noCoverage;
  return { killed, timeout, survived, noCoverage, score: judged === 0 ? 1 : Math.round(((killed + timeout) / judged) * 1000) / 1000 };
};

export const analyseMutants = (reports: readonly { readonly area: string; readonly report: StrykerReport }[], root: string): MutationAnalysis => {
  const rel = (path: string): string => (path.startsWith(root) ? path.slice(root.length) : path).replaceAll('\\', '/');
  const areas: ({ area: string } & Score)[] = [];
  const files: ({ file: string; area: string } & Score)[] = [];
  const survivors: Survivor[] = [];
  const kills: string[][] = [];
  const ran = new Set<string>();
  for (const { area, report } of reports) {
    const testName = new Map<string, string>();
    for (const [file, { tests }] of Object.entries(report.testFiles ?? {})) for (const t of tests) testName.set(t.id, `${rel(file)} :: ${t.name}`);
    const name = (id: string): string => testName.get(id) ?? id;
    const all: MutantStatus[] = [];
    for (const [path, { mutants }] of Object.entries(report.files)) {
      files.push({ file: rel(path), area, ...score(mutants.map((m) => m.status)) });
      for (const m of mutants) {
        all.push(m.status);
        for (const id of m.coveredBy ?? []) ran.add(name(id));
        if (m.status === 'Killed') kills.push((m.killedBy ?? []).map(name));
        if (m.status === 'Survived' || m.status === 'NoCoverage') {
          survivors.push({ file: rel(path), area, line: m.location.start.line, mutator: m.mutatorName, replacement: m.replacement ?? '', coveredBy: m.coveredBy?.length ?? 0 });
        }
      }
    }
    areas.push({ area, ...score(all) });
  }

  const killsByTest = new Map<string, number>();
  for (const by of kills) for (const t of by) killsByTest.set(t, (killsByTest.get(t) ?? 0) + 1);
  const soleKiller = new Set(kills.filter((by) => by.length === 1).map((by) => by[0]!));

  const tests = [...killsByTest.keys()];
  const byTest = new Map(tests.map((t) => [t, [] as number[]]));
  kills.forEach((by, m) => { for (const t of by) byTest.get(t)!.push(m); });
  const minimalKillers = greedyCover(tests.map((t) => byTest.get(t)!), kills.length).map((i) => tests[i]!);

  return {
    areas,
    files: files.sort((a, b) => a.score - b.score || a.file.localeCompare(b.file)),
    survivors: survivors.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line),
    killsByTest,
    catchNothing: [...ran].filter((t) => !killsByTest.has(t)).sort(),
    everyCatchShared: [...killsByTest.keys()].filter((t) => !soleKiller.has(t)).sort(),
    minimalKillers,
  };
};
