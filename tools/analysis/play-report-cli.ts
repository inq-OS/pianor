/**
 * The game's guessed numbers held against real play (core_24): `npm run play:report -- <export.json or timing CSV or folder>...`:
 * players' backups from the grown-ups' user table, and the timing lab's CSV files, one by one or by their folder
 * (`logs/playlogs`). With an exported System config file, or the folder `logs/system-config`, the numbers are read as they were
 * set there (the newest file) and not as the code has them. Prints only; a person changes a number. The files hold a player's data: keep them and this report out of
 * the repository.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { importSystemConfig } from '../../src/core/system/systemConfig';
import { applyTunables } from '../../src/core/system/tunables';
import { dayString } from '../../src/io/teacher/teacherDesk';
import { GUESSED_NUMBERS } from './guessedNumbers';
import { measureNumber, playReport, realPlayOf } from './realPlay';
import { timingSessions } from './timingCsv';
import { TIMING_NUMBERS } from './timingNumbers';

const given = process.argv.slice(2);
const filesIn = (folder: string) => readdirSync(folder, { recursive: true, encoding: 'utf8' }).filter((name) => /\.(csv|json)$/.test(name)).sort().map((name) => join(folder, name));

if (given.length === 0 || given.some((file) => file.startsWith('--'))) {
  console.error('usage: npm run play:report -- <export.json or timing CSV or System config file or folder of them>...');
  process.exitCode = 2;
} else {
  const files = given.flatMap((path) => (statSync(path).isDirectory() ? filesIn(path) : [path]));
  const json = files.filter((file) => !file.endsWith('.csv')).map((file) => ({ file, text: readFileSync(file, 'utf8') }));
  const configs = json.flatMap(({ file, text }) => {
    const read = importSystemConfig(text);
    return read.ok ? [{ file, values: read.config.values }] : [];
  });
  const config = configs.at(-1);
  const exported = json.filter(({ file }) => configs.every((c) => c.file !== file)), backups = exported.map(({ file }) => file), csv = files.filter((file) => file.endsWith('.csv'));
  const plays = exported.map(({ text }) => realPlayOf(JSON.parse(text), (iso) => dayString(new Date(iso))));
  // a file from before sessions carried their start: the day its folder is named for, else the file itself is one day
  const dayFor = (file: string, startedAt: number) => (startedAt > 0 ? dayString(new Date(startedAt)) : /\d{4}-\d\d-\d\d/.exec(file)?.[0] ?? file);
  const sessions = csv.flatMap((file) => timingSessions(readFileSync(file, 'utf8')).map((session) => ({ day: dayFor(file, session.startedAt), session })));
  if (files.length === 0) {
    console.error('no backup (.json) and no timing log (.csv) there');
    process.exitCode = 2;
  }
  if (config) {
    const { applied, refused } = applyTunables(config.values);
    console.log(`The numbers as set in ${config.file}: ${applied.map((id) => `${id} = ${config.values[id]}`).join(', ') || 'none changed'}${refused.length > 0 ? `; not taken: ${refused.map(({ id }) => id).join(', ')}` : ''}.\n`);
  } else if (backups.length > 0) console.log("Today's numbers are the code's. If any was changed on the System config page, give its export (or logs/system-config) too.\n");
  plays.forEach(({ dropped, autoBars, autoRounds }, i) => {
    if (dropped.length > 0) console.log(`${backups[i]}: entries the game cannot read, left out: ${dropped.join(', ')}\n`);
    if (autoBars + autoRounds > 0) console.log(`${backups[i]}: the auto-player played ${autoBars} bars and ${autoRounds} rounds on this profile. They are left out, but its passes, trainer visits, exchanges and answers carry no mark and are counted: read this report with care.\n`);
  });
  const rows = [
    ...(backups.length === 0 ? [] : GUESSED_NUMBERS.map((number) => ({ number, measured: measureNumber(number, plays) }))),
    ...(csv.length === 0 ? [] : TIMING_NUMBERS.map((number) => ({ number, measured: measureNumber(number, [sessions]) }))),
  ];
  for (const line of playReport(rows)) console.log(line);
  if (backups.length > 0) console.log("More on one matter, each with the same backup: levels and Learn's steps one by one, tools/analysis/cold-report-cli.ts; the difficulty score against play, tools/analysis/play-difficulty-cli.ts; its weights, tools/analysis/calibrate-cli.ts; the simulated learners fitted to it, tools/analysis/learner-fit-cli.ts.");
}
