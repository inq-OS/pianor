// The auto-player's sweep (ft_1_57 rule 9): many headless runs of every bundled piece by players of every grade, and
// the places where they go wrong in a way no player explains. Usage:
//   npx tsx tools/analysis/autoplay-sweep-cli.ts [--runs 10] [--seed 1] [--pieces content/pieces] [--sections]
// --sections plays every one- and two-bar A to B section instead of the whole pieces.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { sectionsOf, sweep, type SweepReport } from '../../src/core/autoplay';
import { compilePiece } from '../../src/core/piece/compile';

const args = process.argv.slice(2);
const arg = (name: string, fallback: string) => {
  const at = args.indexOf(`--${name}`);
  return at >= 0 && args[at + 1] ? args[at + 1]! : fallback;
};
const runs = Number(arg('runs', '10'));
const seed = Number(arg('seed', '1'));
const dir = arg('pieces', 'content/pieces');

const pieces = readdirSync(dir).flatMap((id) => {
  const abc = join(dir, id, 'piece.abc');
  const meta = join(dir, id, 'piece.meta.json');
  if (!existsSync(abc) || !existsSync(meta)) return [];
  const { chart } = compilePiece({ abc: readFileSync(abc, 'utf-8'), meta: readFileSync(meta, 'utf-8') });
  return chart ? [{ id, chart }] : [];
});

const sections = args.includes('--sections');
const played = sections ? sectionsOf(pieces) : { pieces, refused: [] };
const started = Date.now();
const report = sweep(played.pieces, { runs, seed, order: !sections });
report.findings.unshift(...played.refused);
process.stdout.write(render(report, played.pieces.length, (Date.now() - started) / 1000));
process.exitCode = report.findings.length > 0 ? 1 : 0;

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
