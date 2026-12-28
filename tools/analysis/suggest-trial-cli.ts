// The suggestion of what to play next on simulated students (core_26). Usage:
//   npx tsx tools/analysis/suggest-trial-cli.ts [--days 90] [--seeds 4] [--jobs N] [--order] [--no-exercises] [--no-shelf]
// --no-shelf: every study of an old book may be suggested, not only its book's next number (ft_1_59 rule 11).
// Per kind of student, the middle of the seeds and memory theories and the worst of them in brackets. --order prints the order
// each student is led through the pieces instead, as if every piece were learned at once.
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { join } from 'node:path';
import { LEARNER_THEORIES } from '../../src/core/autoplay';
import { median } from '../../src/core/median';
import { suggestToday } from '../../src/core/suggest';
import { loadLadders } from '../piece/ladders';
import { NUMBERS_HOME, readNumbers } from './learnerFiles';
import { table } from './learnerTrial';
import { runParts } from './parts';
import { bookNumbers, offeredPieces, suggestJourney, suggestStudents, type SuggestRow, type TrialPiece } from './suggestTrial';

const args = process.argv.slice(2);
const count = (name: string, fallback: number) => {
  const at = args.indexOf(`--${name}`);
  const value = at < 0 ? fallback : Number(args[at + 1]);
  if (!Number.isInteger(value) || value < 1) throw new Error(`--${name} takes a whole number from 1`);
  return value;
};
const days = count('days', 90), seeds = count('seeds', 4);
const ladders = loadLadders('content/ladders');
const students = suggestStudents(ladders);
const books = readdirSync('content/books').map((f) => f.replace(/\.json$/, '')), open = !args.includes('--no-shelf');
/** What the game offers with these books on its shelf: the pieces, and the books' own numbers. */
const everything = (): TrialPiece[] => {
  const pieces = offeredPieces(ladders, 'content/pieces', open ? books : []), numbers = bookNumbers(books, ladders, pieces.map((p) => p.id), open);
  return [...pieces, ...numbers];
};
const out = (text: string) => process.stdout.write(`${text}\n`);

if (args.includes('--order')) {
  const offered = everything();
  const levelled = new Set(ladders.filter((l) => l.kind !== 'hands').map((l) => l.id));
  for (const { name, levels } of students.filter((s, i, all) => all.findIndex((o) => o.levels === s.levels || JSON.stringify(o.levels) === JSON.stringify(s.levels)) === i)) {
    out(`\n${name}`);
    const known = new Set<string>();
    while (known.size < offered.length) {
      const { shown } = suggestToday({ offered, levels, levelled, known, won: known, log: [], today: '1999-01-01' })!;
      known.add(shown.piece);
      out(`${String(known.size).padStart(3)}  ${shown.piece.padEnd(36)} step ${shown.step}, ${Math.round(offered.find((p) => p.id === shown.piece)!.points)} points`);
    }
  }
} else if (args.includes('--part')) {
  const [name, theory] = args[args.indexOf('--part') + 1]!.split('|') as [string, (typeof LEARNER_THEORIES)[number]];
  const offered = JSON.parse(readFileSync(args[args.indexOf('--offered') + 1]!, 'utf8')) as TrialPiece[], numbers = readNumbers(NUMBERS_HOME);
  process.stdout.write(JSON.stringify(Array.from({ length: seeds }, (_, i) => suggestJourney(offered, ladders, students.find((s) => s.name === name)!, { days, seed: i + 1, theory, numbers, exercises: !args.includes('--no-exercises') }))));
} else {
  // the pieces are read once for all the parts
  const home = mkdtempSync(join(tmpdir(), 'suggest-trial-')), file = join(home, 'offered.json');
  writeFileSync(file, JSON.stringify(everything()));
  const parts = await runParts([...process.execArgv, process.argv[1]!, ...args, '--offered', file], students.flatMap((s) => LEARNER_THEORIES.map((t) => `${s.name}|${t}`)), count('jobs', availableParallelism())).finally(() => rmSync(home, { recursive: true }));
  const rows = students.map(({ name }) => {
    const all = LEARNER_THEORIES.flatMap((t) => parts.get(`${name}|${t}`) as SuggestRow[]);
    const cell = (of: (r: SuggestRow) => number | null) => {
      const values = all.map((r) => of(r) ?? Infinity);
      const shown = (v: number) => (v === Infinity ? 'never' : String(Math.round(v * 10) / 10));
      return `${shown(median(values)!)} (${shown(Math.max(...values))})`;
    };
    return [name, cell((r) => r.empty), cell((r) => r.learned.length), cell((r) => r.named), cell((r) => r.sameInARow), cell((r) => r.biggest), cell((r) => r.leftHand), cell((r) => r.twoHands), cell((r) => r.exerciseDays), cell((r) => r.pieceDays), cell((r) => r.noteLag), cell((r) => r.earLag)];
  });
  out([`# What to play next, ${days} days, ${seeds * LEARNER_THEORIES.length} simulated students a row: the middle one (the most of any)`, '', ...table(['student', 'days with nothing to play', 'pieces learned', 'pieces suggested', 'same one days in a row', 'biggest step taken', 'left hand from day', 'two hands from day', 'days with an exercise', 'of them on a scale or chord of the piece', 'reading lags at the end', 'ear lags at the end'], rows)].join('\n'));
}
