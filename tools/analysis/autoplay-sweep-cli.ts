// The auto-player's sweep (ft_1_57 rule 9): many headless runs of every bundled piece by players of every grade, and
// the places where they go wrong in a way no player explains. Usage:
//   npx tsx tools/analysis/autoplay-sweep-cli.ts [--runs 10] [--seed 1] [--pieces content/pieces] [--json grades.json] [--sections | --trainers | --laps 6 | --levels 14 | --served 30]
//   npx tsx tools/analysis/autoplay-sweep-cli.ts --check [--runs 2] [--jobs N] [--sections] [--laps N] [--pool N] [--made] <piece folders, corpus folders, .mxl/.musicxml/.ly files ...> | --changed
// --check plays every chart the game makes of each piece (the whole, each hand alone, every learning step in every hands
// mode, every exchange answer and tug phrase) after importing it as the game would; with --sections every one- and two-bar
// A to B section too, with --laps N those looped on the tempo ramp, with --pool N the phrase generator's made pairs (N a
// ladder level), with --made short pieces written for each element and pair of elements; its pieces shared among --jobs processes (one a core by default), and holds the Tempo judge's timing verdicts against exact presses (timing truth); run it on any new musical element or imported piece (the check-musical-element skill).
// --sections plays every one- and two-bar A to B section instead of the whole pieces; --laps N loops each such section N
// laps on a tempo ramp (from 60%, +10% a clean lap); --levels N lets
// simulated students of every grade play 5 pieces a day for N days and reports their concept levels and rank; --served N
// serves made phrases for N days to students who truly read a set level and reports where their levels settle and what the
// easiest phrase earns against what is served; --trainers plays rounds of the note,
// chord, scales and chords, and ear trainers on every step instead.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import { mergeSweeps, reproTest, smallestRepro, type SweepFinding, chordTrainerScreen, earTrainerCases, sweepLevels, type LevelsReport, type PhraseSource, type ServedPhrase, type ServedReport, sweepServed, LAPS_START_PERCENT, sweepLaps, type LapsReport, noteTrainerScreen, shapeTrainerCases, sectionsOf, sweep, sweepTrainers, type SweepReport, type TrainerSweep } from '../../src/core/autoplay';
import { loadChordContent } from '../../src/core/trainer/chordTrainer';
import { loadEarLevels } from '../../src/core/trainer/earLevels';
import { readingBranches } from '../../src/core/concepts';
import { loadTrainerSteps, rangeOf } from '../../src/core/trainer/steps';
import { compilePiece } from '../../src/core/piece/compile';
import { playedCharts } from '../../src/core/autoplay/views';
import { timingTruthRun } from '../../src/core/autoplay/timingTruth';
import { humanRuns } from '../../src/core/autoplay/human';
import { pieceFoldersOf, readCheckInputs, type Shard } from './autoplayInputs';
import type { Chart } from '../../src/core/chart';
import { Random } from '../../src/core/random';
import { parseStyleList } from '../../src/core/properties/styles';
import { MADE_LADDERS, poolFor } from '../../src/core/templates';
import { loadLevelsFile } from '../piece/levels';
import { loadLadders } from '../piece/ladders';
import { loadFoundLoads, loadRepository } from './madePairSheet';
import { compileMade, madePieces } from './madePieces';

const args = process.argv.slice(2);
const arg = (name: string, fallback: string) => {
  const at = args.indexOf(`--${name}`);
  return at >= 0 && args[at + 1] ? args[at + 1]! : fallback;
};
const runs = Number(arg('runs', '10'));
const seed = Number(arg('seed', '1'));
const dir = arg('pieces', 'content/pieces');

/** How many findings a worker cuts down to a repro: the first few say enough, and each costs a few checks of its own. */
const REPROS = 5;
/** Phrases a level the served students draw from: enough for weeks at one level with few back twice in a week. */
const SERVED_POOL = 40;
const REPRO_DIR = join('test-logs', 'autoplay-repro');

const check = args.includes('--check');
const pieces = check ? [] : readdirSync(dir).flatMap((id) => {
  const abc = join(dir, id, 'piece.abc');
  const meta = join(dir, id, 'piece.meta.json');
  if (!existsSync(abc) || !existsSync(meta)) return [];
  const { chart } = compilePiece({ abc: readFileSync(abc, 'utf-8'), meta: readFileSync(meta, 'utf-8') });
  return chart ? [{ id, chart }] : [];
});

const sections = args.includes('--sections');
if (check) {
  // every argument that is not an option or an option's value is a path
  const valued = new Set(['--runs', '--seed', '--pieces', '--laps', '--levels', '--jobs', '--shard', '--pool', '--json']);
  const named = args.filter((a, i) => !a.startsWith('--') && !valued.has(args[i - 1] ?? ''));
  // --changed: only the pieces the branch touches against origin/main, committed or not (part of npm run check)
  const paths = args.includes('--changed') ? changedPieces() : named;
  // a worker gets the paths themselves, so every worker shares the same list
  // with no path the bundled pieces, unless the made pieces or pairs are the whole check
  const files = paths.length > 0 || args.includes('--made') || args.includes('--pool') ? paths : [dir];
  const forWorkers = [...args.filter((a) => a !== '--changed' && !named.includes(a)), ...files];
  const shard = args.includes('--shard') ? arg('shard', '0/1').split('/').map(Number) : null;
  if (args.includes('--changed') && paths.length === 0) {
    process.stdout.write('Auto-player check: no piece changed.\n');
  } else if (shard) {
    // a worker: its share of the pieces, as JSON for the parent to merge
    process.stdout.write(JSON.stringify(checkShare(files, { index: shard[0]!, count: shard[1]! })));
  } else {
    const started = Date.now();
    const jobs = Math.max(1, Number(arg('jobs', String(availableParallelism()))));
    const shares = jobs === 1 ? [checkShare(files, { index: 0, count: 1 })] : await Promise.all(Array.from({ length: jobs }, (_, index) => worker(index, jobs, forWorkers)));
    const report = mergeSweeps(shares.map((s) => s.report));
    report.findings.unshift(...shares.flatMap((s) => s.refusedViews));
    const inputs = { pieces: shares.flatMap((s) => s.pieces), refused: shares.flatMap((s) => s.refused) };
    const checked = shares.reduce((n, s) => n + s.checked, 0);
    const looked = shares.reduce((n, s) => n + s.looked, 0);
    const charts = shares.reduce((n, s) => n + s.charts, 0);
    const repros = shares.flatMap((s) => s.repros);
    // the last run's repros go, so none is mistaken for this run's
    rmSync(REPRO_DIR, { recursive: true, force: true });
    if (repros.length > 0) {
      mkdirSync(REPRO_DIR, { recursive: true });
      repros.forEach((r, i) => writeFileSync(join(REPRO_DIR, `repro-${i + 1}.test.ts`), r.test));
    }
    process.stdout.write(renderCheck(report, inputs, charts, jobs, (Date.now() - started) / 1000, `Timing truth held ${checked} of ${looked} exact presses against the Tempo judge's verdicts (the rest: a grace or ornament near, a shared key, a window's edge).`));
    if (repros.length > 0) process.stdout.write(['', `## ${repros.length} smallest repros, each a ready unit test (copy one into src/core/autoplay/ and fix until it passes)`, '', ...repros.map((r, i) => `- ${join(REPRO_DIR, `repro-${i + 1}.test.ts`)}: ${r.about}, ${r.bars ? `bars ${r.bars[0]}-${r.bars[1]}` : 'the whole chart'}`), ''].join('\n'));
    process.exitCode = report.findings.length > 0 ? 1 : 0;
  }
} else if (args.includes('--trainers')) {
  const steps = loadTrainerSteps(JSON.parse(readFileSync('content/trainer/steps.json', 'utf-8'))).steps;
  const chords = loadChordContent(JSON.parse(readFileSync('content/trainer/chords.json', 'utf-8')));
  const ear = earTrainerCases(loadEarLevels(JSON.parse(readFileSync('content/trainer/ear-levels.json', 'utf-8'))).levels, 20);
  const shapes = shapeTrainerCases();
  const started = Date.now();
  const swept = [
    { name: 'the note trainer', answers: 'notes found', cases: steps.map((s, i) => ({ id: `note trainer step ${i + 1}`, open: (sd: string) => noteTrainerScreen(rangeOf(s), sd, 20) })) },
    { name: 'the chord trainer', answers: 'chords played', cases: chords.steps.map((_, i) => ({ id: `chord trainer step ${i + 1}`, open: (sd: string) => chordTrainerScreen(chords, i, sd, 20) })) },
    { name: 'the scales and chords trainer', answers: 'notes right', cases: shapes },
    { name: 'the ear trainer', answers: 'notes found', cases: ear },
  ].map((t) => ({ ...t, report: sweepTrainers(t.cases, { runs, seed }) }));
  const seconds = (Date.now() - started) / 1000;
  process.stdout.write(swept.map((t) => renderTrainers(t.name, t.answers, t.report, t.cases.length, seconds)).join('\n'));
  const trainers = { findings: swept.flatMap((t) => t.report.findings) };
  process.exitCode = trainers.findings.length > 0 ? 1 : 0;
} else if (args.includes('--levels')) {
  const days = Number(arg('levels', '14'));
  const all = loadLadders('content/ladders');
  const ladders = [...readingBranches(all), ...all.filter((l) => l.kind === 'values' || l.kind === 'intervals')];
  const ranks = (JSON.parse(readFileSync('content/curriculum/progression.json', 'utf-8')) as { levels: number[] }).levels;
  const started = Date.now();
  const report = sweepLevels(pieces, ladders, { runs, seed, days, perDay: 5, ranks });
  process.stdout.write(renderLevels(report, ladders.map((l) => l.id), days, (Date.now() - started) / 1000));
  process.exitCode = report.findings.length > 0 ? 1 : 0;
} else if (args.includes('--served')) {
  const days = Number(arg('served', '30'));
  const ladders = loadLadders('content/ladders');
  const only = arg('ladder', '');
  const asked = ladders.filter((l) => (only ? l.id === only : l.kind === 'reading' || l.kind === 'values' || l.kind === 'intervals'));
  const started = Date.now();
  const report = sweepServed(pooledSource(ladders), asked, { runs, seed, days, atLevel: 4, above: 2, minutes: 10 });
  process.stdout.write(renderServed(report, days, (Date.now() - started) / 1000));
  process.exitCode = report.findings.length > 0 ? 1 : 0;
} else if (args.includes('--laps')) {
  const laps = Number(arg('laps', '6'));
  const started = Date.now();
  const played = sectionsOf(pieces);
  const report = sweepLaps(played.pieces, { runs, seed, laps });
  report.findings.unshift(...played.refused);
  process.stdout.write(renderLaps(report, played.pieces.length, laps, (Date.now() - started) / 1000));
  process.exitCode = report.findings.length > 0 ? 1 : 0;
} else {
  const played = sections ? sectionsOf(pieces) : { pieces, refused: [] };
  const started = Date.now();
  const report = sweep(played.pieces, { runs, seed, order: !sections });
  report.findings.unshift(...played.refused);
  process.stdout.write(render(report, played.pieces.length, (Date.now() - started) / 1000));
  // --json FILE: the grades for the change report (grade-change-cli.ts)
  if (args.includes('--json')) writeFileSync(arg('json', 'test-logs/autoplay-grades.json'), JSON.stringify({ runs: report.runs, findings: report.findings.length, grades: report.grades }));
  process.exitCode = report.findings.length > 0 ? 1 : 0;
}

function render(r: SweepReport, pieceCount: number, seconds: number): string {
  const lines = [
    `# Auto-player sweep`,
    '',
    `${r.runs} runs: ${pieceCount} ${sections ? 'sections' : 'pieces'} x 5 grades x ${runs} players x 2 modes, seed ${seed}, ${seconds.toFixed(1)} s.`,
    '',
    '| mode | grade | completed | mean accuracy | mean player XP a first pass |',
    '| --- | --- | --- | --- | --- |',
    ...r.grades.sort((a, b) => a.mode.localeCompare(b.mode) || a.grade - b.grade).map((g) => `| ${g.mode} | ${g.grade} | ${(g.completed * 100).toFixed(0)}% | ${(g.accuracy * 100).toFixed(1)}% | ${g.xp.toFixed(1)} |`),
    '',
    r.findings.length === 0 ? 'No findings: no stall, crash or stray key, no fault by the clean grade, no step where every grade mostly fails, and XP rises with the grade.' : `## ${r.findings.length} findings`,
    '',
    ...r.findings.map((f) => `- ${f.kind} in ${f.piece} (${f.mode})${f.bar === null ? '' : `, bar ${f.bar}, step ${f.step}`}, grades ${f.grades.join(' ')}: ${f.detail}`),
    '',
  ];
  return lines.join('\n');
}

function changedPieces(): string[] {
  const git = (...a: string[]) => execFileSync('git', a, { encoding: 'utf-8' }).split('\n').filter(Boolean);
  let base: string;
  try {
    base = git('merge-base', 'origin/main', 'HEAD')[0]!;
  } catch (error) {
    throw new Error('--changed compares with origin/main: run git fetch origin main first', { cause: error });
  }
  return pieceFoldersOf([...git('diff', '--name-only', base), ...git('ls-files', '--others', '--exclude-standard', 'content')]).filter((f) => existsSync(f));
}

/** Made phrases for the served students: one pool a level, made when first asked, each request a seeded slice of it. */
function pooledSource(ladders: ReturnType<typeof loadLadders>): PhraseSource {
  const { levels } = loadLevelsFile('content/curriculum/levels.json');
  const styles = parseStyleList(JSON.parse(readFileSync('content/pieces/styles.json', 'utf8')));
  const repo = loadRepository('content/templates');
  const pools = new Map<string, ServedPhrase[]>();
  return ({ ladder, level, count, seed: ask }) => {
    const key = `${ladder}:${level}`;
    let pool = pools.get(key);
    if (!pool) pools.set(key, (pool = poolFor({ ladder, level, count: SERVED_POOL, seed: `served-${seed}` }, { ladders, repo, levels, styles, maxAttempts: 200, selfBand: false }).pairs.map((p) => ({ id: p.id, chart: p.chart }))));
    const from = new Random(ask).int(0, Math.max(0, pool.length - 1));
    return Array.from({ length: Math.min(count, pool.length) }, (_, i) => pool[(from + i) % pool.length]!);
  };
}

/** `count` pairs made at every level of the made ladders, every `shard.count`th level from `shard.index`. */
function madePairs(count: number, shard: Shard): { id: string; chart: Chart }[] {
  const { levels } = loadLevelsFile('content/curriculum/levels.json');
  const styles = parseStyleList(JSON.parse(readFileSync('content/pieces/styles.json', 'utf8')));
  const ladders = loadLadders('content/ladders');
  const repo = loadRepository('content/templates');
  const found = loadFoundLoads();
  const asks = ladders.filter((l) => (MADE_LADDERS as readonly string[]).includes(l.kind)).flatMap((l) => l.levels.map((at) => ({ ladder: l.id, level: at.level })));
  return asks.filter((_, i) => i % shard.count === shard.index).flatMap((ask) =>
    poolFor({ ...ask, count, seed: `check-${seed}` }, { ladders, repo, levels, styles, maxAttempts: 200, selfBand: false, ...(found ? { found } : {}) }).pairs.map((p, k) => ({ id: `made ${ask.ladder} ${ask.level} #${k + 1}`, chart: p.chart })));
}

/** One worker's share of the check (ft_1_57.AC15): its pieces' charts swept, played the likely ways and held to timing truth. */
function checkShare(paths: readonly string[], shard: Shard): CheckShare {
  const inputs = readCheckInputs(paths, shard);
  // --pool N: N pairs the phrase generator makes at each ladder level (this worker's share of the levels), as pieces
  if (args.includes('--pool')) inputs.pieces.push(...madePairs(Number(arg('pool', '2')), shard));
  // --made: short pieces written for each element and each pair of elements (madePieces), this worker's share
  if (args.includes('--made')) {
    madePieces().forEach((piece, i) => {
      if (i % shard.count !== shard.index) return;
      const made = compileMade(piece);
      if ('chart' in made) inputs.pieces.push({ id: piece.id, chart: made.chart });
      else inputs.refused.push({ id: piece.id, reason: made.reason });
    });
  }
  const views = inputs.pieces.map((p) => playedCharts(p.id, p.chart));
  const charts = views.flatMap((v) => v.charts);
  const report = sweep(charts, { runs, seed, order: false });
  // --sections: every one- and two-bar A to B section a player may loop; --laps N: each looped N laps on the tempo ramp
  const sectioned = args.includes('--sections') || args.includes('--laps') ? sectionsOf(inputs.pieces) : null;
  if (sectioned) {
    report.findings.push(...sectioned.refused);
    const swept = sweep(sectioned.pieces, { runs, seed, order: false });
    report.findings.push(...swept.findings.filter((f) => f.piece !== '*'));
    report.runs += swept.runs;
    if (args.includes('--laps')) report.findings.push(...sweepLaps(sectioned.pieces, { runs, seed, laps: Number(arg('laps', '6')) }).findings);
  }
  // the likely ways a person plays right (d349), over the whole piece and each hand alone
  report.findings.push(...views.flatMap((v) => v.charts.filter((c) => !c.id.includes(' learn ')).flatMap((c) => humanRuns(c.id, c.chart))));
  // timing truth: an exact player at set offsets and holds, the Tempo judge's verdicts held against what was played
  const truth = inputs.pieces.map((p) => timingTruthRun(p.id, p.chart));
  report.findings.push(...truth.flatMap((t) => t.findings));
  const checked = truth.reduce((n, t) => n + t.checked, 0);
  // the first findings cut down to the smallest section that still shows them, each a ready unit test
  const byId = new Map(charts.map((c) => [c.id, c.chart]));
  const repros = report.findings.slice(0, REPROS).flatMap((f) => {
    const chart = byId.get(f.piece);
    const repro = chart ? smallestRepro(f, chart, { runs, seed }) : null;
    return repro ? [{ about: `${f.kind} in ${f.piece} (${f.mode})`, bars: repro.bars, test: reproTest(repro) }] : [];
  });
  return {
    repros, report, refusedViews: views.flatMap((v) => v.refused), pieces: inputs.pieces.map((p) => ({ id: p.id })), refused: inputs.refused,
    charts: charts.length, checked, looked: checked + truth.reduce((n, t) => n + t.skipped, 0),
  };
}

interface CheckShare {
  repros: { about: string; bars: [number, number] | null; test: string }[];
  report: SweepReport;
  refusedViews: SweepFinding[];
  pieces: { id: string }[];
  refused: { id: string; reason: string }[];
  charts: number;
  checked: number;
  looked: number;
}

/** This program again on one share of the pieces, in its own process, so the shares play at once on every core. */
function worker(index: number, count: number, forWorkers: readonly string[]): Promise<CheckShare> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [...process.execArgv, process.argv[1]!, ...forWorkers, '--shard', `${index}/${count}`], { stdio: ['ignore', 'pipe', 'inherit'] });
    const out: Buffer[] = [];
    child.stdout.on('data', (chunk: Buffer) => out.push(chunk));
    child.on('error', reject);
    child.on('close', (code) => {
      if (code !== 0) return reject(new Error(`worker ${index + 1} of ${count} stopped with code ${code}`));
      resolve(JSON.parse(Buffer.concat(out).toString('utf-8')) as CheckShare);
    });
  });
}

function renderCheck(r: SweepReport, inputs: { pieces: { id: string }[]; refused: { id: string; reason: string }[] }, chartCount: number, jobs: number, seconds: number, truth: string): string {
  const lines = [
    '# Auto-player check',
    '',
    `${inputs.pieces.length} pieces as ${chartCount} charts the game plays (the whole, each hand alone, every learning step, exchange answer and tug phrase), ${r.runs} runs: 5 grades x ${runs} players x 2 modes, seed ${seed}, ${seconds.toFixed(1)} s on ${jobs} ${jobs === 1 ? 'worker' : 'workers'}.`,
    truth,
    '',
    r.findings.length === 0 ? 'No findings: every chart played to its end in Wait and Tempo mode, no stray key, the clean grade played every step right, every likely way of playing right was judged right, and the Tempo judge judged every exact press and hold as played.' : `## ${r.findings.length} findings`,
    '',
    ...r.findings.slice(0, 300).map((f) => `- ${f.kind} in ${f.piece} (${f.mode})${f.bar === null ? '' : `, bar ${f.bar}, step ${f.step}`}, grades ${f.grades.join(' ')}: ${f.detail}`),
    '',
  ];
  if (inputs.refused.length > 0) lines.push(`## ${inputs.refused.length} files not played (they did not import)`, '', ...inputs.refused.map((x) => `- ${x.id}: ${x.reason}`), '');
  return lines.join('\n');
}

function renderTrainers(name: string, answers: string, r: TrainerSweep, stepCount: number, seconds: number): string {
  return [
    `# Auto-player sweep: ${name}`,
    '',
    `${r.runs} rounds: ${stepCount} cases x 5 grades x ${runs} players, up to 20 answers a round (a scale or chord: one round), seed ${seed}; all trainers ${seconds.toFixed(1)} s.`,
    '',
    `| grade | ${answers} a round | right of answers | XP a round |`,
    '| --- | --- | --- | --- |',
    ...r.rows.map((g) => `| ${g.grade} | ${g.found.toFixed(1)} | ${(g.accuracy * 100).toFixed(1)}% | ${g.xp.toFixed(1)} |`),
    '',
    r.findings.length === 0 ? 'No findings: no stall, the clean grade lost no life, and accuracy rises with the grade.' : `## ${r.findings.length} findings`,
    '',
    ...r.findings.map((f) => `- ${f.kind} in ${f.piece}, grades ${f.grades.join(' ')}: ${f.detail}`),
    '',
  ].join('\n');
}

function renderLaps(r: LapsReport, sectionCount: number, laps: number, seconds: number): string {
  return [
    '# Auto-player sweep: looped sections',
    '',
    `${r.laps} laps: ${sectionCount} sections x 5 grades x ${runs} players x 2 modes, ${laps} laps each on a ramp from ${LAPS_START_PERCENT}% (+10% a clean lap, to 100%), seed ${seed}, ${seconds.toFixed(1)} s.`,
    '',
    '| mode | grade | clean laps | tempo reached |',
    '| --- | --- | --- | --- |',
    ...r.rows.map((g) => `| ${g.mode} | ${g.grade} | ${(g.clean * 100).toFixed(1)}% | ${g.percent.toFixed(1)}% |`),
    '',
    r.findings.length === 0 ? 'No findings: no lap stalled, every lap of the clean grade was clean and its ramp reached the written tempo, and the tempo reached rises with the grade.' : `## ${r.findings.length} findings`,
    '',
    ...r.findings.slice(0, 200).map((f) => `- ${f.kind} in ${f.piece} (${f.mode}), grades ${f.grades.join(' ')}: ${f.detail}`),
    '',
  ].join('\n');
}

function renderServed(r: ServedReport, days: number, seconds: number): string {
  const n = (v: number) => v.toFixed(1);
  return [
    '# Auto-player sweep: students served made phrases',
    '',
    `${runs} students a row, 4 phrases a day at their level and 2 at the next for ${days} days, none of them learning, seed ${seed}, ${seconds.toFixed(1)} s. Held: the level the game ended on. XP a minute: the easiest phrase again and again, new phrases of the easiest level, what is served.`,
    '',
    '| ladder | truly reads | held | furthest over | same | easy | served |',
    '| --- | --- | --- | --- | --- | --- | --- |',
    ...r.settle.map((row, i) => `| ${row.ladder} | ${n(row.truth)} | ${n(row.held)} | ${row.over} | ${n(r.pay[i]!.same)} | ${n(r.pay[i]!.easy)} | ${n(r.pay[i]!.served)} |`),
    '',
    r.findings.length === 0 ? 'No findings: no set of students is held more than one level above what they read, and no easiest phrase again and again pays as much as what is served.' : `## ${r.findings.length} findings`,
    '',
    ...r.findings.map((f) => `- ${f.kind} in ${f.piece}: ${f.detail}`),
    '',
  ].join('\n');
}

function renderLevels(r: LevelsReport, ladders: readonly string[], days: number, seconds: number): string {
  return [
    '# Auto-player sweep: concept levels and rank',
    '',
    `${r.plays} pieces played: ${runs} simulated students a grade, 5 pieces a day (the same pieces for every grade) for ${days} days in Wait mode, seed ${seed}, ${seconds.toFixed(1)} s.`,
    '',
    `| grade | ${ladders.join(' level | ')} level | rank | XP |`,
    `| --- | ${ladders.map(() => '---').join(' | ')} | --- | --- |`,
    ...r.rows.map((g) => `| ${g.grade} | ${ladders.map((l) => g.ladders[l]!.toFixed(1)).join(' | ')} | ${g.rank.toFixed(1)} | ${g.xp.toFixed(0)} |`),
    '',
    r.findings.length === 0 ? 'No findings: the clean grade rose on every ladder its pieces asked, and no grade ended below the one under it on a ladder or in rank.' : `## ${r.findings.length} findings`,
    '',
    ...r.findings.map((f) => `- ${f.kind} in ${f.piece}, grades ${f.grades.join(' ')}: ${f.detail}`),
    '',
  ].join('\n');
}
