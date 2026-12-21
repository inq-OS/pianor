import { describe, expect, it } from 'vitest';
import { parseTonalModel } from '../../src/core/templates/tonal.ts';
import { buildTonalModel } from './tonalModel.ts';

const tune = (piece: string, midis: number[]) => ({ piece, bars: [0, 3] as [number, number], notes: midis.map((midi, i) => ({ tick: i * 480, dur: 480, midi })) });

describe('the tonal model of the books (core_21 rule 31)', () => {
  const tunes = [tune('a', [60, 62, 64, 65, 67, 65, 64, 62, 60]), tune('a', [67, 65, 64, 62, 60, 62, 64, 62, 60]), tune('b', [60, 64, 67, 72, 67, 64, 60])];

  it('reads each phrase against the counts of the other numbers', () => {
    const { phrases } = buildTonalModel(tunes);
    // b's leaps by thirds and fourths were never seen in a: more surprising than a's steps
    expect(phrases[2]!.surprise).toBeGreaterThan(phrases[0]!.surprise);
  });

  it('writes a model the generator reads', () => {
    const { model } = buildTonalModel(tunes);
    expect(parseTonalModel(JSON.parse(JSON.stringify(model))).ok).toBe(true);
    expect(model.keyFit.low).toBeLessThanOrEqual(model.keyFit.high);
  });
});
