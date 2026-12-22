// The tally of one by-ear board's hidden controls (core_21 rule 32). Usage:
//   npx tsx tools/analysis/board-tally-cli.ts --key <board key> --marks <file> --reviewer <name> [--record]
// Reads the marks (a reviewer agent's reply, a line per tune with its id and FINE, WEAK or REFUSE, or the board page's
// copied picks), says which controls were marked wrong, whether the board counts, and the made pairs' tally against the
// pass mark. With `--record` the tally joins content/bank/board-controls.json and the reviewer's hit rate over every board
// is printed.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { BOARD_RECORD_SCHEMA_VERSION, hitRate, type BoardRecord, parseBoardKey, parseBoardRecord, parseMarks, recordTally, tallyBoard } from './boardControls.ts';
import { BOARD_MAX_REFUSED } from './madePairSheet.ts';

export const BOARD_RECORD_FILE = 'content/bank/board-controls.json';

const args = process.argv.slice(2);
const arg = (name: string) => {
  const at = args.indexOf(`--${name}`);
  return at >= 0 ? args[at + 1] : undefined;
};
const keyFile = arg('key');
const marksFile = arg('marks');
const reviewer = arg('reviewer');
if (!keyFile || !marksFile || !reviewer) {
  console.error('usage: board-tally-cli.ts --key <board key> --marks <file> --reviewer <name> [--record]');
  process.exit(2);
}
const key = parseBoardKey(JSON.parse(readFileSync(keyFile, 'utf8')));
const marks = parseMarks(readFileSync(marksFile, 'utf8'));
const tally = tallyBoard(key, marks);
console.log(`BOARD ${tally.board} (${reviewer}): controls ${tally.right} of ${tally.controls} right; the board ${tally.counts ? 'counts' : 'does not count'}`);
for (const w of tally.wrong) console.log(`  ${w.id}: a ${w.control} control marked ${w.mark}`);
const made = tally.fine + tally.weak + tally.refused;
console.log(`made pairs: ${tally.fine} fine, ${tally.weak} weak, ${tally.refused} refused${tally.unmarked ? `, ${tally.unmarked} unmarked` : ''} of ${made + tally.unmarked}; ${tally.refused <= BOARD_MAX_REFUSED ? 'within' : 'beyond'} the pass mark of ${BOARD_MAX_REFUSED}${tally.counts ? '' : ' (not counted)'}`);
if (args.includes('--record')) {
  const record = existsSync(BOARD_RECORD_FILE) ? parseBoardRecord(JSON.parse(readFileSync(BOARD_RECORD_FILE, 'utf8'))) : ({ schemaVersion: BOARD_RECORD_SCHEMA_VERSION, boards: [] } satisfies BoardRecord);
  const next = recordTally(record, tally, reviewer);
  writeFileSync(BOARD_RECORD_FILE, `{"schemaVersion": ${next.schemaVersion}, "boards": [\n${next.boards.map((b) => JSON.stringify(b)).join(',\n')}\n]}\n`);
  const rate = hitRate(next, reviewer);
  console.log(`${reviewer}: ${rate.right} of ${rate.controls} controls right over ${rate.boards} boards, ${rate.counted} counted`);
}
