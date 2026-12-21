// Covers core_21.AC34.
import levelsJson from '../../../content/curriculum/levels.json';
import stylesJson from '../../../content/pieces/styles.json';
import readingJson from '../../../content/ladders/reading.json';
import valuesJson from '../../../content/ladders/values.json';
import intervalsJson from '../../../content/ladders/intervals.json';
import cellsJson from '../../../content/templates/rhythm-cells.json';
import figuresJson from '../../../content/templates/figures.json';
import beatJson from '../../../content/templates/beat-figures.json';
import formsJson from '../../../content/templates/forms.json';
import cadencesJson from '../../../content/templates/cadences.json';
import handCellsJson from '../../../content/templates/rhythm-cells-by-hand.json';
import modelJson from '../../../content/bank/tonal-model.json';
import { levelsFileSchema } from '../chart';
import { parseLadder } from '../concepts';
import { parseStyleList } from '../properties/styles';
import { parseTemplates, poolFor, type Cadence, type Figure, type Form, type HandCell, type PoolContext, type RhythmCell } from './index.ts';
import { describe, expect, it } from 'vitest';
import { keyFit, melodyOf, moveCounts, movesOf, parseTonalModel, surpriseOf, tailsOf, TONAL_MODEL_SCHEMA_VERSION, tonalProblem, type TonalModel } from './tonal.ts';

const notes = (midis: readonly number[], dur = 480) => midis.map((midi, i) => ({ tick: i * dur, dur, midi }));
const C_MAJOR_TUNE = [60, 62, 64, 65, 67, 65, 64, 62, 60, 64, 67, 72, 67, 64, 62, 60];

describe('key fit (core_21.AC34)', () => {
  it('finds the key of a tune in C major and fits it well', () => {
    const fit = keyFit(notes(C_MAJOR_TUNE));
    expect(fit.tonic).toBe(0);
    expect(fit.minor).toBe(false);
    expect(fit.fit).toBeGreaterThan(0.8);
  });

  it('fits a tune of every chromatic note worse than one in a key', () => {
    const chromatic = keyFit(notes([60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71]));
    expect(chromatic.fit).toBeLessThan(keyFit(notes(C_MAJOR_TUNE)).fit);
    expect(chromatic.fit).toBeLessThan(0.2);
  });

  it('weighs a note by how long it sounds', () => {
    // A minor's home note and fifth held long, the rest short: read as A minor
    const tune = [
      { tick: 0, dur: 1920, midi: 57 },
      { tick: 1920, dur: 240, midi: 59 },
      { tick: 2160, dur: 240, midi: 60 },
      { tick: 2400, dur: 1920, midi: 64 },
      { tick: 4320, dur: 240, midi: 62 },
      { tick: 4560, dur: 240, midi: 60 },
      { tick: 4800, dur: 1920, midi: 57 },
    ];
    expect(keyFit(tune)).toMatchObject({ tonic: 9, minor: true });
  });
});

describe('the melody and its moves', () => {
  it('keeps the top note of a chord and clamps a leap beyond an octave', () => {
    const chord = [
      { tick: 0, dur: 480, midi: 48 },
      { tick: 0, dur: 480, midi: 64 },
      { tick: 480, dur: 480, midi: 86 },
    ];
    expect(melodyOf(chord)).toEqual([64, 86]);
    expect(movesOf([64, 86, 84])).toEqual([12, -2]);
  });
});

describe('surprise (core_21 rule 31)', () => {
  const counts = moveCounts([C_MAJOR_TUNE, [60, 62, 64, 62, 60, 62, 64, 65, 67]]);

  it('is lower for steps than for a run of wide leaps, after tunes of steps', () => {
    const steps = surpriseOf(counts, [60, 62, 64, 65, 64, 62, 60]);
    const leaps = surpriseOf(counts, [60, 71, 61, 70, 62, 72, 60]);
    expect(steps).toBeLessThan(leaps);
  });

  it('counts a tune taken away again as never seen', () => {
    const one = moveCounts([C_MAJOR_TUNE]);
    const both = moveCounts([C_MAJOR_TUNE, [60, 72, 60]]);
    expect(surpriseOf(both, [60, 72, 60], moveCounts([[60, 72, 60]]))).toBeCloseTo(surpriseOf(one, [60, 72, 60]), 10);
  });

  it('is zero for a tune of one note', () => {
    expect(surpriseOf(counts, [60])).toBe(0);
  });
});

describe('the corpus tails refuse a pair beyond them (core_21 rule 31)', () => {
  it('cuts at the 5th and 95th percentiles', () => {
    const values = Array.from({ length: 101 }, (_, i) => i);
    expect(tailsOf(values)).toEqual({ low: 5, high: 95 });
  });

  const model: TonalModel = {
    schemaVersion: TONAL_MODEL_SCHEMA_VERSION,
    counts: moveCounts([C_MAJOR_TUNE]),
    keyFit: { low: 0.5, high: 0.95 },
    surprise: { low: 2, high: 4 },
  };

  it('refuses a key fit below the low tail and a surprise beyond either tail, and passes one inside', () => {
    expect(tonalProblem(model, { keyFit: 0.4, surprise: 3 })).toMatch(/key/);
    expect(tonalProblem(model, { keyFit: 0.99, surprise: 3 })).toBeNull();
    expect(tonalProblem(model, { keyFit: 0.7, surprise: 4.5 })).toMatch(/surprisingly/);
    expect(tonalProblem(model, { keyFit: 0.7, surprise: 1 })).toMatch(/predictably/);
    expect(tonalProblem(model, { keyFit: 0.7, surprise: 3 })).toBeNull();
  });

  it('reads a model file and refuses one of another version', () => {
    expect(parseTonalModel(JSON.parse(JSON.stringify(model)))).toEqual({ ok: true, model });
    expect(parseTonalModel({ ...model, schemaVersion: 99 }).ok).toBe(false);
  });
});

// the committed ladders, templates and tonal model, as the tools give them
const t = <T>(json: unknown) => parseTemplates(json).templates as unknown as T[];
const context: PoolContext = {
  ladders: [readingJson, valuesJson, intervalsJson].map(parseLadder),
  repo: { cells: t<RhythmCell>(cellsJson), figures: t<Figure>(figuresJson), beatFigures: t<Figure>(beatJson), forms: t<Form>(formsJson), cadences: t<Cadence>(cadencesJson), handCells: t<HandCell>(handCellsJson) },
  levels: levelsFileSchema.parse(levelsJson).levels,
  styles: parseStyleList(stylesJson),
};
const read = parseTonalModel(modelJson);
if (!read.ok) throw new Error(read.error);
const model: TonalModel = read.model;

describe('made pairs carry and keep inside the tonal numbers (core_21 rule 31)', () => {
  it('core_21.AC34 every made pair carries its key fit and surprise, and a pair beyond the model is refused with its reason', () => {
    const plain = poolFor({ ladder: 'reading', level: 20, count: 3, seed: 'tonal' }, { ...context, selfBand: false });
    expect(plain.pairs.length).toBe(3);
    for (const p of plain.pairs) {
      expect(p.tonal.keyFit).toBeGreaterThan(0);
      expect(p.tonal.surprise).toBeNull();
    }
    const read = poolFor({ ladder: 'reading', level: 20, count: 3, seed: 'tonal' }, { ...context, selfBand: false, tonal: model });
    for (const p of read.pairs) {
      expect(p.tonal.surprise).toBeGreaterThan(0);
      expect(tonalProblem(model, p.tonal)).toBeNull();
    }
    const strict = { ...model, keyFit: { low: 1.01, high: 1.01 } };
    const none = poolFor({ ladder: 'reading', level: 20, count: 1, seed: 'tonal' }, { ...context, selfBand: false, tonal: strict, maxAttempts: 20 });
    expect(none.pairs).toHaveLength(0);
    expect(none.refused[0]!.reason).toBe('fits no key as well as the books do');
  }, 60_000);
});
