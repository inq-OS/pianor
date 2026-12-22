/**
 * How hard the bars turned out for those who played them, against the score the notes give them (core_08 rule 23):
 *   npx tsx tools/analysis/play-difficulty-cli.ts <export.json>... [--simulated]   players' exports; `--simulated` reads the
 *     auto-player's plays in them and leaves the student's out, without it the other way round
 *   npx tsx tools/analysis/play-difficulty-cli.ts --planted                        how many days of play it takes to find a
 *     difficulty that was planted in invented students
 * Prints only. An export holds a player's data: keep it and this report out of the repository.
 */
import { readFileSync } from 'node:fs';
import type { Chart } from '../../src/core/chart';
import { difficultyOf, type Difficulty } from '../../src/core/difficulty';
import type { ColdPlayer } from '../../src/core/progression/coldBars';
import { dayString } from '../../src/io/teacher/teacherDesk';
import { practiceLogOfExport } from './calibrate';
import { pieceChart } from './labelledSet';
import { plantedPlays } from './plantedPlays';
import { answersOf, checkPlayed, playedReport, PLAYED_RULES } from './playedDifficulty';

const args = process.argv.slice(2);
const files = args.filter((a) => !a.startsWith('--'));
const dayOf = (iso: string) => dayString(new Date(iso));

if (args.includes('--planted')) {
  console.log('SIMULATED students, 60 bars once a day: how well the planted difficulty is found (1 is perfect), and how far the plays agree with themselves.');
  const SEEDS = 5;
  for (const students of [1, 3]) {
    for (const days of [3, 7, 14, 28]) {
      const checks = Array.from({ length: SEEDS }, (_, seed) => {
        const planted = plantedPlays({ bars: 60, students, days, seed: `${seed}` });
        const answers = planted.logs.flatMap((log, i) => answersOf(`${i}`, log, dayOf, 'auto').answers);
        return checkPlayed(answers, (bar) => ({ planted: planted.hard[Number(bar.split('#')[1])]! }));
      });
      const mean = (of: (c: (typeof checks)[number]) => number) => (checks.reduce((s, c) => s + of(c), 0) / SEEDS).toFixed(2);
      const head = `  ${students} student(s), ${String(days).padStart(2)} days:`;
      if (checks.every((c) => c.bars.length < 2)) console.log(`${head} too few plays of any bar`);
      else console.log(`${head} found ${mean((c) => c.agrees['planted']!)}, agree with themselves ${mean((c) => c.alike)}; enough to judge a score in ${checks.filter((c) => c.enough).length} of ${SEEDS}`);
    }
  }
} else if (files.length === 0) {
  console.error('usage: npx tsx tools/analysis/play-difficulty-cli.ts <export.json>... [--simulated] | --planted');
  process.exitCode = 2;
} else {
  const whose: ColdPlayer = args.includes('--simulated') ? 'auto' : 'student';
  const read = files.map((file, i) => answersOf(`${i + 1}`, practiceLogOfExport(JSON.parse(readFileSync(file, 'utf-8'))), dayOf, whose));
  const answers = read.flatMap((r) => r.answers);
  const scored = new Map<string, Difficulty | null>();
  const missing = new Set<string>();
  /** The piece's difficulty as played: by one hand alone, only that hand's notes. */
  const scoreOf = (piece: string, hand?: string) => {
    const key = `${piece} ${hand ?? ''}`;
    if (!scored.has(key)) {
      const chart = pieceChart(piece);
      if (!chart) missing.add(piece);
      const tracks = new Set(chart?.tracks.filter((t) => !hand || t.hand === hand).map((t) => t.id));
      const asked: Chart | null = chart && { ...chart, notes: chart.notes.filter((n) => tracks.has(n.track)) };
      scored.set(key, asked && difficultyOf(asked));
    }
    return scored.get(key)!;
  };
  const check = checkPlayed(answers, (key) => {
    const [, piece, bar, hand] = /^(.*)#(\d+)(?: (LH|RH))?$/.exec(key)!;
    const found = scoreOf(piece!, hand)?.bars.find((b) => b.index === Number(bar));
    return found && found.features.presses > 0 ? { 'our bar score': found.score, 'the count of notes': found.features.presses } : null;
  });
  const report = playedReport(check, { whose, players: files.length, answers: answers.length, noSpeed: read.reduce((n, r) => n + r.noSpeed, 0), measure: 'our bar score' });
  for (const line of report) console.log(line);
  if (missing.size > 0) console.log(`Pieces not in content/pieces or private/pieces, left out: ${missing.size}.`);
  if (check.bars.length < PLAYED_RULES.minBars) console.log('A bar counts once it has enough first plays of a day, at any speed.');
}
