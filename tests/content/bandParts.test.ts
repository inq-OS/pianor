// Covers ft_1_83.AC2: a tune's file cut into its parts, and every two of them fitting each other.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compilePiece } from '../../src/core/piece/compile';
import type { Chart } from '../../src/core/chart';
import { bandProblems, type BandParts } from '../../src/core/band/fit';
import { PARTS, bandTuneMetaSchema, partAbc, partPieces, type PartId } from '../../src/core/band/tune';

const folder = new URL('../../content/band/up-she-rises/', import.meta.url);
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
    expect(wrong('C,2 C,2 C,2 C,2 | D,2 D,2 D,4 |]', 'C,2 D,2 G,2 C,2 | D,2 D,2 D,4 |]')).toEqual(expect.arrayContaining(['chords and bass bar 7: the bass 55 lies over the chord\'s 52']));
    expect(wrong('C,2 C,2 C,2 C,2 | D,2 D,2 D,4 |]', 'C,2 D,2 C,2 C,2 | D,2 D,2 D,4 |]')).toEqual(expect.arrayContaining(['chords and bass bar 7: the bass 50 lies a step under the chord\'s 52']));
    expect(wrong('A2 A2 A4 | A2 D2 F2 A2', "A2 A2 a'4 | A2 D2 F2 A2")).toEqual(expect.arrayContaining(['tune bar 1: 93 lies outside 60 to 84']));
  });

  it('ft_1_83.AC2 two parts that go in octaves, a round that ends off its chord and a bar in which all stand still are told', () => {
    const wrong = (...changes: [string, string][]) => problems(changes.reduce((text, [from, to]) => { expect(text).toContain(from); return text.replace(from, to); }, abc));
    expect(wrong(['C,3 C, G,,2 A,,2 | D,2 D,2 D,4 |]', 'C,2 E,2 C,2 C,2 | D,2 A,,2 D,4 |]'], ['E2 C2 E2 C2 | D2 A,2 D4', 'C2 E2 C2 C2 | D2 A,2 D4'])).toEqual(expect.arrayContaining(['second-full and bass-full bar 7: they move in octaves, so two parts sound as one']));
    expect(wrong(['D2 FE D4 |]', 'D4 D2 FG |]'])).toEqual(['tune-full ends on a note that is not of the last chord']);
    // a rest after it does not hide it
    expect(wrong(['D2 FE D4 |]', 'D2 G2 z4 |]'])).toEqual(['tune-full ends on a note that is not of the last chord']);
    expect(wrong(['G2 E2 | D4 D4 |]', 'G2 E2 | D8 |]'], ['D,2 D,2 D,4 |]\nV:bass-full', 'D,8 |]\nV:bass-full'])).toEqual(['bar 8: every plain part holds one note, so the band stands still']);
  });

  it('ft_1_83.AC2 after a pick-up, beats are counted from the first whole bar, and the two short bars may stand still', () => {
    const songs = new URL('../../content/band/greensleeves/', import.meta.url);
    const song = readFileSync(new URL('tune.abc', songs), 'utf-8');
    const songMeta = bandTuneMetaSchema.parse(JSON.parse(readFileSync(new URL('tune.meta.json', songs), 'utf-8')));
    const told = (text: string) => bandProblems(Object.fromEntries(partPieces(songMeta, text).map(({ part, abc, meta }) => [part, compilePiece({ abc, meta }).chart!])) as BandParts, songMeta.chords);
    // B passes over the chord's C on the third eighth of the 6/8 bar, which is a third of a beat off
    expect(song).toContain('A2 B c3/2d/2c');
    expect(told(song)).toEqual([]);
    // on the second beat the same rub is told
    expect(told(song.replace('A2 B c3/2d/2c', 'A2 A B2 c'))).toEqual(expect.arrayContaining(['second-full and chords bar 2: 71 rubs against 60']));
    // a second voice that goes beat by beat in octaves with the bass is told too
    expect(song).toContain('A3 c3 | G3 B,3 | E3 E3 | E3 C3 |');
    expect(told(song.replace('A3 c3 | G3 B,3 | E3 E3 | E3 C3 |', 'A3 A3 | G3 G3 | A3 E3 | A3 A3 |'))).toEqual(expect.arrayContaining([expect.stringMatching(/^second and bass-full bar \d+: they move in octaves/)]));
  });
});
