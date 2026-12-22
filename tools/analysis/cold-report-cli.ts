// Whether a student's levels stay true cold (core_22 rule 20, program-difficulty 4.2): from a player's own backup file, each
// concept ladder's levels against the first answers of a day on the items they add, and what each step of Learn passed
// against the first plays of its bars on later days, and the questions made for the player by their level (rule 22). Reads
// the file, writes nothing. Usage:
//   npx tsx tools/analysis/cold-report-cli.ts <export.json> [--days 30]
// The export holds a player's data: keep it and this report out of the repository.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { COLD_RULES, coldRows, readingBranches } from '../../src/core/concepts';
import { madeSums } from '../../src/core/exchange/madeCheck';
import { exchangeRecordSchema, heldLevels } from '../../src/core/progression/profile';
import { daysBefore } from '../../src/core/trainer/practiceRecord';
import { practiceRecordSchema } from '../../src/core/trainer/noteBook';
import { gateRows, gateSums, type GateRow } from '../../src/core/learn/gateCheck';
import { learnPlan } from '../../src/core/learn/plan';
import { DEFAULT_LEARN_SETTINGS, learnHands, learnProgressSchema } from '../../src/core/learn/progress';
import { coldBarsOf } from '../../src/core/progression/coldBars';
import { dayString } from '../../src/io/teacher/teacherDesk';
import { loadLadders } from '../piece/ladders';
import { practiceLogOfExport } from './calibrate';
import { readScore } from './labelledSet';

const args = process.argv.slice(2);
const arg = (name: string) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : undefined);
const file = args.find((a, i) => !a.startsWith('--') && !args[i - 1]?.startsWith('--'));
if (!file) throw new Error('usage: cold-report-cli.ts <export.json> [--days 30]');

const wrapper = JSON.parse(readFileSync(file, 'utf8')) as { exportedAt: string; documents?: { profile?: { ladderLevels?: Record<string, number>; learning?: unknown; exchanges?: unknown }; knowledge?: { record?: unknown } } };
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
const gates: GateRow[] = [];
const notFound: string[] = [];
lines.push('', slips === 0 ? 'No held level slips cold.' : `Held levels that slip cold: ${slips}. The level rule passed them too early.`);

const learning = z.record(z.string(), learnProgressSchema).parse(wrapper.documents.profile.learning ?? {});
const log = practiceLogOfExport(wrapper);
const dayOf = (iso: string) => dayString(new Date(iso));
for (const [id, progress] of Object.entries(learning)) {
  const found = ['content/pieces', 'private/pieces'].map((dir) => readScore(join(dir, id))).find((r) => r.ok);
  if (!found?.ok) {
    notFound.push(id);
    continue;
  }
  const plan = learnPlan(found.chart, progress.stepBars ?? 1, learnHands(progress, DEFAULT_LEARN_SETTINGS));
  gates.push(...gateRows(found.chart, plan, progress, coldBarsOf(log, id, dayOf), dayOf));
}
lines.push('', "Learn's steps: the first play of a day of each bar, on the days after its step was won. Right is every note at the first try.", '', '| step | medal | steps | cold bars | right | |', '| --- | --- | --- | --- | --- | --- |');
for (const sum of gateSums(gates)) lines.push(`| ${sum.kind} | ${sum.medal} | ${sum.steps} | ${sum.asked} | ${Math.round((100 * sum.right) / sum.asked)}% | ${sum.verdict === 'few' ? 'too few to say' : sum.verdict} |`);
if (gates.length === 0) lines.push('', 'No bar was played on a day after its step was won.');
if (notFound.length > 0) lines.push('', `Pieces not in content/pieces or private/pieces, left out: ${notFound.length}.`);
const made = madeSums(z.array(exchangeRecordSchema).parse(wrapper.documents.profile.exchanges ?? []), since);
lines.push('', `Questions made for the student in exchanges since ${since}, read at sight.`, '');
if (made.length === 0) lines.push('None was asked.');
else lines.push('| ladder | level | asked | no wrong key | notes right at the first key |', '| --- | --- | --- | --- | --- |');
for (const sum of made) lines.push(`| ${sum.ladder} | ${sum.level} | ${sum.asked} | ${sum.clean} | ${Math.round((100 * sum.firstTry) / Math.max(1, sum.notes))}% |`);
process.stdout.write(`${lines.join('\n')}\n`);
