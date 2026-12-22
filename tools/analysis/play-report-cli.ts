/**
 * The game's guessed numbers held against real play (core_24): `npm run play:report -- <export.json>...`, players' backups from
 * the grown-ups' user table. Prints only; a person changes a number. An export holds a player's data: keep it and this report
 * out of the repository.
 */
import { readFileSync } from 'node:fs';
import { dayString } from '../../src/io/teacher/teacherDesk';
import { GUESSED_NUMBERS } from './guessedNumbers';
import { measureNumber, playReport, realPlayOf } from './realPlay';

const files = process.argv.slice(2);
if (files.length === 0 || files.some((file) => file.startsWith('--'))) {
  console.error('usage: npm run play:report -- <export.json>...');
  process.exitCode = 2;
} else {
  const plays = files.map((file) => realPlayOf(JSON.parse(readFileSync(file, 'utf8')), (iso) => dayString(new Date(iso))));
  plays.forEach(({ dropped, autoBars }, i) => {
    if (dropped.length > 0) console.log(`${files[i]}: entries the game cannot read, left out: ${dropped.join(', ')}\n`);
    if (autoBars > 0) console.log(`${files[i]}: the auto-player played ${autoBars} bars on this profile. They are left out, but its passes, trainer visits, exchanges and answers carry no mark and are counted: read this report with care.\n`);
  });
  for (const line of playReport(GUESSED_NUMBERS.map((number) => ({ number, measured: measureNumber(number, plays) })))) console.log(line);
  console.log(`More on one matter, each with the same file: levels and Learn's steps one by one, tools/analysis/cold-report-cli.ts; the difficulty score against play, tools/analysis/play-difficulty-cli.ts; its weights, tools/analysis/calibrate-cli.ts.`);
}
