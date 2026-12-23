/**
 * Joins the grades exam boards gave our pieces with our own score, for the stars (core_08 rule 26):
 *   npm run grades:join                          writes content/grades/places.json and prints each piece's points before and after
 *   npm run grades:join -- <export.json>...      a player's plays join as one more source; writes private/grades/places.json,
 *     which the build of this machine reads in place of the first. An export and what comes of it never enter the repository.
 *     With `--simulated` it reads the auto-player's plays in the exports instead, and writes nothing.
 *   npm run grades:join -- --check <manifest.json>   holds the result against a set several boards graded: how often the boards
 *     that were not heard order two of its pieces as our score does, and as it does joined. Prints only.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { joinedScore, pointsOf } from '../../src/core/difficulty';
import { complexityOf } from '../../src/core/properties/complexity';
import { dayString } from '../../src/io/teacher/teacherDesk';
import { PLACES_FILE, PRIVATE_PLACES_FILE, type PlacesFile } from '../piece/outsidePlaces';
import { readAnchorsFile } from './anchors';
import { benchItems } from './bench';
import { practiceLogOfExport } from './calibrate';
import { gradeRatings, OUR_SCORE } from './oneModel';
import { boardRatings, chartOf, checkOnSet, gradedPieces, outsidePlaces, ownScores, readGradesFile, sourceLines } from './pieceGrades';
import { answersOf, pieceRatings, PLAYS, writtenBars, type WrittenBars } from './playedDifficulty';
import { setFromArgs } from './setArgs';

const args = process.argv.slice(2);
const check = args.indexOf('--check');
const root = process.cwd();
const pieces = gradedPieces(readGradesFile(join(root, 'content/grades/grades.json')), readAnchorsFile(join(root, 'content/anchors/anchors.json')));

const files = check >= 0 ? [] : args.filter((a) => !a.startsWith('--'));
const whose = args.includes('--simulated') ? 'auto' : 'student';
const bars = new Map<string, WrittenBars | null>();
const barsOf = (id: string) => {
  if (!bars.has(id)) {
    const chart = chartOf(id, root);
    bars.set(id, chart && writtenBars(chart));
  }
  return bars.get(id)!;
};
const answers = files.flatMap((file, i) => answersOf(`${i + 1}`, practiceLogOfExport(JSON.parse(readFileSync(file, 'utf-8'))), (iso) => dayString(new Date(iso)), whose).answers);
/** A graded piece goes by its first id. */
const nameOf = new Map(pieces.flatMap((p) => p.ids.map((id) => [id, p.ids[0]!] as const)));
const plays = pieceRatings(answers.map((a) => {
  const at = a.bar.lastIndexOf('#');
  return { ...a, bar: `${nameOf.get(a.bar.slice(0, at)) ?? a.bar.slice(0, at)}${a.bar.slice(at)}` };
}), barsOf);

const scores = ownScores([...new Set([...pieces.map((p) => p.ids[0]!), ...plays.map((r) => r.thing)])], root);
const ratings = [...boardRatings(pieces, scores), ...plays.filter((r) => scores.has(r.thing))];
const lines = sourceLines(ratings);
console.log('How each source stands to the places (1 is the spread of the pieces):');
for (const [name, s] of lines) console.log(`  ${name}: strays ${s.noise.toFixed(2)}; ${s.ratings} pieces`);
for (const name of new Set(ratings.map((r) => r.source))) if (!lines.has(name)) console.log(`  ${name}: not heard, it rates too few pieces or does not rise with them`);

if (check >= 0) {
  const set = setFromArgs([args[check + 1]!]);
  if (!set.ok) throw new Error(set.error);
  const boards = checkOnSet(gradeRatings(benchItems(set.manifest, set.baseDir).items), lines);
  const pairs = boards.reduce((s, b) => s + b.pairs, 0);
  const pooled = (of: 'alone' | 'joined') => (boards.reduce((s, b) => s + b[of] * b.pairs, 0) / pairs).toFixed(3);
  console.log(`Boards not heard, and how often two pieces stand in their order by ${OUR_SCORE} alone and joined:`);
  for (const b of boards) console.log(`  ${b.board}: ${b.alone.toFixed(3)}, joined ${b.joined.toFixed(3)}; ${b.pieces} pieces`);
  console.log(`  all ${pairs} pairs: ${pooled('alone')}, joined ${pooled('joined')}`);
} else {
  const places = outsidePlaces(ratings, pieces);
  const own = ownScores(Object.keys(places), root);
  const stars = (points: number) => `${points} (${complexityOf(points).grade} ${complexityOf(points).stars})`;
  console.log(`Points by our score alone and joined with ${[...lines.keys()].filter((n) => n !== OUR_SCORE).join(', ')}:`);
  for (const [id, place] of Object.entries(places)) {
    const score = own.get(id);
    if (score !== undefined) console.log(`  ${id}: ${stars(pointsOf(score))} -> ${stars(pointsOf(joinedScore(score, place)))}`);
  }
  const to = files.length === 0 ? PLACES_FILE : PRIVATE_PLACES_FILE;
  if (whose === 'auto') console.log('SIMULATED plays: nothing written.');
  else {
    if (files.length > 0 && !lines.has(PLAYS)) console.log('The plays are not heard yet; the boards alone are written.');
    const file: PlacesFile = { schemaVersion: 1, pieces: places };
    mkdirSync(dirname(join(root, to)), { recursive: true });
    writeFileSync(join(root, to), `{\n  "schemaVersion": ${file.schemaVersion},\n  "pieces": {\n${Object.entries(places).map(([id, p]) => `    ${JSON.stringify(id)}: ${JSON.stringify(p)}`).join(',\n')}\n  }\n}\n`);
    console.log(`Written: ${to}`);
  }
}
