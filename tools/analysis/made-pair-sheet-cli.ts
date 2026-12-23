/**
 * `npx tsx tools/analysis/made-pair-sheet-cli.ts [ladder id ...] [--board [--no-controls] [--key file] [--voice id]] [--asked n] [--shown n] [--seed s] [--out file] [--abcjs url]`:
 * the made-pair sheet (core_21 rule 12): for every level of the ladders named (reading, values and intervals by default),
 * `--asked` pairs made (default 20, the bank's need) and `--shown` of them on the staff with sound (default 2), by default
 * to test-logs/made-pairs.html. `--board` writes the by-ear board instead (rule 13): twenty pairs spread over every
 * level served, each marked fine or refused by ear, to test-logs/made-pair-board.html, with six hidden controls among them
 * (rule 32: three phrases of the books, three made pairs broken) unless `--no-controls`; the board's key, which says which
 * they are, goes to `--key` (by default outside the repository, in the system's temporary folder) for `board-tally-cli.ts`. `--voice` draws a board's
 * pairs in a character's voice (ft_1_70), as its exchange asks them. The pairs never repeat eight notes of a piece in content/pieces.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { referenceWindows } from '../../src/core/generate/similarity';
import { parseStyleList } from '../../src/core/properties/styles';
import { MADE_LADDERS } from '../../src/core/templates';
import { loadLevelsFile } from '../piece/levels';
import { checkPieceFolder, listPieceFolders } from '../piece/folder';
import { loadLadders } from '../piece/ladders';
import { loadVoices } from '../voices/files';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Chart } from '../../src/core/chart';
import { furthestReading } from '../../src/core/concepts';
import { profileOf } from '../../src/core/difficulty';
import { BOOK_INDEX_FILE, readBookIndex } from '../corpus/bookCheck';
import { listCorpus } from '../corpus/corpus';
import { boardKey, brokenControls, CONTROL_EXPECTS, foundControls, mixControls } from './boardControls';
import { foundPassages } from './foundPhrases';
import { BOARD_MAX_REFUSED, BOARD_SIZE, boardPairs, loadFoundLoads, loadRepository, loadTonalModel, madePairsAtEveryLevel, madePairSheetData, renderMadePairBoard, renderMadePairSheet, spreadOver } from './madePairSheet';

const args = process.argv.slice(2);
const option = (name: string) => {
  const i = args.indexOf(name);
  if (i < 0) return undefined;
  const value = args[i + 1];
  args.splice(i, 2);
  return value;
};
const out = option('--out') ?? 'test-logs/made-pairs.html';
const abcjs = option('--abcjs');
const asked = Number(option('--asked') ?? 20);
const shown = Number(option('--shown') ?? 2);
const seed = option('--seed') ?? 'sheet';
// the phrases found in the books (core_21 rule 25): a made pair outside their band at its level and company is dropped
const found = loadFoundLoads();
const keyFile = option('--key') ?? join(tmpdir(), 'pianor-board-keys', `${seed}.json`);
const voiceId = option('--voice');
const flag = (name: string) => {
  const at = args.indexOf(name);
  if (at >= 0) args.splice(at, 1);
  return at >= 0;
};
const board = flag('--board');
const withControls = !flag('--no-controls');
const { levels } = loadLevelsFile('content/curriculum/levels.json');
const styles = parseStyleList(JSON.parse(readFileSync('content/pieces/styles.json', 'utf8')));
const all = loadLadders('content/ladders');
const asking = all.filter((l) => (MADE_LADDERS as readonly string[]).includes(l.kind) && (args.length === 0 || args.includes(l.id)));
/** The corpus numbers the book check plays (content/corpus/books.index.json). */
const bookPieces = () => {
  const plays = new Set(readBookIndex(join('content/corpus', BOOK_INDEX_FILE)).numbers.filter((n) => n.verdict === 'plays').map((n) => n.id));
  return listCorpus('content/corpus').filter((p) => plays.has(p.folder));
};
/** A found phrase is shown at its level on the furthest reading branch it asks for, as a made pair of that branch is. */
const readingLabel = (chart: Chart) => {
  const at = furthestReading(all, profileOf(chart, all).demand);
  const level = at?.ladder.levels.find((l) => l.level === at.level);
  return at && level ? { ladder: at.ladder.id, level: at.level, adds: level.adds } : null;
};
const charts = listPieceFolders('content/pieces').flatMap((f) => checkPieceFolder('content/pieces', f, levels).compiled?.chart ?? []);
const tonal = loadTonalModel();
if (voiceId !== undefined && !board) throw new Error('--voice draws a board: add --board');
if (board) {
  const voice = voiceId === undefined ? undefined : loadVoices().get(voiceId);
  if (voiceId !== undefined && !voice) throw new Error(`no voice called ${voiceId} in content/voices`);
  const repo = loadRepository('content/templates');
  const every = madePairsAtEveryLevel(asking, repo, levels, styles, { seed, avoid: referenceWindows(charts), ...(found ? { found } : {}), ...(tonal ? { tonal } : {}), ...(voice ? { voice } : {}) }, all);
  const { picked, rest } = spreadOver(every, BOARD_SIZE);
  // the hidden controls (rule 32): three phrases of the books, three made pairs broken; the key goes outside the repository
  const controls = withControls ? [...foundControls(foundPassages(bookPieces(), { levels }), readingLabel, seed), ...brokenControls(rest, seed)] : [];
  const entries = mixControls(picked, controls, asking.map((l) => l.id), seed);
  const file = out === 'test-logs/made-pairs.html' ? 'test-logs/made-pair-board.html' : out;
  mkdirSync(dirname(file), { recursive: true });
  const broken = controls.filter((c) => CONTROL_EXPECTS[c.control!] === 'refuse').length;
  writeFileSync(file, renderMadePairBoard(boardPairs(entries), seed, abcjs, BOARD_MAX_REFUSED + broken));
  mkdirSync(dirname(keyFile), { recursive: true });
  writeFileSync(keyFile, `${JSON.stringify(boardKey(seed, entries), null, 1)}\n`);
  console.log(`${file}: ${entries.length} tunes from ${new Set(entries.map((p) => p.ladder)).size} ladders, ${controls.length} of them hidden controls; key in ${keyFile}`);
  process.exit(0);
}
const data = madePairSheetData(asking, loadRepository('content/templates'), levels, styles, { asked, shown, seed, avoid: referenceWindows(charts), ...(found ? { found } : {}), ...(tonal ? { tonal } : {}) }, all);
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, renderMadePairSheet(data, abcjs));
const full = data.filter((l) => l.made === asked).length;
const none = data.filter((l) => l.made === 0).map((l) => `${l.ladder} ${l.level}`);
console.log(`${out}: ${data.length} levels, ${full} with all ${asked} pairs, ${none.length} with none${none.length ? ` (${none.join(', ')})` : ''}`);
