// The auto-player's sweep (ft_1_57 rule 9): many headless runs of every bundled piece by players of every grade, and
// the places where they go wrong in a way no player explains. Usage:
//   npx tsx tools/analysis/autoplay-sweep-cli.ts [--runs 10] [--seed 1] [--pieces content/pieces] [--sections | --trainers | --laps 6 | --levels 14]
//   npx tsx tools/analysis/autoplay-sweep-cli.ts --check [--runs 2] <piece folders, corpus folders, .mxl/.musicxml/.ly files ...>
// --check plays every chart the game makes of each piece (the whole, each hand alone, every learning step in every hands
// mode) after importing it as the game would, and holds the Tempo judge's timing verdicts against exact presses (timing truth); run it on any new musical element or imported piece (the check-musical-element skill).
// --sections plays every one- and two-bar A to B section instead of the whole pieces; --laps N loops each such section N
// laps on a tempo ramp (from 60%, +10% a clean lap); --levels N lets
// simulated students of every grade play 5 pieces a day for N days and reports their concept levels and rank; --trainers plays rounds of the note,
// chord, scales and chords, and ear trainers on every step instead.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chordTrainerScreen, earTrainerCases, sweepLevels, type LevelsReport, LAPS_START_PERCENT, sweepLaps, type LapsReport, noteTrainerScreen, shapeTrainerCases, sectionsOf, sweep, sweepTrainers, type SweepReport, type TrainerSweep } from '../../src/core/autoplay';
import { loadChordContent } from '../../src/core/trainer/chordTrainer';
import { loadEarLevels } from '../../src/core/trainer/earLevels';
import { parseLadder } from '../../src/core/concepts';
import { loadTrainerSteps, rangeOf } from '../../src/core/trainer/steps';
import { compilePiece } from '../../src/core/piece/compile';
import { playedCharts } from '../../src/core/autoplay/views';
import { timingTruthRun } from '../../src/core/autoplay/timingTruth';
import { humanRuns } from '../../src/core/autoplay/human';
import { readCheckInputs } from './autoplayInputs';

const args = process.argv.slice(2);
const arg = (name: string, fallback: string) => {
  const at = args.indexOf(`--${name}`);
  return at >= 0 && args[at + 1] ? args[at + 1]! : fallback;
};
const runs = Number(arg('runs', '10'));
const seed = Number(arg('seed', '1'));
const dir = arg('pieces', 'content/pieces');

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
  const valued = new Set(['--runs', '--seed', '--pieces', '--laps', '--levels']);
  const paths = args.filter((a, i) => !a.startsWith('--') && !valued.has(args[i - 1] ?? ''));
  const started = Date.now();
  const inputs = readCheckInputs(paths.length > 0 ? paths : [dir]);
  const views = inputs.pieces.map((p) => playedCharts(p.id, p.chart));
  const charts = views.flatMap((v) => v.charts);
  const report = sweep(charts, { runs, seed, order: false });
  report.findings.unshift(...views.flatMap((v) => v.refused));
  // timing truth: an exact player at set offsets and holds, the Tempo judge's verdicts held against what was played
  // the likely ways a person plays right (d349), over the whole piece and each hand alone
  report.findings.push(...views.flatMap((v) => v.charts.filter((c) => !c.id.includes(' learn ')).flatMap((c) => humanRuns(c.id, c.chart))));
  const truth = inputs.pieces.map((p) => timingTruthRun(p.id, p.chart));
  report.findings.push(...truth.flatMap((t) => t.findings));
  const checked = truth.reduce((n, t) => n + t.checked, 0);
  const looked = checked + truth.reduce((n, t) => n + t.skipped, 0);
  process.stdout.write(renderCheck(report, inputs, charts.length, (Date.now() - started) / 1000, `Timing truth held ${checked} of ${looked} exact presses against the Tempo judge's verdicts (the rest: a grace or ornament near, a shared key, a window's edge).`));
  process.exitCode = report.findings.length > 0 ? 1 : 0;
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
  const ladders = ['reading', 'values', 'intervals'].map((name) => parseLadder(JSON.parse(readFileSync(`content/ladders/${name}.json`, 'utf-8'))));
  const ranks = (JSON.parse(readFileSync('content/curriculum/progression.json', 'utf-8')) as { levels: number[] }).levels;
  const started = Date.now();
  const report = sweepLevels(pieces, ladders, { runs, seed, days, perDay: 5, ranks });
  process.stdout.write(renderLevels(report, ladders.map((l) => l.id), days, (Date.now() - started) / 1000));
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

function renderCheck(r: SweepReport, inputs: ReturnType<typeof readCheckInputs>, chartCount: number, seconds: number, truth: string): string {
  const lines = [
    '# Auto-player check',
    '',
    `${inputs.pieces.length} pieces as ${chartCount} charts the game plays (the whole, each hand alone, every learning step), ${r.runs} runs: 5 grades x ${runs} players x 2 modes, seed ${seed}, ${seconds.toFixed(1)} s.`,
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
