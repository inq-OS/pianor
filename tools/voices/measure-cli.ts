/**
 * `npm run voices:measure [-- --pairs 16 --share 0.75 --apart 1 --student 0 --seed 1]`: draws the same requests plain and in every voice, and says what a
 * voice changes and what it must not (ft_1_70 rule 2, program-voices M3 and M4): pairs served, load, whether the
 * classifier names the character, from the voices' own tunes and from other made phrases, and how near each voice's
 * phrases are to its tunes. About a minute.
 */
import { readFileSync } from 'node:fs';
import { parseStyleList } from '../../src/core/properties/styles';
import { VOICE_MARKS, VOICE_RULES, voicedContext, voicedPool } from '../../src/core/voices';
import { poolFor, type PoolContext } from '../../src/core/templates';
import { loadFoundLoads, loadRepository, loadTonalModel } from '../analysis/madePairSheet';
import { loadLadders } from '../piece/ladders';
import { loadLevelsFile } from '../piece/levels';
import { loadVoices, voiceTunes } from './files';
import { learnVoices, stretchesOf, wordsOf } from './tell';

const args = process.argv.slice(2);
const arg = (name: string, fallback: number) => { const at = args.indexOf(`--${name}`); return at >= 0 ? Number(args[at + 1]) : fallback; };
const count = arg('pairs', 16);
const mix = { share: arg('share', VOICE_RULES.share), apart: arg('apart', VOICE_MARKS.apart), moves: arg('moves', VOICE_MARKS.moves) };
const only = arg('student', -1);
const seed = `voices-${arg('seed', 1)}`;

const [found, tonal] = [loadFoundLoads(), loadTonalModel()];
const context: PoolContext = {
  ladders: loadLadders('content/ladders'), repo: loadRepository('content/templates'), levels: loadLevelsFile('content/curriculum/levels.json').levels,
  styles: parseStyleList(JSON.parse(readFileSync('content/pieces/styles.json', 'utf8'))), ...(found ? { found } : {}), ...(tonal ? { tonal } : {}),
};
/** Three students: the first position in quarters, a hand and a half with eighths, and most of the staff with dotted notes. */
const STUDENTS = [
  { name: 'first notes', levels: { 'reading-c4': 4, values: 3, intervals: 3, hands: 1 } },
  { name: 'eighths', levels: { 'reading-c4': 7, 'reading-g4': 2, 'reading-c5': 2, values: 8, intervals: 4, hands: 1 } },
  { name: 'dotted notes', levels: { 'reading-c4': 10, 'reading-g4': 3, 'reading-c5': 4, 'reading-c3': 5, values: 11, intervals: 5, hands: 1 } },
];
const voices = loadVoices();
const names = ['plain', ...voices.keys()];
const fromTunes = learnVoices(new Map([...voices.keys()].map((id) => [id, voiceTunes(id).flatMap((t) => stretchesOf(t.chart)).map(wordsOf)])));

console.log(`| student, ladder level | ${names.map((n) => `${n}: served, load, s`).join(' | ')} | named from the tunes | named from made phrases |\n|${' --- |'.repeat(names.length + 3)}`);
const near: [string, string[][], string[][]][] = [];
const totals = { tunes: [0, 0], made: [0, 0] };
const all = new Map<string, string[][]>(names.map((n) => [n, []]));
for (const student of STUDENTS.filter((_, i) => only < 0 || i === only)) {
  for (const level of [student.levels.intervals - 1, student.levels.intervals]) {
    const drawn = names.map((name) => {
      const start = performance.now();
      const request = { ladder: 'intervals', level, levels: student.levels, count, seed };
      const { pairs, held } = name === 'plain' ? poolFor(request, context) : voicedPool(request, context, voicedContext(context, voices.get(name)!, mix));
      const load = pairs.reduce((sum, p) => sum + p.load.value, 0) / Math.max(1, pairs.length);
      const words = pairs.map((p) => wordsOf(p.chart));
      all.get(name)!.push(...words);
      return { name, words, text: `${pairs.length} ${held}, ${load.toFixed(1)}, ${((performance.now() - start) / 1000).toFixed(1)}` };
    });
    const voiced = drawn.filter((d) => d.name !== 'plain');
    const right = voiced.flatMap((d) => d.words.map((w) => fromTunes.name(w) === d.name));
    // every other phrase teaches, the rest are asked, both ways
    const crossed = [0, 1].flatMap((half) => {
      const teller = learnVoices(new Map(voiced.map((d) => [d.name, d.words.filter((_, i) => i % 2 === half)])));
      return voiced.flatMap((d) => d.words.filter((_, i) => i % 2 !== half).map((w) => teller.name(w) === d.name));
    });
    const say = (of: boolean[], into: number[]) => { const yes = of.filter(Boolean).length; into[0]! += yes; into[1]! += of.length; return `${yes} of ${of.length}`; };
    for (const d of voiced) near.push([d.name, d.words, drawn[0]!.words]);
    console.log(`| ${student.name}, ${level} | ${drawn.map((d) => d.text).join(' | ')} | ${say(right, totals.tunes)} | ${say(crossed, totals.made)} |`);
  }
}
const pct = ([yes, of]: number[]) => `${Math.round((100 * yes!) / of!)}%`;
console.log(`\nThe right character named: ${pct(totals.tunes)} by a classifier taught the tunes, ${pct(totals.made)} by one taught other made phrases (share ${mix.share}, apart ${mix.apart}, moves ${mix.moves}).`);
const mean = (words: readonly (readonly string[])[], id: string) => words.reduce((sum, w) => sum + fromTunes.near(w, id), 0) / words.length;
for (const id of voices.keys()) {
  const mine = near.filter(([name]) => name === id);
  console.log(`${id}: its phrases lie nearer its tunes than plain ones do at ${mine.filter(([, own, plain]) => mean(own, id) > mean(plain, id)).length} of ${mine.length} levels.`);
}
const made = learnVoices(all);
for (const name of names) console.log(`${name} sounds like: ${made.traits(name, 8).join('; ')}`);
for (const name of voices.keys()) console.log(`${name}'s tunes: ${fromTunes.traits(name, 10).join('; ')}`);
