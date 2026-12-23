import { describe, expect, it } from 'vitest';
import type { Chart } from '../../src/core/chart';
import { buildVoices, MOST_LIFT } from './build';
import { learnVoices, wordsOf } from './tell';
import { colourOf, readTunebook } from './tunebook';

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
