// Covers core_08.AC44.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Chart } from '../../src/core/chart/schema';
import { loadLevelsFile } from '../piece/levels';
import { corpusLevels, listCorpus, readCorpusPiece } from './corpus';

/**
 * The bars of Czerny Op. 599 that were wrong until they were compared with the print, as the print has them: each hand's
 * notes in order, a chord joined by `+`, a note its name and its length in ticks. A machine reading or a typing put back
 * over one of them fails here.
 */
interface PrintedBar { number: number; bar: number; hand: 'RH' | 'LH'; printed: string }
const PRINTED = JSON.parse(readFileSync(join(import.meta.dirname, 'books/czerny-op599.printed.json'), 'utf8')) as PrintedBar[];

/** The quarter-note tempo of a printed tempo word (core_08 rule 19), and the one of a number with no word. */
const WORD_TEMPOS: Readonly<Record<string, number>> = { Andante: 72, Andantino: 80, Moderato: 88, Allegretto: 100, 'Allegro moderato': 108, Allegro: 120, Vivace: 138 };
const NO_WORD = 80;

const { levels } = loadLevelsFile(join(import.meta.dirname, '../../content/curriculum/levels.json'));
const book = new Map(
  listCorpus(join(import.meta.dirname, '../../content/corpus'))
    .filter((p) => p.book === 'czerny-op599')
    .map((p) => {
      const { chart, meta } = readCorpusPiece(p, corpusLevels(levels));
      const params = meta!.generator.params as { number: number; tempoWord?: string };
      return [params.number, { chart: chart!, tags: meta!.tags, word: params.tempoWord }];
    }),
);

const ALTER = new Map([[-2, 'bb'], [-1, 'b'], [0, ''], [1, '#'], [2, 'x']]);

/** One hand's bar, written as `PRINTED` writes it. */
function written(chart: Chart, bar: number, hand: string): string {
  const tracks = new Set(chart.tracks.filter((t) => t.hand === hand).map((t) => t.id));
  const notes = chart.notes.filter((n) => n.bar === bar - 1 && tracks.has(n.track));
  const ticks = [...new Set(notes.map((n) => n.tick))].sort((a, b) => a - b);
  const name = ({ spelling: s, dur }: Chart['notes'][number]) => `${s.step}${ALTER.get(s.alter)}${s.octave}/${dur}`;
  return ticks.map((tick) => notes.filter((n) => n.tick === tick).sort((a, b) => a.midi - b.midi || a.dur - b.dur).map(name).join('+')).join(' ');
}

describe('Czerny Op. 599 beside its print (core_08.AC44)', () => {
  it('core_08.AC44 holds the bars that were read wrong as the print has them', () => {
    expect(PRINTED.map((p) => ({ ...p, printed: written(book.get(p.number)!.chart, p.bar, p.hand) }))).toEqual(PRINTED);
  });

  it.each([[7, 'B4 C5 D5 C5 B4 C5'], [14, 'D6 C6 B5']])('core_08.AC44 has the grace notes of No. 74 bar %i as printed', (bar, printed) => {
    const { bars, graces } = book.get(74)!.chart, { startTick, endTick } = bars[bar - 1]!;
    expect(graces!.filter((g) => g.tick >= startTick && g.tick < endTick).map((g) => `${g.pitch.spelling.step}${g.pitch.spelling.octave}`).join(' ')).toBe(printed);
  });

  it('core_08.AC44 has all 100 numbers marked as compared with the print, each at the tempo of its printed word', () => {
    expect([...book.keys()].sort((a, b) => a - b)).toEqual(Array.from({ length: 100 }, (_, i) => i + 1));
    expect([...book].filter(([, piece]) => !piece.tags.includes('print-checked')).map(([number]) => number)).toEqual([]);
    const tempo = (word: string | undefined) => (word === undefined ? NO_WORD : (WORD_TEMPOS[word] ?? WORD_TEMPOS[word.split(' ')[0]!]));
    const off = [...book].filter(([, piece]) => Math.abs(piece.chart.tempoMap[0]!.bpm - tempo(piece.word)!) > 1);
    expect(off.map(([number, piece]) => [number, piece.word, piece.chart.tempoMap[0]!.bpm])).toEqual([]);
  });
});
