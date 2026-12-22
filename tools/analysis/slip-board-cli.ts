/**
 * `npx tsx tools/analysis/slip-board-cli.ts <sign|scale> [--seed s] [--out file] [--key file]`: the slip's board (core_19 rule 7),
 * twenty slips of four-bar phrases from the pieces in content/pieces, each plain and as heard, with four hidden controls
 * among them (a note swapped for another of its own chord, which should be refused). The key goes to its own file, which the
 * reviewer is not given. For the board-reviewer agent; written as text in test-logs/slip-board-<by>.txt.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import type { ChartNote } from '../../src/core/chart';
import { spellingToMidi, type Spelling } from '../../src/core/chart/pitch';
import { passageChart } from '../../src/core/difficulty';
import { chartToAbc } from '../../src/core/import/toAbc';
import { learnUnits } from '../../src/core/learn/plan';
import { Random } from '../../src/core/random';
import { slipChoices, slipped, type KnownPhrase, type SlipBy, type SlipChoice } from '../../src/core/variation';
import { checkPieceFolder, listPieceFolders } from '../piece/folder';
import { loadLevelsFile } from '../piece/levels';

const REAL = 20;
const CONTROLS = 4;
const PHRASE_UNITS = 4;

const args = process.argv.slice(2);
const option = (name: string, otherwise: string) => (args.includes(name) ? args[args.indexOf(name) + 1]! : otherwise);
const by = args[0] as SlipBy;
if (by !== 'sign' && by !== 'scale') {
  console.error('usage: slip-board-cli.ts <sign|scale> [--seed s] [--out file] [--key file]');
  process.exit(2);
}
const seed = option('--seed', 'slip-1');
const out = option('--out', `test-logs/slip-board-${by}.txt`);
const keyFile = option('--key', `test-logs/slip-board-${by}.key.txt`);

const random = new Random(`slip-board#${by}#${seed}`);
const { levels } = loadLevelsFile('content/curriculum/levels.json');
const phrases: KnownPhrase[] = random.shuffle(listPieceFolders('content/pieces').flatMap((id) => {
  const chart = checkPieceFolder('content/pieces', id, levels).compiled?.chart;
  const units = chart ? learnUnits(chart) : [];
  if (!chart || units.length < PHRASE_UNITS) return [];
  const first = PHRASE_UNITS * random.int(0, Math.floor(units.length / PHRASE_UNITS) - 1);
  return [{ chart, bars: { from: units[first]!.first, to: units[first + PHRASE_UNITS - 1]!.last } }];
}));

/** A control: a white-key triad's note swapped for another note of the same triad, where the bar's other notes make one. */
function control(phrase: KnownPhrase): SlipChoice | null {
  const { chart, bars } = phrase;
  const taken = new Set(slipChoices(phrase, by).map((c) => c.note.tick));
  const swaps = chart.notes.filter((n) => n.bar >= bars.from && n.bar <= bars.to && n.voice === 1 && n.dur >= chart.ppq && !taken.has(n.tick)).flatMap((note) => {
    const others = chart.notes.filter((o) => o.bar === note.bar && o !== note);
    const classes = [...new Set([...others, note].map((o) => o.midi % 12))];
    const other: ChartNote | undefined = others.find((o) => o.track === note.track && o.midi % 12 !== note.midi % 12 && Math.abs(o.midi - note.midi) <= 4);
    return classes.length === 3 && isTriad(classes) && other ? [{ note, heard: other.spelling, arg: 0 }] : [];
  });
  return swaps.length > 0 ? random.pick(swaps) : null;
}
function isTriad(classes: readonly number[]): boolean {
  return classes.some((root) => [[4, 7], [3, 7]].some((shape) => shape.every((s) => classes.includes((root + s) % 12))));
}

const name = (s: Spelling) => `${s.step}${s.alter === 1 ? '#' : s.alter === -1 ? 'b' : ''}${s.octave} (MIDI ${spellingToMidi(s)})`;
const abcOf = ({ chart, bars }: KnownPhrase) => {
  const written = chartToAbc(passageChart(chart, [{ first: bars.from, last: bars.to }]));
  return written.ok ? written.abc.replace(/^[TX]:.*\n/gm, '').trim() : null;
};
const entries: { control: boolean; piece: string; text: string }[] = [];
const count = (isControl: boolean) => entries.filter((e) => e.control === isControl).length;
for (const phrase of phrases) {
  const wantsControl = count(true) < CONTROLS;
  const swap = wantsControl ? control(phrase) : null;
  const open = slipChoices(phrase, by);
  const choice = swap ?? (count(false) < REAL && open.length > 0 ? random.pick(open) : null);
  const plain = abcOf(phrase), heard = choice ? abcOf(slipped(phrase, choice)) : null;
  if (!choice || !plain || !heard) continue;
  const bar = phrase.chart.bars[choice.note.bar]!;
  const beat = 1 + (choice.note.tick - bar.startTick) / phrase.chart.ppq;
  entries.push({ control: swap !== null, piece: phrase.chart.id, text: `bar ${choice.note.bar - phrase.bars.from + 1}, quarter ${beat}: ${name(choice.note.spelling)} heard as ${name(choice.heard)}\nPLAIN\n${plain}\nHEARD\n${heard}` });
}
const shown = random.shuffle(entries).map((e, i) => ({ ...e, id: `s${String(i + 1).padStart(2, '0')}` }));
for (const file of [out, keyFile]) mkdirSync(dirname(file), { recursive: true });
writeFileSync(out, `SLIP BOARD ${by} ${seed}\n\n${shown.map((e) => `== ${e.id} ==\n${e.text}\n`).join('\n')}`);
writeFileSync(keyFile, shown.map((e) => `${e.id} ${e.control ? 'control' : 'slip'} ${e.piece}`).join('\n'));
console.log(`${out}: ${count(false)} slips and ${count(true)} controls`);
