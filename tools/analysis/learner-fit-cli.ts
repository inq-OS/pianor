/**
 * The simulated learner's numbers fitted to one player's play (ft_1_71):
 * `npx tsx tools/analysis/learner-fit-cli.ts <export.json> [--write private/learners.json]`. Says for each theory of memory what
 * the player's first answers fit and whether that foretells the next weeks better than plain shares and the file's own numbers
 * do; `--write` puts what does into a copy of `content/dev/learners.json`, which `learner-trial-cli` and `piece-trial-cli` take
 * with `--numbers`. The file is made from a player's data: it is written under `private/` only.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { emptyRecord } from '../../src/core/trainer/practiceRecord';
import { dayString } from '../../src/io/teacher/teacherDesk';
import { pieceChart } from './labelledSet';
import { isPrivatePath, NUMBERS_HOME, readNumbers } from './learnerFiles';
import { barsOf, factsOf, fitReport, fitTheories, habitsOf, withFits } from './learnerFit';
import { realPlayOf } from './realPlay';
import { fitSteady, steadyReport, steadyRuns, withSteadiness, wrongShare } from './steadinessFit';

const [file, flag, target] = process.argv.slice(2);

if (!file || file.startsWith('--') || (flag !== undefined && (flag !== '--write' || !target || !isPrivatePath(target)))) {
  console.error('usage: npx tsx tools/analysis/learner-fit-cli.ts <export.json> [--write private/<file>.json]');
  process.exitCode = 2;
} else {
  const numbers = readNumbers(NUMBERS_HOME);
  const play = realPlayOf(JSON.parse(readFileSync(file, 'utf8')), (iso) => dayString(new Date(iso)));
  if (target) mkdirSync(dirname(target), { recursive: true });
  if (play.autoBars > 0) console.log('The auto-player played on this profile: what it answered is counted in what is read, so the fit is part its own.\n');
  const facts = fitTheories(numbers, 'facts', factsOf(play.knowledge.record ?? emptyRecord())), fingers = fitTheories(numbers, 'fingers', barsOf(play));
  const remembers = withFits(withFits(numbers, 'facts', facts), 'fingers', fingers);
  // steadiness grows by the memory that will be written beside it
  const pulse = Object.fromEntries(Object.entries(play.profile.learning ?? {}).map(([piece, { pulse: at }]) => [piece, at?.tests ?? []]));
  const steady = fitSteady(remembers, steadyRuns(pulse, barsOf(play), pieceChart), wrongShare(play.log.bars)), fitted = withSteadiness(remembers, steady);
  for (const line of [...fitReport('What is read (notes, lengths, intervals)', facts), '', ...fitReport('What the fingers learn (bars of pieces)', fingers), '', ...steadyReport(numbers, steady)]) console.log(line);
  const habits = habitsOf(play);
  console.log(habits ? `\nPlays pieces on ${Math.round(100 * habits.playShare)}% of days, ${habits.stepsADay} notes on the middle one: --habit playShare=${habits.playShare.toFixed(2)},stepsADay=${habits.stepsADay} gives piece-trial-cli's learners the same` : '\nHabits: too little play yet (two weeks from the first bar kept)');
  if (target) {
    if (fitted !== numbers) writeFileSync(target, `${JSON.stringify(fitted, null, 2)}\n`);
    console.log(fitted !== numbers ? `\nwritten: ${target} (a theory whose fit is not worth using keeps the file's numbers); try it with --numbers ${target}` : '\nnothing written: no fit is worth using yet');
  }
}
