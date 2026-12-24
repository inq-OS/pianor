// Covers ft_1_61.AC7 (the colour row's tunes: passages of the approved pieces with no more colours than the teacher allows).
import { describe, expect, it } from 'vitest';
import { compilePiece } from '../piece/compile';
import { ROW_RULES, rowGoesOn, rowTunes, rowTunesFor } from './rowTunes';

const meta = (id: string, hands = ['RH']) =>
  JSON.stringify({ id, title: 'T', level: 1, status: 'draft', hands, phrases: [], source: 'test', license: 'CC0-1.0', generator: { kind: 'manual' } });
const chartOf = (abc: string, id = 't', hands?: string[]) => {
  const r = compilePiece({ abc: `X:1\nT:T\nM:4/4\nL:1/4\nK:C\n${abc}`, meta: meta(id, hands) });
  if (!r.chart) throw new Error(JSON.stringify(r.diagnostics));
  return r.chart;
};
const letters = (abc: string, colours = 3) => rowTunes([{ level: 1, chart: chartOf(abc) }], colours).map((t) => t.dots.map((d) => d.letter).join(''));

describe('the colour row\'s tunes (ft_1_61)', () => {
  it('ft_1_61.AC7 a passage takes whole bars while it keeps to the colours allowed', () => {
    // Au clair de la lune: three colours in all four bars
    expect(letters('C C C D | E2 D2 | C E D D | C4 |]')).toEqual(['CCCDEDCEDDC']);
    // with two colours, the passages that keep to two
    expect(letters('C C D D | C D C D | E F G A | B c d e |]', 2)).toEqual(['CCDDCDCD']);
  });

  it('ft_1_61.AC7 a passage that leaps over more than an octave and a half ends before the leap', () => {
    // C4 up to F5 is seventeen half steps, up to G5 nineteen
    expect(letters('C E C E | C E f2 |]')).toEqual(['CECECEF']);
    expect(letters('C E C E | C E g2 |]')).toEqual(['CECE']);
  });

  it('ft_1_61.AC7 lengths come in beats, tied notes join into one dot', () => {
    const [tune] = rowTunes([{ level: 1, chart: chartOf('C D E2- | E2 D C |]') }], 3);
    expect(tune!.dots.map((d) => [d.letter, d.beats])).toEqual([['C', 1], ['D', 1], ['E', 4], ['D', 1], ['C', 1]]);
  });

  it('ft_1_61.AC7 a bar with a chord, a black key or a note shorter than half a beat ends the passage', () => {
    expect(letters('C D E D | [CE] D C D | E D C D |]')).toEqual(['CDED', 'EDCD']);
    expect(letters('C D E D | C ^C D E | E D C D |]')).toEqual(['CDED', 'EDCD']);
    expect(letters('C D E D | C// D// E// D// E D C |]')).toEqual(['CDED']);
    expect(letters('C D E D | C/ D/ E D C |]')).toEqual(['CDEDCDEDC']);
  });

  it('ft_1_61.AC7 the left hand is not played in the row; a line with one colour is no tune', () => {
    const chart = chartOf('V:RH clef=treble\nV:LH clef=bass\nV:RH\nC D E D | C4 |]\nV:LH\nC,4 | G,,4 |]', 't', ['RH', 'LH']);
    expect(rowTunes([{ level: 1, chart }], 3).map((t) => t.dots.map((d) => d.midi))).toEqual([[60, 62, 64, 62, 60]]);
    expect(letters('A A A A | A4 |]')).toEqual([]);
  });

  it('ft_1_61.AC7 fewest colours first, and the same line of notes only once', () => {
    const a = chartOf('C D E D | C4 |]', 'a');
    const b = chartOf('C D C D | C4 |]', 'b');
    const c = chartOf('C D E D | C4 |]', 'c');
    expect(rowTunes([{ level: 1, chart: a }, { level: 1, chart: b }, { level: 1, chart: c }], 3).map((t) => t.id)).toEqual(['b@0', 'a@0']);
  });

  it('ft_1_61.AC7 a note tied into a bar with a chord ends the passage before it, so no dot takes its length from a bar not played', () => {
    expect(letters('C D E D | C D E2- | E D [CE]2 |]')).toEqual(['CDED']);
  });

  it('ft_1_61.AC7 with no tune in the teacher\'s colours, the fewest more colours that give one', () => {
    const chart = chartOf('C D E F | G4 |]');
    expect(rowTunes([{ level: 1, chart }], 2)).toEqual([]);
    expect(rowTunesFor([{ level: 1, chart }], 2).map((t) => t.colours)).toEqual([4]);
    expect(rowTunesFor([], 2)).toEqual([]);
  });

  it('ft_1_61.AC7 a tune over goes on by itself after 5 s, no key needed', () => {
    expect(ROW_RULES.goOnMs).toBe(5000);
    expect(rowGoesOn(null, 99999)).toBe(false);
    expect(rowGoesOn(1000, 5999)).toBe(false);
    expect(rowGoesOn(1000, 6000)).toBe(true);
    expect(rowGoesOn(1000, 2000, { goOnMs: 1000 })).toBe(true);
  });
});
