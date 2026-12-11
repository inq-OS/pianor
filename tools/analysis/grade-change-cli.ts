/**
 * `npx tsx tools/analysis/grade-change-cli.ts <base.json> <branch.json>`: the change report (ft_1_57 testing tool 7) as
 * Markdown on stdout, from two `autoplay-sweep-cli.ts --json` files; a base file that is missing or unreadable gives the
 * branch alone. CI's auto-player job writes it to the job summary of the pull request.
 */
import { existsSync, readFileSync } from 'node:fs';
import { gradeChange, type SweepSummary } from './gradeChange';

const [basePath, headPath] = process.argv.slice(2);
if (!basePath || !headPath) {
  console.error('usage: grade-change-cli.ts <base.json> <branch.json>');
  process.exit(2);
}
const read = (path: string): SweepSummary | null => {
  try {
    return existsSync(path) ? (JSON.parse(readFileSync(path, 'utf-8')) as SweepSummary) : null;
  } catch {
    return null;
  }
};
const head = read(headPath);
if (!head) {
  console.error(`no grades in ${headPath}`);
  process.exit(1);
}
process.stdout.write(gradeChange(read(basePath), head));
