import { describe, expect, it } from 'vitest';
import type { Chart } from '../../src/core/chart';
import { parseSayings, type LineNote } from '../../src/core/voices';
import { buildSayings, buildVoices, MOST_LIFT } from './build';
import { learnVoices, wordsOf } from './tell';
import { colourOf, degreesOf, readTunebook } from './tunebook';

const tune = (id: string, key: string, body: string, license = 'public-domain') =>
  `X:1\nT:${id}\nR:${id}\nS:synthetic\nZ:${license}\nM:4/4\nL:1/4\nQ:1/4=100\nK:${key}\n${body} |]\n`;
const charts = (text: string): Chart[] => readTunebook(text).map((t) => t.chart);

describe('a voice\'s tunebook (ft_1_70 rule 1)', () => {
  it('reads its tunes with their source and licence', () => {
    const tunes = readTunebook(`${tune('one', 'C', 'C D E F | G4')}\n${tune('two', 'Am', 'A B c B | A4', 'CC0-1.0')}`);
    expect(tunes.map((t) => [t.id, t.source, t.license])).toEqual([['one', 'synthetic', 'public-domain'], ['two', 'synthetic', 'CC0-1.0']]);
  });

  it('refuses a tune with no source, another licence, or the id of another', () => {
    expect(() => readTunebook(tune('one', 'C', 'C D E F | G4').replace('S:synthetic', 'S:'))).toThrow('one: needs a title, an id and a source');
    expect(() => readTunebook(tune('one', 'C', 'C D E F | G4', 'CC-BY-NC-4.0'))).toThrow('licence');
    expect(() => readTunebook(`${tune('one', 'C', 'C D E F | G4')}\n${tune('one', 'C', 'C D E F | C4')}`)).toThrow('one: twice');
  });

  it('hears a tune\'s colour on its own home note', () => {
    const colours = [['C', 'C D E F | G A B c'], ['C', 'C D E F | G A _B c'], ['C', 'C D E ^F | G A B c'], ['Am', 'A B c d | e f g a'], ['Am', 'A B c d | e ^f g a'], ['Am', 'A _B c d | e f g a']] as const;
    expect(colours.map(([key, body]) => colourOf(charts(tune('t', key, body))[0]!))).toEqual(['ionian', 'mixolydian', 'lydian', 'aeolian', 'dorian', 'phrygian']);
  });
});

it('ft_1_70.AC3 the degrees of a made phrase in an old mode count from its own home note', () => {
  const { chart } = readTunebook('X:1\nT:T\nR:t\nS:test\nZ:CC0-1.0\nM:4/4\nL:1/4\nK:Ddor\nD E F G | A4 |]')[0]!;
  expect(chart.keyMap[0]).toMatchObject({ mode: 'minor', colour: 'dorian' });
  expect(degreesOf(chart)).toEqual([0, 1, 2, 3, 4]);
});

describe('building the voices (ft_1_70 rules 3 and 4)', () => {
  const rows = (id: string, body: string) => readTunebook([1, 2, 3].map((n) => tune(`${id}-${n}`, 'C', body)).join('\n'));
  const sets = new Map([['leaper', rows('leaper', 'C G C G | C4')], ['stepper', rows('stepper', 'C D E F | C4')]]);
  const [leaper, stepper] = buildVoices(sets, { cells: [], figures: [], beatFigures: [] });

  it('ft_1_70.AC3 lifts what the other voices do not play, inside its bound, and leaves alone what all play', () => {
    expect(leaper!.figures.find((f) => f.steps.join() === '0,4,0,4')!.lift).toBeGreaterThan(1);
    expect(leaper!.figures.every((f) => f.lift <= MOST_LIFT)).toBe(true);
    const shared = stepper!.cells.find((c) => c.lengths.length === 4)!;
    expect(shared.lift).toBeLessThan(leaper!.figures[0]!.lift);
  });

  it('refuses a set with one song under two names, in whatever key', () => {
    const twice = readTunebook(`${tune('one', 'C', 'C D E F | G E C G | c4')}\n${tune('two', 'G', 'G A B c | d B G d | g2 G2')}`);
    expect(() => buildVoices(new Map([['sailor', twice]]), { cells: [], figures: [], beatFigures: [] })).toThrow('two: the same song as one');
  });

  it('counts how the degrees follow each other, from the home note', () => {
    // C to G three times a tune is not: up twice, down once, then G to C over the bar
    expect([leaper!.moves[0]![4], leaper!.moves[4]![0]]).toEqual([6, 6]);
  });

  it('ft_1_70.AC3 a classifier taught the tunes names the voice of a new phrase and says why', () => {
    const teller = learnVoices(new Map([...sets].map(([id, tunes]) => [id, tunes.map((t) => wordsOf(t.chart))])));
    expect(teller.name(wordsOf(charts(tune('new', 'C', 'D G D G | C4'))[0]!))).toBe('leaper');
    expect(teller.name(wordsOf(charts(tune('new', 'C', 'E F G A | G4'))[0]!))).toBe('stepper');
    expect(teller.traits('leaper', 1)).toEqual(['degree 1 to 5']);
  });
});

describe('the lines a character hums (ft_1_82 rule 2)', () => {
  const lines = (key: string, body: string) => parseSayings(buildSayings('sailor', readTunebook(tune('one', key, body)))).lines;
  const play = (notes: readonly LineNote[]) => notes.map((n) => [n.half, n.at, n.len]);

  it('ft_1_82.AC1 cuts a tune after its long notes and counts from its home note, in any key', () => {
    const inC = lines('C', 'C D E C | G4 | E D C2 | C4');
    expect(inC.map((l) => play(l.notes))).toEqual([
      [[0, 0, 1], [2, 1, 1], [4, 2, 1], [0, 3, 1], [7, 4, 4]],
      [[4, 0, 1], [2, 1, 1], [0, 2, 2], [0, 4, 4]],
    ]);
    expect(lines('F', 'F G A F | c4 | A G F2 | F4').map((l) => play(l.notes))).toEqual(inC.map((l) => play(l.notes)));
  });

  it('ft_1_82.AC1 counts a minor tune from its own home note, and steps by the letters', () => {
    expect(lines('Am', 'A B c ^G | A4')[0]!.notes.map((n) => [n.half, n.step])).toEqual([[0, 0], [2, 1], [3, 2], [-1, -1], [0, 0]]);
  });

  it('ft_1_82.AC1 joins ties, keeps the top note of two, and leaves out a line of three notes', () => {
    expect(play(lines('C', 'C D [EG] F- | F4')[0]!.notes)).toEqual([[0, 0, 1], [2, 1, 1], [7, 2, 1], [5, 3, 5]]);
    expect(lines('C', 'C D E F | G4 | z E D2 | C D2 z')).toHaveLength(2);
    expect(lines('C', 'C D E F | G4 | z4 | z E D2-| D4')).toHaveLength(1);
  });
});
