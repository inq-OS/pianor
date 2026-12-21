// Whether a student's levels stay true cold (core_22 rule 20, program-difficulty 4.2): from a player's own backup file, each
// concept ladder's levels against the first answers of a day on the items they add. Reads the file, writes nothing. Usage:
//   npx tsx tools/analysis/cold-report-cli.ts <export.json> [--days 30]
// The export holds a player's data: keep it and this report out of the repository.
import { readFileSync } from 'node:fs';
import { COLD_RULES, coldRows, readingBranches } from '../../src/core/concepts';
import { heldLevels } from '../../src/core/progression/profile';
import { daysBefore } from '../../src/core/trainer/practiceRecord';
import { practiceRecordSchema } from '../../src/core/trainer/noteBook';
import { loadLadders } from '../piece/ladders';

const args = process.argv.slice(2);
const arg = (name: string) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : undefined);
const file = args.find((a, i) => !a.startsWith('--') && !args[i - 1]?.startsWith('--'));
if (!file) throw new Error('usage: cold-report-cli.ts <export.json> [--days 30]');

const wrapper = JSON.parse(readFileSync(file, 'utf8')) as { exportedAt: string; documents?: { profile?: { ladderLevels?: Record<string, number> }; knowledge?: { record?: unknown } } };
if (!wrapper.documents?.profile) throw new Error('not a player export of version 2 or later: export the player again');
const record = practiceRecordSchema.parse(wrapper.documents.knowledge?.record ?? { items: {}, drill: [] });
const days = Number(arg('days') ?? COLD_RULES.days);
// the day of the backup is the last of the days read
const since = daysBefore(wrapper.exportedAt.slice(0, 10), days - 1);
const all = loadLadders('content/ladders');
const held = heldLevels(wrapper.documents.profile);
const lines = [`Cold answers since ${since}: the first answer of a day on what each level adds.`, '', '| ladder | level | held | cold | right | usual time | |', '| --- | --- | --- | --- | --- | --- | --- |'];
let slips = 0;
for (const ladder of [...readingBranches(all), ...all.filter((l) => l.kind !== 'reading')]) {
  for (const row of coldRows(ladder, record, held[ladder.id] ?? 0, since)) {
    if (row.asked === 0) continue;
    if (row.held && row.verdict === 'slips') slips++;
    lines.push(`| ${ladder.id} | ${row.level} | ${row.held ? 'yes' : ''} | ${row.asked} | ${Math.round((100 * row.right) / row.asked)}% | ${row.ms === null ? '' : `${(row.ms / 1000).toFixed(1)} s`} | ${row.verdict === 'few' ? 'too few to say' : row.verdict} |`);
  }
}
lines.push('', slips === 0 ? 'No held level slips cold.' : `Held levels that slip cold: ${slips}. The level rule passed them too early.`, '');
process.stdout.write(lines.join('\n'));
