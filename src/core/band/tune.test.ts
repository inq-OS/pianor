// Covers ft_1_83.AC2: a tune's file cut into its parts, and every two of them fitting each other.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compilePiece } from '../piece/compile';
import type { Chart } from '../chart';
import { bandProblems, type BandParts } from './fit';
import { PARTS, bandTuneMetaSchema, partAbc, partPieces, type PartId } from './tune';

const folder = new URL('../../../content/band/up-she-rises/', import.meta.url);
const abc = readFileSync(new URL('tune.abc', folder), 'utf-8');
const meta = bandTuneMetaSchema.parse(JSON.parse(readFileSync(new URL('tune.meta.json', folder), 'utf-8')));
const partsOf = (text: string): BandParts => Object.fromEntries(partPieces(meta, text).map(({ part, abc, meta }): [PartId, Chart] => {
  const { chart, diagnostics } = compilePiece({ abc, meta });
  if (!chart) throw new Error(JSON.stringify(diagnostics));
  return [part, chart];
})) as BandParts;
const problems = (text: string) => bandProblems(partsOf(text), meta.chords);

describe('a tune of the band as its parts', () => {
  it('ft_1_83.AC2 each part is a piece for one hand with its own title, and a problem keeps its line of the file', () => {
    const parts = partsOf(abc);
    expect(PARTS.map((p) => [parts[p].id, parts[p].title, parts[p].tracks.map((t) => [t.hand, t.role])])).toEqual(expect.arrayContaining([
      ['up-she-rises-bass', 'Up She Rises: the bass', [['LH', 'play']]], ['up-she-rises-second-full', 'Up She Rises: second voice', [['RH', 'play']]],
    ]));
    const line = abc.split('\n').findIndex((l) => l.startsWith('D,2 D,2 D,2 D,2'));
    expect(partAbc(abc, 'bass').split('\n')[line]).toBe(abc.split('\n')[line]);
    expect(partAbc(abc, 'tune').split('\n')[line]).toBe('');
  });

  it('ft_1_83.AC2 the parts of the first tune fit each other', () => {
    expect(problems(abc)).toEqual([]);
  });

  it('ft_1_83.AC2 a note that rubs against another part, leaves its chord, crosses or runs over is told with its bar', () => {
    const wrong = (from: string, to: string) => { expect(abc).toContain(from); return problems(abc.replace(from, to)); };
    // the second voice a half step under the tune's A, on a beat between two chords
    expect(wrong('F2 F2 F4 | F2 D2 D2 F2', 'F2 ^G2 F4 | F2 D2 D2 F2')).toEqual(expect.arrayContaining(['tune and second bar 1: 69 rubs against 68']));
    expect(wrong('F4 F4 | E4 E2 C2', 'F4 F4 | D4 E2 C2')).toEqual(expect.arrayContaining(['second bar 7: 62 is not of the chord it rests on']));
    expect(wrong('C,2 D,2 E,2 D,2', 'C,2 D,2 G,2 D,2')).toEqual(expect.arrayContaining(['chords and bass bar 7: the bass 55 lies over the chord\'s 52']));
    expect(wrong('A2 A2 A4 | A2 D2 F2 A2', "A2 A2 a'4 | A2 D2 F2 A2")).toEqual(expect.arrayContaining(['tune bar 1: 93 lies outside 60 to 84']));
  });
});
