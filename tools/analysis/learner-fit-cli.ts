/**
 * The simulated learner's numbers fitted to one player's play (ft_1_71):
 * `npx tsx tools/analysis/learner-fit-cli.ts <export.json> [--write private/learners.json]`. Says for each theory of memory what
 * the player's first answers fit and whether that foretells the next week better than last week's shares; `--write` puts what
 * does into a copy of `content/dev/learners.json`, which `learner-trial-cli` and `piece-trial-cli` take with `--numbers`. The
 * file is made from a player's data: it is written under `private/` only.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import { loadLearnerNumbers } from '../../src/core/autoplay';
import { emptyRecord } from '../../src/core/trainer/practiceRecord';
import { dayString } from '../../src/io/teacher/teacherDesk';
import { barsOf, bestTheory, factsOf, fitReport, fitTheories, withFits } from './learnerFit';
import { realPlayOf } from './realPlay';

const [file, flag, target] = process.argv.slice(2);
const isPrivate = (path: string) => /^private[\\/]/.test(relative(process.cwd(), resolve(path)));

if (!file || file.startsWith('--') || (flag !== undefined && (flag !== '--write' || !target || !isPrivate(target)))) {
  console.error('usage: npx tsx tools/analysis/learner-fit-cli.ts <export.json> [--write private/<file>.json]');
  process.exitCode = 2;
} else {
  const numbers = loadLearnerNumbers(JSON.parse(readFileSync('content/dev/learners.json', 'utf8')));
  const play = realPlayOf(JSON.parse(readFileSync(file, 'utf8')), (iso) => dayString(new Date(iso)));
  const fits = { facts: fitTheories(numbers, 'facts', factsOf(play.knowledge.record ?? emptyRecord())), fingers: fitTheories(numbers, 'fingers', barsOf(play)) };
  if (play.autoBars > 0) console.log('The auto-player played on this profile: what it answered is counted in what is read, so the fit is part its own.\n');
  for (const line of [...fitReport('What is read (notes, lengths, intervals)', fits.facts), '', ...fitReport('What the fingers learn (bars of pieces)', fits.fingers)]) console.log(line);
  if (target) {
    const some = [fits.facts, fits.fingers].some((fit) => fit && bestTheory(fit));
    if (some) writeFileSync(target, `${JSON.stringify(withFits(numbers, fits), null, 2)}\n`);
    console.log(some ? `\nwritten: ${target}; try it with --numbers ${target}` : '\nnothing written: no fit is worth using yet');
  }
}
