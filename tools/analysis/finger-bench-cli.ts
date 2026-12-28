/**
 * How often the fingering search of ft_1_30 takes the finger printed in the old teaching books of `content/corpus`
 * (public domain, their own printed numbers): each hand is fingered as if nothing were written, and compared where the
 * print has a number. Then the same for our own pieces, whose numbers reviewers read (every note, as a student reads it from
 * the written ones). Notes on their own and in chords are counted apart. `--json <file>` writes the hands for another tool,
 * `--other <file>` scores that tool's fingers (one list a hand, a finger or 0 for each note, empty for a hand it did not finger; ours is then scored on the same hands).
 *   npx tsx tools/analysis/finger-bench-cli.ts [--json hands.json] [--other fingers.json] [--worst 20]
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { noteName, type Chart, type LevelDefinition } from '../../src/core/chart';
import { chartHands } from '../../src/core/fingering/chart';
import { planFingers } from '../../src/core/fingering/marks';
import { steadyFingering } from '../../src/core/fingering/steady';
import { checkPieceFolder, listPieceFolders } from '../piece/folder';
import { loadLevelsFile } from '../piece/levels';

const { values } = parseArgs({ options: { json: { type: 'string' }, other: { type: 'string' }, worst: { type: 'string' } } });
const CORPUS = 'content/corpus';
const PIECES = 'content/pieces';
const OWN = 'our pieces';
const { levels } = loadLevelsFile('content/curriculum/levels.json');

interface BenchHand {
  book: string;
  piece: string;
  hand: 'RH' | 'LH';
  /** One a note, by onset and then pitch; `finger` is the printed one, 0 for none. */
  notes: { midi: number; start: number; end: number; name: string; bar: number; finger: number; keys: number }[];
  ours: number[];
}

function handsOf(book: string, piece: string, chart: Chart, level?: LevelDefinition): BenchHand[] {
  const bare: Chart = { ...chart, notes: chart.notes.map((n) => ({ ...n, finger: undefined })) };
  return chartHands(bare, level).map(({ hand, notes, sliced }) => {
    const bars: number[] = [];
    sliced.places.forEach((p, k) => (bars[p.slice] = chart.notes[notes[k]!]!.bar));
    const best = steadyFingering(hand, sliced.slices, bars);
    const at = notes.map((n, k) => ({ n: chart.notes[n]!, place: sliced.places[k]! }));
    at.sort((a, b) => a.place.slice - b.place.slice || a.place.key - b.place.key);
    return {
      book, piece, hand,
      notes: at.map(({ n, place }) => ({ midi: n.midi, start: n.tick, end: n.tick + n.dur, name: noteName(n.spelling), bar: n.bar + 1, finger: n.finger ?? 0, keys: sliced.slices[place.slice]!.pitches.length })),
      ours: at.map(({ place }) => best.fingers[place.slice]?.[place.key] ?? 0),
    };
  }).filter((h) => h.notes.some((n) => n.finger > 0));
}

const hands: BenchHand[] = [];
for (const book of readdirSync(CORPUS).filter((name) => existsSync(join(CORPUS, name)) && !name.includes('.'))) {
  for (const piece of listPieceFolders(join(CORPUS, book))) {
    const chart = checkPieceFolder(join(CORPUS, book), piece, levels).compiled?.chart;
    if (chart) hands.push(...handsOf(book, piece, chart));
  }
}
const printed = hands.length;
// our own pieces as their written numbers read, the level's hand position preferred as AUTO does
for (const piece of listPieceFolders(PIECES)) {
  const checked = checkPieceFolder(PIECES, piece, levels);
  const level = checked.level ?? undefined;
  const chart = checked.compiled?.chart;
  if (!chart?.notes.some((n) => n.finger !== undefined)) continue;
  const read = planFingers(chart, level).fingers;
  hands.push(...handsOf(OWN, piece, { ...chart, notes: chart.notes.map((n, i) => ({ ...n, finger: read.get(i) })) }, level));
}
if (values.json) writeFileSync(values.json, JSON.stringify(hands));

function report(name: string, fingers: (h: BenchHand, i: number) => readonly number[]): void {
  const tally = new Map<string, { right: number; all: number }>();
  const count = (key: string, right: boolean) => {
    const t = tally.get(key) ?? { right: 0, all: 0 };
    tally.set(key, { right: t.right + (right ? 1 : 0), all: t.all + 1 });
  };
  hands.forEach((h, i) => {
    const given = fingers(h, i);
    if (given.length === 0) return;
    h.notes.forEach((n, k) => {
      if (n.finger === 0) return;
      const right = given[k] === n.finger;
      for (const key of h.book === OWN ? [OWN] : ['all', n.keys > 1 ? 'chords' : 'single', h.hand, h.book]) count(key, right);
    });
  });
  console.log(`${name}: ${[...tally].map(([key, t]) => `${key} ${((100 * t.right) / t.all).toFixed(1)}% of ${t.all}`).join(', ')}`);
}

console.log(`${printed} hands with printed numbers, ${hands.length - printed} of our own pieces`);
report('ours', (h) => h.ours);
if (values.other) {
  const other = JSON.parse(readFileSync(values.other, 'utf-8')) as number[][];
  report('ours on its hands', (h, i) => (other[i]!.length === 0 ? [] : h.ours));
  report('other', (_, i) => other[i]!);
}
if (values.worst) {
  const misses = new Map<string, number>();
  for (const h of hands.slice(0, printed)) {
    for (let k = 0; k < h.notes.length; k++) {
      const n = h.notes[k]!;
      if (n.keys < 2 || (k > 0 && h.notes[k - 1]!.start === n.start)) continue;
      const chord = h.notes.slice(k, k + n.keys);
      const ours = h.ours.slice(k, k + n.keys);
      if (chord.every((c, j) => c.finger === 0 || c.finger === ours[j])) continue;
      const key = `${h.hand} +${chord.slice(1).map((c) => c.midi - n.midi).join('+')} print ${chord.map((c) => c.finger || '-').join('')} ours ${ours.join('')}`;
      misses.set(key, (misses.get(key) ?? 0) + 1);
    }
  }
  for (const [key, times] of [...misses].sort((a, b) => b[1] - a[1]).slice(0, Number(values.worst))) console.log(`${times}x ${key}`);
}
