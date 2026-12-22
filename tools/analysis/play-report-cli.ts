/**
 * The game's guessed numbers held against real play (core_24): `npm run play:report -- <export.json or timing CSV or folder>...`:
 * players' backups from the grown-ups' user table, and the timing lab's CSV files, one by one or by their folder
 * (`logs/playlogs`). Prints only; a person changes a number. The files hold a player's data: keep them and this report out of
 * the repository.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { dayString } from '../../src/io/teacher/teacherDesk';
import { GUESSED_NUMBERS } from './guessedNumbers';
import { measureNumber, playReport, realPlayOf } from './realPlay';
import { timingSessions } from './timingCsv';
import { TIMING_NUMBERS } from './timingNumbers';

const given = process.argv.slice(2);
const filesIn = (folder: string) => readdirSync(folder, { recursive: true, encoding: 'utf8' }).filter((name) => /\.(csv|json)$/.test(name)).sort().map((name) => join(folder, name));

if (given.length === 0 || given.some((file) => file.startsWith('--'))) {
  console.error('usage: npm run play:report -- <export.json or timing CSV or folder of them>...');
  process.exitCode = 2;
} else {
  const files = given.flatMap((path) => (statSync(path).isDirectory() ? filesIn(path) : [path]));
  const backups = files.filter((file) => !file.endsWith('.csv')), csv = files.filter((file) => file.endsWith('.csv'));
  const plays = backups.map((file) => realPlayOf(JSON.parse(readFileSync(file, 'utf8')), (iso) => dayString(new Date(iso))));
  // a file from before sessions carried their start: the day its folder is named for, else the file itself is one day
  const dayFor = (file: string, startedAt: number) => (startedAt > 0 ? dayString(new Date(startedAt)) : /\d{4}-\d\d-\d\d/.exec(file)?.[0] ?? file);
  const sessions = csv.flatMap((file) => timingSessions(readFileSync(file, 'utf8')).map((session) => ({ day: dayFor(file, session.startedAt), session })));
  if (files.length === 0) {
    console.error('no backup (.json) and no timing log (.csv) there');
    process.exitCode = 2;
  }
  plays.forEach(({ dropped, autoBars }, i) => {
    if (dropped.length > 0) console.log(`${backups[i]}: entries the game cannot read, left out: ${dropped.join(', ')}\n`);
    if (autoBars > 0) console.log(`${backups[i]}: the auto-player played ${autoBars} bars on this profile. They are left out, but its passes, trainer visits, exchanges and answers carry no mark and are counted: read this report with care.\n`);
  });
  const rows = [
    ...(backups.length === 0 ? [] : GUESSED_NUMBERS.map((number) => ({ number, measured: measureNumber(number, plays) }))),
    ...(csv.length === 0 ? [] : TIMING_NUMBERS.map((number) => ({ number, measured: measureNumber(number, [sessions]) }))),
  ];
  for (const line of playReport(rows)) console.log(line);
  if (backups.length > 0) console.log("More on one matter, each with the same backup: levels and Learn's steps one by one, tools/analysis/cold-report-cli.ts; the difficulty score against play, tools/analysis/play-difficulty-cli.ts; its weights, tools/analysis/calibrate-cli.ts; the simulated learners fitted to it, tools/analysis/learner-fit-cli.ts.");
}
